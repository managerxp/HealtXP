// routes/rates.routes.js
import express from "express";
import {
  listRates,
  getRate,
  createRate,
  updateRate,
  deleteRate,
  toggleRateStatus,
  getAllRates
} from "../../controllers/itemsMaster/rates.Controller.js";
import { authenticateToken } from "../../middleware/authMiddleware.js";

const ratesRouter = express.Router();
ratesRouter.use(authenticateToken);

// list & filters
ratesRouter.get("/", listRates);

// get all without pagination
ratesRouter.get("/all", getAllRates);

// get single
ratesRouter.get("/:id", getRate);

// create
ratesRouter.post("/", createRate);

// update (partial)
ratesRouter.put("/:id", updateRate);

// toggle status
ratesRouter.put("/:id/toggle-status", toggleRateStatus);

// delete
ratesRouter.delete("/:id", deleteRate);

export default ratesRouter;
