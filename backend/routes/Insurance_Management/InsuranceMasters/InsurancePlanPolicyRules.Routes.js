import express from "express";
import {
    createPolicyRule,
    getAllPolicyRules,
    getPolicyRuleById,
    updatePolicyRule,
    deletePolicyRule
} from "../../../controllers/Insurance_Management/InsuranceMasters/InsurancePlanPolicyRules.Controller.js";

const InsurancePolicyRuleRouter = express.Router();

InsurancePolicyRuleRouter.post("/", createPolicyRule);
InsurancePolicyRuleRouter.get("/", getAllPolicyRules);
InsurancePolicyRuleRouter.get("/:id", getPolicyRuleById);
InsurancePolicyRuleRouter.put("/:id", updatePolicyRule);
InsurancePolicyRuleRouter.delete("/:id", deletePolicyRule);


export default InsurancePolicyRuleRouter;