import { transaction } from "../database.js";
import { httpError } from "../errors.js";
import { endSession } from "../session.js";
import { User, lockAdministratorChanges, publicUser } from "../models/user.js";
import { objectId } from "../validation.js";
import { listRecords, detail, recordExists } from "../records.js";
import { roles } from "../../shared/account.js";

async function changeUser(req, role) {
  const id = objectId(req.params.id);
  return transaction(async (session) => {
    await lockAdministratorChanges(session);
    const actor = await User.findById(req.user.id).session(session);
    if (!actor || actor.tokenVersion !== req.user.tokenVersion) throw httpError(401, "Войдите снова.");
    if (actor.role !== "admin") throw httpError(403, "Это действие доступно только администратору.");
    const target = String(id) === actor.id ? actor : await User.findById(id).session(session);
    if (!target) throw httpError(404, "Пользователь не найден.");
    if (target.role === "admin" && role !== "admin" && await User.countDocuments({ role: "admin" }).session(session) === 1) {
      throw httpError(409, "Должен остаться хотя бы один администратор.");
    }
    if (!role) {
      await target.deleteOne({ session });
      return;
    }
    await target.set({ role }).save({ session });
    return publicUser(target);
  });
}

export async function list(req, res) {
  const result = await listRecords("users", req.query);
  res.json({ ...result, users: result.items });
}

export async function get(req, res) {
  res.json(await detail("users", objectId(req.params.id)));
}

export async function exists(req, res) {
  res.json({ exists: await recordExists(User, objectId(req.params.id)) });
}

export async function changeRole(req, res) {
  const role = req.body?.role;
  if (typeof role !== "string" || !Object.hasOwn(roles, role)) throw httpError(400, "Укажите допустимую роль.");
  res.json({ user: await changeUser(req, role) });
}

export async function remove(req, res) {
  await changeUser(req);
  if (req.params.id.toLowerCase() === req.user.id) endSession(res);
  res.status(204).end();
}
