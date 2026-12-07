import express from "express";
import {
  createMedicine,
  getAllMedicines,
  getMedicineById,
  updateMedicine,
  deleteMedicine,
  toggleMedicineStatus,
  getMedicineCategories,
  getInvoiceFile,
  upload,
} from "../controllers/addMedicine.Controller.js";

const addMedicineRouter = express.Router();

// Medicine routes
addMedicineRouter.post("/create", upload.single("invoice_upload"), createMedicine);
addMedicineRouter.get("/", getAllMedicines);
addMedicineRouter.get("/categories", getMedicineCategories);
addMedicineRouter.get("/:id", getMedicineById);
addMedicineRouter.put("/:id", upload.single("invoice_upload"), updateMedicine);
addMedicineRouter.delete("/:id", deleteMedicine);
addMedicineRouter.patch("/:id/toggle-status", toggleMedicineStatus);
addMedicineRouter.get("/:id/invoice", getInvoiceFile);

export default addMedicineRouter;