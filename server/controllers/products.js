import { Product, Order } from "../models.js";
import { transaction } from "../database.js";
import { httpError } from "../errors.js";
import { listRecords, recordExists, requireRecord, detail } from "../records.js";
import { normalizeBody, objectId } from "../validation.js";

const fields = {
  name: { label: "Название товара" }, price: { type: "money", label: "Цена" },
  photo: { label: "Фотография" }, description: { label: "Описание", optional: true },
};

export async function list(req, res) {
  res.json(await listRecords("products", req.query));
}
export async function get(req, res) {
  res.json(await detail("products", objectId(req.params.id)));
}
export async function exists(req, res) {
  res.json({ exists: await recordExists(Product, objectId(req.params.id)) });
}
export async function create(req, res) {
  const product = await Product.create(normalizeBody(req.body, fields));
  res.status(201).json(await detail("products", product._id));
}
export async function update(req, res) {
  const id = objectId(req.params.id);
  const values = normalizeBody(req.body, fields);
  await transaction(async session => {
    const product = await requireRecord(Product, id, session);
    product.set(values);
    await product.save({ session });
  });
  res.json(await detail("products", id));
}
export async function remove(req, res) {
  const id = objectId(req.params.id);
  await transaction(async session => {
    const product = await requireRecord(Product, id, session);
    if (await Order.exists({ productId: id }).session(session)) throw httpError(409, "Нельзя удалить товар, на который есть заказы.");
    await product.deleteOne({ session });
  });
  res.status(204).end();
}
