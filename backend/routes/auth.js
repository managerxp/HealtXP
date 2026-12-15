import { login, verifyToken, forgotPassword, resetPassword } from "../controllers/authController.js";
import { sendOtp, verifyOtp, selectPatientProfile, hospitalName } from "../controllers/authController.js";
import { privacyInfo } from "../services/privacy.js";
import express from "express";
import passport from "../services/googleAuth.js";


const router = express.Router();

router.post("/login", login);
router.get("/verify", verifyToken);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.get("/hospital/:id", hospitalName);
router.get("/privacy-info", (req, res) => res.json({ success: true, ...privacyInfo() })); // public: notice version and complaints contact
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);
router.post("/select-profile", selectPatientProfile);
router.post("/switch-profile", selectPatientProfile);

router.get("/google", (req, res, next) => {
  const redirectUrl = req.query.redirect || "";
  const state = encodeURIComponent(JSON.stringify({ redirectUrl }));
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
    state,
  })(req, res, next);
});


router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${process.env.FRONTEND_URLS?.split(",")[0]}/login?error=oauth_failed`,
    session: false,
  }),
  async (req, res) => {
    const allowedUrls = process.env.FRONTEND_URLS
      ? process.env.FRONTEND_URLS.split(",").map((u) => u.trim())
      : ["http://localhost:5173"];

    try {
      const { token, user } = req.user;
      let frontendUrl = allowedUrls[0];
      if (req.query.state) {
        try {
          const state = JSON.parse(decodeURIComponent(req.query.state));
          // the token goes in this URL, so only ever send it to our own frontends
          const asked = new URL(state.redirectUrl).origin;
          if (allowedUrls.some((u) => new URL(u).origin === asked)) frontendUrl = asked;
        } catch {
        }
      }
      const redirectUrl = new URL("/auth/callback", frontendUrl);
      redirectUrl.searchParams.set("token", token);
      redirectUrl.searchParams.set(
        "user",
        JSON.stringify({
          id: user.id,
          email: user.email,
          role: user.role || "patient",
          firstName: user.firstName,
          lastName: user.lastName,
        })
      );
      res.redirect(redirectUrl.toString());
    } catch (error) {
      res.redirect(`${allowedUrls[0]}/login?error=callback_failed`);
    }
  }
);


export default router;


