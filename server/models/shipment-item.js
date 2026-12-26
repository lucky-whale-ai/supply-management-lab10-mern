import mongoose from "mongoose";
import { integerField, reference } from "./fields.js";

export const shipmentItemSchema = new mongoose.Schema({
  orderId: reference("Order"),
  quantity: integerField("Отгруженное количество"),
}, { versionKey: false });
