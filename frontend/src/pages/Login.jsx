import React, { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { Alert, AlertIcon, Text, useToast } from "@chakra-ui/react";
import { ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import healthxpLogo from "../assets/healthxp.png";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const { login, isAuthenticated, user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    setEmail("");
    setPassword("");
  }, []);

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

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#F1F1F1",
        padding: "20px",
        display: "grid",
        placeItems: "center",
        fontFamily: '"Plus Jakarta Sans", Inter, sans-serif',
      }}
    >
      <div
        style={{
          width: "min(1040px, 100%)",
          background: "#FFFFFF",
          borderRadius: "32px",
          border: "1px solid #EFEFEF",
          padding: "16px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "24px",
          boxShadow: "0 20px 50px rgba(13, 11, 22, 0.06)",
        }}
      >
        {/* Left Dark Brand Panel (#0D0B16) with Pastel Green & Lavender Accents */}
        <section
          style={{
            background: "#0D0B16",
            borderRadius: "24px",
            padding: "40px 36px",
            color: "#FFFFFF",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minHeight: "480px",
            position: "relative",
            overflow: "hidden",
          }}
        >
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

            <h1
              style={{
                margin: "36px 0 12px",
                fontSize: "32px",
                fontWeight: 700,
                lineHeight: 1.18,
                letterSpacing: "-0.04em",
              }}
            >
              Unified Hospital Operations & Clinical Care.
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
              Streamline outpatient check-ins, inpatient rounds, diagnostics, pharmacy dispensing, and revenue workflows in one calm workspace.
            </p>
          </div>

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
                OPD & IPD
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
                LAB & PHARMACY
              </div>
              <div style={{ fontSize: "15px", fontWeight: 700, marginTop: "6px" }}>
                Connected Orders
              </div>
            </div>
          </div>
        </section>

        {/* Right Clean Sign-in Form */}
        <section
          style={{
            padding: "36px 28px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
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
                style={{ width: "100%", height: "46px", marginTop: "6px" }}
              >
                <span>{isLoading ? "Signing in..." : "Sign in to workspace"}</span>
                {!isLoading && <ArrowRight size={16} />}
              </button>
            </form>

            <p style={{ margin: "24px 0 0", fontSize: "12px", color: "#969696", textAlign: "center" }}>
              Protected HealthXP Clinical Workspace
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Login;
