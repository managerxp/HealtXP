import express from "express";
import {
  addBloodCollection,
  addCrossmatchTestResults,
  createBloodRequest,
  getBloodComponentsFromInventory,
  getBloodDonationStats,
  getBloodInventory,
  getBloodRequests,
  getCollectedBloodDetails,
  getDonorsWithCollectionDetails,
  getInventoryStats,
  getMatchingComponents,
  storeComponentsToInventory,
  updateBloodCollection,
  updateStatusAndIssue,
} from "../../controllers/BloodManagement/BloodCollection.Controller.js";

const bloodCollectionRouter = express.Router();

bloodCollectionRouter.post("/collection-form-details", addBloodCollection);

//get Donors With Collection Details
bloodCollectionRouter.get(
  "/donor-with-collection-details",
  getDonorsWithCollectionDetails
);

//update blood collection
bloodCollectionRouter.put("/blood-collection/:id", updateBloodCollection);

//get donor and collected blood details(limited)
bloodCollectionRouter.get(
  "/donor-collection-details",
  getCollectedBloodDetails
);

//save components to inventory
bloodCollectionRouter.post(
  "/store-component-inventory",
  storeComponentsToInventory
);

//raise blood request
bloodCollectionRouter.post("/request", createBloodRequest);

//get all blood requests
bloodCollectionRouter.get("/blood-requests", getBloodRequests);

//add test results and set blood request status
bloodCollectionRouter.put(
  "/test-results/:request_id",
  addCrossmatchTestResults
);

// get all the components from inventory
bloodCollectionRouter.get(
  "/components-inventory",
  getBloodComponentsFromInventory
);

//get blood_requestd components from blood_inventory
bloodCollectionRouter.get("/matching-components", getMatchingComponents);

//update blood request Status
bloodCollectionRouter.put(
  "/blood-requests/update-status",
  updateStatusAndIssue
);

//get components stats from inventory
// Get Blood Inventory Count by Component Type
bloodCollectionRouter.get("/inventory-stats", getInventoryStats);

//get blood donation stats
bloodCollectionRouter.get("/donation-stats", getBloodDonationStats);

// Get Full Blood Inventory with Blood Group (for expiry tracking etc.)
bloodCollectionRouter.get("/inventory-expiry", getBloodInventory);

export default bloodCollectionRouter;
