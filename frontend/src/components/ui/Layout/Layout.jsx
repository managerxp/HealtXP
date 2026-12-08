import React from "react";
import { useAuth } from "../../../context/AuthContext";
import AdminLayout from "./AdminLayout";
import HospitalWorkspace from "./Sidebar";
import "./workspace-pages.css";

export default function Layout({ children }) {
  const { user } = useAuth();
  const Shell = user?.role?.toLowerCase() === "super admin" ? AdminLayout : HospitalWorkspace;
  return <Shell>{children}</Shell>;
}
