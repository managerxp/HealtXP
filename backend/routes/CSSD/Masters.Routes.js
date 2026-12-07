import express from "express";
import { authenticateToken } from "../../middleware/authMiddleware.js";
import {
    getInstruments,
    CreateInstrument,
    UpdateInstrument,
    getSterilizers,
    CreateSterilizer,
    UpdateSterilizer
} from "../../controllers/CSSD/Masters.Controller.js";

const CSSDMastersRouter = express.Router();
CSSDMastersRouter.use(authenticateToken);

CSSDMastersRouter.get('/instruments', getInstruments);
CSSDMastersRouter.post('/instruments', CreateInstrument);
CSSDMastersRouter.get('/sterilizers', getSterilizers);
CSSDMastersRouter.post('/sterilizers', CreateSterilizer);
CSSDMastersRouter.put('/instruments/:id', UpdateInstrument);
CSSDMastersRouter.put('/sterilizers/:id', UpdateSterilizer);

export default CSSDMastersRouter;
