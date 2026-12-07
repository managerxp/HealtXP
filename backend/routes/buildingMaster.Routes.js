import express from "express";
import { addBuilding, deleteBuilding, getAllBuildings, getBuildingById, getTotalCounts, updateBuilding } from "../controllers/buildingMaster.Controller.js";


const buidlingMasterRouter = express.Router();

//add building
buidlingMasterRouter.post("/add-building", addBuilding);

//get total no of buildings, wards, rooms for Housekeeping Masterpage
buidlingMasterRouter.get("/total", getTotalCounts);

//get all buildings
buidlingMasterRouter.get('/', getAllBuildings);

//delete building
buidlingMasterRouter.delete('/:id', deleteBuilding);

//get building by id
buidlingMasterRouter.get('/:id', getBuildingById);

//update building
buidlingMasterRouter.put("/:id", updateBuilding);


export default buidlingMasterRouter;