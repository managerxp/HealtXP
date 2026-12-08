import React, { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Alert, AlertIcon, Text, useToast } from "@chakra-ui/react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import healthxpLogo from "../assets/healthxp.png";
import "./Login.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

const initialHospitalForm = {
  // Stage 1: Hospital details
  hospital_name: "",
  country_id: "",
  contact_number: "",
  address_line1: "",
  city: "",
  state: "",
  postal_code: "",
  logo: null,
  // Stage 2: Hospital login credentials
  admin_first_name: "",
  admin_last_name: "",
  admin_designation: "Hospital Administrator",
  admin_phone_number: "",
  email: "",
  password: "",
  confirm_password: "",
};

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Sliding mode & stage-wise hospital onboarding
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [registerStep, setRegisterStep] = useState(1);
  const [regForm, setRegForm] = useState(initialHospitalForm);
  const [regError, setRegError] = useState("");
  const [registering, setRegistering] = useState(false);
  const [countries, setCountries] = useState([]);
  const [loadingCountries, setLoadingCountries] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [registeredInfo, setRegisteredInfo] = useState(null);
  const [autoSigningIn, setAutoSigningIn] = useState(false);

  const { login, isAuthenticated, user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    setEmail("");
    setPassword("");
  }, []);

  // Load countries when opening hospital signup
  useEffect(() => {
    if (!isRegisterMode || countries.length > 0) return;
    let cancelled = false;
    const loadCountries = async () => {
      try {
        setLoadingCountries(true);
        const res = await fetch(`${API_BASE}/country-currencies`);
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data) ? data : data?.data || [];
        const active = list.filter((c) => c.is_active !== false);
        const finalList = active.length > 0 ? active : list;
        if (!cancelled && finalList.length > 0) {
          setCountries(finalList);
          setRegForm((prev) => {
            if (prev.country_id) return prev;
            const india = finalList.find(
              (c) =>
                c.country_code?.toUpperCase() === "IN" ||
                c.country_name?.toLowerCase() === "india"
            );
            return {
              ...prev,
              country_id: String((india || finalList[0]).country_id),
            };
          });
        }
      } catch (err) {
        console.error("Failed to fetch countries:", err);
      } finally {
        if (!cancelled) setLoadingCountries(false);
      }
    };
    loadCountries();
    return () => {
      cancelled = true;
    };
  }, [isRegisterMode, countries.length]);

  const selectedCountry = useMemo(
    () =>
      countries.find((c) => String(c.country_id) === String(regForm.country_id)) ||
      null,
    [countries, regForm.country_id]
  );

  const isSuperAdmin = user?.role?.toLowerCase() === "super admin";

  if (isAuthenticated) {
    return (
      <Navigate to={isSuperAdmin ? "/admin-dashboard" : "/dashboard"} replace />
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const result = await login(email, password);
      if (result.success) {
        toast({
          title: "Login Successful",
          description: "Welcome to HealthXP Workspace",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        setError(result.error);
      }
    } catch (err) {
      console.error("Login error:", err);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const openHospitalSignup = () => {
    setError("");
    setRegError("");
    setRegisteredInfo(null);
    setRegisterStep(1);
    setIsRegisterMode(true);
  };

  const backToLogin = (prefillEmail) => {
    setRegError("");
    if (prefillEmail) {
      setEmail(prefillEmail);
      setPassword("");
    }
    setIsRegisterMode(false);
  };

  const updateRegField = (field, value) => {
    setRegError("");
    setRegForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      updateRegField("logo", null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setRegError("Hospital logo must be smaller than 5 MB.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setRegError("Please choose a valid image file for the hospital logo.");
      return;
    }
    updateRegField("logo", file);
  };

  const handleNextStage = (e) => {
    e.preventDefault();
    if (!regForm.hospital_name.trim()) {
      setRegError("Hospital name is required.");
      return;
    }
    if (!regForm.country_id) {
      setRegError("Please select a country and currency.");
      return;
    }
    if (!regForm.contact_number.trim()) {
      setRegError("Hospital contact number is required.");
      return;
    }
    if (!regForm.address_line1.trim() || !regForm.city.trim() || !regForm.state.trim()) {
      setRegError("Address line, city, and state are required.");
      return;
    }
    setRegError("");
    setRegisterStep(2);
  };

  const handleHospitalRegister = async (e) => {
    e.preventDefault();
    setRegError("");

    if (!regForm.admin_first_name.trim() || !regForm.admin_last_name.trim()) {
      setRegError("Administrator first and last name are required.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(regForm.email.trim())) {
      setRegError("Please enter a valid login email address.");
      return;
    }
    if (!regForm.password || regForm.password.length < 6) {
      setRegError("Password must be at least 6 characters.");
      return;
    }
    if (regForm.password !== regForm.confirm_password) {
      setRegError("Password and Confirm Password do not match.");
      return;
    }

    try {
      setRegistering(true);
      const formData = new FormData();
      formData.append("country_id", regForm.country_id);
      formData.append("hospital_name", regForm.hospital_name.trim());
      formData.append(
        "address",
        JSON.stringify({
          address_line1: regForm.address_line1.trim(),
          city: regForm.city.trim(),
          state: regForm.state.trim(),
          postal_code: regForm.postal_code.trim() || null,
          country: selectedCountry?.country_name || null,
        })
      );
      formData.append("contact_number", regForm.contact_number.trim());
      formData.append("email", regForm.email.trim());
      formData.append("password", regForm.password);
      formData.append("admin_first_name", regForm.admin_first_name.trim());
      formData.append("admin_last_name", regForm.admin_last_name.trim());
      formData.append(
        "admin_designation",
        regForm.admin_designation.trim() || "Hospital Administrator"
      );
      formData.append(
        "admin_phone_number",
        regForm.admin_phone_number.trim() || regForm.contact_number.trim()
      );
      if (regForm.logo) {
        formData.append("logo", regForm.logo);
      }

      const res = await fetch(`${API_BASE}/hospital-info`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || "Failed to register hospital");
      }

      setRegisteredInfo({
        hospital_id: data.data?.hospital?.id,
        hospital_name: data.data?.hospital?.name || regForm.hospital_name.trim(),
        email: regForm.email.trim(),
        password: regForm.password,
        admin_name:
          data.data?.admin?.name ||
          `${regForm.admin_first_name.trim()} ${regForm.admin_last_name.trim()}`,
      });

      toast({
        title: "Hospital Registered",
        description: `${regForm.hospital_name.trim()} is ready. You can now log in and start working.`,
        status: "success",
        duration: 5000,
        isClosable: true,
      });
    } catch (err) {
      setRegError(err.message || "Could not complete hospital registration.");
    } finally {
      setRegistering(false);
    }
  };

  const handleLaunchAfterSignup = async () => {
    if (!registeredInfo) return;
    try {
      setAutoSigningIn(true);
      const result = await login(registeredInfo.email, registeredInfo.password);
      if (!result.success) {
        toast({
          title: "Auto sign-in failed",
          description: result.error || "Please sign in with your registered credentials.",
          status: "warning",
          duration: 4000,
          isClosable: true,
        });
        backToLogin(registeredInfo.email);
      }
    } finally {
      setAutoSigningIn(false);
    }
  };

  return (
    <div className="hxp-auth-shell">
      <div className="hxp-auth-card">
        <div className="hxp-auth-stage">
          {/* LEFT HALF: Stage-Wise Hospital Registration Form (revealed when black tile glides right) */}
          <section
            className={`hxp-auth-panel hxp-auth-panel--signup ${
              isRegisterMode ? "is-visible" : "is-hidden"
            }`}
            aria-hidden={!isRegisterMode}
          >
            <div style={{ maxWidth: "430px", width: "100%", margin: "0 auto" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  marginBottom: "10px",
                }}
              >
                <button
                  type="button"
                  onClick={() => backToLogin(registeredInfo?.email)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    border: "1px solid #E5E5E5",
                    background: "#FFFFFF",
                    color: "#161616",
                    borderRadius: "999px",
                    padding: "4px 10px",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <ArrowLeft size={12} />
                  Back to Sign In
                </button>

                {!registeredInfo && (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "3px",
                      borderRadius: "999px",
                      background: "#F4F4F6",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setRegError("");
                        setRegisterStep(1);
                      }}
                      style={{
                        border: 0,
                        borderRadius: "999px",
                        padding: "4px 10px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                        background: registerStep === 1 ? "#111111" : "transparent",
                        color: registerStep === 1 ? "#FFFFFF" : "#6F6F7B",
                      }}
                    >
                      1. Hospital
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (registerStep === 2) return;
                        handleNextStage({ preventDefault: () => {} });
                      }}
                      style={{
                        border: 0,
                        borderRadius: "999px",
                        padding: "4px 10px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                        background: registerStep === 2 ? "#111111" : "transparent",
                        color: registerStep === 2 ? "#FFFFFF" : "#6F6F7B",
                      }}
                    >
                      2. Credentials
                    </button>
                  </div>
                )}
              </div>

              {registeredInfo ? (
                <div style={{ padding: "12px 0" }}>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "6px 12px",
                      borderRadius: "999px",
                      background: "#EAF9E7",
                      color: "#166534",
                      fontSize: "12px",
                      fontWeight: 700,
                      marginBottom: "14px",
                    }}
                  >
                    <CheckCircle2 size={15} />
                    Registration Confirmed
                  </div>

                  <h2
                    style={{
                      margin: "0 0 6px",
                      fontSize: "24px",
                      fontWeight: 700,
                      letterSpacing: "-0.03em",
                      color: "#161616",
                    }}
                  >
                    {registeredInfo.hospital_name} is ready
                  </h2>
                  <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#6F6F7B" }}>
                    Your hospital workspace and administrator account have been created. Sign in now to manage patients, OPD, IPD, lab, pharmacy, and billing.
                  </p>

                  <div
                    style={{
                      background: "#F7F7FA",
                      border: "1px solid #EFEFEF",
                      borderRadius: "18px",
                      padding: "16px",
                      display: "grid",
                      gap: "10px",
                      marginBottom: "20px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                      <span style={{ color: "#969696" }}>Hospital ID</span>
                      <span style={{ fontWeight: 700, color: "#161616" }}>
                        #{registeredInfo.hospital_id || "Assigned"}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                      <span style={{ color: "#969696" }}>Administrator</span>
                      <span style={{ fontWeight: 600, color: "#161616" }}>
                        {registeredInfo.admin_name}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                      <span style={{ color: "#969696" }}>Login Email</span>
                      <span style={{ fontWeight: 600, color: "#161616" }}>
                        {registeredInfo.email}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "10px" }}>
                    <button
                      type="button"
                      disabled={autoSigningIn}
                      onClick={handleLaunchAfterSignup}
                      className="hxp-pill-btn"
                      style={{ width: "100%", height: "44px" }}
                    >
                      <span>
                        {autoSigningIn
                          ? "Launching Workspace..."
                          : "Sign In & Launch Workspace"}
                      </span>
                      {!autoSigningIn && <ArrowRight size={15} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => backToLogin(registeredInfo.email)}
                      className="hxp-pill-btn is-secondary"
                      style={{ width: "100%", height: "42px" }}
                    >
                      Go to Sign In Form
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h2
                    style={{
                      margin: "0 0 2px",
                      fontSize: "20px",
                      fontWeight: 700,
                      letterSpacing: "-0.03em",
                      color: "#161616",
                    }}
                  >
                    {registerStep === 1
                      ? "Register your hospital"
                      : "Hospital login credentials"}
                  </h2>
                  <p style={{ margin: "0 0 11px", fontSize: "12px", color: "#969696" }}>
                    {registerStep === 1
                      ? "Step 1 of 2: Hospital profile, address, and currency."
                      : "Step 2 of 2: Primary administrator login account."}
                  </p>

                  {regError && (
                    <Alert
                      status="error"
                      borderRadius="10px"
                      py="6px"
                      px="10px"
                      mb="10px"
                      bg="#FEF2F2"
                      border="1px solid #FECACA"
                    >
                      <AlertIcon color="#DC2626" boxSize={3.5} />
                      <Text fontSize="11.5px" color="#DC2626" fontWeight="500">
                        {regError}
                      </Text>
                    </Alert>
                  )}

                  {registerStep === 1 ? (
                    <form onSubmit={handleNextStage} style={{ display: "grid", gap: "9px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: "9px" }}>
                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-hosp-name">
                            Hospital Name *
                          </label>
                          <input
                            id="reg-hosp-name"
                            className="hxp-auth-input"
                            placeholder="e.g., Sunrise Hospital"
                            value={regForm.hospital_name}
                            onChange={(e) => updateRegField("hospital_name", e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-phone">
                            Contact Number *
                          </label>
                          <input
                            id="reg-phone"
                            type="tel"
                            className="hxp-auth-input"
                            placeholder="+91 9876543210"
                            value={regForm.contact_number}
                            onChange={(e) => updateRegField("contact_number", e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "9px" }}>
                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-country">
                            Country &amp; Currency *
                          </label>
                          <select
                            id="reg-country"
                            className="hxp-auth-input"
                            value={regForm.country_id}
                            onChange={(e) => updateRegField("country_id", e.target.value)}
                            disabled={loadingCountries}
                            required
                          >
                            <option value="">
                              {loadingCountries ? "Loading..." : "Select country"}
                            </option>
                            {countries.map((c) => (
                              <option key={c.country_id} value={String(c.country_id)}>
                                {c.country_name} ({c.currency_code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-logo">
                            Hospital Logo (Optional)
                          </label>
                          <label
                            htmlFor="reg-logo"
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "7px",
                              height: "36px",
                              padding: "0 11px",
                              borderRadius: "11px",
                              border: "1px dashed #D4D4DC",
                              background: "#FAFAFC",
                              fontSize: "12px",
                              color: regForm.logo ? "#166534" : "#6F6F7B",
                              fontWeight: 600,
                              cursor: "pointer",
                              overflow: "hidden",
                              whiteSpace: "nowrap",
                              textOverflow: "ellipsis",
                            }}
                          >
                            <ImagePlus size={14} />
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                              {regForm.logo ? regForm.logo.name : "Upload image"}
                            </span>
                            <input
                              id="reg-logo"
                              type="file"
                              accept="image/*"
                              onChange={handleLogoChange}
                              style={{ display: "none" }}
                            />
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="hxp-auth-label" htmlFor="reg-address">
                          Street Address *
                        </label>
                        <input
                          id="reg-address"
                          className="hxp-auth-input"
                          placeholder="Building, Road, Area"
                          value={regForm.address_line1}
                          onChange={(e) => updateRegField("address_line1", e.target.value)}
                          required
                        />
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 0.85fr", gap: "9px" }}>
                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-city">
                            City *
                          </label>
                          <input
                            id="reg-city"
                            className="hxp-auth-input"
                            placeholder="City"
                            value={regForm.city}
                            onChange={(e) => updateRegField("city", e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-state">
                            State *
                          </label>
                          <input
                            id="reg-state"
                            className="hxp-auth-input"
                            placeholder="State"
                            value={regForm.state}
                            onChange={(e) => updateRegField("state", e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-postal">
                            Postal Code
                          </label>
                          <input
                            id="reg-postal"
                            className="hxp-auth-input"
                            placeholder="PIN / ZIP"
                            value={regForm.postal_code}
                            onChange={(e) => updateRegField("postal_code", e.target.value)}
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="hxp-pill-btn"
                        style={{ width: "100%", minHeight: "40px", height: "40px", marginTop: "4px" }}
                      >
                        <span>Continue to Login Credentials</span>
                        <ArrowRight size={15} />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleHospitalRegister} style={{ display: "grid", gap: "9px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                          padding: "6px 11px",
                          borderRadius: "10px",
                          background: "#F5F7FA",
                          border: "1px solid #EFEFEF",
                          fontSize: "11.5px",
                        }}
                      >
                        <span style={{ fontWeight: 600, color: "#161616", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {regForm.hospital_name}
                        </span>
                        <span style={{ color: "#6F6F7B", flexShrink: 0 }}>
                          {regForm.city}, {selectedCountry?.currency_code || ""}
                        </span>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "9px" }}>
                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-admin-first">
                            Admin First Name *
                          </label>
                          <input
                            id="reg-admin-first"
                            className="hxp-auth-input"
                            placeholder="First name"
                            value={regForm.admin_first_name}
                            onChange={(e) => updateRegField("admin_first_name", e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-admin-last">
                            Admin Last Name *
                          </label>
                          <input
                            id="reg-admin-last"
                            className="hxp-auth-input"
                            placeholder="Last name"
                            value={regForm.admin_last_name}
                            onChange={(e) => updateRegField("admin_last_name", e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="hxp-auth-label" htmlFor="reg-admin-email">
                          Login Email Address *
                        </label>
                        <input
                          id="reg-admin-email"
                          type="email"
                          className="hxp-auth-input"
                          placeholder="admin@yourhospital.com"
                          value={regForm.email}
                          onChange={(e) => updateRegField("email", e.target.value)}
                          required
                        />
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "9px" }}>
                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-admin-desig">
                            Designation
                          </label>
                          <input
                            id="reg-admin-desig"
                            className="hxp-auth-input"
                            placeholder="Hospital Administrator"
                            value={regForm.admin_designation}
                            onChange={(e) => updateRegField("admin_designation", e.target.value)}
                          />
                        </div>

                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-admin-phone">
                            Admin Phone (Optional)
                          </label>
                          <input
                            id="reg-admin-phone"
                            type="tel"
                            className="hxp-auth-input"
                            placeholder={regForm.contact_number || "+91 9876543210"}
                            value={regForm.admin_phone_number}
                            onChange={(e) => updateRegField("admin_phone_number", e.target.value)}
                          />
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "9px" }}>
                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-pass">
                            Password *
                          </label>
                          <div style={{ position: "relative" }}>
                            <input
                              id="reg-pass"
                              type={showRegPassword ? "text" : "password"}
                              className="hxp-auth-input"
                              style={{ paddingRight: "32px" }}
                              placeholder="Min 6 characters"
                              value={regForm.password}
                              onChange={(e) => updateRegField("password", e.target.value)}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegPassword((s) => !s)}
                              aria-label={showRegPassword ? "Hide password" : "Show password"}
                              style={{
                                position: "absolute",
                                right: "9px",
                                top: "50%",
                                transform: "translateY(-50%)",
                                border: 0,
                                background: "transparent",
                                color: "#969696",
                                cursor: "pointer",
                                display: "grid",
                                placeItems: "center",
                              }}
                            >
                              {showRegPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="hxp-auth-label" htmlFor="reg-confirm-pass">
                            Confirm Password *
                          </label>
                          <input
                            id="reg-confirm-pass"
                            type={showRegPassword ? "text" : "password"}
                            className="hxp-auth-input"
                            placeholder="Re-enter password"
                            value={regForm.confirm_password}
                            onChange={(e) => updateRegField("confirm_password", e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: "9px", marginTop: "4px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setRegError("");
                            setRegisterStep(1);
                          }}
                          className="hxp-pill-btn is-secondary"
                          style={{ minHeight: "40px", height: "40px", padding: "0 16px" }}
                        >
                          <ArrowLeft size={14} />
                          <span>Back</span>
                        </button>
                        <button
                          type="submit"
                          disabled={registering}
                          className="hxp-pill-btn"
                          style={{ flex: 1, minHeight: "40px", height: "40px" }}
                        >
                          <span>
                            {registering ? "Registering..." : "Complete Registration"}
                          </span>
                          {!registering && <CheckCircle2 size={15} />}
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </section>

          {/* RIGHT HALF: Standard Sign-In Form (visible when black tile is on the left) */}
          <section
            className={`hxp-auth-panel hxp-auth-panel--signin ${
              !isRegisterMode ? "is-visible" : "is-hidden"
            }`}
            aria-hidden={isRegisterMode}
          >
            <div style={{ maxWidth: "380px", width: "100%", margin: "0 auto" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "6px 12px",
                  borderRadius: "999px",
                  background: "#F0EEFE",
                  color: "#4A3FD1",
                  fontSize: "12px",
                  fontWeight: 600,
                  marginBottom: "18px",
                }}
              >
                <ShieldCheck size={15} />
                Hospital Staff Portal
              </div>

              <h2
                style={{
                  margin: "0 0 6px",
                  fontSize: "26px",
                  fontWeight: 700,
                  letterSpacing: "-0.03em",
                  color: "#161616",
                }}
              >
                Welcome back
              </h2>
              <p style={{ margin: "0 0 24px", fontSize: "13.5px", color: "#969696" }}>
                Sign in with your HealthXP staff credentials to continue.
              </p>

              {error && (
                <Alert
                  status="error"
                  borderRadius="14px"
                  py="10px"
                  px="14px"
                  mb="18px"
                  bg="#FEF2F2"
                  border="1px solid #FECACA"
                >
                  <AlertIcon color="#DC2626" boxSize={4} />
                  <Text fontSize="12.5px" color="#DC2626" fontWeight="500">
                    {error}
                  </Text>
                </Alert>
              )}

              <form onSubmit={handleSubmit} style={{ display: "grid", gap: "18px" }}>
                <div>
                  <label
                    htmlFor="login-email"
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#4B4B55",
                      marginBottom: "6px",
                    }}
                  >
                    Email Address
                  </label>
                  <div className="hxp-search-box" style={{ height: "44px" }}>
                    <Mail size={16} color="#969696" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      placeholder="doctor@hospital.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#4B4B55",
                      marginBottom: "6px",
                    }}
                  >
                    Password
                  </label>
                  <div className="hxp-search-box" style={{ height: "44px" }}>
                    <Lock size={16} color="#969696" />
                    <input
                      id="login-password"
                      type="password"
                      required
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="hxp-pill-btn"
                  style={{ width: "100%", height: "44px", marginTop: "2px" }}
                >
                  <span>{isLoading ? "Signing in..." : "Sign in to workspace"}</span>
                  {!isLoading && <ArrowRight size={16} />}
                </button>
              </form>

              {/* Sign Up a New Hospital button directly below Login */}
              <div style={{ marginTop: "10px" }}>
                <button
                  type="button"
                  onClick={openHospitalSignup}
                  className="hxp-pill-btn is-secondary"
                  style={{ width: "100%", minHeight: "42px", height: "42px" }}
                >
                  <Building2 size={15} />
                  <span>Sign Up a New Hospital</span>
                </button>
              </div>

              <p style={{ margin: "14px 0 0", fontSize: "12px", color: "#969696", textAlign: "center" }}>
                Protected HealthXP Clinical Workspace
              </p>
            </div>
          </section>

          {/* SLIDING DARK BRAND TILE (#0D0B16): Moves smoothly left <-> right */}
          <aside className={`hxp-auth-hero ${isRegisterMode ? "is-right" : ""}`}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "13px",
                    background: "#FFFFFF",
                    padding: "6px",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={healthxpLogo}
                    alt="HealthXP"
                    style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "22px", fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
                    HealthXP
                  </span>
                  <span style={{ fontSize: "11.5px", fontWeight: 500, color: "rgba(255, 255, 255, 0.62)", letterSpacing: "0.01em" }}>
                    powered by FlowXP
                  </span>
                </div>
              </div>

              <div className="hxp-auth-hero-copy" key={isRegisterMode ? "signup-copy" : "signin-copy"}>
                <h1
                  style={{
                    margin: "36px 0 12px",
                    fontSize: "30px",
                    fontWeight: 700,
                    lineHeight: 1.18,
                    letterSpacing: "-0.04em",
                  }}
                >
                  {isRegisterMode
                    ? "Onboard Your Hospital in Two Guided Steps."
                    : "Unified Hospital Operations & Clinical Care."}
                </h1>
                <p
                  style={{
                    margin: 0,
                    fontSize: "14px",
                    lineHeight: 1.6,
                    color: "rgba(255, 255, 255, 0.68)",
                    maxWidth: "380px",
                  }}
                >
                  {isRegisterMode
                    ? "Add your hospital details, configure your primary administrator login, and start managing OPD, IPD, lab, and billing right away."
                    : "Streamline outpatient check-ins, inpatient rounds, diagnostics, pharmacy dispensing, and revenue workflows in one calm workspace."}
                </p>
              </div>
            </div>

            {isRegisterMode ? (
              <div style={{ display: "grid", gap: "12px", marginTop: "28px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div
                    style={{
                      background: registerStep === 1 ? "#A6E89B" : "rgba(166, 232, 155, 0.22)",
                      color: registerStep === 1 ? "#161616" : "#FFFFFF",
                      borderRadius: "20px",
                      padding: "16px",
                      transition: "all 0.25s ease",
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", opacity: 0.78 }}>
                      Stage 01
                    </div>
                    <div style={{ fontSize: "14px", fontWeight: 700, marginTop: "6px" }}>
                      Hospital Details
                    </div>
                  </div>

                  <div
                    style={{
                      background: registerStep === 2 ? "#A39AF5" : "rgba(163, 154, 245, 0.22)",
                      color: registerStep === 2 ? "#161616" : "#FFFFFF",
                      borderRadius: "20px",
                      padding: "16px",
                      transition: "all 0.25s ease",
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", opacity: 0.78 }}>
                      Stage 02
                    </div>
                    <div style={{ fontSize: "14px", fontWeight: 700, marginTop: "6px" }}>
                      Admin Credentials
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => backToLogin(registeredInfo?.email)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    height: "42px",
                    borderRadius: "999px",
                    border: "1px solid rgba(255, 255, 255, 0.22)",
                    background: "rgba(255, 255, 255, 0.08)",
                    color: "#FFFFFF",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <UserCheck size={15} />
                  <span>Already registered? Sign In</span>
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "32px" }}>
                <div
                  style={{
                    background: "#A6E89B",
                    color: "#161616",
                    borderRadius: "20px",
                    padding: "16px",
                  }}
                >
                  <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", opacity: 0.7 }}>
                    OPD &amp; IPD
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: 700, marginTop: "6px" }}>
                    Real-Time Care
                  </div>
                </div>
                <div
                  style={{
                    background: "#A39AF5",
                    color: "#161616",
                    borderRadius: "20px",
                    padding: "16px",
                  }}
                >
                  <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", opacity: 0.7 }}>
                    LAB &amp; PHARMACY
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: 700, marginTop: "6px" }}>
                    Connected Orders
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Login;
