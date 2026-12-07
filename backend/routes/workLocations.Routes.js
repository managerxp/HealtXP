import express from "express";
import {
  checkWorkLocationExists,
  createWorkLocation,
  getAllWorkLocations,
} from "../controllers/workLocations.Controller.js";

const workLocationRouter = express.Router();

workLocationRouter.get("/check", checkWorkLocationExists);

workLocationRouter.get("/", getAllWorkLocations);

workLocationRouter.post("/", createWorkLocation);

export default workLocationRouter;
