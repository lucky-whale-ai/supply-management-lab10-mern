import "dotenv/config";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";

const address = "127.0.0.1:27018";
const database = path.resolve(process.env.MONGO_DATA_DIR || ".mongo");
const executable = process.env.MONGOD_PATH || "mongod";
await mkdir(database, { recursive: true });

const server = spawn(executable, [
  "--dbpath", database, "--logpath", path.join(database, "mongo.log"), "--logappend",
  "--bind_ip", "127.0.0.1", "--port", "27018", "--replSet", "rs0",
], { stdio: "ignore", windowsHide: true });

server.on("error", error => console.error(`Проверьте MONGOD_PATH. ${error.message}`));
server.on("exit", code => {
  if (code) console.error(`MongoDB завершилась с кодом ${code}. Журнал: ${path.join(database, "mongo.log")}`);
  process.exitCode = code || 0;
});

const client = new mongoose.mongo.MongoClient(`mongodb://${address}/?directConnection=true`, { serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const admin = client.db("admin");
  const status = await admin.command({ hello: 1 });
  if (!status.setName) await admin.command({ replSetInitiate: { _id: "rs0", members: [{ _id: 0, host: address }] } });
  console.log(`MongoDB для ЛР №10: ${address}. Оставьте это окно открытым.`);
} catch (error) {
  server.kill();
  throw error;
} finally {
  await client.close();
}
