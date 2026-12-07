import express from "express";
import { createFloor, deleteFloor, getAllFloors, getFloorsByBuildingId, updateFloor } from "../controllers/floorMaster.Controller.js";

const floorMasterRouter = express.Router();

//create floor
floorMasterRouter.post('/', createFloor);

// Get all floors for a specific building
floorMasterRouter.get('/floors/:id', getFloorsByBuildingId);

//delete floor
floorMasterRouter.delete('/delete/:id', deleteFloor);

//update floor
floorMasterRouter.put('/:id', updateFloor);

floorMasterRouter.get('/all', getAllFloors);


export default floorMasterRouter;