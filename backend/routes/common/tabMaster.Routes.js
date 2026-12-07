import express from "express";
import {
    createTab,
    getActiveTabs,
    editTabStatus,
    getAllTabs,
    deleteTab,
    getSidebarSections
} from "../../controllers/common/tabMaster.Controller.js";

const TabMasterRouter = express.Router();

TabMasterRouter.post("/", createTab);
TabMasterRouter.get("/sidebar-sections", getSidebarSections);
TabMasterRouter.put("/:tab_id/status", editTabStatus);
TabMasterRouter.get("/", getAllTabs);
TabMasterRouter.get("/active", getActiveTabs);
TabMasterRouter.delete("/:tab_id", deleteTab);
export default TabMasterRouter;
