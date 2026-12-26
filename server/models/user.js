import mongoose from "mongoose";
import { validEmail } from "../../shared/account.js";
import { revision } from "./fields.js";

const schema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, validate: [validEmail, "Укажите корректную почту."] },
  passwordHash: { type: String, required: true, maxlength: 161 },
  recoveryCodeHash: { type: String, required: true, minlength: 64, maxlength: 64 },
  role: { type: String, enum: ["reader", "admin"], required: true, default: "reader" },
  tokenVersion: { type: Number, required: true, default: 0 },
  revision,
}, { versionKey: false });

export const User = mongoose.model("User", schema, "users");
export function publicUser(user) {
  return { id: String(user._id), email: user.email, role: user.role };
}

export async function lockAdministratorChanges(session) {
  // Все операции с ролями изменяют одну и ту же запись действующего администратора.
  await User.findOneAndUpdate({ role: "admin" }, { $inc: { revision: 1 } }, { sort: { _id: 1 }, session });
}
