import axios from "axios";

export const api = axios.create({ baseURL: "/api", timeout: 10000 });

export const errorMessage = (error) => error?.response?.data?.error || "Не удалось выполнить запрос. Проверьте соединение и повторите попытку.";
