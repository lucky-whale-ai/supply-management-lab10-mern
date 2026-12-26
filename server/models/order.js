import mongoose from "mongoose";
import { textField, integerField, dateField, reference, revision } from "./fields.js";

const schema = new mongoose.Schema({
  customerName: textField("Заказчик", 150),
  customerAddress: textField("Адрес заказчика", 250),
  customerPhone: {
    ...textField("Телефон", 25), minlength: 7,
    validate: [value => /^\+?[\d ()-]+$/.test(value) && value.replace(/\D/g, "").length >= 7, "Телефон должен содержать минимум 7 цифр."],
  },
  contractNumber: textField("Номер договора", 40),
  contractDate: dateField("Дата договора"),
  productId: reference("Product"),
  plannedQuantity: integerField("Плановая поставка"),
  revision,
}, { versionKey: false });
schema.index({ productId: 1 });
schema.index({ contractDate: 1 });
schema.virtual("product", { ref: "Product", localField: "productId", foreignField: "_id", justOne: true });

export const Order = mongoose.model("Order", schema, "orders");
