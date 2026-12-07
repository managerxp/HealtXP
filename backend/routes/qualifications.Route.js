import express from "express";
import {
  createQualification,
  deleteQualification,
  getAllQualifications,
  updateQualification,
} from "../controllers/qualifications.Controller.js";

const qualificationsRouter = express.Router();

qualificationsRouter.post("/", createQualification);
qualificationsRouter.get("/", getAllQualifications);
qualificationsRouter.put("/:id", updateQualification);
qualificationsRouter.delete("/:id", deleteQualification);

export default qualificationsRouter;
