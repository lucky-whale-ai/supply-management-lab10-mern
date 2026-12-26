import mongoose from "mongoose";
import { isCalendarDate } from "../validation.js";

export function textField(label, limit, optional = false) {
  return {
    type: String, trim: true, required: [!optional, `Заполните поле «${label}».`],
    maxlength: [limit, `Поле «${label}»: не более ${limit} символов.`],
    ...(optional ? { default: "", validate: value => value !== null } : {}),
  };
}

export function integerField(label) {
  return {
    type: Number, required: [true, `Заполните поле «${label}».`],
    min: 1, max: 2147483647,
    validate: [Number.isInteger, `Поле «${label}» должно быть целым числом.`],
  };
}

export function dateField(label) {
  return { type: String, required: true, validate: [isCalendarDate, `Неверная дата «${label}».`] };
}

export function reference(model) {
  return { type: mongoose.Schema.Types.ObjectId, ref: model, required: true };
}

export const revision = { type: Number, default: 0 };
