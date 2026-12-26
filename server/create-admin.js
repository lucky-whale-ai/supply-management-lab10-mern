import { connectDatabase, disconnectDatabase, transaction } from "./database.js";
import { User, lockAdministratorChanges } from "./models/user.js";
import { createRecoveryCode, hashPassword } from "./credentials.js";
import { normalizeEmail, validEmail, validPassword, passwordHint } from "../shared/account.js";

try {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!validEmail(email)) throw new Error("В .env укажите действительный ADMIN_EMAIL.");
  if (!validPassword(password)) throw new Error(`Проверьте ADMIN_PASSWORD. ${passwordHint}`);

  await connectDatabase();
  await User.init();
  const recoveryCode = await transaction(async (session) => {
    await lockAdministratorChanges(session);
    const current = await User.findOne({ email }).session(session);
    if (current?.role === "admin") return null;
    if (current) throw new Error("Этот email уже используется читателем.");
    const recovery = createRecoveryCode();
    await new User({
      email, passwordHash: await hashPassword(password), recoveryCodeHash: recovery.hash, role: "admin",
    }).save({ session });
    return recovery.code;
  });
  if (recoveryCode) {
    console.log(`Создан администратор ${email}. Сохраните резервный код: ${recoveryCode}`);
  } else {
    console.log("Администратор с этим адресом уже существует.");
  }
} catch (error) {
  console.error(error.name === "Error" ? error.message : `Не удалось создать администратора (${error.name}).`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
