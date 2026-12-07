import express from 'express';
import { addDoctorAvailability, deleteDoctorAvailabilityByAvilabilityId, getDoctorAvailabilities, updateDoctorAvailability } from '../controllers/doctorAvailability.Controller.js';
import { addDoctorAvailabilityValidations, editDoctorAvailabilityValidations } from '../validations/validator.js';
import { handleValidation } from '../middleware/validate.js';

const doctorAvailabilityRouter = express.Router();

//add doctor_availability
doctorAvailabilityRouter.post("/", addDoctorAvailabilityValidations, handleValidation, addDoctorAvailability);

//get all doctor_availabilities
doctorAvailabilityRouter.get("/", getDoctorAvailabilities);

//delete doctor_availability by availability_id
doctorAvailabilityRouter.delete("/:availability_id", deleteDoctorAvailabilityByAvilabilityId);

//update doctor_availability by availability_id
doctorAvailabilityRouter.put("/:availability_id", editDoctorAvailabilityValidations, handleValidation, updateDoctorAvailability);



export default doctorAvailabilityRouter;