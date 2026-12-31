import { Today } from "./ClinicHome";
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Activity,
  Briefcase,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  FileText,
  PenLine,
  Plus,
  RefreshCw,
  Stethoscope,
  Tag,
  TrendingUp,
  Users,
} from "lucide-react";
import { Flex, Progress, Spinner, Text, VStack, useToast } from "@chakra-ui/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../context/AuthContext";
import {
  FeatureCard,
  FilterPills,
  MetricCard,
  PageHeader,
  RightContextPanel,
  StatusBadge,
  SurfacePanel,
} from "../components/hims";

const BaseUrl = import.meta.env.VITE_API_URL;

const getDefaultMyClinicData = () => ({
  stats: {
    total_visits: 0,
    total_patients: 0,
    departments: [],
    visit_types: { new: 0, followup: 0 },
    follow_up_stats: {
      total_follow_ups_today: 0,
      shown_as_follow_up: 0,
      visit_date_today: 0,
    },
  },
  count: 0,
  data: [],
});

const DarkChartTooltip = ({ active, payload, label, formatter, labelFormatter }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      style={{
        background: "#111111",
        color: "#FFFFFF",
        padding: "8px 12px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 600,
        boxShadow: "0 10px 24px rgba(13, 11, 22, 0.22)",
        whiteSpace: "nowrap",
      }}
    >
      {label ? `${labelFormatter ? labelFormatter(label) : label}: ` : ""}
      {payload
        .map((entry) => `${entry.name} ${formatter ? formatter(entry.value) : entry.value}`)
        .join(" · ")}
    </div>
  );
};

const HXP_CHART_COLORS = ["#111111", "#A39AF5", "#A6E89B", "#666670", "#D4D0FA", "#D6F4D1"];

function getGreetingPrefix() {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}

function getWeekDays(anchorDate) {
  const base = new Date(anchorDate);
  const day = base.getDay();
  const diffToMonday = (day === 0 ? -6 : 1) - day;
  const monday = new Date(base);
  monday.setDate(base.getDate() + diffToMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

const ComprehensiveDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.employee_id || user?.id;
  const role = user?.role;
  const toast = useToast();
  const navigate = useNavigate();

  const isAdmin = role?.toLowerCase() === "admin" || role?.toLowerCase() === "super admin";
  const isDoctor = String(role || "").toLowerCase().split(",").map((r) => r.trim()).includes("doctor");

  const [loading, setLoading] = useState(true);
  const [patientData, setPatientData] = useState(null);
  const [employeeData, setEmployeeData] = useState(null);
  const [billingData, setBillingData] = useState(null);
  const [myClinicData, setMyClinicData] = useState(getDefaultMyClinicData());
  const [appointmentsList, setAppointmentsList] = useState([]);
  const [todayVisitsList, setTodayVisitsList] = useState([]);
  const [dashboardAccess, setDashboardAccess] = useState([]);
  const [refresh, setRefresh] = useState(0);

  const [timeframe, setTimeframe] = useState("weekly");
  const [statTab, setStatTab] = useState("all");
  const [calendarAnchor, setCalendarAnchor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date());

  useEffect(() => {
    const fetchAllData = async () => {
      if (!hospitalId) return;
      setLoading(true);
      try {
        const requests = [
          axios.get(`${BaseUrl}/patients/analytics?hospital_id=${hospitalId}`),
          axios.get(`${BaseUrl}/employees/analytics?hospital_id=${hospitalId}`),
          axios.get(`${BaseUrl}/new-billing/invoice-statistics?hospital_id=${hospitalId}`),
          axios.get(`${BaseUrl}/appointments?hospital_id=${hospitalId}`),
          axios.get(`${BaseUrl}/OPD-visits/today?hospital_id=${hospitalId}`),
          employeeId
            ? axios.get(
                `${BaseUrl}/preferred-departments/preferred-employee/${employeeId}?hospital_id=${hospitalId}`
              )
            : Promise.resolve({ data: { success: false } }),
          !isAdmin
            ? axios.get(`${BaseUrl}/dashboard-access?hospital_id=${hospitalId}&limit=1000`)
            : Promise.resolve({ data: { success: false } }),
        ];

        const [
          patRes,
          empRes,
          billRes,
          apptRes,
          visitsRes,
          clinicRes,
          accessRes,
        ] = await Promise.allSettled(requests);

        if (patRes.status === "fulfilled" && patRes.value.data?.success) {
          setPatientData(patRes.value.data.data);
        }
        if (empRes.status === "fulfilled" && empRes.value.data?.success) {
          setEmployeeData(empRes.value.data.data);
        }
        if (billRes.status === "fulfilled" && billRes.value.data?.success) {
          setBillingData(billRes.value.data.data);
        }
        if (apptRes.status === "fulfilled" && apptRes.value.data?.success) {
          setAppointmentsList(apptRes.value.data.data || []);
        }
        if (visitsRes.status === "fulfilled" && visitsRes.value.data?.success) {
          setTodayVisitsList(visitsRes.value.data.data || []);
        }
        if (clinicRes.status === "fulfilled" && clinicRes.value.data?.success) {
          setMyClinicData(clinicRes.value.data);
        } else {
          setMyClinicData(getDefaultMyClinicData());
        }
        if (!isAdmin && accessRes.status === "fulfilled" && accessRes.value.data?.success) {
          // only the grants made to this person's own role(s)
          const mine = String(user?.role || "").toLowerCase().split(",").map((r) => r.trim());
          setDashboardAccess((accessRes.value.data.data || []).filter((a) => mine.includes(String(a.role).trim().toLowerCase())));
        }
      } catch (error) {
        toast({
          title: "Error fetching dashboard data",
          description: error.message,
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, [hospitalId, employeeId, isAdmin, toast, refresh, user?.role]);

  const hasAccess = (dashboardName) => {
    if (isAdmin) return true;
    return dashboardAccess.some((item) => item.dashboard_name === dashboardName && item.is_valid);
  };

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const formatDate = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  };

  const sortedBillingTrend = useMemo(
    () =>
      billingData?.daily_summary
        ? [...billingData.daily_summary].sort((a, b) => new Date(a.date) - new Date(b.date))
        : [],
    [billingData]
  );

  const sortedPatientTrend = useMemo(
    () =>
      patientData?.trends?.daily_visits
        ? [...patientData.trends.daily_visits].sort(
            (a, b) => new Date(a.visit_date) - new Date(b.visit_date)
          )
        : [],
    [patientData]
  );

  const slicedPatientTrend = useMemo(() => {
    if (timeframe === "weekly") return sortedPatientTrend.slice(-7);
    if (timeframe === "monthly") return sortedPatientTrend.slice(-30);
    return sortedPatientTrend;
  }, [sortedPatientTrend, timeframe]);

  const combinedStatisticsData = useMemo(() => {
    const billingMap = new Map(
      sortedBillingTrend.map((b) => [
        String(b.date || "").slice(0, 10),
        Number(b.total_amount || 0),
      ])
    );
    return slicedPatientTrend.map((row) => {
      const key = String(row.visit_date || "").slice(0, 10);
      return {
        date: row.visit_date,
        visits: Number(row.total_visits || 0),
        new_visits: Number(row.new_visits ?? row.total_visits ?? 0),
        billed_k: Math.round((billingMap.get(key) || 0) / 1000),
      };
    });
  }, [slicedPatientTrend, sortedBillingTrend]);

  const genderData =
    patientData?.patient_demographics?.gender_distribution?.map((g) => ({
      name: g.gender,
      value: parseInt(g.count, 10),
    })) || [];

  const ageData =
    patientData?.patient_demographics?.age_distribution?.map((a) => ({
      name: a.age_group,
      count: parseInt(a.count, 10),
      percentage: parseFloat(a.percentage),
    })) || [];

  const empDeptData =
    employeeData?.distribution?.by_department?.map((d) => ({
      name: d.department,
      count: parseInt(d.count, 10),
    })) || [];

  const visitFreqData =
    patientData?.visit_analytics?.patient_visit_frequency?.map((v) => ({
      name: v.visit_frequency,
      count: parseInt(v.patient_count, 10),
    })) || [];

  const paymentModeData = billingData?.payment_modes
    ? Object.entries(billingData.payment_modes).map(([key, val]) => ({
        name: key.charAt(0).toUpperCase() + key.slice(1),
        value: val.count,
      }))
    : [];

  const discountData = billingData?.discount_stats?.filter((d) => d.usage_count > 0) || [];

  const myClinicChartData = [
    {
      name: "Assigned",
      count: myClinicData?.stats?.follow_up_stats?.visit_date_today || 0,
      fill: "#111111",
    },
    {
      name: "New Visits",
      count: myClinicData?.stats?.visit_types?.new || 0,
      fill: "#A6E89B",
    },
    {
      name: "Follow-ups",
      count: myClinicData?.stats?.follow_up_stats?.total_follow_ups_today || 0,
      fill: "#A39AF5",
    },
    {
      name: "Pending",
      count: myClinicData?.stats?.follow_up_stats?.shown_as_follow_up || 0,
      fill: "#5C5C66",
    },
  ];

  const weekDays = useMemo(() => getWeekDays(calendarAnchor), [calendarAnchor]);
  const selectedDayKey = selectedDay.toISOString().slice(0, 10);

  // Schedule items sourced from real appointments or today's OPD visits
  const scheduleItems = useMemo(() => {
    const apptItems = (appointmentsList || []).map((a) => {
      const pName = a.patient
        ? [a.patient.first_name, a.patient.last_name].filter(Boolean).join(" ")
        : a.patient_name || "Patient";
      const dName = a.doctor
        ? `Dr. ${[a.doctor.first_name, a.doctor.last_name].filter(Boolean).join(" ")}`
        : a.department_name || a.doctor?.specialization || "Consultation";
      const dateRaw = a.appointment_date || a.scheduled_date || a.created_at;
      const dateKey = dateRaw ? new Date(dateRaw).toLocaleDateString("en-CA") : "";
      const timeLabel =
        a.slot_time ||
        a.appointment_time ||
        (dateRaw
          ? new Date(dateRaw).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "Scheduled");
      return {
        id: `appt-${a.appointment_id || Math.random()}`,
        name: pName,
        subtitle: dName,
        time: timeLabel,
        completed: ["completed", "checked_in", "confirmed"].includes(
          String(a.status || "").toLowerCase()
        ),
        dateKey,
        to: "/appointments",
      };
    });

    const filteredAppts = apptItems.filter(
      (item) => !item.dateKey || item.dateKey === selectedDayKey
    );
    if (filteredAppts.length > 0) return filteredAppts.slice(0, 5);

    if (todayVisitsList.length > 0) {
      return todayVisitsList.slice(0, 5).map((v) => ({
        id: `visit-${v.visit_id}`,
        name: v.patient_name || "OPD Patient",
        subtitle: v.department_name || v.chief_complaint || "OPD Visit",
        time: v.visit_time || v.created_at
          ? new Date(v.created_at || Date.now()).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Today",
        completed: String(v.visit_status || "").toLowerCase() === "completed",
        to: "/active-visits",
      }));
    }

    return apptItems.slice(0, 5);
  }, [appointmentsList, todayVisitsList, selectedDayKey]);

  const showMyClinic = !isAdmin && hasAccess("my_clinic_today");
  const showPatientAnalytics = hasAccess("patient_analytics");
  const showWorkforceAnalytics = hasAccess("workforce_analytics");
  const showFinancialAnalytics = hasAccess("financial_billing");

  const primaryVisitsCount =
    patientData?.summary?.total_visits_today ??
        myClinicData?.stats?.total_visits ??
        0;

  const primaryVisitsLabel =
    "Visits & appointments today";

  const latestVisit = todayVisitsList[0] || appointmentsList[0];
  const latestVisitName = latestVisit
    ? latestVisit.patient_name ||
      [latestVisit.patient?.first_name, latestVisit.patient?.last_name].filter(Boolean).join(" ")
    : null;

  if (loading) {
    return (
      <Flex className="hd-loading" justify="center" align="center" minH="56vh">
        <VStack spacing={3}>
          <Spinner size="lg" color="#111111" thickness="3px" />
          <Text color="#6B6B75" fontSize="13px" fontWeight="500">
            Loading dashboard...
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <div className="hxp-split-layout">
      {/* LEFT MAIN WORKSPACE */}
      <div className="hxp-split-main">
        <PageHeader
          greetingPrefix={getGreetingPrefix()}
          greetingName={user?.name || user?.role || "Administrator"}
          subtitle={`${user?.hospital_name || "HealthXP Clinical Workspace"} · ${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}`}
          actions={
            <>
              <button
                type="button"
                className="hxp-circle-btn is-white"
                onClick={() => setRefresh((n) => n + 1)}
                title="Refresh dashboard"
                aria-label="Refresh dashboard"
              >
                <RefreshCw size={16} />
              </button>
            </>
          }
        />

        {/* the same live numbers and graphs a clinic sees; admins only, because they include money */}
        {isAdmin && <Today />}

        {/* TOP HERO ROW: Primary KPI + Pastel Green Card + Lavender Card */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "18px",
            alignItems: "stretch",
          }}
        >
          {/* Left KPI Summary Card matching reference left hero */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "16px",
              padding: "8px 4px",
            }}
          >
            <div>
              <div className="hxp-squircle-icon" style={{ marginBottom: "16px" }}>
                <CalendarDays size={19} strokeWidth={1.9} />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <strong
                  style={{
                    fontSize: "40px",
                    fontWeight: 700,
                    lineHeight: 1,
                    letterSpacing: "-0.04em",
                    color: "#161616",
                  }}
                >
                  {primaryVisitsCount}
                </strong>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    padding: "4px 10px",
                    borderRadius: "999px",
                    background: "#FFFFFF",
                    color: "#166534",
                    border: "1px solid #EFEFEF",
                  }}
                >
                  {patientData?.summary?.patients_registered_today ?? 0} new today
                </span>
              </div>

              <p style={{ margin: "8px 0 0", fontSize: "13px", color: "#5C5C66", fontWeight: 500 }}>
                {primaryVisitsLabel}
              </p>
            </div>

            <div>
              <Link
                to={isAdmin ? "/add-patient/basic" : "/opd-checkin"}
                className="hxp-pill-btn"
              >
                <span
                  style={{
                    width: "22px",
                    height: "22px",
                    borderRadius: "50%",
                    background: "#FFFFFF",
                    color: "#111111",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Plus size={14} strokeWidth={2.5} />
                </span>
                <span>{isAdmin ? "Register patient" : "New OPD check-in"}</span>
              </Link>
            </div>
          </div>

          {/* Pastel Green Feature Card */}
          <FeatureCard
            tone="green"
            icon={isDoctor ? PenLine : CalendarDays}
            title={isDoctor ? "Write Prescription" : "Book appointment"}
            subtitle={isDoctor ? "Open outpatient consultation & clinical orders" : "Schedule a patient with a doctor"}
            to={isDoctor ? "/opd-consultation" : "/appointments"}
          />

          {/* Lavender Feature Card */}
          <FeatureCard
            tone="lavender"
            icon={Users}
            title={latestVisitName || "Patient Directory"}
            subtitle={
              latestVisitName
                ? "Continue active visit or review patient profile"
                : "Find and open patient records"
            }
            to="/patients"
          />
        </section>

        {/* SECONDARY SUMMARY STRIP FOR ADMIN */}
        {isAdmin && (
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "14px",
            }}
          >
            <MetricCard
              icon={Users}
              label="Registered patients"
              value={patientData?.summary?.total_patients ?? "—"}
              detail={`${patientData?.summary?.patients_registered_today ?? 0} registered today`}
              onClick={() => navigate("/patients")}
            />
            <MetricCard
              icon={Briefcase}
              label="Active staff"
              value={employeeData?.summary?.active_employees ?? "—"}
              detail={`${employeeData?.summary?.total_employees ?? 0} total employees`}
              onClick={() => navigate("/employees")}
            />
            <MetricCard
              icon={DollarSign}
              label="Outstanding balance"
              value={billingData ? formatCurrency(billingData.summary?.total_unpaid_amount) : "—"}
              detail={`${billingData?.summary?.unpaid_invoices ?? 0} unpaid invoices`}
              onClick={() => navigate("/billing")}
            />
          </section>
        )}

        {/* PRIMARY PATIENT STATISTICS PANEL (matching bottom white chart card in reference) */}
        {(showPatientAnalytics || showMyClinic || isAdmin) && (
          <SurfacePanel
            title="Patient statistics"
            right={
              <Flex gap="8px" wrap="wrap">
              <FilterPills
                subtle
                value={timeframe}
                onChange={setTimeframe}
                options={[
                  { value: "weekly", label: "Weekly" },
                  { value: "monthly", label: "Monthly" },
                  { value: "all", label: "All time" },
                ]}
              />
              <FilterPills
                subtle
                value={statTab}
                onChange={setStatTab}
                options={[
                  { value: "all", label: "All" },
                  { value: "new", label: "New" },
                  { value: "billing", label: "Billing" },
                ]}
              />
              </Flex>
            }
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(180px, 230px) minmax(0, 1fr)",
                gap: "24px",
                alignItems: "center",
              }}
            >
              <div style={{ display: "grid", gap: "22px" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <strong style={{ fontSize: "30px", fontWeight: 700, color: "#161616" }}>
                      {patientData?.summary?.patients_registered_today ?? 0}
                    </strong>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        padding: "3px 9px",
                        borderRadius: "999px",
                        background: "#F7F7F9",
                        color: "#5C5C66",
                      }}
                    >
                      {patientData?.summary?.new_visits_today ?? 0} new visits
                    </span>
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#6B6B75", marginTop: "3px" }}>
                    New patients today
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <strong style={{ fontSize: "30px", fontWeight: 700, color: "#161616" }}>
                      {billingData?.summary?.paid_invoices ??
                        billingData?.summary?.total_invoices ??
                        employeeData?.summary?.active_employees ??
                        0}
                    </strong>
                    {/* Mini bar accent matching reference */}
                    <div style={{ display: "flex", alignItems: "flex-end", gap: "3px", height: "20px" }}>
                      {[10, 16, 12, 20, 14, 18].map((h, i) => (
                        <span
                          key={i}
                          style={{
                            width: "3px",
                            height: `${h}px`,
                            borderRadius: "999px",
                            background: i % 2 === 0 ? "#111111" : "#A6E89B",
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#6B6B75", marginTop: "3px" }}>
                    {billingData ? "Invoices processed" : "Active staff"}
                  </div>
                </div>
              </div>

              <div style={{ height: "220px", minWidth: 0 }}>
                {combinedStatisticsData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={combinedStatisticsData}
                      margin={{ top: 10, right: 12, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: "#6B6B75" }}
                        tickFormatter={formatDate}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#6B6B75" }}
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        content={<DarkChartTooltip labelFormatter={formatDate} />}
                      />
                      {statTab !== "billing" && (
                        <Line
                          type="monotone"
                          dataKey={statTab === "new" ? "new_visits" : "visits"}
                          name="Visits"
                          stroke="#111111"
                          strokeWidth={2.4}
                          dot={false}
                          activeDot={{ r: 5, fill: "#111111" }}
                        />
                      )}
                      {statTab !== "new" && (
                        <Line
                          type="monotone"
                          dataKey={statTab === "billing" ? "billed_k" : "new_visits"}
                          name={statTab === "billing" ? "Billed (₹k)" : "New"}
                          stroke="#A39AF5"
                          strokeWidth={2.4}
                          dot={false}
                          activeDot={{ r: 5, fill: "#A39AF5" }}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div
                    style={{
                      height: "100%",
                      display: "grid",
                      placeItems: "center",
                      color: "#6B6B75",
                      fontSize: "13px",
                      background: "#F7F7F9",
                      borderRadius: "16px",
                    }}
                  >
                    No trend records available for the selected range
                  </div>
                )}
              </div>
            </div>
          </SurfacePanel>
        )}

        {/* MY CLINIC TODAY (Non-admin clinicians with access) */}
        {showMyClinic && (
          <SurfacePanel
            title="My Clinic Today"
            subtitle="Assigned outpatient consultations and follow-up workload"
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: "12px",
                marginBottom: "18px",
              }}
            >
              <MetricCard
                tone="green"
                icon={Users}
                label="Assigned today"
                value={myClinicData?.stats?.follow_up_stats?.visit_date_today || 0}
                detail="Scheduled"
              />
              <MetricCard
                tone="lavender"
                icon={Activity}
                label="New visits"
                value={myClinicData?.stats?.visit_types?.new || 0}
                detail="First-time"
              />
              <MetricCard
                tone="cream"
                icon={Clock}
                label="Follow-ups"
                value={myClinicData?.stats?.follow_up_stats?.total_follow_ups_today || 0}
                detail="Reviews"
              />
              <MetricCard
                icon={Stethoscope}
                label="Pending reviews"
                value={myClinicData?.stats?.follow_up_stats?.shown_as_follow_up || 0}
                detail="Action needed"
              />
            </div>

            <div style={{ height: "220px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={myClinicChartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6B6B75" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#6B6B75" }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <RechartsTooltip content={<DarkChartTooltip />} cursor={{ fill: "#F7F7F9" }} />
                  <Bar dataKey="count" name="Patients" radius={[10, 10, 0, 0]} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SurfacePanel>
        )}

        {/* PATIENT DEMOGRAPHICS & VISIT FREQUENCY */}
        {showPatientAnalytics && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "18px",
            }}
          >
            <SurfacePanel title="Gender demographics">
              <div style={{ height: "220px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {genderData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={genderData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={72}
                        innerRadius={46}
                        paddingAngle={3}
                      >
                        {genderData.map((_, index) => (
                          <Cell
                            key={index}
                            fill={index === 0 ? "#111111" : index === 1 ? "#A39AF5" : "#A6E89B"}
                          />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<DarkChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "12px", color: "#5C5C66" }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <Text fontSize="12.5px" color="#6B6B75">
                    No demographic data available
                  </Text>
                )}
              </div>
            </SurfacePanel>

            <SurfacePanel title="Age distribution">
              <div style={{ display: "grid", gap: "14px" }}>
                {ageData.length > 0 ? (
                  ageData.map((age, index) => (
                    <div key={index}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px", fontSize: "12.5px" }}>
                        <span style={{ color: "#5C5C66", fontWeight: 500 }}>{age.name}</span>
                        <span style={{ color: "#161616", fontWeight: 700 }}>
                          {age.count} <span style={{ color: "#6B6B75", fontWeight: 500 }}>({age.percentage}%)</span>
                        </span>
                      </div>
                      <Progress aria-label={`Age group share: ${age.percentage}%`}
                        value={age.percentage}
                        size="sm"
                        bg="#F1F1F1"
                        sx={{ "& > div": { background: index % 2 === 0 ? "#111111" : "#A39AF5" } }}
                        borderRadius="full"
                      />
                    </div>
                  ))
                ) : (
                  <Text fontSize="12.5px" color="#6B6B75">
                    No age distribution data available
                  </Text>
                )}
              </div>
            </SurfacePanel>

            <SurfacePanel title="Visit frequency">
              <div style={{ height: "220px" }}>
                {visitFreqData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={visitFreqData}
                      layout="vertical"
                      margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F3" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: "#6B6B75" }} allowDecimals={false} axisLine={false} tickLine={false} />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: "#5C5C66" }} width={80} axisLine={false} tickLine={false} />
                      <RechartsTooltip content={<DarkChartTooltip />} cursor={{ fill: "#F7F7F9" }} />
                      <Bar dataKey="count" name="Patients" fill="#A39AF5" radius={[0, 8, 8, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Text fontSize="12.5px" color="#6B6B75">
                    No visit frequency data available
                  </Text>
                )}
              </div>
            </SurfacePanel>
          </div>
        )}

        {/* WORKFORCE ANALYTICS */}
        {showWorkforceAnalytics && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "18px",
            }}
          >
            <SurfacePanel title="Staff by department">
              <div style={{ height: "230px" }}>
                {empDeptData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={empDeptData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6B6B75" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#6B6B75" }} allowDecimals={false} axisLine={false} tickLine={false} />
                      <RechartsTooltip content={<DarkChartTooltip />} cursor={{ fill: "#F7F7F9" }} />
                      <Bar dataKey="count" name="Staff" fill="#111111" radius={[8, 8, 0, 0]} barSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Text fontSize="12.5px" color="#6B6B75">
                    No workforce data available
                  </Text>
                )}
              </div>
            </SurfacePanel>

            <SurfacePanel title="Role distribution">
              <div style={{ display: "grid", gap: "14px" }}>
                {employeeData?.distribution?.by_role?.length > 0 ? (
                  employeeData.distribution.by_role.map((r, index) => (
                    <div key={index}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px", fontSize: "12.5px" }}>
                        <span style={{ color: "#5C5C66", fontWeight: 500, textTransform: "capitalize" }}>
                          {r.role}
                        </span>
                        <span style={{ color: "#161616", fontWeight: 700 }}>
                          {r.count} <span style={{ color: "#6B6B75", fontWeight: 500 }}>({r.percentage}%)</span>
                        </span>
                      </div>
                      <Progress aria-label={`${r.role}: ${r.percentage}%`}
                        value={parseFloat(r.percentage)}
                        size="sm"
                        bg="#F1F1F1"
                        sx={{ "& > div": { background: index % 2 === 0 ? "#A6E89B" : "#111111" } }}
                        borderRadius="full"
                      />
                    </div>
                  ))
                ) : (
                  <Text fontSize="12.5px" color="#6B6B75">
                    No role distribution data available
                  </Text>
                )}
              </div>
            </SurfacePanel>
          </div>
        )}

        {/* FINANCIAL & BILLING INSIGHTS */}
        {showFinancialAnalytics && (
          <SurfacePanel
            title="Financial & billing insights"
            subtitle="Live hospital revenue, collections, payment methods, and discount utilization"
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                gap: "12px",
                marginBottom: "20px",
              }}
            >
              <MetricCard
                tone="green"
                icon={FileText}
                label="Total billed"
                value={formatCurrency(billingData?.summary?.total_billed_amount)}
                detail={`${billingData?.summary?.total_invoices ?? 0} invoices`}
              />
              <MetricCard
                tone="lavender"
                icon={TrendingUp}
                label="Payments received"
                value={formatCurrency(billingData?.summary?.total_payment_amount)}
                detail={`${billingData?.summary?.total_payments ?? 0} transactions`}
              />
              <MetricCard
                tone="cream"
                icon={Clock}
                label="Outstanding"
                value={formatCurrency(billingData?.summary?.total_unpaid_amount)}
                detail={`${billingData?.summary?.unpaid_invoices ?? 0} unpaid`}
              />
              <MetricCard
                icon={DollarSign}
                label="Avg invoice"
                value={formatCurrency(billingData?.summary?.avg_invoice_amount)}
                detail={`Collection ${billingData?.summary?.collection_efficiency?.toFixed(0) ?? 0}%`}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "18px",
              }}
            >
              <div style={{ height: "240px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={sortedBillingTrend}
                    margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="hxpPaidGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#A6E89B" stopOpacity={0.5} />
                        <stop offset="95%" stopColor="#A6E89B" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="hxpBilledGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#A39AF5" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#A39AF5" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "#6B6B75" }}
                      tickFormatter={formatDate}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#6B6B75" }}
                      tickFormatter={(val) => `₹${val > 999 ? `${(val / 1000).toFixed(0)}k` : val}`}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip
                      content={<DarkChartTooltip formatter={formatCurrency} labelFormatter={formatDate} />}
                    />
                    <Area
                      type="monotone"
                      dataKey="total_amount"
                      name="Billed"
                      stroke="#111111"
                      strokeWidth={2.2}
                      fill="url(#hxpBilledGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="paid_amount"
                      name="Collected"
                      stroke="#A39AF5"
                      strokeWidth={2.2}
                      fill="url(#hxpPaidGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div style={{ height: "240px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {paymentModeData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentModeData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={74}
                        innerRadius={48}
                        paddingAngle={3}
                      >
                        {paymentModeData.map((_, index) => (
                          <Cell
                            key={index}
                            fill={HXP_CHART_COLORS[index % HXP_CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<DarkChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: "12px", color: "#5C5C66" }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <Text fontSize="12.5px" color="#6B6B75">
                    No payment mode breakdown available
                  </Text>
                )}
              </div>
            </div>

            {discountData.length > 0 && (
              <div style={{ marginTop: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                  <Tag size={15} color="#4A3FD1" />
                  <strong style={{ fontSize: "13.5px", color: "#161616" }}>Discount utilization</strong>
                </div>
                <div className="hxp-table-wrap">
                  <table className="hxp-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Discount</th>
                        <th style={{ textAlign: "right" }}>Usage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {discountData.map((d) => (
                        <tr key={d.discount_id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{d.discount_code}</div>
                            <div style={{ fontSize: "12px", color: "#6B6B75" }}>{d.discount_name}</div>
                          </td>
                          <td>
                            <StatusBadge label={`${d.discount_value}% OFF`} tone="lavender" />
                          </td>
                          <td style={{ textAlign: "right", fontWeight: 600 }}>{d.usage_count} times</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </SurfacePanel>
        )}
      </div>

      {/* RIGHT CONTEXTUAL WHITE PANEL (Calendar + Schedule + Soft Cream Card) */}
      <RightContextPanel
        footer={
          <FeatureCard
            tone="cream"
            title="Operations & follow-up queue"
            subtitle={`${billingData?.summary?.unpaid_invoices ?? 0} unpaid invoices · ${
              todayVisitsList.length
            } active visits today`}
            arrowVariant="up-right"
            to="/active-visits"
          />
        }
      >
        {/* Month Header & Navigation */}
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "14px",
            }}
          >
            <strong style={{ fontSize: "16px", fontWeight: 700, color: "#161616" }}>
              {calendarAnchor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </strong>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <button
                type="button"
                className="hxp-circle-btn is-white"
                style={{ width: "32px", height: "32px", borderRadius: "10px" }}
                aria-label="Previous week"
                onClick={() => {
                  const next = new Date(calendarAnchor);
                  next.setDate(next.getDate() - 7);
                  setCalendarAnchor(next);
                }}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="hxp-circle-btn is-white"
                style={{ width: "32px", height: "32px", borderRadius: "10px" }}
                aria-label="Next week"
                onClick={() => {
                  const next = new Date(calendarAnchor);
                  next.setDate(next.getDate() + 7);
                  setCalendarAnchor(next);
                }}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          {/* 7-day strip */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px", textAlign: "center" }}>
            {weekDays.map((day) => {
              const isSelected = day.toDateString() === selectedDay.toDateString();
              const isToday = day.toDateString() === new Date().toDateString();
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  className="hxp-unstyled"
                  onClick={() => setSelectedDay(day)}
                  style={{
                    padding: "8px 4px",
                    borderRadius: "14px",
                    border: 0,
                    background: isSelected ? "#F3F3F6" : "transparent",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: isSelected ? "#161616" : "#6B6B75",
                      }}
                  >
                    {day.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}
                  </span>
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: isSelected ? 700 : 600,
                      color: "#161616",
                    }}
                  >
                    {day.getDate()}
                  </span>
                  <span
                    style={{
                      width: "5px",
                      height: "5px",
                      borderRadius: "50%",
                      background: isToday ? "#A39AF5" : "transparent",
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Today's / Selected Day Schedule List */}
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "10px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "13.5px", fontWeight: 700, color: "#161616" }}>
              Schedule & visits
            </h3>
            <Link to="/appointments" style={{ fontSize: "12px", fontWeight: 600, color: "#4A3FD1", padding: "10px 0 10px 10px" }}>
              View all
            </Link>
          </div>

          {scheduleItems.length > 0 ? (
            <div style={{ display: "grid", gap: "10px" }}>
              {scheduleItems.map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: "10px 12px",
                    borderRadius: "16px",
                    background: "#FAFAFC",
                    border: "1px solid #EFEFEF",
                    textDecoration: "none",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                    <div
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "50%",
                        background: "#F0EEFE",
                        color: "#4A3FD1",
                        display: "grid",
                        placeItems: "center",
                        fontSize: "12px",
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {item.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: "#161616",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.name}
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#6B6B75",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                    <span
                      style={{
                        padding: "4px 9px",
                        borderRadius: "999px",
                        background: "#FFFFFF",
                        border: "1px solid #EFEFEF",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#161616",
                      }}
                    >
                      {item.time}
                    </span>
                    <span
                      style={{
                        width: "22px",
                        height: "22px",
                        borderRadius: "50%",
                        background: item.completed ? "#16A34A" : "#111111",
                        color: "#FFFFFF",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      {item.completed ? <Check size={12} strokeWidth={2.6} /> : <Clock size={12} />}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: "18px 14px",
                borderRadius: "16px",
                background: "#F7F7F9",
                textAlign: "center",
                fontSize: "12.5px",
                color: "#6B6B75",
              }}
            >
              No appointments on this day.{" "}
              <Link to="/appointments" style={{ color: "#4A3FD1", fontWeight: 600, textDecoration: "underline" }}>
                Book an appointment
              </Link>
            </div>
          )}
        </div>
      </RightContextPanel>
    </div>
  );
};

export default ComprehensiveDashboard;
