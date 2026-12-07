import express from "express";
import {
    createRoom,
    deleteRoom,
    getAllRooms,
    getRoomsByFloorCodeAndRoomLocation,
    getRoomsByWardCode,
    updateRoom,
    getRoomsByFloorCode,
    getRoomsByBuildingAndFloor,
    getOperationTheaterRooms,
    getStoreRooms,
    getOperationDashboardRooms,
    getOperationRoomDetails,
    updateOtOperationalStatus
} from "../controllers/rooms.Controller.js";
import {
    authenticateToken,
    optionalAuthenticateToken
} from "../middleware/authMiddleware.js";

const roomsRouter = express.Router();

roomsRouter.post('/', optionalAuthenticateToken, createRoom);
roomsRouter.get('/operation-theater', optionalAuthenticateToken, getOperationTheaterRooms);
roomsRouter.get('/operation-dashboard', optionalAuthenticateToken, getOperationDashboardRooms);
roomsRouter.get('/operation-dashboard/:id', optionalAuthenticateToken, getOperationRoomDetails);
roomsRouter.patch('/operation-dashboard/:id/operational-status', authenticateToken, updateOtOperationalStatus);
roomsRouter.get('/store-rooms', getStoreRooms);
roomsRouter.get('/ward/:ward_code', getRoomsByWardCode);
roomsRouter.put('/:id', optionalAuthenticateToken, updateRoom);
roomsRouter.delete('/:id', optionalAuthenticateToken, deleteRoom);
roomsRouter.get('/rooms-all', getAllRooms);
roomsRouter.get("/by-floor-code/:floor_code", getRoomsByFloorCodeAndRoomLocation);
roomsRouter.get("/by-building-floor", getRoomsByBuildingAndFloor);
roomsRouter.get("/floor/:floor_code", getRoomsByFloorCode);

export default roomsRouter;
