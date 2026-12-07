import express from "express";
import {
  createBed,
  createMultipleBeds,
  deleteBed,
  getAllBeds,
  getBedsByRoomCode,
  getBedsHierarchy,
  updateBed,
  getBedsByWardCode,
  getAllBedsFromAssets,
  getAssetIdsOfBeds,
} from "../controllers/bedsMaster.Controller.js";

const bedsRouter = express.Router();

bedsRouter.post("/", createBed);

bedsRouter.get("/", getAllBeds);

bedsRouter.get("/room/:roomCode", getBedsByRoomCode);

bedsRouter.get("/ward/:wardCode", getBedsByWardCode);

bedsRouter.put("/:id", updateBed);

bedsRouter.delete("/:id", deleteBed);

bedsRouter.post("/multiple", createMultipleBeds);

bedsRouter.get("/hierarchy", getBedsHierarchy);

//get all the beds from asset master
bedsRouter.get("/all", getAllBedsFromAssets);

//get asset_id's of bed based on Number of Beds user want to add
bedsRouter.get("/beds_asset_id", getAssetIdsOfBeds);

export default bedsRouter;
