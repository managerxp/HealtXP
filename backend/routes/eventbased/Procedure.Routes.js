import express from "express";
import {
  createProcedure,
  deleteProcedure,
  getAllProcedures,
  updateProcedure,
} from "../../controllers/eventBased/Procedure.controller.js";

const procedureRouter = express.Router();

procedureRouter.post("/", createProcedure);
procedureRouter.get("/", getAllProcedures);
procedureRouter.put("/:procedure_id", updateProcedure);
procedureRouter.delete("/:procedure_id", deleteProcedure);

export default procedureRouter;
