import express from "express";
import {
  getOtBookingLookups,
  checkOtAvailability,
  createOtBooking,
  getOtBookings,
  getOtBookingById,
  rescheduleOtBooking,
  transitionOtBookingStatus,
} from "../../controllers/SurgeryModule/otBooking.Controller.js";
import {
  authenticateToken,
  optionalAuthenticateToken,
} from "../../middleware/authMiddleware.js";
import {
  enforceHospitalIsolation,
  requireOtPermission,
} from "../../middleware/otRbac.middleware.js";

const requireStatusPermission = (req, res, next) => {
  const perm = req.body?.schedule_status === "Cancelled" ? "CANCEL_SURGERY" : "RESCHEDULE_SURGERY";
  return requireOtPermission(perm)(req, res, next);
};

const otBookingRouter = express.Router();

otBookingRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

otBookingRouter.get("/lookups", getOtBookingLookups);
otBookingRouter.post("/check-availability", checkOtAvailability);
otBookingRouter.get("/", getOtBookings);
otBookingRouter.get("/:scheduleId", getOtBookingById);
otBookingRouter.post("/", authenticateToken, requireOtPermission("CREATE_SURGERY_BOOKING"), createOtBooking);
otBookingRouter.put("/:scheduleId/reschedule", authenticateToken, requireOtPermission("RESCHEDULE_SURGERY"), rescheduleOtBooking);
otBookingRouter.patch("/:scheduleId/status", authenticateToken, requireStatusPermission, transitionOtBookingStatus);

export default otBookingRouter;
