import mongoose from "mongoose";
import { Order, Shipment } from "../models.js";
import { transaction } from "../database.js";
import { httpError } from "../errors.js";
import { listRecords, requireReference, detail } from "../records.js";
import { normalizeBody, positionFields, objectId } from "../validation.js";
import { maxShipmentItems } from "../../shared/shipments.js";

const fields = { shipmentId: { type: "id", label: "Отгрузка" }, ...positionFields };

async function findShipment(id, session) {
  const shipment = await Shipment.findOne({ "items._id": id }).session(session);
  if (!shipment) throw httpError(404, "Запись с таким ID не найдена.");
  return shipment;
}

function checkPosition(shipment, orderId, exceptId) {
  if (shipment.items.some(item => String(item._id) !== String(exceptId) && String(item.orderId) === String(orderId))) {
    throw httpError(409, "Заказ уже добавлен в эту отгрузку.");
  }
}

function requireAnotherPosition(shipment) {
  if (shipment.items.length === 1) throw httpError(409, "В отгрузке должна остаться хотя бы одна позиция.");
}

export async function list(req, res) {
  res.json(await listRecords("shipment-items", req.query));
}
export async function get(req, res) {
  res.json(await detail("shipment-items", objectId(req.params.id)));
}
export async function exists(req, res) {
  res.json({ exists: Boolean(await Shipment.exists({ "items._id": objectId(req.params.id) })) });
}
export async function create(req, res) {
  const { shipmentId, ...position } = normalizeBody(req.body, fields);
  const id = new mongoose.Types.ObjectId();
  await transaction(async session => {
    const shipment = await Shipment.findById(shipmentId).session(session);
    if (!shipment) throw httpError(409, "Отгрузка с таким ID не существует.");
    if (shipment.items.length >= maxShipmentItems) throw httpError(409, "Достигнут предел позиций.");
    await requireReference(Order, position.orderId, "Заказ", session);
    checkPosition(shipment, position.orderId);
    shipment.items.push({ _id: id, ...position });
    await shipment.save({ session });
  });
  res.status(201).json(await detail("shipment-items", id));
}
export async function update(req, res) {
  const id = objectId(req.params.id);
  const { shipmentId, ...values } = normalizeBody(req.body, fields);
  if (!shipmentId) throw httpError(400, "Укажите отгрузку.");
  await transaction(async session => {
    const original = await findShipment(id, session);
    const moving = String(shipmentId) !== String(original._id);
    if (moving) requireAnotherPosition(original);
    const target = moving ? await Shipment.findById(shipmentId).session(session) : original;
    if (!target) throw httpError(409, "Отгрузка с таким ID не существует.");
    await requireReference(Order, values.orderId, "Заказ", session);
    checkPosition(target, values.orderId, id);
    if (moving) {
      if (target.items.length >= maxShipmentItems) throw httpError(409, "Достигнут предел позиций.");
      original.items.id(id).deleteOne();
      target.items.push({ _id: id, ...values });
      await original.save({ session });
    } else {
      target.items.id(id).set(values);
    }
    await target.save({ session });
  });
  res.json(await detail("shipment-items", id));
}
export async function remove(req, res) {
  const id = objectId(req.params.id);
  await transaction(async session => {
    const shipment = await findShipment(id, session);
    requireAnotherPosition(shipment);
    shipment.items.id(id).deleteOne();
    await shipment.save({ session });
  });
  res.status(204).end();
}
