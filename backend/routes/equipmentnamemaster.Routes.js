import express from "express";
import {
  getAllEquipmentNames,
  getEquipmentNameById,
  addEquipmentName,
  updateEquipmentName,
  deleteEquipmentName,  
} from "../controllers/equipmentnamemasterController.js";   

const equipmentNameRouter = express.Router();    

equipmentNameRouter.get("/", getAllEquipmentNames);    
equipmentNameRouter.get("/:id", getEquipmentNameById);    
equipmentNameRouter.post("/", addEquipmentName);    
equipmentNameRouter.put("/:id", updateEquipmentName);    
equipmentNameRouter.delete("/:id", deleteEquipmentName);    



export default equipmentNameRouter;