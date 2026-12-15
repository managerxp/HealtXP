import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Activity,
  BedDouble,
  ClipboardCheck,
  Eye,
  FileText,
  HeartPulse,
  Plus,
  RefreshCw,
  Stethoscope,
  Users,
} from "lucide-react";
import { useToast } from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext";
import IPDAdmittedPatientDetailModal from "./IPDAdmittedPatientDetailModal";
import {
  DataTable,
  FeatureCard,
  MetricCard,
  PageHeader,
  RightContextPanel,
  StatusBadge,
  SurfacePanel,
} from "../components/hims";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [stats, setStats] = useState({
    active_admissions: 0,
    today_admissions: 0,
    today_discharges: 0,
    bed_stats: {
      total: 0,
      available: 0,
      occupied: 0,
      reserved: 0,
      cleaning: 0,
      maintenance: 0,
    },
    icu_admissions: 0,
    pending_clearances: 0,
    recent_admissions: [],
  });

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${BaseUrl}/ipd/stats?hospital_id=${hospitalId}`);
      if (res.data?.success) {
        setStats(res.data.data);
      }
    } catch (error) {
      console.error("Error fetching IPD stats:", error);
      toast({
        title: "Error loading IPD dashboard",
        description: error.response?.data?.message || error.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [hospitalId]);

  const totalBeds = stats.bed_stats?.total || 0;
  const occupiedBeds = stats.bed_stats?.occupied || 0;
  const occupancyPct = totalBeds ? Math.round((100 * occupiedBeds) / totalBeds) : 0;

  const columns = [
    {
      key: "admission_number",
      label: "Admission #",
      render: (adm) => (
        <strong style={{ color: "#4A3FD1" }}>
          {adm.admission_number || `#${adm.admission_id}`}
        </strong>
      ),
    },
    {
      key: "patient_name",
      label: "Patient / UMR",
      render: (adm) => (
        <div>
          <div style={{ fontWeight: 700, color: "#161616" }}>{adm.patient_name}</div>
          <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>UMR: {adm.umr_no || "—"}</div>
        </div>
      ),
    },
    {
      key: "location",
      label: "Ward & Bed",
      render: (adm) => (
        <StatusBadge
          label={`${adm.ward_name ? `${adm.ward_name}, ` : ""}Bed ${adm.bed_number || "—"}`}
          tone="lavender"
        />
      ),
    },
    {
      key: "doctor_name",
      label: "Doctor",
      render: (adm) => adm.doctor_name || "Assigned Doctor",
    },
    {
      key: "admission_type",
      label: "Type",
      render: (adm) => <StatusBadge label={adm.admission_type || "Inpatient"} tone="neutral" />,
    },
    {
      key: "admission_time",
      label: "Admitted",
      render: (adm) =>
        adm.admission_time
          ? new Date(adm.admission_time).toLocaleString(undefined, {
              dateStyle: "short",
              timeStyle: "short",
            })
          : "—",
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (adm) => (
        <div
          style={{ display: "inline-flex", gap: "6px" }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="hxp-circle-btn is-white"
            style={{ width: "32px", height: "32px" }}
            title="View details"
            aria-label="View details"
            onClick={() => {
              setSelectedPatient(adm);
              setDetailOpen(true);
            }}
          >
            <Eye size={14} />
          </button>
          <button
            type="button"
            className="hxp-circle-btn"
            style={{ width: "32px", height: "32px" }}
            title="Inpatient chart"
            aria-label="Inpatient chart"
            onClick={() => navigate(`/ipd/patient/${adm.admission_id}`)}
          >
            <FileText size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="hxp-split-layout">
      <div className="hxp-split-main">
        <PageHeader
          eyebrow="Inpatient / IPD Dashboard"
          title="Inpatient operations"
          subtitle="Real-time inpatient census, bed occupancy, clinical rounds, and discharge readiness"
          actions={
            <>
              <button
                type="button"
                className="hxp-circle-btn is-white"
                onClick={fetchStats}
                aria-label="Refresh IPD dashboard"
              >
                <RefreshCw size={16} />
              </button>
              <Link to="/ipd/bed-chart" className="hxp-pill-btn is-secondary is-sm">
                <BedDouble size={15} />
                <span>Bed chart</span>
              </Link>
              <Link to="/ipd/admission" className="hxp-pill-btn">
                <Plus size={16} />
                <span>Admit patient</span>
              </Link>
            </>
          }
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))",
            gap: "14px",
          }}
        >
          <MetricCard
            tone="green"
            icon={Users}
            label="Active admissions"
            value={stats.active_admissions}
            detail="Currently hospitalized"
          />
          <MetricCard
            tone="lavender"
            icon={BedDouble}
            label="Occupied beds"
            value={`${occupiedBeds} / ${totalBeds}`}
            detail={`${stats.bed_stats?.available || 0} beds available`}
          />
          <MetricCard
            tone="cream"
            icon={HeartPulse}
            label="ICU inpatients"
            value={stats.icu_admissions}
            detail="Critical care occupied"
          />
          <MetricCard
            icon={Activity}
            label="Today's movement"
            value={`+${stats.today_admissions}`}
            badge={`${stats.today_discharges} discharged`}
            detail={`${stats.pending_clearances} pending clearance`}
          />
        </div>

        <SurfacePanel
          title="Hospital bed status distribution"
          right={
            <Link to="/ipd/bed-chart" style={{ fontSize: "14px", fontWeight: 600, color: "var(--hx-accent-ink)" }}>
              Open bed chart →
            </Link>
          }
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(115px, 100%), 1fr))",
              gap: "10px",
            }}
          >
            {[
              ["Available", stats.bed_stats?.available || 0, "#EAF9E7", "#166534"],
              ["Occupied", stats.bed_stats?.occupied || 0, "#F0EEFE", "#4A3FD1"],
              ["Reserved", stats.bed_stats?.reserved || 0, "#F3F4E3", "#3D3E2B"],
              ["Cleaning", stats.bed_stats?.cleaning || 0, "#FFFBEB", "#92400E"],
              ["Maintenance", stats.bed_stats?.maintenance || 0, "#FEF2F2", "#B91C1C"],
              ["Total Beds", stats.bed_stats?.total || 0, "#F7F7F9", "#161616"],
            ].map(([label, val, bg, color]) => (
              <div
                key={label}
                style={{
                  background: bg,
                  borderRadius: "12px",
                  padding: "14px 12px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: "13px", fontWeight: 600, color }}>{label}</div>
                <div style={{ fontSize: "22px", fontWeight: 700, color: "#161616", marginTop: "4px" }}>
                  {val}
                </div>
              </div>
            ))}
          </div>
        </SurfacePanel>

        <SurfacePanel
          title="Recent inpatient admissions"
          right={
            <Link to="/ipd/patients" style={{ fontSize: "14px", fontWeight: 600, color: "var(--hx-accent-ink)" }}>
              View all admitted →
            </Link>
          }
        >
          <DataTable
            columns={columns}
            rows={stats.recent_admissions || []}
            rowKey={(adm) => adm.admission_id}
            loading={loading}
            emptyMessage="No active inpatient admissions recorded."
            onRowClick={(adm) => {
              setSelectedPatient(adm);
              setDetailOpen(true);
            }}
          />
        </SurfacePanel>
      </div>

      <RightContextPanel
        title="Bed occupancy"
        subtitle={`${occupiedBeds} of ${totalBeds} beds currently occupied`}
        quickActions={[
          { label: "Admit patient", icon: Plus, to: "/ipd/admission", primary: true },
          { label: "Admitted patients", icon: Users, to: "/ipd/patients" },
          { label: "Doctor daily rounds", icon: Stethoscope, to: "/ipd/doctor-rounds" },
          { label: "Nursing rounds", icon: Activity, to: "/ipd/nursing-rounds" },
          { label: "Discharge summary", icon: ClipboardCheck, to: "/ipd/discharge-summary" },
        ]}
        footer={
          <FeatureCard
            tone="cream"
            tag="INPATIENT"
            title="Ward & bed layout"
            subtitle="Inspect room-by-room bed availability and housekeeping status"
            arrowVariant="up-right"
            to="/ipd/beds"
          />
        }
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "96px",
              height: "96px",
              borderRadius: "50%",
              background: `conic-gradient(#111111 ${occupancyPct}%, #EFEFEF 0)`,
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: "68px",
                height: "68px",
                borderRadius: "50%",
                background: "#FFFFFF",
                display: "grid",
                placeItems: "center",
                fontSize: "17px",
                fontWeight: 700,
              }}
            >
              {occupancyPct}%
            </div>
          </div>
          <div style={{ display: "grid", gap: "6px", fontSize: "14px", flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#5C5C66" }}>Occupied</span>
              <strong>{occupiedBeds}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#5C5C66" }}>Available</span>
              <strong>{stats.bed_stats?.available || 0}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#5C5C66" }}>Pending clearance</span>
              <strong>{stats.pending_clearances}</strong>
            </div>
          </div>
        </div>
      </RightContextPanel>

      <IPDAdmittedPatientDetailModal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        data={selectedPatient}
        onOpenTransfer={() => {
          setDetailOpen(false);
          navigate("/ipd/patients");
        }}
      />
    </div>
  );
};

export default IPDDashboard;
