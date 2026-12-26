import mongoose from "mongoose";

export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = error.message;
  if (error.code === 11000) {
    status = 409;
    message = "Такая запись уже существует.";
  } else if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    status = 400;
  } else if (error.type === "entity.parse.failed") {
    status = 400;
    message = "В теле запроса некорректный JSON.";
  } else if (error.type === "entity.too.large") {
    status = 413;
    message = "Размер запроса превышает 32 КБ.";
  } else if (!error.status) {
    message = "Не удалось выполнить запрос к MongoDB.";
  }
  if (status >= 500) console.error(error.name, error.message);
  res.status(status).json({ error: message });
}
