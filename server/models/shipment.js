import mongoose from "mongoose";
import { textField, dateField, revision } from "./fields.js";
import { shipmentItemSchema } from "./shipment-item.js";
import { maxShipmentItems } from "../../shared/shipments.js";

const schema = new mongoose.Schema({
  number: { ...textField("Номер отгрузки", 40), unique: true },
  shippedAt: dateField("Дата отгрузки"),
  notes: textField("Примечание", 1000, true),
  items: {
    type: [shipmentItemSchema],
    validate: [
      { validator: items => items.length >= 1 && items.length <= maxShipmentItems, message: "Укажите хотя бы одну позицию отгрузки." },
      { validator: items => new Set(items.map(item => String(item.orderId))).size === items.length, message: "Заказ уже добавлен в эту отгрузку." },
    ],
  },
  revision,
}, { versionKey: false });
schema.index({ shippedAt: 1 });
schema.index({ "items.orderId": 1 });
schema.index({ "items._id": 1 });

export const Shipment = mongoose.model("Shipment", schema, "shipments");
