import { transaction } from "../database.js";
import { createRecoveryCode, hashPassword, matchesPassword, matchesRecoveryCode } from "../credentials.js";
import { httpError } from "../errors.js";
import { endSession, startSession } from "../session.js";
import { User, publicUser } from "../models/user.js";
import { normalizeEmail, normalizeRecoveryCode, passwordHint, validEmail, validPassword } from "../../shared/account.js";

function emailField(body) {
  const email = normalizeEmail(body?.email);
  if (!validEmail(email)) throw httpError(400, "Укажите корректный адрес электронной почты.");
  return email;
}

function newPasswordField(body) {
  const password = body?.password;
  if (!validPassword(password)) throw httpError(400, passwordHint);
  if (password !== body.confirmPassword) throw httpError(400, "Пароли не совпадают.");
  return password;
}

async function withCurrentPassword(req, update) {
  const password = req.body?.currentPassword;
  if (!validPassword(password)) throw httpError(400, "Укажите текущий пароль.");
  return transaction(async (session) => {
    const user = await User.findById(req.user.id).session(session);
    if (!user || user.tokenVersion !== req.user.tokenVersion) throw httpError(401, "Войдите снова.");
    if (!await matchesPassword(password, user.passwordHash)) throw httpError(400, "Текущий пароль неверен.");
    return update(user, session);
  });
}

export async function register(req, res) {
  const email = emailField(req.body);
  const password = newPasswordField(req.body);
  const recovery = createRecoveryCode();
  try {
    const user = await User.create({
      email, passwordHash: await hashPassword(password), recoveryCodeHash: recovery.hash,
    });
    res.status(201).json({ user: publicUser(user), recoveryCode: recovery.code });
  } catch (error) {
    if (error.code === 11000) throw httpError(409, "Аккаунт с таким адресом уже существует.");
    throw error;
  }
}

export async function login(req, res) {
  const email = emailField(req.body);
  const password = req.body?.password;
  if (!validPassword(password)) throw httpError(400, passwordHint);
  const user = await User.findOne({ email });
  const correct = await matchesPassword(password, user?.passwordHash);
  if (!user || !correct) throw httpError(401, "Неверная почта или пароль.");
  startSession(res, user);
  res.json({ user: publicUser(user) });
}

export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

export function logout(req, res) {
  endSession(res);
  res.status(204).end();
}

export async function changePassword(req, res) {
  const password = newPasswordField(req.body);
  await withCurrentPassword(req, async (user, session) => {
    if (password === req.body.currentPassword) throw httpError(400, "Введите новый пароль.");
    await user.set({ passwordHash: await hashPassword(password), tokenVersion: user.tokenVersion + 1 }).save({ session });
  });
  endSession(res);
  res.status(204).end();
}

export async function replaceRecoveryCode(req, res) {
  const recovery = createRecoveryCode();
  await withCurrentPassword(req, (user, session) => user.set({ recoveryCodeHash: recovery.hash }).save({ session }));
  res.json({ recoveryCode: recovery.code });
}

export async function resetPassword(req, res) {
  const email = emailField(req.body);
  const password = newPasswordField(req.body);
  const code = normalizeRecoveryCode(req.body?.recoveryCode);
  if (!/^[a-f0-9]{32}$/.test(code)) throw httpError(400, "Введите резервный код из 32 символов.");
  const recovery = createRecoveryCode();
  await transaction(async (session) => {
    const user = await User.findOne({ email }).session(session);
    if (!user || !matchesRecoveryCode(code, user.recoveryCodeHash)) throw httpError(401, "Неверная почта или резервный код.");
    await user.set({
      passwordHash: await hashPassword(password), recoveryCodeHash: recovery.hash, tokenVersion: user.tokenVersion + 1,
    }).save({ session });
  });
  endSession(res);
  res.json({ recoveryCode: recovery.code });
}
