import express from "express";
import {
  assignShifts,
  deleteSchedule,
  getAllShiftDetails,
  getAllShiftSchedules,
  getSchedulesById,
  getShiftDetailsById,
  updateSchedule,
  getSchedulesByIdRole,
  getAllShiftDetailsById,
  getShiftDetailsByEmployeeId,
  getAllWorkLocations,
  updateScheduleDetail
} from "../controllers/shifts.Controller.js";

const shiftsRouter = express.Router();

// Assign shifts
shiftsRouter.post('/assign', assignShifts);

// Get all shift details (schedule_details)
shiftsRouter.get('/details', getAllShiftDetails);

//get shift details by employee id
shiftsRouter.get('/details/employee/:id', getShiftDetailsByEmployeeId);

// Get doctor shift details by ID
shiftsRouter.get('/doctor-shift-details/:id', getShiftDetailsById);

// Get all shift schedules
shiftsRouter.get('/schedules-all', getAllShiftSchedules);

// Get shift schedule by ID
shiftsRouter.get('/schedules/:id', getSchedulesById);

// Get shift schedule by ID and role
shiftsRouter.get('/schedules/:id/role/:role', getSchedulesByIdRole);

// Get shift schedule details (roster) by schedule ID
shiftsRouter.get('/schedules/id/:id', getAllShiftDetailsById);

// Delete schedule (and its details)
shiftsRouter.delete('/delete-schedule/:id', deleteSchedule);

// Update schedule
shiftsRouter.put('/schedule/:id', updateSchedule);

//get all work_locations
shiftsRouter.get(`/work-locations`,getAllWorkLocations);

//update schedule details
shiftsRouter.put(`/schedule-details/:id`,updateScheduleDetail);

export default shiftsRouter;
