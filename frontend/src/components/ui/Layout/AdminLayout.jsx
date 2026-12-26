import React from "react";
import WorkspaceShell from "./WorkspaceShell";

const modules = [
  { label: "Overview", items: [{ label: "Overview", path: "/admin-dashboard" }] },
  { label: "Hospitals", items: [
    { label: "Hospital directory", path: "/hospital-info" },
    { label: "Register hospital", path: "/hospital-info?action=register" },
  ] },
  { label: "Plans", items: [
    { label: "Subscription plans", path: "/admin-plans" },
  ] },
  { label: "Usage", items: [
    { label: "WhatsApp usage", path: "/admin-usage" },
  ] },
  { label: "Configuration", items: [
    { label: "Countries & currencies", path: "/country-currency" },
    { label: "Default master templates", path: "/master-templates" },
    { label: "Print templates", path: "/customization/print-templates" },
  ] },
];

export default function AdminLayout({ children }) {
  return <WorkspaceShell modules={modules} home="/admin-dashboard">{children}</WorkspaceShell>;
}
