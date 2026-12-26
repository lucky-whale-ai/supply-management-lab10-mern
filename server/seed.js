import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
import { connectDatabase, disconnectDatabase, transaction } from "./database.js";
import { Product, Order, Shipment, User } from "./models.js";

async function load(name) {
  const text = await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8");
  return mongoose.mongo.BSON.EJSON.parse(text, { relaxed: true });
}

try {
  await connectDatabase();
  await Promise.all([Product, Order, Shipment, User].map(model => model.init()));
  if ((await Promise.all([Product.countDocuments(), Order.countDocuments(), Shipment.countDocuments()])).some(Boolean)) {
    console.log("База уже содержит учебные данные.");
  } else {
    await transaction(async session => {
      await Product.insertMany(await load("products"), { session });
      await Order.insertMany(await load("orders"), { session });
      await Shipment.insertMany(await load("shipments"), { session });
    });
    console.log("Добавлено 55 документов и 45 вложенных позиций.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
