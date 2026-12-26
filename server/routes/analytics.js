import { Router } from "express";
import { requireUser } from "../session.js";
import { list } from "../controllers/analytics.js";

export const analyticsRouter = Router();
analyticsRouter.get("/", requireUser, list);
