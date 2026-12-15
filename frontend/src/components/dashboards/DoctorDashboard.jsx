import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Activity,
  CalendarDays,
  Check,
  Clock,
  FileText,
  FlaskConical,
  PenLine,
  Plus,
  RefreshCw,
  Stethoscope,
  Users,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  DataTable,
  FeatureCard,
  FilterPills,
  MetricCard,
  PageHeader,
  RightContextPanel,
  SearchField,
  StatusBadge,
  SurfacePanel,
} from "../hims";

const BaseUrl = import.meta.env.VITE_API_URL;

export default function DoctorDashboard() {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.employee_id || user?.id;
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [todayVisits, setTodayVisits] = useState([]);
  const [clinicStats, setClinicStats] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!hospitalId) {
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);

    Promise.allSettled([
      axios.get(`${BaseUrl}/appointments?hospital_id=${hospitalId}`),
      axios.get(`${BaseUrl}/OPD-visits/today?hospital_id=${hospitalId}`),
      employeeId
        ? axios.get(
            `${BaseUrl}/preferred-departments/preferred-employee/${employeeId}?hospital_id=${hospitalId}`
          )
        : Promise.resolve({ data: { success: false } }),
    ])
      .then(([apptRes, visitRes, clinicRes]) => {
        if (!mounted) return;
        if (apptRes.status === "fulfilled" && apptRes.value.data?.success) {
          setAppointments(apptRes.value.data.data || []);
        }
        if (visitRes.status === "fulfilled" && visitRes.value.data?.success) {
          setTodayVisits(visitRes.value.data.data || []);
        }
        if (clinicRes.status === "fulfilled" && clinicRes.value.data?.success) {
          setClinicStats(clinicRes.value.data);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [hospitalId, employeeId, refreshTick]);

  const filteredVisits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return todayVisits.filter((v) => {
      const status = String(v.visit_status || "").toLowerCase();
      if (statusFilter === "waiting" && status === "completed") return false;
      if (statusFilter === "completed" && status !== "completed") return false;
      if (!q) return true;
      return (
        String(v.patient_name || "").toLowerCase().includes(q) ||
        String(v.umr_no || "").toLowerCase().includes(q) ||
        String(v.visit_id || "").toLowerCase().includes(q)
      );
    });
  }, [todayVisits, statusFilter, searchTerm]);

  const completedCount = todayVisits.filter(
    (v) => String(v.visit_status || "").toLowerCase() === "completed"
  ).length;
  const pendingCount = todayVisits.length - completedCount;

  const columns = [
    {
      key: "patient_name",
      label: "Patient / UMR",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 700, color: "#161616" }}>{row.patient_name || "Unnamed"}</div>
          <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>
            UMR: {row.umr_no || "—"}, Visit #{row.visit_id}
          </div>
        </div>
      ),
    },
    {
      key: "department_name",
      label: "Department",
      render: (row) => row.department_name || "General OPD",
    },
    {
      key: "visit_type",
      label: "Type",
      render: (row) => <StatusBadge label={row.visit_type || "OP Visit"} tone="neutral" />,
    },
    {
      key: "visit_status",
      label: "Status",
      render: (row) => <StatusBadge label={row.visit_status || "Waiting"} />,
    },
    {
      key: "actions",
      label: "Action",
      align: "right",
      render: (row) => (
        <button
          type="button"
          className="hxp-pill-btn is-sm"
          onClick={() => navigate(`/OPD-start-examination/${row.visit_id}`)}
        >
          Examine
        </button>
      ),
    },
  ];

  return (
    <div className="hxp-split-layout">
      <div className="hxp-split-main">
        <PageHeader
          greetingPrefix="Doctor workspace,"
          greetingName={user?.name || "Clinician"}
          subtitle="Live outpatient visits, appointments, and clinical examination queue"
          actions={
            <>
              <button
                type="button"
                className="hxp-circle-btn is-white"
                onClick={() => setRefreshTick((n) => n + 1)}
                aria-label="Refresh doctor dashboard"
              >
                <RefreshCw size={16} />
              </button>
              <Link to="/opd-consultation" className="hxp-pill-btn">
                <Plus size={16} />
                <span>Open consultation</span>
              </Link>
            </>
          }
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(210px, 100%), 1fr))",
            gap: "16px",
          }}
        >
          <MetricCard
            tone="green"
            icon={CalendarDays}
            label="Today's OPD visits"
            value={todayVisits.length}
            detail={`${pendingCount} awaiting consultation`}
          />
          <MetricCard
            tone="lavender"
            icon={Stethoscope}
            label="Completed visits"
            value={completedCount}
            detail="Consultations finished today"
          />
          <MetricCard
            tone="cream"
            icon={Users}
            label="Follow-ups today"
            value={clinicStats?.stats?.follow_up_stats?.total_follow_ups_today ?? 0}
            detail="Scheduled clinical reviews"
          />
          <MetricCard
            icon={Activity}
            label="Appointments"
            value={appointments.length}
            detail="Total active appointments"
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
            gap: "16px",
          }}
        >
          <FeatureCard
            tone="green"
            icon={PenLine}
            title="Start Examination & Rx"
            subtitle="Review patient vitals, enter diagnosis, and order medicines"
            tag="CLINICAL"
            to="/opd-consultation"
          />
          <FeatureCard
            tone="lavender"
            icon={FlaskConical}
            title="Investigation Reports"
            subtitle="Review completed laboratory & diagnostic results"
            tag="DIAGNOSTICS"
            to="/lab-reports"
          />
        </div>

        <SurfacePanel
          title="Today's consultation queue"
          subtitle="Live OPD visits fetched from hospital queue"
          right={
            <FilterPills
              subtle
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "All", count: todayVisits.length },
                { value: "waiting", label: "Waiting", count: pendingCount },
                { value: "completed", label: "Completed", count: completedCount },
              ]}
            />
          }
        >
          <div style={{ marginBottom: "16px", maxWidth: "360px" }}>
            <SearchField
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search patient name, UMR or visit ID..."
            />
          </div>

          <DataTable
            columns={columns}
            rows={filteredVisits}
            rowKey={(r) => r.visit_id}
            loading={loading}
            emptyMessage="No OPD visits found for today."
          />
        </SurfacePanel>
      </div>

      <RightContextPanel
        title="Upcoming appointments"
        subtitle="Real-time hospital appointment schedule"
        quickActions={[
          { label: "OPD Prescriptions", icon: FileText, to: "/opd-prescriptions", primary: true },
          { label: "Patient Directory", icon: Users, to: "/patients" },
          { label: "Active OPD Visits", icon: Activity, to: "/active-visits" },
        ]}
      >
        {appointments.length > 0 ? (
          <div style={{ display: "grid", gap: "10px" }}>
            {appointments.slice(0, 5).map((a) => {
              const name = a.patient
                ? [a.patient.first_name, a.patient.last_name].filter(Boolean).join(" ")
                : "Patient";
              const isDone = String(a.status || "").toLowerCase() === "completed";
              return (
                <div
                  key={a.appointment_id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: "10px 12px",
                    borderRadius: "12px",
                    background: "#F7F7F9",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#161616" }}>{name}</div>
                    <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>
                      {a.doctor?.specialization || "Consultation"}
                    </div>
                  </div>
                  <span
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "50%",
                      background: isDone ? "#16A34A" : "#111111",
                      color: "#FFFFFF",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    {isDone ? <Check size={12} /> : <Clock size={12} />}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              padding: "16px",
              borderRadius: "12px",
              background: "#F7F7F9",
              fontSize: "14px",
              color: "#6B6B75",
              textAlign: "center",
            }}
          >
            No scheduled appointments found.
          </div>
        )}
      </RightContextPanel>
    </div>
  );
}
