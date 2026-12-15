import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  AlertTriangle,
  Ban,
  ClipboardList,
  DollarSign,
  Package,
  Pill,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  Button,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  Textarea,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import DispensingReceiptModal from "./DispensingReceiptModal";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";
import {
  DataTable,
  FeatureCard,
  MetricCard,
  PageHeader,
  RightContextPanel,
  SearchField,
  StatusBadge,
  SurfacePanel,
} from "../components/hims";

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const PharmacyDashboard = () => {
  const { user } = useAuth();
  const toast = useToast();
  // hospital admins only: the server enforces this on PUT /hospital-info/:id
  const isAdmin = String(user?.role || "").toLowerCase().split(",").some((r) => r.trim() === "admin");
  const [licence, setLicence] = useState("");

  useEffect(() => {
    if (!isAdmin || !user?.hospital_id) return;
    axios
      .get(`${BaseUrl}/hospital-info/${user.hospital_id}`)
      .then((res) => setLicence(res.data.data?.drug_license_no || ""))
      .catch((err) => console.error("Error loading drug licence:", err));
  }, [isAdmin, user?.hospital_id]);

  const saveLicence = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${BaseUrl}/hospital-info/${user.hospital_id}`, { drug_license_no: licence.trim() });
      toast({ title: "Drug licence number saved", status: "success" });
    } catch (err) {
      toast({ title: err.response?.data?.message || "Could not save licence number", status: "error" });
    }
  };
  const hospitalId = user?.hospital_id || 1;

  const {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
    pendingIndentsCount,
  } = usePharmacyStore();

  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const {
    isOpen: isReceiptOpen,
    onOpen: onReceiptOpen,
    onClose: onReceiptClose,
  } = useDisclosure();

  const [dispenseToCancel, setDispenseToCancel] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const {
    isOpen: isCancelOpen,
    onOpen: onCancelOpen,
    onClose: onCancelClose,
  } = useDisclosure();

  useEffect(() => {
    fetchMetrics();
  }, [hospitalId, selectedStoreId]);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      let url = `${BaseUrl}/pharmacy/dashboard?hospital_id=${hospitalId}`;
      if (selectedStoreId) url += `&store_id=${selectedStoreId}`;

      const res = await axios.get(url);
      if (res.data.success) {
        setMetrics(res.data.data);
      }
    } catch (err) {
      console.error("Error fetching pharmacy dashboard metrics:", err);
      toast({
        title: "Failed to load dashboard metrics",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenReceipt = async (dispenseId) => {
    try {
      const res = await axios.get(`${BaseUrl}/pharmacy/dispense/${dispenseId}`);
      if (res.data.success) {
        setSelectedReceipt(res.data.data);
        onReceiptOpen();
      }
    } catch (err) {
      console.error("Error fetching dispense receipt:", err);
      toast({ title: "Failed to load receipt details", status: "error" });
    }
  };

  const handleInitiateCancel = (dispense) => {
    setDispenseToCancel(dispense);
    setCancelReason("");
    onCancelOpen();
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      toast({
        title: "Cancellation reason required",
        description: "Please specify why this dispensing transaction is being cancelled",
        status: "warning",
      });
      return;
    }

    setCancelLoading(true);
    try {
      const res = await axios.post(
        `${BaseUrl}/pharmacy/dispense/${dispenseToCancel.dispense_id}/cancel`,
        {
          cancellation_reason: cancelReason,
          cancelled_by: user?.employee_id || user?.id || 1,
          hospital_id: hospitalId,
        }
      );

      if (res.data.success) {
        toast({
          title: "Dispensing Cancelled",
          description: "Stock has been restored and billing was reversed.",
          status: "success",
        });
        onCancelClose();
        fetchMetrics();
      }
    } catch (err) {
      console.error("Cancellation error:", err);
      toast({
        title: "Cancellation Failed",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setCancelLoading(false);
    }
  };

  const recentList = metrics?.recent_dispenses || [];
  const filteredRecent = recentList.filter((d) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      d.dispense_number?.toLowerCase().includes(q) ||
      d.invoice_number?.toLowerCase().includes(q) ||
      d.first_name?.toLowerCase().includes(q) ||
      d.last_name?.toLowerCase().includes(q) ||
      d.umr_no?.toLowerCase().includes(q) ||
      d.store_name?.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      key: "dispense_number",
      label: "Dispense Ref",
      render: (item) => (
        <div>
          <strong style={{ color: "#4A3FD1" }}>{item.dispense_number}</strong>
          <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>{item.dispense_type}</div>
        </div>
      ),
    },
    {
      key: "patient",
      label: "Patient / UMR",
      render: (item) => (
        <div>
          <div style={{ fontWeight: 700, color: "#161616" }}>
            {item.first_name ? `${item.first_name} ${item.last_name || ""}` : "Walk-in OTC"}
          </div>
          <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>UMR {item.umr_no || "N/A"}</div>
        </div>
      ),
    },
    {
      key: "invoice_number",
      label: "Invoice #",
      render: (item) => item.invoice_number || "—",
    },
    {
      key: "store_name",
      label: "Store",
      render: (item) => item.store_name || "Main Pharmacy",
    },
    {
      key: "net_amount",
      label: "Net Amount",
      align: "right",
      render: (item) => (
        <strong style={{ color: "#161616" }}>
          ₹{parseFloat(item.net_amount || 0).toFixed(2)}
        </strong>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (item) => <StatusBadge label={item.status} />,
    },
    {
      key: "created_at",
      label: "Dispensed At",
      render: (item) => (
        <div>
          <div>{new Date(item.created_at).toLocaleDateString()}</div>
          <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>
            {new Date(item.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
        </div>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (item) => (
        <div style={{ display: "inline-flex", gap: "6px" }}>
          <button
            type="button"
            className="hxp-circle-btn is-white"
            style={{ width: "32px", height: "32px" }}
            title="View & Print Receipt"
            aria-label="View Receipt"
            onClick={() => handleOpenReceipt(item.dispense_id)}
          >
            <Receipt size={14} />
          </button>
          {item.status !== "CANCELLED" && (
            <button
              type="button"
              className="hxp-circle-btn is-white"
              style={{ width: "32px", height: "32px", color: "#B91C1C" }}
              title="Cancel & Reverse Dispensing"
              aria-label="Cancel Dispense"
              onClick={() => handleInitiateCancel(item)}
            >
              <Ban size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="hxp-split-layout">
      <div className="hxp-split-main">
        <PageHeader
          eyebrow="Pharmacy / Operations"
          title="Pharmacy dashboard"
          subtitle="Overview of pharmacy sales, prescriptions, ward indents, and batch expiry"
          actions={
            <>
              {stores.length > 0 && (
                <select
                  aria-label="Select store"
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  style={{
                    height: "38px",
                    padding: "0 14px",
                    borderRadius: "999px",
                    border: "1px solid #E5E5E5",
                    background: "#FFFFFF",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  <option value="">All Stores</option>
                  {stores.map((s) => (
                    <option key={s.store_id} value={s.store_id}>
                      {s.store_name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className="hxp-circle-btn is-white"
                onClick={fetchMetrics}
                aria-label="Refresh pharmacy dashboard"
              >
                <RefreshCw size={16} />
              </button>
              <Link to="/pharmacy/dispense" className="hxp-pill-btn">
                <Plus size={16} />
                <span>New dispense</span>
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
            icon={DollarSign}
            label="Today's sales"
            value={`₹${parseFloat(metrics?.today_sales || 0).toLocaleString(undefined, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}`}
            detail={`${metrics?.today_dispenses || 0} bills generated`}
          />
          <MetricCard
            tone="lavender"
            icon={ClipboardList}
            label="Doctor prescriptions"
            value={metrics?.pending_prescriptions || 0}
            detail="Pending fulfillment"
            onClick={() => (window.location.href = "/pharmacy/prescriptions")}
          />
          <MetricCard
            tone="cream"
            icon={Package}
            label="Ward requisitions"
            value={metrics?.pending_ward_requests || 0}
            detail="Awaiting review"
          />
          <MetricCard
            icon={AlertTriangle}
            label="Expiry alerts"
            value={`${metrics?.expired_batches || 0} Expired`}
            detail={`+${metrics?.near_expiry_batches || 0} near expiry (<30d)`}
          />
        </div>

        {isAdmin && (
          <SurfacePanel title="Drug licence number" subtitle="Printed on every pharmacy receipt">
            <form onSubmit={saveLicence} style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              <input
                aria-label="Drug licence number"
                value={licence}
                maxLength={100}
                onChange={(e) => setLicence(e.target.value)}
                placeholder="As written on your licence"
                style={{ flex: "1 1 220px", height: "38px", padding: "0 14px", borderRadius: "999px", border: "1px solid var(--hx-line-soft)", fontSize: "13px" }}
              />
              <button type="submit" className="hxp-pill-btn">Save</button>
            </form>
          </SurfacePanel>
        )}

        <SurfacePanel
          title="Recent dispensing transactions"
          subtitle={`${filteredRecent.length} of ${recentList.length} records`}
          right={
            <div style={{ width: "min(340px, 100%)" }}>
              <SearchField
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Search dispense #, invoice #, patient, UMR..."
              />
            </div>
          }
        >
          <DataTable
            columns={columns}
            rows={filteredRecent}
            rowKey={(item) => item.dispense_id}
            loading={loading && !metrics}
            emptyMessage="No dispensing transactions found."
          />
        </SurfacePanel>
      </div>

      <RightContextPanel
        title={selectedStore ? selectedStore.store_name : "All Pharmacy Stores"}
        subtitle={
          pendingIndentsCount > 0
            ? `${pendingIndentsCount} pending ward indents`
            : "Store fulfillment & stock quick links"
        }
        quickActions={[
          { label: "New dispense", icon: Plus, to: "/pharmacy/dispense", primary: true },
          { label: "Doctor prescriptions", icon: ClipboardList, to: "/pharmacy/prescriptions" },
          { label: "Ward indents", icon: Package, to: "/pharmacy/requests" },
          { label: "Medicine returns", icon: RotateCcw, to: "/pharmacy/returns" },
          { label: "Stock & expiry", icon: Pill, to: "/pharmacy/stock" },
        ]}
        footer={
          <FeatureCard
            tone="cream"
            tag="INVENTORY"
            title="Batch & expiry monitor"
            subtitle={`${metrics?.near_expiry_batches || 0} near-expiry batches under 30 days`}
            arrowVariant="up-right"
            to="/pharmacy/stock"
          />
        }
      />

      <DispensingReceiptModal
        isOpen={isReceiptOpen}
        onClose={onReceiptClose}
        dispenseData={selectedReceipt}
      />

      <Modal isOpen={isCancelOpen} onClose={onCancelClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            Cancel Dispensing #{dispenseToCancel?.dispense_number}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <div
              style={{
                marginBottom: "14px",
                padding: "12px",
                background: "#FEF2F2",
                borderRadius: "12px",
                border: "1px solid #FECACA",
              }}
            >
              <Text fontSize="14px" fontWeight="700" color="var(--hx-danger)">
                Permanent Stock & Billing Reversal
              </Text>
              <Text fontSize="13px" color="var(--hx-danger)" mt="4px">
                Cancelling will restock dispensed batches in inventory, mark the bill void, and record an audit log.
              </Text>
            </div>

            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="6px">
              Cancellation Reason *
            </Text>
            <Textarea
              placeholder="e.g. Wrong medicine batch selected, Doctor cancelled order..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onClick={onCancelClose}>
              Close
            </Button>
            <Button
              bg="#B91C1C"
              color="white"
              isLoading={cancelLoading}
              _hover={{ bg: "#B91C1C" }}
              onClick={handleConfirmCancel}
            >
              Confirm Cancellation
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
};

export default PharmacyDashboard;
