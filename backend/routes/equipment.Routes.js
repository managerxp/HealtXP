import express from "express";
import multer from "multer";
import path from "path";
import {
  getAllEquipment,
  getEquipmentById,
  addEquipment,
  updateEquipment,
  deleteEquipment,
  getEquipmentNamesByCategory,
  getEquipmentsByequipmentId,
  bulkUploadEquipment,
} from "../controllers/equipmentController.js";

const router = express.Router();
//import multer from "multer";
const storage = multer.memoryStorage(); // ✅ store in memory, not disk
const upload = multer({ storage });


// ✅ Routes
router.get("/", getAllEquipment);
router.get("/:id", getEquipmentById);
router.get("/category/equipments/:category_id", getEquipmentsByequipmentId);
router.get("/category/:category_id", getEquipmentNamesByCategory);

router.post("/", addEquipment);
router.put("/:id", updateEquipment);
router.delete("/:id", deleteEquipment);

// ✅ Bulk upload route — include multer middleware here
router.post("/bulk-upload", upload.single("file"), bulkUploadEquipment);

export default router;
