import mongoose from "mongoose";
import { Product, Order, Shipment, User } from "./models.js";
import { httpError } from "./errors.js";
import { listOptions } from "./query.js";

export function view(value) {
  if (value instanceof mongoose.Types.ObjectId) return value.toHexString();
  if (Array.isArray(value)) return value.map(view);
  if (value && typeof value === "object") {
    const source = value.toObject ? value.toObject() : value;
    return Object.fromEntries(Object.entries(source)
      .filter(([name]) => !["revision", "__v"].includes(name))
      .map(([name, item]) => [name === "_id" ? "id" : name, view(item)]));
  }
  return value;
}

const productLookup = [
  { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "product" } },
  { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
];

const orderLookup = [
  { $lookup: { from: "orders", localField: "orderId", foreignField: "_id", pipeline: productLookup, as: "order" } },
  { $unwind: { path: "$order", preserveNullAndEmptyArrays: true } },
];

const models = { products: Product, orders: Order, shipments: Shipment, users: User };
const positionStages = [
  { $unwind: "$items" },
  { $project: {
    _id: "$items._id", shipmentId: "$_id", orderId: "$items.orderId", quantity: "$items.quantity",
    shipment: { _id: "$_id", number: "$number", shippedAt: "$shippedAt", notes: "$notes" },
  } },
  ...orderLookup,
];

function prepareQuery(resource, query) {
  if (resource === "orders") query.populate("product");
  if (resource === "users") query.select("email role");
  return query.lean();
}

export async function listRecords(resource, query) {
  const { page, pageSize, where, sortBy, offset } = listOptions(resource, query);
  let items;
  let total;
  if (resource === "shipment-items") {
    const [result] = await Shipment.aggregate([
      ...positionStages, { $match: where },
      { $facet: {
        items: [{ $sort: sortBy }, { $skip: offset }, { $limit: pageSize }],
        total: [{ $count: "count" }],
      } },
    ]);
    items = result.items;
    total = result.total[0]?.count || 0;
  } else {
    const model = models[resource];
    const request = model.find(where).sort(sortBy).skip(offset).limit(pageSize);
    if (resource === "shipments") request.select("-items");
    items = await prepareQuery(resource, request);
    total = await model.countDocuments(where);
  }
  return { items: view(items), total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function detail(resource, id) {
  let record;
  if (resource === "shipment-items") {
    [record] = await Shipment.aggregate([{ $match: { "items._id": id } }, ...positionStages, { $match: { _id: id } }]);
  } else {
    record = await prepareQuery(resource, models[resource].findById(id));
  }
  if (!record) throw httpError(404, "Запись с таким ID не найдена.");
  if (resource === "shipments") {
    const orderIds = record.items.map(item => item.orderId);
    const orders = await Order.find({ _id: { $in: orderIds } }).populate("product").lean();
    const byId = new Map(orders.map(order => [String(order._id), order]));
    record.items = record.items.map(item => ({ ...item, shipmentId: id, order: byId.get(String(item.orderId)) }));
  }
  return view(record);
}

export async function requireRecord(model, id, session) {
  const record = await model.findById(id).session(session || null);
  if (!record) throw httpError(404, "Запись с таким ID не найдена.");
  return record;
}

export async function recordExists(model, id) {
  return Boolean(await model.exists({ _id: id }));
}

export async function requireReference(model, id, label, session) {
  if (!id) throw httpError(400, `Укажите поле «${label}».`);
  // Запись защищает связь: параллельное удаление той же записи вызовет конфликт транзакций.
  const result = await model.updateOne({ _id: id }, { $inc: { revision: 1 } }, { session });
  if (!result.matchedCount) throw httpError(409, `${label} с таким ID не существует.`);
}
