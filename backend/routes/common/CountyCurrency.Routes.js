import express from "express";
import {
    getAllCountryCurrencies,
    getActiveCountryCurrencies,
    updateCountryCurrencyStatus
} from "../../controllers/common/CountryCurrency.Controller.js";

const CountryCurrencyRouter = express.Router();


CountryCurrencyRouter.get("/", getAllCountryCurrencies);
CountryCurrencyRouter.get("/active", getActiveCountryCurrencies);
CountryCurrencyRouter.put("/:country_id/status", updateCountryCurrencyStatus);

export default CountryCurrencyRouter;