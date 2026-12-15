import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  BedDouble,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { useToast } from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext";
import {
  FeatureCard,
  FilterPills,
  MetricCard,
  PageHeader,
  RightContextPanel,
  SearchField,
  StatusBadge,
  SurfacePanel,
} from "../components/hims";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDBedManagement = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [bedHierarchy, setBedHierarchy] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [buildingFilter, setBuildingFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("layout"); // "layout" | "list"
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const fetchHierarchy = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${BaseUrl}/beds-master/hierarchy?hospital_id=${hospitalId}`);
      if (Array.isArray(res.data)) {
        setBedHierarchy(res.data);
      }
    } catch (error) {
      console.error("Error fetching bed hierarchy:", error);
      toast({
        title: "Error loading beds",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHierarchy();
  }, [hospitalId]);

  const handleMarkCleaned = async (bedId, bedNumber) => {
    try {
      setActionLoadingId(bedId);
      const res = await axios.put(
        `${BaseUrl}/ipd/bed/${bedId}/mark-cleaned?hospital_id=${hospitalId}`
      );
      if (res.data?.success) {
        toast({
          title: "Bed Released",
          description: `Bed ${bedNumber} is now Clean and Available for new admissions.`,
          status: "success",
        });
        fetchHierarchy();
      }
    } catch (error) {
      toast({
        title: "Action Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const allBedsFlat = useMemo(() => {
    const list = [];
    bedHierarchy.forEach((bld) => {
      bld.floors?.forEach((fl) => {
        fl.wards?.forEach((wrd) => {
          wrd.beds?.forEach((b) => {
            list.push({
              ...b,
              building_name: bld.building_name,
              floor_name: fl.floor_name,
              ward_name: wrd.ward_name,
              room_name: null,
            });
          });
          wrd.rooms?.forEach((rm) => {
            rm.beds?.forEach((b) => {
              list.push({
                ...b,
                building_name: bld.building_name,
                floor_name: fl.floor_name,
                ward_name: wrd.ward_name,
                room_name: rm.room_name,
              });
            });
          });
        });
      });
    });
    return list;
  }, [bedHierarchy]);

  const buildings = useMemo(
    () => [...new Set(allBedsFlat.map((b) => b.building_name).filter(Boolean))],
    [allBedsFlat]
  );

  const filteredBeds = useMemo(() => {
    return allBedsFlat.filter((b) => {
      const matchBuilding = buildingFilter === "all" || b.building_name === buildingFilter;
      const matchStatus =
        statusFilter === "all" || b.status?.toLowerCase() === statusFilter.toLowerCase();
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        b.bed_number?.toLowerCase().includes(q) ||
        b.ward_name?.toLowerCase().includes(q) ||
        b.room_name?.toLowerCase().includes(q) ||
        b.building_name?.toLowerCase().includes(q) ||
        b.bed_type?.toLowerCase().includes(q);
      return matchBuilding && matchStatus && matchSearch;
    });
  }, [allBedsFlat, buildingFilter, statusFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      total: allBedsFlat.length,
      available: allBedsFlat.filter((b) => b.status === "Available").length,
      occupied: allBedsFlat.filter((b) => b.status === "Occupied").length,
      cleaning: allBedsFlat.filter((b) => b.status === "Cleaning").length,
      reserved: allBedsFlat.filter((b) => b.status === "Reserved").length,
      maintenance: allBedsFlat.filter((b) => b.status === "Maintenance").length,
    }),
    [allBedsFlat]
  );

  const occupancyPct = counts.total ? Math.round((100 * counts.occupied) / counts.total) : 0;

  return (
    <div className="hxp-split-layout">
      <div className="hxp-split-main">
        <PageHeader
          eyebrow="Inpatient / Bed management"
          title="Bed management"
          subtitle="Monitor ward occupancy, allocate beds, and release cleaned beds for admissions"
          actions={
            <>
              <button
                type="button"
                className="hxp-circle-btn is-white"
                onClick={fetchHierarchy}
                aria-label="Refresh beds"
              >
                <RefreshCw size={16} />
              </button>
              <Link to="/ipd/admission" className="hxp-pill-btn">
                <Plus size={16} />
                <span>Allocate bed</span>
              </Link>
            </>
          }
        />

        {/* Pastel KPI Tiles */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(175px, 100%), 1fr))",
            gap: "14px",
          }}
        >
          <MetricCard
            tone="cream"
            icon={BedDouble}
            label="Total beds"
            value={counts.total}
            detail="Configured capacity"
            onClick={() => setStatusFilter("all")}
          />
          <MetricCard
            tone="lavender"
            icon={Users}
            label="Occupied"
            value={counts.occupied}
            badge={`${occupancyPct}%`}
            detail="Active inpatients"
            onClick={() => setStatusFilter("occupied")}
          />
          <MetricCard
            tone="green"
            icon={CheckCircle2}
            label="Available"
            value={counts.available}
            detail="Ready for admission"
            onClick={() => setStatusFilter("available")}
          />
          <MetricCard
            icon={Sparkles}
            label="Cleaning & reserved"
            value={counts.cleaning + counts.reserved}
            detail={`${counts.cleaning} cleaning, ${counts.reserved} reserved`}
            onClick={() => setStatusFilter("cleaning")}
          />
        </div>

        {/* Filters Panel */}
        <SurfacePanel compact>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", flex: 1 }}>
              <div style={{ width: "min(320px, 100%)" }}>
                <SearchField
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Search bed #, ward, room, or type..."
                />
              </div>

              <select
                aria-label="Building filter"
                value={buildingFilter}
                onChange={(e) => setBuildingFilter(e.target.value)}
                style={{
                  height: "44px",
                  padding: "0 14px",
                  borderRadius: "12px",
                  border: "1px solid #E5E5E5",
                  background: "#FFFFFF",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                <option value="all">All buildings</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <select
                aria-label="Bed status filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  height: "44px",
                  padding: "0 14px",
                  borderRadius: "12px",
                  border: "1px solid #E5E5E5",
                  background: "#FFFFFF",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                <option value="all">All statuses</option>
                <option value="available">Available</option>
                <option value="occupied">Occupied</option>
                <option value="cleaning">Cleaning</option>
                <option value="reserved">Reserved</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>

            <FilterPills
              darkActive
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "layout", label: "Layout" },
                { value: "list", label: "List" },
              ]}
            />
          </div>
        </SurfacePanel>

        {/* Ward Layout / List */}
        <SurfacePanel
          title={`Ward beds (${filteredBeds.length})`}
          subtitle="Click a bed action to admit, view patient, or mark cleaned"
        >
          {loading ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#6B6B75" }}>
              Loading bed layout...
            </div>
          ) : filteredBeds.length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#6B6B75" }}>
              No beds match the selected filters.
            </div>
          ) : viewMode === "layout" ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(230px, 100%), 1fr))",
                gap: "14px",
              }}
            >
              {filteredBeds.map((bed) => {
                const isAvailable = bed.status === "Available";
                const isOccupied = bed.status === "Occupied";
                const isCleaning = bed.status === "Cleaning";
                const bgTop = isAvailable
                  ? "#EAF9E7"
                  : isOccupied
                  ? "#FEF2F2"
                  : isCleaning
                  ? "#FFFBEB"
                  : "#F0EEFE";

                return (
                  <article
                    key={bed.bed_id}
                    style={{
                      borderRadius: "12px",
                      border: "1px solid #EFEFEF",
                      background: "#FFFFFF",
                      overflow: "hidden",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "12px 14px",
                        background: bgTop,
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700 }}>
                        <BedDouble size={16} />
                        Bed {bed.bed_number}
                      </span>
                      <StatusBadge label={bed.status} />
                    </div>

                    <div style={{ padding: "14px", display: "grid", gap: "10px" }}>
                      <div style={{ fontSize: "13px", color: "var(--hx-ink-2)" }}>
                        <strong style={{ color: "#161616" }}>
                          {bed.bed_type || "General Ward"}
                        </strong>
                        <div style={{ marginTop: "3px", color: "#6B6B75" }}>
                          {[bed.building_name, bed.floor_name, bed.ward_name, bed.room_name]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </div>

                      {isCleaning && (
                        <button
                          type="button"
                          className="hxp-pill-btn is-sm"
                          disabled={actionLoadingId === bed.bed_id}
                          onClick={() => handleMarkCleaned(bed.bed_id, bed.bed_number)}
                        >
                          {actionLoadingId === bed.bed_id ? "Updating..." : "Mark Cleaned"}
                        </button>
                      )}
                      {isAvailable && (
                        <Link
                          to={`/ipd/admission?bed_id=${bed.bed_id}`}
                          className="hxp-pill-btn is-secondary is-sm"
                        >
                          Admit to Bed
                        </Link>
                      )}
                      {isOccupied && (
                        <Link to="/ipd/patients" className="hxp-pill-btn is-secondary is-sm">
                          View Patient
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="hxp-table-wrap">
              <table className="hxp-table">
                <thead>
                  <tr>
                    <th>Bed</th>
                    <th>Type</th>
                    <th>Building / Floor / Ward</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBeds.map((bed) => (
                    <tr key={bed.bed_id}>
                      <td>
                        <strong>{bed.bed_number}</strong>
                      </td>
                      <td>{bed.bed_type || "General"}</td>
                      <td>
                        {[bed.building_name, bed.floor_name, bed.ward_name, bed.room_name]
                          .filter(Boolean)
                          .join(" / ")}
                      </td>
                      <td>
                        <StatusBadge label={bed.status} />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        {bed.status === "Cleaning" ? (
                          <button
                            type="button"
                            className="hxp-pill-btn is-sm"
                            onClick={() => handleMarkCleaned(bed.bed_id, bed.bed_number)}
                          >
                            Mark Cleaned
                          </button>
                        ) : bed.status === "Available" ? (
                          <Link
                            to={`/ipd/admission?bed_id=${bed.bed_id}`}
                            className="hxp-pill-btn is-secondary is-sm"
                          >
                            Admit
                          </Link>
                        ) : (
                          <Link to="/ipd/patients" className="hxp-pill-btn is-secondary is-sm">
                            View
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfacePanel>
      </div>

      {/* Contextual Right Panel matching Bed Management Reference */}
      <RightContextPanel
        title="Bed occupancy"
        subtitle="Live capacity distribution"
        quickActions={[
          { label: "Admit patient", icon: Plus, to: "/ipd/admission", primary: true },
          { label: "Admitted patients", icon: Users, to: "/ipd/patients" },
          { label: "Bed chart timeline", icon: Building2, to: "/ipd/bed-chart" },
          { label: "Discharge clearance", icon: ClipboardCheck, to: "/ipd/clearance" },
        ]}
        footer={
          <FeatureCard
            tone="cream"
            tag="HOUSEKEEPING"
            title="Beds pending cleaning"
            subtitle={`${counts.cleaning} beds awaiting housekeeping release`}
            arrowVariant="up-right"
            onClick={() => setStatusFilter("cleaning")}
          />
        }
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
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
                textAlign: "center",
                lineHeight: 1.1,
              }}
            >
              <strong style={{ fontSize: "16px" }}>{occupancyPct}%</strong>
            </div>
          </div>

          <div style={{ display: "grid", gap: "7px", fontSize: "14px", flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Occupied</span>
              <strong>{counts.occupied}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Available</span>
              <strong>{counts.available}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Cleaning</span>
              <strong>{counts.cleaning}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Reserved</span>
              <strong>{counts.reserved}</strong>
            </div>
          </div>
        </div>
      </RightContextPanel>
    </div>
  );
};

export default IPDBedManagement;
