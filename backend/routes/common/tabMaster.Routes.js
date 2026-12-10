import express from "express";
import {
    createTab,
    updateTab,
    getActiveTabs,
    editTabStatus,
    getAllTabs,
    deleteTab,
    getSidebarSections,
    createSidebarSection,
    updateSidebarSection,
    deleteSidebarSection
} from "../../controllers/common/tabMaster.Controller.js";

const TabMasterRouter = express.Router();

// Category Master (sidebar_sections)
TabMasterRouter.get("/sidebar-sections", getSidebarSections);
TabMasterRouter.post("/sidebar-sections", createSidebarSection);
TabMasterRouter.put("/sidebar-sections/:section_id", updateSidebarSection);
TabMasterRouter.delete("/sidebar-sections/:section_id", deleteSidebarSection);

// Tab Master (tab_master)
TabMasterRouter.post("/", createTab);
TabMasterRouter.get("/", getAllTabs);
TabMasterRouter.get("/active", getActiveTabs);
TabMasterRouter.put("/:tab_id/status", editTabStatus);
TabMasterRouter.put("/:tab_id", updateTab);
TabMasterRouter.delete("/:tab_id", deleteTab);

export default TabMasterRouter;
