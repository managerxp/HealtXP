import express from "express";
import {
    createTabAccess,
    editTabAccess,
    displayTabAccess,
    getTabAccessByEmployeeId,
    getTabAccessByRole,
    assignRoleTabAccess,
    removeRoleTabAccess,
    getAllRoleTabOverview,
    getTabAccessById,
    deleteTabAccess,
    removeEmployeeTabAccess,
    syncEmployeeTabAccess,
    syncRoleTabAccess
} from "../../controllers/common/tabAccess.Controller.js";

const tabAccessRouter = express.Router();

tabAccessRouter.post("/", createTabAccess);
tabAccessRouter.get("/", displayTabAccess);
tabAccessRouter.get("/roles-overview", getAllRoleTabOverview);
tabAccessRouter.get("/role/:role", getTabAccessByRole);
tabAccessRouter.post("/role", assignRoleTabAccess);
tabAccessRouter.put("/role/:role/sync", syncRoleTabAccess);
tabAccessRouter.delete("/role/:role/:tab_id", removeRoleTabAccess);
tabAccessRouter.put("/employee/:id/sync", syncEmployeeTabAccess);
tabAccessRouter.delete("/employee/:id/tab/:tab_id", removeEmployeeTabAccess);
tabAccessRouter.get("/employee/:id", getTabAccessByEmployeeId);
tabAccessRouter.get("/:id", getTabAccessById);
tabAccessRouter.put("/:id", editTabAccess);
tabAccessRouter.delete("/:id", deleteTabAccess);

export default tabAccessRouter;