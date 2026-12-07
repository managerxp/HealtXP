import express from "express";
import {
  createDoctorShifts,
  getAllDoctorShifts,
  getDoctorSlotsById,
  getAvailableSlotsByDate,
  getDoctorShiftsById,
  reserveSlot,
  releaseSlot,
  getDoctorSlotsByIdToday
} from "../../controllers/doctorShift/DoctorShift.Controller.js";

const doctorShiftRouter = express.Router();

doctorShiftRouter.post("/create", createDoctorShifts);
doctorShiftRouter.get("/", getAllDoctorShifts);
doctorShiftRouter.get("/available-slots", getAvailableSlotsByDate);
doctorShiftRouter.get("/slots/:doctorId/today", getDoctorSlotsByIdToday);
doctorShiftRouter.get("/slots/:doctorId", getDoctorSlotsById);
// Layer 2 reservation routes — must be before /:doctor_id
doctorShiftRouter.put("/slots/:slotId/reserve", reserveSlot);
doctorShiftRouter.put("/slots/:slotId/release", releaseSlot);
//get doctor shift details by doctor id
doctorShiftRouter.get("/:doctor_id", getDoctorShiftsById);

export default doctorShiftRouter;
