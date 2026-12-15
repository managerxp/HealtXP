import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CircleCheck,
  Globe2,
  PauseCircle,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AdminLayout from "../components/ui/Layout/AdminLayout";
import {
  DataTable,
  FeatureCard,
  MetricCard,
  PageHeader,
  RightContextPanel,
  StatusBadge,
  SurfacePanel,
} from "../components/hims";

const api =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";

export default function AdminDashboard() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(true);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setBusy(true);
    fetch(api + "/hospital-info", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const result = await res.json();
        if (!Array.isArray(result.data)) throw Error();
        setRows(result.data);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError("Hospital data could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [attempt]);

  const hospitals = rows || [];
  const active = hospitals.filter((h) => h.is_active).length;
  const countries = new Map();
  for (const h of hospitals) {
    if (h.country_name) countries.set(h.country_name, (countries.get(h.country_name) || 0) + 1);
  }
  const coverage = [...countries].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const share = hospitals.length ? Math.round((100 * active) / hospitals.length) : 0;
  const recent = [...hospitals].sort((a, b) => b.hospital_id - a.hospital_id).slice(0, 6);

  const columns = [
    { key: "hospital_name", label: "Hospital", render: (h) => <strong>{h.hospital_name}</strong> },
    { key: "hospital_code", label: "Code", render: (h) => h.hospital_code || "—" },
    { key: "country_name", label: "Country", render: (h) => h.country_name || "—" },
    {
      key: "is_active",
      label: "Status",
      render: (h) => (
        <StatusBadge
          label={h.is_active ? "Active" : "Inactive"}
          tone={h.is_active ? "success" : "neutral"}
        />
      ),
    },
  ];

  return (
    <AdminLayout>
      <div className="hxp-split-layout">
        <div className="hxp-split-main">
          <PageHeader
            eyebrow="Administration / Network overview"
            greetingPrefix="Welcome,"
            greetingName={user?.name || "Administrator"}
            subtitle={`${user?.role || "Super admin"}, ${new Intl.DateTimeFormat(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            }).format(new Date())}`}
            actions={
              <>
                <button
                  type="button"
                  className="hxp-pill-btn is-secondary is-sm"
                  disabled={busy}
                  onClick={() => retry((n) => n + 1)}
                >
                  <RefreshCw size={15} />
                  <span>{busy ? "Refreshing" : "Refresh"}</span>
                </button>
                <Link className="hxp-pill-btn is-secondary is-sm" to="/admin-plans">
                  <span>Plans</span>
                </Link>
                <Link className="hxp-pill-btn is-sm" to="/hospital-info?action=register">
                  <Plus size={15} />
                  <span>Register hospital</span>
                </Link>
              </>
            }
          />

          {error ? (
            <SurfacePanel>
              <div role="alert" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span>{error}</span>
                <button
                  type="button"
                  className="hxp-pill-btn is-sm"
                  onClick={() => retry(attempt + 1)}
                >
                  Retry
                </button>
              </div>
            </SurfacePanel>
          ) : (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(195px, 100%), 1fr))",
                  gap: "16px",
                }}
              >
                <MetricCard
                  tone="green"
                  icon={Building2}
                  label="Registered hospitals"
                  value={hospitals.length}
                  detail="Hospital network"
                />
                <MetricCard
                  tone="lavender"
                  icon={CircleCheck}
                  label="Active hospitals"
                  value={active}
                  detail={`${share}% activation rate`}
                />
                <MetricCard
                  tone="cream"
                  icon={PauseCircle}
                  label="Inactive hospitals"
                  value={hospitals.length - active}
                  detail="Pending activation"
                />
                <MetricCard
                  icon={Globe2}
                  label="Countries served"
                  value={countries.size}
                  detail="Global regions"
                />
              </div>

              <SurfacePanel
                title="Latest registrations"
                right={
                  <Link
                    to="/hospital-info"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      fontSize: "14px",
                      fontWeight: 600,
                      color: "#4A3FD1",
                    }}
                  >
                    <span>View directory</span>
                    <ArrowUpRight size={15} />
                  </Link>
                }
              >
                <DataTable
                  columns={columns}
                  rows={recent}
                  rowKey={(h) => h.hospital_id}
                  loading={!rows}
                  emptyMessage="No hospitals registered yet."
                />
              </SurfacePanel>
            </>
          )}
        </div>

        <RightContextPanel
          title="Network activation"
          subtitle="Hospital rollout & regional breakdown"
          footer={
            <FeatureCard
              tone="cream"
              tag="NETWORK"
              title="Manage print & currency settings"
              subtitle="Configure countries, currencies, and print templates"
              arrowVariant="up-right"
              to="/country-currency"
            />
          }
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "96px",
                height: "96px",
                borderRadius: "50%",
                background: `conic-gradient(#111111 ${share}%, #EFEFEF 0)`,
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: "70px",
                  height: "70px",
                  borderRadius: "50%",
                  background: "#FFFFFF",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "18px",
                  fontWeight: 700,
                }}
              >
                {share}%
              </div>
            </div>
            <div style={{ display: "grid", gap: "8px", fontSize: "13px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#111111" }} />
                <span>Active</span>
                <strong style={{ marginLeft: "auto" }}>{active}</strong>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#D4D4DA" }} />
                <span>Inactive</span>
                <strong style={{ marginLeft: "auto" }}>{hospitals.length - active}</strong>
              </div>
            </div>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px" }}>
              <Activity size={15} color="#4A3FD1" />
              <strong style={{ fontSize: "13px" }}>Hospitals by country</strong>
            </div>
            {coverage.length > 0 ? (
              <div style={{ display: "grid", gap: "10px" }}>
                {coverage.map(([name, count]) => (
                  <div key={name}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", marginBottom: "4px" }}>
                      <span>{name}</span>
                      <strong>{count}</strong>
                    </div>
                    <div style={{ height: "6px", borderRadius: "999px", background: "#F1F1F1", overflow: "hidden" }}>
                      <div
                        style={{
                          height: "100%",
                          width: `${hospitals.length ? (100 * count) / hospitals.length : 0}%`,
                          background: "#A39AF5",
                          borderRadius: "999px",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: "14px", color: "var(--hx-muted)" }}>
                Country coverage appears when hospitals are registered.
              </p>
            )}
          </div>
        </RightContextPanel>
      </div>
    </AdminLayout>
  );
}
