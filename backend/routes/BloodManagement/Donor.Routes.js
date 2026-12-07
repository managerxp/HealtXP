import express from "express";
import {
  addScreeningResult,
  createDonor,
  deleteDonor,
  getAllDonors,
  getDonorsWithLatestScreening,
  getEligibleDonors,
} from "../../controllers/BloodManagement/Donor.Controller.js";

const donorRouter = express.Router();

//donor
donorRouter.post("/register", createDonor);
donorRouter.get("/get-donors", getAllDonors);
donorRouter.delete("/donor-and-screening/:id", deleteDonor);
donorRouter.get("/eligible", getEligibleDonors);

//donor screening
donorRouter.post("/screening", addScreeningResult);
donorRouter.get("/all-donors-screening-results", getDonorsWithLatestScreening);

export default donorRouter;
