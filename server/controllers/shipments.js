import { Order, Shipment } from "../models.js";
import { transaction } from "../database.js";
import { httpError } from "../errors.js";
import { listRecords, recordExists, requireRecord, requireReference, detail } from "../records.js";
import { normalizeBody, positionFields, objectId } from "../validation.js";
import { maxShipmentItems } from "../../shared/shipments.js";

const fields = {
  number: { label: "Номер отгрузки" }, shippedAt: { type: "date", label: "Дата отгрузки" },
  notes: { label: "Примечание", optional: true },
};
export async function list(req, res) {
  res.json(await listRecords("shipments", req.query));
}
export async function get(req, res) {
  res.json(await detail("shipments", objectId(req.params.id)));
}
export async function exists(req, res) {
  res.json({ exists: await recordExists(Shipment, objectId(req.params.id)) });
}
export async function create(req, res) {
  const { firstItem, items, ...body } = req.body ?? {};
  if (firstItem !== undefined && items !== undefined) throw httpError(400, "Передайте позиции в одном поле.");
  const positions = items === undefined && firstItem ? [firstItem] : items;
  if (!Array.isArray(positions) || !positions.length || positions.length > maxShipmentItems) throw httpError(400, "Укажите состав отгрузки.");
  const values = normalizeBody(body, fields);
  const rows = positions.map(item => normalizeBody(item, positionFields));
  if (rows.some(item => !item.orderId || !item.quantity)) throw httpError(400, "Укажите заказ и количество.");
  if (new Set(rows.map(item => String(item.orderId))).size !== rows.length) throw httpError(409, "Заказ уже добавлен в эту отгрузку.");
  const shipment = await transaction(async session => {
    for (const row of rows) await requireReference(Order, row.orderId, "Заказ", session);
    return new Shipment({ ...values, items: rows }).save({ session });
  });
  res.status(201).json(await detail("shipments", shipment._id));
}
export async function update(req, res) {
  const id = objectId(req.params.id);
  const values = normalizeBody(req.body, fields);
  await transaction(async session => {
    const shipment = await requireRecord(Shipment, id, session);
    shipment.set(values);
    await shipment.save({ session });
  });
  res.json(await detail("shipments", id));
}
export async function remove(req, res) {
  const id = objectId(req.params.id);
  await transaction(async session => {
    const shipment = await requireRecord(Shipment, id, session);
    await shipment.deleteOne({ session });
  });
  res.status(204).end();
}
