import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import axios from "axios";
import { Flex, Progress, Spinner, Text, VStack, useToast } from "@chakra-ui/react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "../../components/rechartsCompat";
import { useAuth } from "../../context/AuthContext";
import {
  DataTable,
  FeatureCard,
  FilterPills,
  MetricCard,
  PageHeader,
  RightContextPanel,
  StatusBadge,
  SurfacePanel,
} from "../../components/hims";

const BaseUrl = import.meta.env.VITE_API_URL;

const BillingDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const toast = useToast();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  const fetchStats = async (sDate = null, eDate = null) => {
    setLoading(true);
    try {
      const params = { hospital_id: hospitalId };
      if (sDate) params.start_date = sDate;
      if (eDate) params.end_date = eDate;

      const response = await axios.get(`${BaseUrl}/new-billing/invoice-statistics`, { params });

      if (response.data.success) {
        setStats(response.data.data);
      } else {
        throw new Error(response.data.message || "Failed to fetch statistics");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message || "Failed to fetch billing statistics",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) fetchStats();
  }, [hospitalId]);

  const handleQuickFilter = (filter) => {
    setActiveFilter(filter);
    const today = new Date();
    let sDate = null;
    let eDate = null;

    if (filter === "today") {
      sDate = today.toLocaleDateString("en-CA");
      eDate = today.toLocaleDateString("en-CA");
    } else if (filter === "month") {
      sDate = new Date(today.getFullYear(), today.getMonth(), 1).toLocaleDateString("en-CA");
      eDate = new Date(today.getFullYear(), today.getMonth() + 1, 0).toLocaleDateString("en-CA");
    } else if (filter === "year") {
      sDate = new Date(today.getFullYear(), 0, 1).toLocaleDateString("en-CA");
      eDate = new Date(today.getFullYear(), 11, 31).toLocaleDateString("en-CA");
    }

    setStartDate(sDate || "");
    setEndDate(eDate || "");
    fetchStats(sDate, eDate);
  };

  const handleCustomFilter = () => {
    setActiveFilter("custom");
    if (startDate && endDate) {
      fetchStats(startDate, endDate);
    } else {
      toast({
        title: "Validation Error",
        description: "Please select both start and end dates.",
        status: "warning",
        duration: 2000,
      });
    }
  };

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const sortedDailySummary = stats?.daily_summary
    ? [...stats.daily_summary].sort((a, b) => new Date(a.date) - new Date(b.date))
    : [];

  if (loading && !stats) {
    return (
      <Flex justify="center" align="center" minH="60vh">
        <VStack spacing={3}>
          <Spinner size="lg" color="#111111" thickness="3px" />
          <Text color="#6B6B75" fontSize="13px">
            Loading billing analytics...
          </Text>
        </VStack>
      </Flex>
    );
  }

  const summary = stats?.summary || {};
  const effPct = Math.round(summary.collection_efficiency || 0);

  return (
    <div className="hxp-split-layout">
      <div className="hxp-split-main">
        <PageHeader
          eyebrow="Finance / Billing dashboard"
          title="Billing & revenue"
          subtitle="Monitor hospital financial performance, collections, and outstanding balances"
          actions={
            <>
              <FilterPills
                value={activeFilter}
                onChange={handleQuickFilter}
                options={[
                  { value: "today", label: "Today" },
                  { value: "month", label: "This Month" },
                  { value: "year", label: "This Year" },
                  { value: "all", label: "All Time" },
                ]}
              />
            </>
          }
        />

        {/* Custom Date Range Strip */}
        <SurfacePanel compact>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "14px", fontWeight: 600, color: "#5C5C66" }}>
              Custom range:
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{
                height: "36px",
                padding: "0 12px",
                borderRadius: "12px",
                border: "1px solid #E5E5E5",
                fontSize: "14px",
              }}
            />
            <span style={{ fontSize: "13px", color: "#6B6B75" }}>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{
                height: "36px",
                padding: "0 12px",
                borderRadius: "12px",
                border: "1px solid #E5E5E5",
                fontSize: "14px",
              }}
            />
            <button type="button" className="hxp-pill-btn is-sm" onClick={handleCustomFilter}>
              Apply
            </button>
          </div>
        </SurfacePanel>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))",
            gap: "14px",
          }}
        >
          <MetricCard
            tone="green"
            icon={FileText}
            label="Total billed"
            value={formatCurrency(summary.total_billed_amount)}
            detail={`${summary.total_invoices || 0} invoices`}
          />
          <MetricCard
            tone="lavender"
            icon={CheckCircle2}
            label="Total collected"
            value={formatCurrency(summary.total_payment_amount)}
            detail={`${summary.paid_invoices || 0} paid invoices`}
          />
          <MetricCard
            tone="cream"
            icon={Clock}
            label="Outstanding"
            value={formatCurrency(summary.total_unpaid_amount)}
            detail={`${summary.unpaid_invoices || 0} unpaid invoices`}
          />
          <MetricCard
            icon={TrendingUp}
            label="Collection efficiency"
            value={`${summary.collection_efficiency?.toFixed(1) || 0}%`}
            detail={`Avg: ${formatCurrency(summary.avg_invoice_amount)}`}
          />
        </div>

        <SurfacePanel
          title="Daily billing vs payments"
          right={
            <div style={{ display: "flex", gap: "14px", fontSize: "13px", color: "#5C5C66" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#111111" }} />
                Billed
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#A39AF5" }} />
                Collected
              </span>
            </div>
          }
        >
          <div style={{ height: "260px", width: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sortedDailySummary} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="hxpBillArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#111111" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#111111" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="hxpPaidArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A39AF5" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#A39AF5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "#6B6B75" }}
                  tickFormatter={(d) =>
                    new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
                  }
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
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E5E5E5",
                    fontSize: "13px",
                  }}
                  formatter={(value) => formatCurrency(value)}
                />
                <Area
                  type="monotone"
                  dataKey="total_amount"
                  name="Billed"
                  stroke="#111111"
                  strokeWidth={2.2}
                  fill="url(#hxpBillArea)"
                />
                <Area
                  type="monotone"
                  dataKey="paid_amount"
                  name="Collected"
                  stroke="#A39AF5"
                  strokeWidth={2.2}
                  fill="url(#hxpPaidArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SurfacePanel>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))",
            gap: "18px",
          }}
        >
          <SurfacePanel title="Top patients by revenue">
            <DataTable
              rows={stats?.top_patients || []}
              rowKey={(p) => p.patient_id}
              emptyMessage="No patient billing records yet."
              columns={[
                {
                  key: "name",
                  label: "Patient",
                  render: (p) => (
                    <div>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: "13px", color: "#6B6B75" }}>UMR: {p.umr_no}</div>
                    </div>
                  ),
                },
                {
                  key: "total_billed",
                  label: "Billed",
                  align: "right",
                  render: (p) => formatCurrency(p.total_billed),
                },
                {
                  key: "total_paid",
                  label: "Paid",
                  align: "right",
                  render: (p) => (
                    <span style={{ color: "#166534", fontWeight: 600 }}>
                      {formatCurrency(p.total_paid)}
                    </span>
                  ),
                },
                {
                  key: "total_unpaid",
                  label: "Unpaid",
                  align: "right",
                  render: (p) => (
                    <span style={{ color: "#B91C1C", fontWeight: 600 }}>
                      {formatCurrency(p.total_unpaid)}
                    </span>
                  ),
                },
              ]}
            />
          </SurfacePanel>

          <SurfacePanel title="Discount utilization">
            <DataTable
              rows={stats?.discount_stats || []}
              rowKey={(d) => d.discount_id}
              emptyMessage="No discount codes configured."
              columns={[
                {
                  key: "discount_code",
                  label: "Code",
                  render: (d) => (
                    <div>
                      <strong>{d.discount_code}</strong>
                      <div style={{ fontSize: "13px", color: "#6B6B75" }}>{d.discount_name}</div>
                    </div>
                  ),
                },
                {
                  key: "discount_value",
                  label: "Rate",
                  render: (d) => <StatusBadge label={`${d.discount_value}%`} tone="lavender" />,
                },
                {
                  key: "usage_count",
                  label: "Usage",
                  align: "right",
                  render: (d) => `${d.usage_count} times`,
                },
              ]}
            />
          </SurfacePanel>
        </div>
      </div>

      <RightContextPanel
        title="Collection health"
        subtitle="Payment mode distribution"
        quickActions={[
          { label: "Create / manage bills", icon: Plus, to: "/billing", primary: true },
          { label: "Payments", icon: CreditCard, to: "/payment" },
          { label: "Quotations", icon: Receipt, to: "/quotations" },
          { label: "Accounting gateway", icon: Wallet, to: "/finance/dashboard" },
        ]}
        footer={
          <FeatureCard
            tone="cream"
            tag="COLLECTIONS"
            title="Pending invoice follow-up"
            subtitle={`${summary.unpaid_invoices || 0} unpaid invoices totaling ${formatCurrency(
              summary.total_unpaid_amount
            )}`}
            arrowVariant="up-right"
            to="/billing"
          />
        }
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "92px",
              height: "92px",
              borderRadius: "50%",
              background: `conic-gradient(#111111 ${effPct}%, #EFEFEF 0)`,
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "50%",
                background: "#FFFFFF",
                display: "grid",
                placeItems: "center",
                fontSize: "16px",
                fontWeight: 700,
              }}
            >
              {effPct}%
            </div>
          </div>
          <div style={{ fontSize: "14px", color: "#5C5C66" }}>
            <strong style={{ display: "block", fontSize: "14px", color: "#161616" }}>
              Collection rate
            </strong>
            Across {summary.total_invoices || 0} total invoices
          </div>
        </div>

        <div style={{ display: "grid", gap: "12px" }}>
          {Object.entries(stats?.payment_modes || {}).map(([mode, data]) => {
            const total = summary.total_payment_amount || 1;
            const percentage = (data.total_amount / total) * 100;
            return (
              <div key={mode}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "14px",
                    marginBottom: "4px",
                  }}
                >
                  <span style={{ textTransform: "capitalize", fontWeight: 600, color: "#5C5C66" }}>
                    {mode}
                  </span>
                  <strong style={{ color: "#161616" }}>{formatCurrency(data.total_amount)}</strong>
                </div>
                <Progress
                  value={percentage}
                  size="xs"
                  bg="#F1F1F1"
                  sx={{ "& > div": { background: "#A39AF5" } }}
                  borderRadius="full"
                />
                <div style={{ fontSize: "13px", color: "#6B6B75", marginTop: "2px" }}>
                  {data.count} transactions
                </div>
              </div>
            );
          })}
          {Object.keys(stats?.payment_modes || {}).length === 0 && (
            <div style={{ fontSize: "14px", color: "#6B6B75" }}>No payment records yet.</div>
          )}
        </div>
      </RightContextPanel>
    </div>
  );
};

export default BillingDashboard;
