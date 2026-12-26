import "dotenv/config";
import mongoose from "mongoose";

export async function connectDatabase() {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27018/?replicaSet=rs0", {
    dbName: process.env.MONGO_DATABASE || "progress_lab10",
    serverSelectionTimeoutMS: 5000,
  });
}

export const disconnectDatabase = () => mongoose.disconnect();

export function transaction(action) {
  return mongoose.connection.transaction(action);
}
