import { Order, Product, Shipment } from "../models.js";
import { transaction } from "../database.js";
import { httpError } from "../errors.js";
import { listRecords, recordExists, requireRecord, requireReference, detail } from "../records.js";
import { normalizeBody, objectId } from "../validation.js";

const fields = {
  customerName: { label: "Заказчик" }, customerAddress: { label: "Адрес" },
  customerPhone: { label: "Телефон" }, contractNumber: { label: "Номер договора" },
  contractDate: { type: "date", label: "Дата договора" },
  productId: { type: "id", label: "Товар" }, plannedQuantity: { type: "integer", label: "Плановая поставка" },
};

export async function list(req, res) {
  res.json(await listRecords("orders", req.query));
}
export async function get(req, res) {
  res.json(await detail("orders", objectId(req.params.id)));
}
export async function exists(req, res) {
  res.json({ exists: await recordExists(Order, objectId(req.params.id)) });
}
export async function create(req, res) {
  const values = normalizeBody(req.body, fields);
  const order = await transaction(async session => {
    await requireReference(Product, values.productId, "Товар", session);
    return new Order(values).save({ session });
  });
  res.status(201).json(await detail("orders", order._id));
}
export async function update(req, res) {
  const id = objectId(req.params.id);
  const values = normalizeBody(req.body, fields);
  await transaction(async session => {
    const order = await requireRecord(Order, id, session);
    await requireReference(Product, values.productId, "Товар", session);
    order.set(values);
    await order.save({ session });
  });
  res.json(await detail("orders", id));
}
export async function remove(req, res) {
  const id = objectId(req.params.id);
  await transaction(async session => {
    const order = await requireRecord(Order, id, session);
    if (await Shipment.exists({ "items.orderId": id }).session(session)) throw httpError(409, "Нельзя удалить заказ с отгрузками.");
    await order.deleteOne({ session });
  });
  res.status(204).end();
}
