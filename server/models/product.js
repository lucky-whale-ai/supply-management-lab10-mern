import mongoose from "mongoose";
import { textField, revision } from "./fields.js";

const schema = new mongoose.Schema({
  name: textField("Название товара", 120),
  price: {
    type: Number, required: true, min: 0.01, max: 9999999999.99,
    validate: [value => /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(String(value)), "Цена должна содержать не более двух знаков после точки."],
  },
  photo: {
    ...textField("Фотография", 500),
    validate: [value => /^\/images\/[A-Za-z0-9._-]+\.(?:svg|png|jpe?g|webp)$/i.test(value) || /^https:\/\//i.test(value) && URL.canParse(value), "Укажите адрес фотографии."],
  },
  description: textField("Описание", 1000, true),
  revision,
}, { versionKey: false });

export const Product = mongoose.model("Product", schema, "products");
