import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Button,
  Flex,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  Spinner,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Text,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import { Settings2, Stethoscope, UserCheck } from "lucide-react";
import VisitWorkspace from "../OPD/VisitWorkspace";
import PendingCheckInsTab from "./Pending";
import CheckedInPatientsTab from "./CheckedInPatientsTab";
import CheckInModal from "./CheckInModal";
import DoctorCards from "../../components/DoctorCards";
import { api } from "../../utils/api";
import { patientAPI } from "../../utils/api";
import OPDReceipt from "./Receipt";
import { useAuth } from "../../context/AuthContext";
import { autoPrintReceipt } from "../../utils/printing";

const BaseURL = import.meta.env.VITE_API_URL;

const PatientCheckInPage = () => {
  const [patients, setPatients] = useState([]);
  const { user } = useAuth();
  const [checkedInPatients, setCheckedInPatients] = useState([]);
  const [inpatientAdmissions, setInpatientAdmissions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [board, setBoard] = useState([]);
  useEffect(() => {
    const load = () => api.get("/doctor-board").then((r) => setBoard(r.data.data)).catch(() => {});
    load(); const t = setInterval(load, 60000); return () => clearInterval(t); // "in now" changes through the day
  }, []);
  const [consultationPrices, setConsultationPrices] = useState({});
  const [loading, setLoading] = useState(true);
  const [checkInLoading, setCheckInLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [checkInNotes, setCheckInNotes] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptData, setReceiptData] = useState(null);
  const [activeVisits, setActiveVisits] = useState([]);
  const [activeVisitsLoading, setActiveVisitsLoading] = useState(false);
  const [opFlowConfig, setOpFlowConfig] = useState(null);
  const [registrationFee, setRegistrationFee] = useState(0);
  const [feeSetting, setFeeSetting] = useState("");
  const [savingFee, setSavingFee] = useState(false);
  const [opFlowLoading, setOpFlowLoading] = useState(false);
  const [savingFlowTarget, setSavingFlowTarget] = useState(null);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isFlowOpen,
    onOpen: onFlowOpen,
    onClose: onFlowClose,
  } = useDisclosure();
  const toast = useToast();
  const hospital_id = user ? user.hospital_id : null;

  // first-visit fee for the patient being checked in (0 when they have visited this clinic before)
  useEffect(() => {
    setRegistrationFee(0);
    if (!isOpen || !(selectedPatient?.patient_id || selectedPatient?.is_new) || !hospital_id) return;
    fetch(BaseURL + "/checkins/fees/" + (selectedPatient.patient_id || 0) + "?hospital_id=" + hospital_id)
      .then((r) => r.json())
      .then((d) => setRegistrationFee(Number(d.registration_fee) || 0))
      .catch(() => {});
  }, [isOpen, selectedPatient?.patient_id, selectedPatient?.is_new, hospital_id]);

  var fetchOpFlowConfig = useCallback(async function () {
    if (!hospital_id) return;
    try {
      setOpFlowLoading(true);
      var response = await fetch(
        BaseURL + "/OPD-visits/op-flow-config?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        if (data.success && data.data) {
          setOpFlowConfig(data.data);
        }
      }
    } catch (error) {
      console.error("Error fetching OP flow config:", error);
    } finally {
      setOpFlowLoading(false);
    }
  }, [hospital_id]);

  useEffect(function () {
    fetchPatients();
    fetchCheckedInPatients();
    fetchInpatientAdmissions();
    fetchDepartments();
    fetchDoctors();
    fetchConsultationPrices();
    fetchActiveVisits();
    fetchOpFlowConfig();
  }, [fetchOpFlowConfig]);

  var fetchPatients = async function () {
    try {
      setLoading(true);
      var response = await fetch(
        BaseURL + "/patients/without-casesheet?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        if (data.success) {
          setPatients(data.data || data.patients || []);
        } else if (data.patients) {
          setPatients(data.patients);
        }
      }
    } catch (error) {
      console.error("Error fetching patients:", error);
      toast({
        title: "Error",
        description: "Failed to load patients",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  var fetchCheckedInPatients = async function () {
    try {
      setCheckInLoading(true);
      var response = await fetch(
        BaseURL + "/check-in/opd?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        setCheckedInPatients(data.check_ins || []);
      }
    } catch (error) {
      console.error("Error fetching checked-in patients:", error);
      toast({
        title: "Error",
        description: "Failed to load checked-in patients",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setCheckInLoading(false);
    }
  };

  var fetchInpatientAdmissions = async function () {
    try {
      var response = await fetch(
        BaseURL + "/check-in/inpatient?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        setInpatientAdmissions(data.check_ins || []);
      }
    } catch (error) {
      console.error("Error fetching inpatient admissions:", error);
    }
  };

  var fetchDepartments = async function () {
    try {
      var response = await fetch(
        BaseURL + "/departments?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        if (data.departments) {
          setDepartments(data.departments || []);
        }
      }
    } catch (error) {
      console.error("Error fetching departments:", error);
    }
  };

  var fetchDoctors = async function () {
    try {
      var response = await fetch(
        BaseURL + "/employees/doctors/all?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        setDoctors(data.doctors || data.data || []);
      }
    } catch (error) {
      console.error("Error fetching doctors:", error);
    }
  };

  var fetchConsultationPrices = async function () {
    try {
      var response = await fetch(
        BaseURL + "/consultations?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        if (data.success && data.data) {
          var priceMap = {};
          data.data.forEach(function (consultation) {
            priceMap[consultation.emp_id] = {
              price: parseFloat(consultation.price),
              service_id: consultation.service_id,
              service_name: consultation.service_name,
              service_type: consultation.service_type,
            };
          });
          setConsultationPrices(priceMap);
        }
      }
    } catch (error) {
      console.error("Error fetching consultation prices:", error);
    }
  };

  var fetchActiveVisits = async function () {
    try {
      setActiveVisitsLoading(true);
      var response = await fetch(
        BaseURL + "/OPD-visits/active?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        if (data.success) {
          setActiveVisits(data.data || []);
        }
      }
    } catch (error) {
      console.error("Error fetching active visits:", error);
    } finally {
      setActiveVisitsLoading(false);
    }
  };

  var isPatientCheckedIn = function (patientId) {
    var isOpdCheckedIn = checkedInPatients.some(function (checkIn) {
      return checkIn.patient_id === patientId;
    });
    var isInpatientAdmitted = inpatientAdmissions.some(function (admission) {
      return admission.patient_id === patientId;
    });
    return isOpdCheckedIn || isInpatientAdmitted;
  };

  var getPendingCheckIns = function () {
    return patients.filter(function (patient) {
      return !isPatientCheckedIn(patient.patient_id);
    });
  };

  // Handle printing receipt from active visits
  var handlePrintReceiptFromActive = function (visit) {
    // Prepare receipt data from active visit
    var receiptInfo = {
      patient_name: visit.patient_name || `${visit.patient_first_name} ${visit.patient_last_name}`,
      age: visit.age || 'N/A',
      gender: visit.gender || 'N/A',
      umr_no: visit.umr_no || 'N/A',
      visit_id: visit.visit_id,
      visit_date: visit.visit_date || new Date(),
      doctor_name: visit.doctor_name || visit.created_by_name || 'N/A',
      department: visit.department || 'N/A',
      chief_complaint: visit.chief_complaint || 'N/A',
      total_amount: 0,
      payment_mode: 'N/A',
      invoice_number: 'N/A',
      qr_code_value: visit.qr_code_value || visit.visit_id,
      hospital_name: (user && user.hospital_name) || '',
      hospital_address: (user && user.hospital_address) || '',
      hospital_phone: (user && user.hospital_phone) || '',
      hospital_email: (user && user.hospital_email) || '',
      seq_number: visit.seq_number || null,
      flow_mode: visit.flow_mode || null,
      queue_stage: visit.queue_stage || null,
      nurse_queue_no: visit.nurse_queue_no || null,
      doctor_queue_no: visit.doctor_queue_no || null,
      valid_date: visit.valid_date ? new Date(visit.valid_date) : null,
    };
    
    setReceiptData(receiptInfo);
    setShowReceipt(true);
    
    toast({
      title: "Receipt Ready",
      description: `Receipt for ${visit.patient_name} is ready`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });
  };

  // Handle viewing visit details
  var handleViewVisit = function (visit) {
    toast({
      title: "Visit Details",
      description: `Visit ID: ${visit.visit_id} | Patient: ${visit.patient_name}`,
      status: "info",
      duration: 5000,
      isClosable: true,
    });
  };

  var handleCheckIn = function (patient) {
    if (isPatientCheckedIn(patient.patient_id)) {
      toast({
        title: "Already Checked In",
        description: "This patient is already checked in",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    setSelectedPatient(patient);
    setCheckInNotes("");
    onOpen();
  };

  // Coming from registration (?patient=ID): open that patient's check-in once the list has loaded.
  useEffect(function () {
    var params = new URLSearchParams(window.location.search);
    var wanted = patients.find(function (p) { return String(p.patient_id) === params.get("patient"); });
    if (loading || !wanted) return;
    window.history.replaceState(null, "", window.location.pathname);
    handleCheckIn(wanted);
  }, [loading, patients]);

  var handleUpdateHospitalFlow = async function (mode) {
    if (!hospital_id) return;
    try {
      setSavingFlowTarget("hospital");
      var response = await fetch(BaseURL + "/OPD-visits/op-flow-config/hospital", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospital_id: hospital_id,
          default_op_flow_mode: mode,
        }),
      });
      var data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || data.error || "Failed to update hospital OP flow");
      }
      toast({
        title: "Hospital OP Flow Updated",
        description:
          mode === "direct_to_doctor"
            ? "Patients now route Direct to Doctor by default."
            : "Patients now route Nurse Queue -> Doctor Queue by default.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      await fetchOpFlowConfig();
    } catch (error) {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update OP flow setting",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSavingFlowTarget(null);
    }
  };

  var handleUpdateDoctorFlow = async function (empId, mode) {
    if (!hospital_id) return;
    try {
      setSavingFlowTarget("doc-" + empId);
      var response = await fetch(
        BaseURL + "/OPD-visits/op-flow-config/doctor/" + empId,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            hospital_id: hospital_id,
            op_flow_mode: mode,
          }),
        }
      );
      var data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || data.error || "Failed to update doctor OP flow");
      }
      toast({
        title: "Doctor OP Flow Updated",
        description: "Doctor queue routing has been saved.",
        status: "success",
        duration: 2500,
        isClosable: true,
      });
      await fetchOpFlowConfig();
    } catch (error) {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update doctor OP flow",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSavingFlowTarget(null);
    }
  };

  var handleCheckInSubmit = async function (checkInData) {
    var patient = selectedPatient;
    var justRegistered = false;
    try {
      setCheckingIn(true);

      if (!hospital_id) {
        throw new Error("Hospital ID is required");
      }

      if (checkInData.newPatient) {
        var form = new FormData();
        form.append("hospital_id", hospital_id);
        Object.entries(checkInData.newPatient).forEach(function (kv) { if (kv[1] !== "") form.append(kv[0], kv[1]); });
        var saved = await patientAPI.createPatient(form).catch(function (e) { throw new Error(e.response?.data?.message || "Could not register the patient"); });
        patient = saved.data.data;
        checkInData = Object.assign({}, checkInData, { patient_id: patient.patient_id });
        justRegistered = true;
      }

      var selectedDoctor = doctors.find(function (doc) {
        return (
          doc.employee_id.toString() ===
          (checkInData.employee_id
            ? checkInData.employee_id.toString()
            : "")
        );
      });
      var doctorName = selectedDoctor
        ? "Dr. " + selectedDoctor.first_name + " " + selectedDoctor.last_name
        : "Unknown Doctor";

      var invoice_items = [];
      var regFee = Number(checkInData.registration_fee) || 0;
      if (regFee > 0) {
        invoice_items.push({ service_name: "First-visit (registration) fee", quantity: 1, unit_price: regFee });
      }
      if (checkInData.consultation_price && checkInData.service_id) {
        invoice_items.push({
          service_id: checkInData.service_id,
          service_name: checkInData.service_name || "Consultation",
          quantity: 1,
          unit_price: checkInData.consultation_price,
        });
      }

      var payload = {
        hospital_id: hospital_id,
        patient_id: checkInData.patient_id,
        chief_complaint: checkInData.chief_complaint,
        department_name: checkInData.department_name || (selectedDoctor && selectedDoctor.department) || null,
        employee_id: checkInData.employee_id || null,
        notes: checkInData.notes || "",
        total_amount: (checkInData.consultation_price || 0) + regFee,
        is_paid: !!checkInData.payment_mode,
        payment_mode: checkInData.payment_mode || null,
        payments: checkInData.payments,
        payment_reference: checkInData.payment_reference || null,
        currency: checkInData.currency || "INR",
        invoice_items: invoice_items,
      };

      var response = await fetch(BaseURL + "/checkins/opd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        var errorData = await response.json();
        throw new Error(
          errorData.error || errorData.message || "Failed to create check-in"
        );
      }

      var result = await response.json();

      if (checkInData.referralRequired === "yes") {
        if (checkInData.referralType === "external") {
          var referralPayload = Object.assign(
            {
              hospital_id: hospital_id,
              patient_id: patient.patient_id,
              is_same_hospital: false,
            },
            checkInData.referralData
          );
          var referralResponse = await fetch(BaseURL + "/referrals/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(referralPayload),
          });
          if (!referralResponse.ok) {
            var refErrData = await referralResponse.json();
            throw new Error(refErrData.error || "Failed to create referral");
          }
        } else {
          var internalReferrals = checkInData.internalReferrals || [];
          for (var i = 0; i < internalReferrals.length; i++) {
            var referral = internalReferrals[i];
            var intRefPayload = {
              hospital_id: hospital_id,
              patient_id: patient.patient_id,
              is_same_hospital: true,
              referring_physician_name: referral.doctor_name,
              preferred_department: referral.department,
              reason_for_referral: referral.notes || "Internal referral",
              priority: "routine",
              emp_id: referral.emp_id,
            };
            var intRefResponse = await fetch(BaseURL + "/referrals/create", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(intRefPayload),
            });
            if (!intRefResponse.ok) {
              var intErrData = await intRefResponse.json();
              throw new Error(
                intErrData.error ||
                "Failed to create referral to " + referral.department
              );
            }
          }
        }
      }

      var resData = result.data || {};
      if (checkInData.payment_mode && resData.invoice && resData.invoice.id) {
        autoPrintReceipt(resData.invoice.id, checkInData.payments || [{ mode: checkInData.payment_mode }]).catch(function (e) { toast({ title: "Receipt not printed: " + e.message, status: "warning", duration: 6000, isClosable: true }); });
      }
      var seqNumber = resData.seq_number || (resData.visit && resData.visit.seq_number) || null;
      var formattedSeqNumber = seqNumber ? String(seqNumber).padStart(5, "0") : null;
      var visitId = resData.visit_id || (resData.visit && resData.visit.visit_id) || "N/A";
      var qrCodeVal = resData.qr_code_value || (resData.visit && resData.visit.qr_code_value) || visitId;
      var validDateVal = resData.valid_date || (resData.visit && resData.visit.valid_date) || null;
      var resolvedDoctorName = (resData.doctor && resData.doctor.name) || doctorName;
      var flowMode = resData.flow_mode || "nurse_then_doctor";
      var queueStage = resData.queue_stage || "nurse_queue";
      var nurseQueueNo = resData.nurse_queue_no || null;
      var doctorQueueNo = resData.doctor_queue_no || null;

      var receiptInfo = {
        patient_name:
          patient.first_name + " " + patient.last_name,
        age: patient.age || "N/A",
        gender: patient.gender || "N/A",
        umr_no: patient.umr_no || "N/A",
        visit_id: visitId,
        visit_date: new Date(),
        doctor_name: resolvedDoctorName,
        department: checkInData.department_name || (selectedDoctor && selectedDoctor.department) || "General",
        chief_complaint: checkInData.chief_complaint,
        total_amount: (checkInData.consultation_price || 0) + regFee,
        charges: invoice_items.map(function (i) { return { label: i.service_name, amount: i.unit_price * i.quantity }; }),
        payment_reference: checkInData.payment_reference || (checkInData.payments || []).map(function (p) { return p.reference; }).filter(Boolean).join(", "),
        payment_mode: checkInData.payments ? checkInData.payments.map(function (p) { return p.mode; }).join(" + ") : (checkInData.payment_mode || "cash"),
        invoice_number: resData.invoice?.number || resData.invoice_number || "N/A",
        qr_code_value: qrCodeVal,
        hospital_name: (user && user.hospital_name) || "",
        hospital_address:
          (user && user.hospital_address) || "",
        hospital_phone:
          (user && user.hospital_phone) || "",
        hospital_email:
          (user && user.hospital_email) || "",
        seq_number: formattedSeqNumber,
        flow_mode: flowMode,
        queue_stage: queueStage,
        nurse_queue_no: nurseQueueNo,
        doctor_queue_no: doctorQueueNo,
        valid_date: validDateVal ? new Date(validDateVal) : null,
      };

      setReceiptData(receiptInfo);
      setShowReceipt(true);

      var queueLabel = nurseQueueNo
        ? "Nurse Queue N-" + String(nurseQueueNo).padStart(2, "0")
        : doctorQueueNo
          ? "Doctor Queue D-" + String(doctorQueueNo).padStart(2, "0")
          : formattedSeqNumber
            ? "Seq: " + formattedSeqNumber
            : "";

      toast({
        title: "Check-in Successful",
        description:
          "Patient " +
          patient.first_name +
          " " +
          patient.last_name +
          " checked in" +
          (queueLabel ? " (" + queueLabel + ")" : ""),
        status: "success",
        duration: 3500,
        isClosable: true,
      });

      await fetchCheckedInPatients();
      await fetchInpatientAdmissions();
      await fetchPatients();
      await fetchActiveVisits();
      onClose();
    } catch (error) {
      console.error("Error during check-in:", error);
      // The patient is saved already: carry on with them, so a second try does not register them twice.
      if (justRegistered) setSelectedPatient(patient);
      toast({
        title: "Error",
        description: (justRegistered ? "The patient is registered, but check-in failed. " : "") + (error.message || "Failed to complete check-in"),
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setCheckingIn(false);
    }
  };

  var saveRegistrationFee = async function () {
    setSavingFee(true);
    try {
      var form = new FormData();
      form.append("registration_fee", feeSetting === "" ? "0" : feeSetting);
      var res = await fetch(BaseURL + "/hospital-info/" + hospital_id, { method: "PUT", body: form });
      if (!res.ok) throw new Error((await res.json().catch(function () { return {}; })).message || "Could not save");
      toast({ title: "Registration fee saved", status: "success", duration: 3000, isClosable: true });
    } catch (e) {
      toast({ title: e.message, status: "error", duration: 4000, isClosable: true });
    } finally {
      setSavingFee(false);
    }
  };

  var pendingCheckIns = getPendingCheckIns();

  return (
    <Box className="opd-page">
      <div hidden={isOpen || showReceipt}>
      {/* Page Header */}
      <Flex className="opd-header"
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Text as="h1"
              fontSize="18px"
              fontWeight="600"
              color="#161616"
              lineHeight="1.2"
            >
              OPD Check-in
            </Text>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Manage patient arrivals and check-ins
          </Text>
        </Box>

        {/* Inline stats + OP Flow Settings */}
        <Flex gap="12px" align="center" flexWrap="wrap">
          <Button as="a" href="/counter-qr" size="sm" h="34px" px="14px" borderRadius="999px" bg="#FFFFFF" border="1px solid #E5E5E5" color="#161616" fontSize="13px" fontWeight="600" _hover={{ bg: "#F5F5F7", borderColor: "#111111" }}>
            Counter QR
          </Button>
          <Button
            size="sm"
            h="34px"
            px="14px"
            borderRadius="999px"
            bg="#FFFFFF"
            border="1px solid #E5E5E5"
            color="#161616"
            fontSize="13px"
            fontWeight="600"
            leftIcon={<Settings2 size={14} />}
            _hover={{ bg: "#F5F5F7", borderColor: "#111111" }}
            onClick={function () {
              fetchOpFlowConfig();
              fetch(BaseURL + "/checkins/registration-fee?hospital_id=" + hospital_id).then(function (r) { return r.json(); }).then(function (d) { setFeeSetting(String(d.registration_fee ?? 0)); }).catch(function () {});
              onFlowOpen();
            }}
          >
            OP Flow: {opFlowConfig && opFlowConfig.default_op_flow_mode === "direct_to_doctor" ? "Direct to Doctor" : "Nurse -> Doctor"}
          </Button>
          <Button size="sm" h="32px" px="14px" borderRadius="999px" bg="#111111" color="#fff" fontSize="13px" fontWeight="600" _hover={{ bg: "#2b2b2b" }} onClick={function () { handleCheckIn({ is_new: true }); }}>
            New patient
          </Button>
          <Flex
            align="center"
            gap="6px"
            bg="#f8f9fb"
            borderRadius="6px"
            border="1px solid #EFEFEF"
            px="12px"
            py="6px"
          >
            <Box w="6px" h="6px" borderRadius="50%" bg="#f59e0b" />
            <Text fontSize="13px" color="var(--hx-muted)">
              Pending
            </Text>
            <Text fontSize="13px" fontWeight="600" color="#161616">
              {pendingCheckIns.length}
            </Text>
          </Flex>
          <Flex
            align="center"
            gap="6px"
            bg="#f8f9fb"
            borderRadius="6px"
            border="1px solid #EFEFEF"
            px="12px"
            py="6px"
          >
            <Box w="6px" h="6px" borderRadius="50%" bg="#27ae60" />
            <Text fontSize="13px" color="var(--hx-muted)">
              Active
            </Text>
            <Text fontSize="13px" fontWeight="600" color="#161616">
              {activeVisits.length}
            </Text>
          </Flex>
        </Flex>
      </Flex>

      {/* Doctors: who is in, and when */}
      {board.length > 0 && <Box as="details" mb="16px" open>
        <Box as="summary" cursor="pointer" fontSize="sm" fontWeight="600" mb="8px">Doctors today: {board.filter((d) => d.status === "in").length} online, of {board.length}</Box>
        <DoctorCards doctors={[...board].sort((a, b) => "in later out".indexOf(a.status) - "in later out".indexOf(b.status))} row />
      </Box>}

      {/* Tabs */}
      <Box mb="16px">
        <Tabs
          variant="unstyled"
          index={undefined}
        >
          <TabList
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="999px"
            p="5px"
            gap="6px"
            mb="18px"
            display="inline-flex"
          >
            <Tab
              borderRadius="999px"
              px="18px"
              py="8px"
              fontSize="13px"
              fontWeight="600"
              color="#6B6B75"
              _selected={{
                bg: "#111111",
                color: "white",
              }}
              _hover={{
                bg: "transparent",
                color: "#161616",
              }}
              _selectedHover={{
                bg: "#262629",
                color: "white",
              }}
              transition="all 0.15s ease"
            >
              <Flex align="center" gap="6px">
                <Text>Pending</Text>
                {pendingCheckIns.length > 0 && (
                  <Flex
                    bg="rgba(255,255,255,0.25)"
                    borderRadius="4px"
                    px="5px"
                    py="0"
                    minH="16px"
                    align="center"
                  >
                    <Text fontSize="13px" fontWeight="600" lineHeight="16px">
                      {pendingCheckIns.length}
                    </Text>
                  </Flex>
                )}
              </Flex>
            </Tab>
            <Tab
              borderRadius="6px"
              px="14px"
              py="7px"
              fontSize="13px"
              fontWeight="500"
              color="#5f6b7a"
              _selected={{
                bg: "#111111",
                color: "white",
              }}
              _hover={{
                bg: "transparent",
                color: "#161616",
              }}
              _selectedHover={{
                bg: "#262629",
                color: "white",
              }}
              transition="all 0.15s ease"
            >
              <Flex align="center" gap="6px">
                <Text>Active Visits</Text>
                {activeVisits.length > 0 && (
                  <Flex
                    bg="rgba(255,255,255,0.25)"
                    borderRadius="4px"
                    px="5px"
                    py="0"
                    minH="16px"
                    align="center"
                  >
                    <Text fontSize="13px" fontWeight="600" lineHeight="16px">
                      {activeVisits.length}
                    </Text>
                  </Flex>
                )}
              </Flex>
            </Tab>
          </TabList>

          <TabPanels>
            <TabPanel p={0}>
              <PendingCheckInsTab
                pendingCheckIns={pendingCheckIns}
                loading={loading}
                onCheckIn={handleCheckIn}
                activeVisits={activeVisits}
              />
            </TabPanel>
            <TabPanel p={0}>
              <CheckedInPatientsTab
                checkedInPatients={checkedInPatients}
                checkInLoading={checkInLoading}
                activeVisits={activeVisits}
                activeVisitsLoading={activeVisitsLoading}
                onPrintReceipt={handlePrintReceiptFromActive}
                onViewVisit={handleViewVisit}
              />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>

      </div>
      {/* Check-in Modal */}
      <CheckInModal
        isOpen={isOpen && !showReceipt}
        onClose={onClose}
        selectedPatient={selectedPatient}
        onCheckInSubmit={handleCheckInSubmit}
        checkingIn={checkingIn}
        departments={departments}
        doctors={doctors}
        checkInNotes={checkInNotes}
        setCheckInNotes={setCheckInNotes}
        consultationPrices={consultationPrices}
        opFlowConfig={opFlowConfig}
        registrationFee={registrationFee}
      />

      {/* Hospital & Per-Doctor OP Flow Configuration Modal */}
      <Modal isOpen={isFlowOpen} onClose={onFlowClose} size="3xl" isCentered scrollBehavior="inside">
        <ModalOverlay bg="blackAlpha.400" />
        <ModalContent borderRadius="12px" border="1px solid var(--hx-line-soft)" boxShadow="xl">
          <ModalHeader borderBottom="1px solid #EFEFEF" pb="14px">
            <Text fontSize="16px" fontWeight="700" color="#161616">
              OP Queue Flow Settings
            </Text>
            <Text fontSize="13px" fontWeight="400" color="var(--hx-muted)" mt="2px">
              Configure whether patients pass through the Nurse vitals queue first or route directly to the Doctor queue.
            </Text>
          </ModalHeader>
          <ModalCloseButton top="16px" right="16px" borderRadius="full" />
          <ModalBody py="20px">
            <Box mb="18px" pb="16px" borderBottom="1px solid #EFEFEF">
              <Text fontSize="14px" fontWeight="700" color="#161616">First-visit (registration) fee</Text>
              <Text fontSize="13px" color="var(--hx-muted)" mb="8px">Added to the bill only the first time a patient visits. Leave 0 for no fee.</Text>
              <Flex gap="8px" align="center">
                <Text fontSize="14px">₹</Text>
                <Input type="number" min="0" w="140px" aria-label="Registration fee" value={feeSetting} onChange={function (e) { setFeeSetting(e.target.value); }} />
                <Button size="sm" isLoading={savingFee} onClick={saveRegistrationFee}>Save fee</Button>
              </Flex>
            </Box>
            {opFlowLoading && !opFlowConfig ? (
              <Flex py="40px" justify="center" align="center" gap="10px">
                <Spinner size="sm" color="#111111" />
                <Text fontSize="13px" color="#6B6B75">Loading OP flow settings...</Text>
              </Flex>
            ) : (
              <Box>
                <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)" mb="10px">
                  Hospital Default Routing
                </Text>
                <Flex gap="12px" mb="22px" direction={{ base: "column", md: "row" }}>
                  <Box
                    flex="1"
                    p="14px"
                    borderRadius="12px"
                    cursor="pointer"
                    border={
                      (opFlowConfig?.default_op_flow_mode || "nurse_then_doctor") === "nurse_then_doctor"
                        ? "2px solid #111111"
                        : "1px solid #E5E5E5"
                    }
                    bg={
                      (opFlowConfig?.default_op_flow_mode || "nurse_then_doctor") === "nurse_then_doctor"
                        ? "#EAF9E7"
                        : "#FFFFFF"
                    }
                    onClick={function () {
                      if (savingFlowTarget !== "hospital") handleUpdateHospitalFlow("nurse_then_doctor");
                    }}
                  >
                    <Flex align="center" gap="8px" mb="4px">
                      <UserCheck size={16} color="#166534" />
                      <Text fontSize="13px" fontWeight="700" color="#161616">
                        Nurse First -&gt; Then Doctor
                      </Text>
                    </Flex>
                    <Text fontSize="13px" color="var(--hx-ink-2)">
                      Check-in generates a daily Nurse Queue number per doctor. Doctor Queue number is generated once the nurse finishes vitals &amp; examination.
                    </Text>
                  </Box>

                  <Box
                    flex="1"
                    p="14px"
                    borderRadius="12px"
                    cursor="pointer"
                    border={
                      opFlowConfig?.default_op_flow_mode === "direct_to_doctor"
                        ? "2px solid #111111"
                        : "1px solid #E5E5E5"
                    }
                    bg={
                      opFlowConfig?.default_op_flow_mode === "direct_to_doctor"
                        ? "#F0EEFE"
                        : "#FFFFFF"
                    }
                    onClick={function () {
                      if (savingFlowTarget !== "hospital") handleUpdateHospitalFlow("direct_to_doctor");
                    }}
                  >
                    <Flex align="center" gap="8px" mb="4px">
                      <Stethoscope size={16} color="#4A3FD1" />
                      <Text fontSize="13px" fontWeight="700" color="#161616">
                        Direct to Doctor
                      </Text>
                    </Flex>
                    <Text fontSize="13px" color="var(--hx-ink-2)">
                      Check-in skips the nurse gate and immediately generates a daily Doctor Queue number for consultation.
                    </Text>
                  </Box>
                </Flex>

                <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)" mb="10px">
                  Per-Doctor Override
                </Text>
                <Box border="1px solid var(--hx-line-soft)" borderRadius="12px" overflow="hidden">
                  {(opFlowConfig?.doctors || []).length === 0 ? (
                    <Box p="20px" textAlign="center">
                      <Text fontSize="13px" color="var(--hx-muted)">No active doctors found for this hospital.</Text>
                    </Box>
                  ) : (
                    (opFlowConfig?.doctors || []).map(function (doc, idx) {
                      var selectedMode = doc.op_flow_mode || "hospital_default";
                      return (
                        <Flex
                          key={doc.employee_id}
                          px="14px"
                          py="10px"
                          align="center"
                          justify="space-between"
                          gap="12px"
                          borderBottom={idx < opFlowConfig.doctors.length - 1 ? "1px solid #F2F2F2" : "none"}
                          bg={idx % 2 === 0 ? "#FFFFFF" : "#FAFAFC"}
                        >
                          <Box minW={0}>
                            <Text fontSize="13px" fontWeight="600" color="#161616" noOfLines={1}>
                              Dr. {doc.first_name} {doc.last_name}
                            </Text>
                            <Text fontSize="13px" color="var(--hx-muted)" noOfLines={1}>
                              {doc.department || doc.specialization || "General"}, Active:{" "}
                              <Text as="span" fontWeight="600" color="#161616">
                                {doc.effective_mode === "direct_to_doctor" ? "Direct to Doctor" : "Nurse -> Doctor"}
                              </Text>
                            </Text>
                          </Box>
                          <Select
                            size="sm"
                            w="230px"
                            borderRadius="999px"
                            bg="#FFFFFF"
                            borderColor="#E5E5E5"
                            fontSize="13px"
                            fontWeight="600"
                            value={selectedMode}
                            isDisabled={savingFlowTarget === "doc-" + doc.employee_id}
                            onChange={function (e) {
                              handleUpdateDoctorFlow(doc.employee_id, e.target.value);
                            }}
                          >
                            <option value="hospital_default">
                              Use Hospital Default ({opFlowConfig?.default_op_flow_mode === "direct_to_doctor" ? "Direct" : "Nurse -> Doctor"})
                            </option>
                            <option value="nurse_then_doctor">Nurse First -&gt; Then Doctor</option>
                            <option value="direct_to_doctor">Direct to Doctor</option>
                          </Select>
                        </Flex>
                      );
                    })
                  )}
                </Box>
              </Box>
            )}
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF">
            <Button
              size="sm"
              borderRadius="999px"
              bg="#111111"
              color="#FFFFFF"
              px="20px"
              _hover={{ bg: "#262629" }}
              onClick={onFlowClose}
            >
              Done
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Receipt Modal */}
      {showReceipt && <VisitWorkspace title="Check-in receipt" backLabel="Check-in queue" onBack={() => setShowReceipt(false)}>
          <Box p={4}>
            <OPDReceipt
              data={receiptData}
              onClose={function () { setShowReceipt(false); }}
            />
          </Box>
        </VisitWorkspace>}
    </Box>
  );
};

export default PatientCheckInPage;