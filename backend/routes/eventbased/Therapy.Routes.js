import experss from "express";
import {
  createTherapy,
  deleteTherapy,
  getAllTherapies,
  updateTherapy,
} from "../../controllers/eventBased/Therapy.Controller.js";

const therapyRouter = experss.Router();

therapyRouter.post("/", createTherapy);
therapyRouter.get("/", getAllTherapies);
therapyRouter.put("/:therapy_id", updateTherapy);
therapyRouter.delete("/:therapy_id", deleteTherapy);

export default therapyRouter;
