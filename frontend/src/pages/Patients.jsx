import PatientRecord from "../components/PatientRecord";
import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Avatar,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Portal,
  useToast,
} from "@chakra-ui/react";
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { patientAPI } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { useWorkspacePage } from "../context/WorkspacePages";
import EditFormModal from "../components/ui/EditFormModal/EditFormModal";
import AbdmPatientPanel from "./AbdmPatientPanel";
import { SHOW_ABDM } from "../utils/api";
import {
  FeatureCard,
  MetricCard,
  PageHeader,
  RightContextPanel,
  StatusBadge,
} from "../components/hims";
import "./patients.css";
import { burst, swipe } from "../components/motion/effects";
import { csv } from "../components/motion/csv";

const pageSize = 12;
const nameOf = (p) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unnamed patient";
const dateOf = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

function ageOf(p) {
  if (!p.date_of_birth) return p.age ?? "—";
  const today = new Date();
  const birth = new Date(p.date_of_birth);
  if (Number.isNaN(birth.getTime())) return "—";
  const beforeBirthday =
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate());
  return today.getFullYear() - birth.getFullYear() - Number(beforeBirthday);
}

function PatientAvatar({ patient, size = "sm" }) {
  const base = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;
  const src =
    patient.photo_url &&
    new URL(patient.photo_url, new URL(base, window.location.origin)).href;
  return (
    <Avatar
      size={size}
      name={nameOf(patient)}
      src={src || undefined}
      bg="#F0EEFE"
      color="#4A3FD1"
    />
  );
}

function Details({ patient, onClose, onEdit }) {
  const groups = [
    [
      "Demographics",
      [
        ["Date of birth", dateOf(patient.date_of_birth)],
        ["Age", ageOf(patient)],
        ["Gender", patient.gender],
        ["Blood group", patient.blood_group],
        ["Occupation", patient.occupation],
      ],
    ],
    [
      "Contact",
      [
        ["Phone", patient.phone_number],
        ["Emergency phone", patient.emergency_contact_no],
        ["Email", patient.email_id],
      ],
    ],
    [
      "Address",
      [
        ["Street", patient.address_line1],
        ["Landmark", patient.landmark],
        ["City", patient.city],
        ["State", patient.state],
        ["Postal code", patient.postal_code],
        ["Country", patient.country],
      ],
    ],
  ];
  return (
    <Drawer placement="right" size="md" isOpen onClose={onClose}>
      <DrawerOverlay bg="rgba(13, 11, 22, 0.42)" />
      <DrawerContent maxW="min(100vw, 510px)" borderLeftRadius="24px">
        <DrawerHeader borderBottomWidth="1px" borderColor="#EFEFEF" pr={12}>
          <div className="pt-identity">
            <PatientAvatar patient={patient} />
            <div>
              <h2>{nameOf(patient)}</h2>
              <small>UMR {patient.umr_no || "—"}</small>
            </div>
          </div>
        </DrawerHeader>
        <DrawerCloseButton aria-label="Close patient details" />
        <DrawerBody py={5}>
          <button className="hxp-pill-btn is-sm pt-edit" onClick={onEdit}>
            <Pencil size={14} />
            <span>Edit patient</span>
          </button>
          {groups.map(([title, fields]) => (
            <section key={title} className="pt-detail">
              <h3>{title}</h3>
              <dl>
                {fields.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}

export default function Patients() {
  const { user } = useAuth();
  const hospital = user.hospital_id;
  const canRegister = useWorkspacePage("/add-patient/basic");
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [blood, setBlood] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [record, setRecord] = useState(null);
  const [previewPatient, setPreviewPatient] = useState(null);
  const [mode, setMode] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [picked, setPicked] = useState(() => new Set());
  const tick = (ids, on) => setPicked((old) => {
    const next = new Set(old);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    return next;
  });
  const cancelRef = useRef(null);
  const request = useRef(0);
  const toast = useToast();

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(false);
    patientAPI
      .getAllPatients(hospital)
      .then(({ data }) => {
        if (current) {
          const list = data.patients || data || [];
          setPatients(list);
          if (list.length > 0) setPreviewPatient(list[0]);
        }
      })
      .catch(() => {
        if (current) setError(true);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
      request.current++;
    };
  }, [hospital, attempt]);

  const term = search.trim().toLowerCase();
  const filtered = patients.filter(
    (p) =>
      (!blood || p.blood_group === blood) &&
      [nameOf(p), p.umr_no, p.phone_number, p.email_id].some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(term)
      )
  );
  const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, lastPage);
  const start = (currentPage - 1) * pageSize;

  const [abdm, setAbdm] = useState(null);
  const close = () => {
    request.current++;
    setMode("");
    setRecord(null);
  };

  const openRecord = async (p, next) => {
    setPreviewPatient(p);
    const id = ++request.current;
    setMode("loading");
    try {
      const { data } = await patientAPI.getPatientById(p.patient_id, hospital);
      if (id === request.current) {
        setRecord(data.patient);
        setPreviewPatient(data.patient);
        setMode(next);
      }
    } catch {
      if (id === request.current) {
        close();
        toast({ title: "Could not load patient details", status: "error" });
      }
    }
  };

  const save = async (id, values) => {
    const { data } = await patientAPI.updatePatient(id, values);
    setPatients((list) =>
      list.map((p) => (p.patient_id === id ? { ...p, ...data.patient } : p))
    );
    if (previewPatient?.patient_id === id) {
      setPreviewPatient((prev) => ({ ...prev, ...data.patient }));
    }
    toast({ title: "Patient updated", status: "success" });
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await patientAPI.deletePatient(record.patient_id);
      setPatients((list) =>
        list.filter((p) => p.patient_id !== record.patient_id)
      );
      if (previewPatient?.patient_id === record.patient_id) {
        setPreviewPatient(null);
      }
      close();
      toast({ title: "Patient removed", status: "success" });
    } catch {
      toast({ title: "Could not delete patient", status: "error" });
    } finally {
      setDeleting(false);
    }
  };

  const bloodGroupsCount = new Set(
    patients.map((p) => p.blood_group).filter(Boolean)
  ).size;

  const chosen = patients.filter((p) => picked.has(p.patient_id));
  const shown = filtered.slice(start, start + pageSize).map((p) => p.patient_id);
  const copyPhones = async () => {
    const phones = chosen.map((p) => p.phone_number).filter(Boolean);
    try {
      await navigator.clipboard.writeText(phones.join(", "));
      burst(innerWidth / 2, innerHeight - 60);
      toast({ title: `${phones.length} phone number${phones.length === 1 ? "" : "s"} copied`, status: "success" });
    } catch { toast({ title: "Could not copy", status: "error" }); }
  };
  const download = () => {
    const rows = [["Name", "UMR", "Phone", "Gender", "Blood group"], ...chosen.map((p) => [nameOf(p), p.umr_no, p.phone_number, p.gender, p.blood_group])];
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["\ufeff" + csv(rows)], { type: "text/csv" })), download: "patients.csv" });
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="hxp-split-layout">
      <div className="hxp-split-main">
        <PageHeader
          eyebrow="Patients / Directory"
          title="Patient directory"
          subtitle="Search, review demographics, and manage registered patient profiles"
          actions={
            canRegister && (
              <Link to="/add-patient/basic" className="hxp-pill-btn">
                <Plus size={16} />
                <span>Register patient</span>
              </Link>
            )
          }
        />

        <p style={{ margin: "0 0 14px", fontSize: "14px", color: "var(--hx-ink-2)" }}>
          <strong style={{ color: "var(--hx-ink)" }}>{patients.length}</strong> registered
          {filtered.length !== patients.length && (
            <> · <strong style={{ color: "var(--hx-ink)" }}>{filtered.length}</strong> match{blood ? ` blood group ${blood}` : " your search"}</>
          )}
          {bloodGroupsCount > 0 && <> · {bloodGroupsCount} blood groups on file</>}
          {user?.role?.toLowerCase() === "admin" && <> · <Link to="/privacy-requests" style={{ textDecoration: "underline" }}>Data requests and access log</Link></>}
        </p>

        <div className="pt-panel">
          <div className="pt-tools">
            <label className="pt-search">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search patients"
                placeholder="Search name, UMR, phone or email"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <select
              aria-label="Blood group filter"
              value={blood}
              onChange={(e) => {
                setBlood(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All blood groups</option>
              {[...new Set(patients.map((p) => p.blood_group).filter(Boolean))]
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
            {!loading && !error && (
              <span className="pt-count">
                {filtered.length} {filtered.length === 1 ? "patient" : "patients"}
              </span>
            )}
          </div>

          {loading ? (
            <p className="pt-message" role="status">
              Loading patients…
            </p>
          ) : error ? (
            <div className="pt-message" role="alert">
              Could not load the directory.{" "}
              <button onClick={() => setAttempt((n) => n + 1)}>Retry</button>
            </div>
          ) : !filtered.length ? (
            <div className="pt-message">
              {patients.length ? (
                <>
                  No patients match these filters.{" "}
                  <button
                    onClick={() => {
                      setSearch("");
                      setBlood("");
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </button>
                </>
              ) : (
                "No patients registered."
              )}
            </div>
          ) : (
            <>
              <table className="pt-table">
                <thead>
                  <tr>
                    <th scope="col">
                      <input type="checkbox" aria-label="Select all on this page" checked={shown.every((id) => picked.has(id))} onChange={(e) => tick(shown, e.target.checked)} />
                    </th>
                    {[
                      "Patient",
                      "Demographics",
                      "Contact",
                      "Blood group",
                      "Registered",
                      "Actions",
                    ].map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(start, start + pageSize).map((p) => (
                    <tr
                      key={p.patient_id}
                      className="hx-swipe"
                      {...swipe({ onRight: p.phone_number ? () => window.location.assign(`tel:${p.phone_number}`) : undefined, onLeft: () => openRecord(p, "view") })}
                      onClick={() => setPreviewPatient(p)}
                      style={{
                        background:
                          previewPatient?.patient_id === p.patient_id
                            ? "#F7F6FE"
                            : undefined,
                      }}
                    >
                      <td className="pt-pick" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" aria-label={"Select " + nameOf(p)} checked={picked.has(p.patient_id)} onChange={(e) => tick([p.patient_id], e.target.checked)} />
                      </td>
                      <td>
                        <button
                          className="pt-identity"
                          onClick={(e) => {
                            e.stopPropagation();
                            openRecord(p, "view");
                          }}
                        >
                          <PatientAvatar patient={p} />
                          <span>
                            <strong>{nameOf(p)}</strong>
                            <small>UMR {p.umr_no || "—"}</small>
                          </span>
                        </button>
                      </td>
                      <td data-label="Demographics">
                        {p.dob_estimated ? "about " : ""}{ageOf(p)}
                        {ageOf(p) !== "—" ? " yrs" : ""}, {p.gender || "—"}
                        {p.occupation && <small>{p.occupation}</small>}
                      </td>
                      <td data-label="Contact">
                        {p.phone_number || "—"}
                        {p.email_id && <small>{p.email_id}</small>}
                      </td>
                      <td data-label="Blood group">
                        {p.blood_group ? (
                          <StatusBadge label={p.blood_group} tone="lavender" />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td data-label="Registered">
                        {dateOf(p.created_at || p.CreatedAt)}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <PatientRecord patientId={p.patient_id} mr={2} />
                        <Menu placement="bottom-end" isLazy>
                          <MenuButton
                            className="pt-more"
                            aria-label={"Actions for " + nameOf(p)}
                          >
                            <MoreHorizontal size={18} />
                          </MenuButton>
                          <Portal>
                            <MenuList borderRadius="12px" borderColor="var(--hx-line-soft)">
                              <MenuItem onClick={() => openRecord(p, "view")}>
                                View details
                              </MenuItem>
                              <MenuItem
                                icon={<Pencil size={15} />}
                                onClick={() => openRecord(p, "edit")}
                              >
                                Edit patient
                              </MenuItem>
                              {SHOW_ABDM && <MenuItem onClick={() => setAbdm(p)}>
                                ABDM records
                              </MenuItem>}
                              <MenuItem
                                icon={<Trash2 size={15} />}
                                color="red.600"
                                onClick={() => {
                                  request.current++;
                                  setRecord(p);
                                  setMode("delete");
                                }}
                              >
                                Delete patient
                              </MenuItem>
                            </MenuList>
                          </Portal>
                        </Menu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <footer className="pt-pagination">
                <span>
                  {start + 1}–{Math.min(start + pageSize, filtered.length)} of{" "}
                  {filtered.length}
                </span>
                <button
                  aria-label="Previous page"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <span>
                  Page {currentPage} of {lastPage}
                </span>
                <button
                  aria-label="Next page"
                  disabled={currentPage === lastPage}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </footer>
            </>
          )}
        </div>
      </div>

      {chosen.length > 0 && (
        <div className="hx-selbar" role="toolbar" aria-label="Selected patients">
          <span className="hx-stack" aria-hidden="true">
            {chosen.slice(-4).map((p) => <span key={p.patient_id}>{nameOf(p).split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>)}
            {chosen.length > 4 && <span key="more">+{chosen.length - 4}</span>}
          </span>
          <span>{chosen.length} selected</span>
          <button type="button" onClick={copyPhones}>Copy phone numbers</button>
          <button type="button" onClick={download}>Download list</button>
          <button type="button" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}

      {/* Contextual Right-Side Patient Profile & Quick Actions */}
      <RightContextPanel
        title="Patient profile"
        subtitle={
          previewPatient
            ? `UMR ${previewPatient.umr_no || "—"}`
            : "Select a row to preview details"
        }
        quickActions={[
          ...(canRegister
            ? [{ label: "Register new patient", icon: UserPlus, to: "/add-patient/basic", primary: true }]
            : []),
          { label: "OPD Check-in", icon: Stethoscope, to: "/opd-checkin" },
        ]}
        footer={
          <FeatureCard
            tone="cream"
            tag="REGISTRATION"
            title="New patient intake"
            subtitle="Complete demographics, identification, and medical allergies"
            arrowVariant="up-right"
            to="/add-patient/basic"
          />
        }
      >
        {previewPatient ? (
          <div
            style={{
              padding: "16px",
              borderRadius: "12px",
              background: "#F7F7F9",
              display: "grid",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <PatientAvatar patient={previewPatient} size="md" />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "15px", fontWeight: 700, color: "#161616" }}>
                  {nameOf(previewPatient)}
                </div>
                <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>
                  {previewPatient.dob_estimated ? "about " : ""}{ageOf(previewPatient)} yrs, {previewPatient.gender || "—"}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gap: "6px", fontSize: "14px", color: "var(--hx-ink-2)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Phone size={14} color="#6B6B75" />
                <span>{previewPatient.phone_number || "No phone"}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Droplets size={14} color="#B91C1C" />
                <span>Blood group: {previewPatient.blood_group || "—"}</span>
              </div>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", paddingTop: "4px" }}>
              <button
                type="button"
                className="hxp-pill-btn is-sm"
                onClick={() => openRecord(previewPatient, "view")}
              >
                Full profile
              </button>
              <button
                type="button"
                className="hxp-pill-btn is-secondary is-sm"
                onClick={() => openRecord(previewPatient, "edit")}
              >
                Edit
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: "18px",
              borderRadius: "12px",
              background: "#F7F7F9",
              textAlign: "center",
              fontSize: "14px",
              color: "#6B6B75",
            }}
          >
            Select a patient from the directory to inspect their summary.
          </div>
        )}
      </RightContextPanel>

      {mode === "loading" && (
        <p className="pt-message" role="status">
          Opening patient record…
        </p>
      )}
      {abdm && <AbdmPatientPanel patient={abdm} onClose={() => setAbdm(null)} />}
      {mode === "view" && record && (
        <Details
          patient={record}
          onClose={close}
          onEdit={() => setMode("edit")}
        />
      )}
      {mode === "edit" && record && (
        <EditFormModal
          isOpen
          onClose={close}
          data={record}
          entityType="patient"
          onSave={save}
        />
      )}
      <AlertDialog
        isOpen={mode === "delete"}
        leastDestructiveRef={cancelRef}
        onClose={deleting ? () => {} : close}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader>Delete patient?</AlertDialogHeader>
            <AlertDialogBody>
              {record && nameOf(record)}’s record will be permanently removed.
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button
                ref={cancelRef}
                variant="outline"
                onClick={close}
                isDisabled={deleting}
              >
                Cancel
              </Button>
              <Button
                ml={2}
                colorScheme="red"
                onClick={remove}
                isLoading={deleting}
              >
                Delete patient
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </div>
  );
}
