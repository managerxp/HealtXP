import React, { useState, useEffect } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalBody,
  ModalCloseButton,
  Button,
  VStack,
  HStack,
  Box,
  Text,
  Avatar,
  SimpleGrid,
  Divider,
  FormControl,
  FormLabel,
  Textarea,
  Radio,
  RadioGroup,
  Stack,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Input,
  Select,
  Wrap,
  WrapItem,
  CloseButton,
  Flex,
  Grid,
} from "@chakra-ui/react";

/* ── Payment Modal ──────────────────────────────────────────────── */
var PaymentModal = function ({
  isOpen,
  onClose,
  onPaymentSubmit,
  totalAmount,
  isLoading,
}) {
  var paymentState = useState("cash");
  var paymentMode = paymentState[0];
  var setPaymentMode = paymentState[1];

  var refState = useState("");
  var paymentReference = refState[0];
  var setPaymentReference = refState[1];

  var curState = useState("INR");
  var currency = curState[0];
  var setCurrency = curState[1];

  var handleSubmit = function () {
    onPaymentSubmit({
      payment_mode: paymentMode,
      payment_reference: paymentReference || null,
      currency: currency,
      amount: totalAmount,
    });
  };

  var inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #e8ecf1",
    borderRadius: "6px",
    fontSize: "13px",
    color: "#2c3e50",
    h: "34px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#1a73e8",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="sm">
      <ModalOverlay bg="rgba(0,0,0,0.25)" />
      <ModalContent
        borderRadius="10px"
        border="1px solid #e8ecf1"
        boxShadow="0 8px 32px rgba(0,0,0,0.12)"
        maxW="420px"
        w="calc(100% - 32px)"
      >
        <Flex
          px="20px"
          py="14px"
          borderBottom="1px solid #e8ecf1"
          align="center"
        >
          <Text fontSize="14px" fontWeight="600" color="#2c3e50" flex="1">
            Payment Details
          </Text>
          <ModalCloseButton
            position="static"
            size="sm"
            w="24px"
            h="24px"
            color="#7f8c9b"
            borderRadius="6px"
            _hover={{ bg: "#f5f7fa" }}
          />
        </Flex>

        <ModalBody px="20px" py="16px">
          <VStack spacing="14px">
            <Flex
              px="14px"
              py="10px"
              bg="#f8f9fb"
              borderRadius="8px"
              border="1px solid #e8ecf1"
              justify="space-between"
              w="100%"
            >
              <Text fontSize="12px" color="#7f8c9b" fontWeight="500">
                Total Amount
              </Text>
              <Text fontSize="16px" fontWeight="600" color="#1a73e8">
                ₹{totalAmount.toFixed(2)}
              </Text>
            </Flex>

            <FormControl isRequired>
              <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">
                Payment Mode
              </FormLabel>
              <Select
                value={paymentMode}
                onChange={function (e) {
                  setPaymentMode(e.target.value);
                }}
                sx={inputStyles}
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="insurance">Insurance</option>
                <option value="other">Other</option>
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">
                Reference (Optional)
              </FormLabel>
              <Input
                value={paymentReference}
                onChange={function (e) {
                  setPaymentReference(e.target.value);
                }}
                placeholder="Transaction ID, Ref No…"
                sx={inputStyles}
              />
            </FormControl>

            <FormControl>
              <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">
                Currency
              </FormLabel>
              <Select
                value={currency}
                onChange={function (e) {
                  setCurrency(e.target.value);
                }}
                sx={inputStyles}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </Select>
            </FormControl>
          </VStack>
        </ModalBody>

        <Flex
          px="20px"
          py="12px"
          borderTop="1px solid #e8ecf1"
          justify="flex-end"
          gap="8px"
        >
          <Button
            variant="outline"
            onClick={onClose}
            size="sm"
            h="30px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            _hover={{ bg: "#f5f7fa" }}
          >
            Cancel
          </Button>
          <Button
            bg="#16a34a"
            color="white"
            size="sm"
            h="30px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            _hover={{ bg: "#15803d" }}
            onClick={handleSubmit}
            isDisabled={isLoading}
          >
            {isLoading ? "Processing…" : "Confirm Payment"}
          </Button>
        </Flex>
      </ModalContent>
    </Modal>
  );
};

/* ── Check-In Modal ─────────────────────────────────────────────── */
const BaseURL = import.meta.env.VITE_API_URL;

var CheckInModal = function ({
  isOpen,
  onClose,
  selectedPatient,
  selectedAppointment,
  onCheckInSubmit,
  checkingIn,
  departments,
  doctors,
  fetchDoctorsByDepartment,
  preferredDepartments,
  checkInNotes,
  setCheckInNotes,
  consultationPrices,
}) {
  departments = departments || [];
  doctors = doctors || [];
  consultationPrices = consultationPrices || {};

  var cs1 = useState("");
  var chiefComplaint = cs1[0];
  var setChiefComplaint = cs1[1];

  var cs2 = useState("");
  var departmentName = cs2[0];
  var setDepartmentName = cs2[1];

  var cs3 = useState("");
  var employeeId = cs3[0];
  var setEmployeeId = cs3[1];

  var cs4 = useState("");
  var notes = cs4[0];
  var setNotes = cs4[1];

  var cs5 = useState([]);
  var departmentDoctors = cs5[0];
  var setDepartmentDoctors = cs5[1];

  var cs6 = useState(false);
  var loadingDoctors = cs6[0];
  var setLoadingDoctors = cs6[1];

  var cs7 = useState(null);
  var selectedDoctorPrice = cs7[0];
  var setSelectedDoctorPrice = cs7[1];

  var cs8 = useState(null);
  var selectedServiceId = cs8[0];
  var setSelectedServiceId = cs8[1];

  var cs9 = useState(false);
  var showPaymentModal = cs9[0];
  var setShowPaymentModal = cs9[1];

  var cs10 = useState(false);
  var paymentProcessing = cs10[0];
  var setPaymentProcessing = cs10[1];

  var cs11 = useState(null);
  var paymentData = cs11[0];
  var setPaymentData = cs11[1];

  var cs12 = useState("no");
  var referralRequired = cs12[0];
  var setReferralRequired = cs12[1];

  var cs13 = useState("external");
  var referralType = cs13[0];
  var setReferralType = cs13[1];

  var cs14 = useState({
    referring_hospital_name: "",
    referring_physician_name: "",
    physician_phone_number: "",
    physician_email: "",
    reason_for_referral: "",
    additional_notes: "",
    priority: "routine",
    is_same_hospital: false,
    emp_id: "",
  });
  var referralData = cs14[0];
  var setReferralData = cs14[1];

  var cs15 = useState([]);
  var internalReferrals = cs15[0];
  var setInternalReferrals = cs15[1];

  var cs16 = useState({ department: "", emp_id: "", doctor_name: "", notes: "" });
  var currentInternalReferral = cs16[0];
  var setCurrentInternalReferral = cs16[1];

  // Today's Doctor Slots state for walk-in check-in
  var cs17 = useState([]);
  var doctorSlots = cs17[0];
  var setDoctorSlots = cs17[1];

  var cs18 = useState(false);
  var loadingSlots = cs18[0];
  var setLoadingSlots = cs18[1];

  var cs19 = useState(null);
  var selectedSlotId = cs19[0];
  var setSelectedSlotId = cs19[1];

  var cs20 = useState(null);
  var selectedSlotNo = cs20[0];
  var setSelectedSlotNo = cs20[1];

  var cs21 = useState("");
  var selectedSlotTime = cs21[0];
  var setSelectedSlotTime = cs21[1];

  var isFollowUp = selectedPatient && selectedPatient.follow_up_id;

  var inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #e8ecf1",
    borderRadius: "6px",
    fontSize: "13px",
    color: "#2c3e50",
    h: "34px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#1a73e8",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  var textAreaStyles = {
    bg: "#fafbfc",
    border: "1px solid #e8ecf1",
    borderRadius: "6px",
    fontSize: "13px",
    color: "#2c3e50",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#1a73e8",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  var getPatientFullName = function (patient) {
    if (!patient) return "Unknown Patient";
    if (patient.first_name && patient.last_name) return patient.first_name + " " + patient.last_name;
    if (patient.full_name) return patient.full_name;
    if (patient.patient_first_name && patient.patient_last_name) return patient.patient_first_name + " " + patient.patient_last_name;
    return "Unknown Patient";
  };

  var getAppointmentDoctorName = function (appointment) {
    if (!appointment) return "Unknown Doctor";
    if (appointment.doctor_first_name && appointment.doctor_last_name) return "Dr. " + appointment.doctor_first_name + " " + appointment.doctor_last_name;
    if (appointment.doctor && appointment.doctor.first_name && appointment.doctor.last_name) return "Dr. " + appointment.doctor.first_name + " " + appointment.doctor.last_name;
    if (appointment.doctor_name) return appointment.doctor_name;
    return "Unknown Doctor";
  };

  var fetchDoctorsForDepartment = async function (department) {
    if (!department || !fetchDoctorsByDepartment) {
      setDepartmentDoctors([]);
      return;
    }
    setLoadingDoctors(true);
    try {
      await fetchDoctorsByDepartment(department);
    } catch (error) {
      setDepartmentDoctors([]);
    } finally {
      setLoadingDoctors(false);
    }
  };

  useEffect(
    function () {
      if (departmentName && doctors.length > 0) {
        var filtered = doctors.filter(function (doc) {
          return doc.department && doc.department.toLowerCase() === departmentName.toLowerCase();
        });
        setDepartmentDoctors(filtered);
      } else {
        setDepartmentDoctors([]);
      }
    },
    [doctors, departmentName]
  );

  useEffect(
    function () {
      if (isOpen) {
        setChiefComplaint("");
        setDepartmentName("");
        setEmployeeId("");
        setNotes(checkInNotes || "");
        setDepartmentDoctors([]);
        setSelectedDoctorPrice(null);
        setSelectedServiceId(null);
        setShowPaymentModal(false);
        setPaymentData(null);
        setReferralRequired("no");
        setReferralType("external");
        setDoctorSlots([]);
        setLoadingSlots(false);
        setSelectedSlotId(null);
        setSelectedSlotNo(null);
        setSelectedSlotTime("");
        setReferralData({
          referring_hospital_name: "",
          referring_physician_name: "",
          physician_phone_number: "",
          physician_email: "",
          reason_for_referral: "",
          additional_notes: "",
          priority: "routine",
          is_same_hospital: false,
          emp_id: "",
        });
        setInternalReferrals([]);
        setCurrentInternalReferral({ department: "", emp_id: "", doctor_name: "", notes: "" });

        if (selectedAppointment) {
          var dept = selectedAppointment.department_name || selectedAppointment.department || "";
          setDepartmentName(dept);
          setEmployeeId(selectedAppointment.emp_id || "");
          setChiefComplaint(selectedAppointment.purpose || "Regular Consultation");
          setNotes(checkInNotes || "Appointment check-in for " + getPatientFullName(selectedPatient));
          if (dept && fetchDoctorsByDepartment) fetchDoctorsForDepartment(dept);
          if (selectedAppointment.emp_id && consultationPrices[selectedAppointment.emp_id]) {
            var priceData = consultationPrices[selectedAppointment.emp_id];
            setSelectedDoctorPrice(priceData.price);
            setSelectedServiceId(priceData.service_id);
          }
        }

        if (isFollowUp && !checkInNotes) {
          var followUpNote = "Follow-up visit: " + (selectedPatient.notes || selectedPatient.chief_complaint || "Routine follow-up consultation");
          setNotes(followUpNote);
          setCheckInNotes(followUpNote);
        }
      }
    },
    [isOpen, isFollowUp, selectedPatient, selectedAppointment, checkInNotes, setCheckInNotes]
  );

  var handleDepartmentChange = async function (dept) {
    setDepartmentName(dept);
    setEmployeeId("");
    setSelectedDoctorPrice(null);
    setSelectedServiceId(null);
    setDepartmentDoctors([]);
    setDoctorSlots([]);
    setSelectedSlotId(null);
    setSelectedSlotNo(null);
    setSelectedSlotTime("");
    if (dept && fetchDoctorsByDepartment) {
      setLoadingDoctors(true);
      try { await fetchDoctorsByDepartment(dept); } catch (e) {}
      finally { setLoadingDoctors(false); }
    }
  };

  var handleDoctorSelect = async function (empId) {
    setEmployeeId(empId);
    setSelectedSlotId(null);
    setSelectedSlotNo(null);
    setSelectedSlotTime("");
    setDoctorSlots([]);

    if (empId && consultationPrices[empId]) {
      var priceData = consultationPrices[empId];
      setSelectedDoctorPrice(priceData.price);
      setSelectedServiceId(priceData.service_id);
    } else {
      setSelectedDoctorPrice(null);
      setSelectedServiceId(null);
    }

    // Fetch today's slots for this doctor if not an existing appointment check-in
    if (empId && !selectedAppointment) {
      setLoadingSlots(true);
      try {
        var res = await fetch(BaseURL + "/doctor-shifts/slots/" + empId + "/today");
        if (res.ok) {
          var resData = await res.json();
          if (resData.success && resData.data && resData.data.length > 0) {
            setDoctorSlots(resData.data[0].time_slots || []);
          } else {
            setDoctorSlots([]);
          }
        } else {
          setDoctorSlots([]);
        }
      } catch (err) {
        console.error("Error fetching doctor slots today:", err);
        setDoctorSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    }
  };

  var handleSlotClick = function (slot) {
    if (slot.status !== "Available") return;
    if (selectedSlotId === slot.slot_id) {
      setSelectedSlotId(null);
      setSelectedSlotNo(null);
      setSelectedSlotTime("");
    } else {
      setSelectedSlotId(slot.slot_id);
      setSelectedSlotNo(slot.slot_no);
      var timeStr = (slot.start_time ? slot.start_time.slice(0, 5) : "") + " - " + (slot.end_time ? slot.end_time.slice(0, 5) : "");
      setSelectedSlotTime(timeStr);
    }
  };

  var handleReferralTypeChange = function (type) {
    setReferralType(type);
    setReferralData(function (prev) {
      return Object.assign({}, prev, { is_same_hospital: type === "internal" });
    });
    setInternalReferrals([]);
  };

  var handleInternalDepartmentChange = function (department) {
    setCurrentInternalReferral(function (prev) {
      return Object.assign({}, prev, { department: department, emp_id: "", doctor_name: "" });
    });
  };

  var handleInternalDoctorSelect = function (empId) {
    var selectedDoctor = doctors.find(function (doc) {
      return doc.employee_id.toString() === empId;
    });
    setCurrentInternalReferral(function (prev) {
      return Object.assign({}, prev, {
        emp_id: empId,
        doctor_name: selectedDoctor ? "Dr. " + selectedDoctor.first_name + " " + selectedDoctor.last_name : "",
      });
    });
  };

  var addInternalReferral = function () {
    if (!currentInternalReferral.department || !currentInternalReferral.emp_id) return;
    var newReferral = {
      id: Date.now(),
      department: currentInternalReferral.department,
      emp_id: currentInternalReferral.emp_id,
      doctor_name: currentInternalReferral.doctor_name,
      notes: currentInternalReferral.notes,
    };
    setInternalReferrals(function (prev) { return prev.concat([newReferral]); });
    setCurrentInternalReferral({ department: "", emp_id: "", doctor_name: "", notes: "" });
  };

  var removeInternalReferral = function (id) {
    setInternalReferrals(function (prev) {
      return prev.filter(function (ref) { return ref.id !== id; });
    });
  };

  var handlePaymentSubmit = function (payment) {
    setPaymentData(payment);
    setShowPaymentModal(false);
    submitCheckIn(payment);
  };

  var handleCheckInClick = function () {
    // If appointment is already present, check in directly without payment
    if (selectedAppointment) {
      submitCheckIn(null);
      return;
    }

    // Walk-in checkin: If consultation fee exists, show payment modal
    if (selectedDoctorPrice && selectedDoctorPrice > 0) {
      setShowPaymentModal(true);
    } else {
      submitCheckIn(null);
    }
  };

  var submitCheckIn = function (payment) {
    var selectedDoctor = doctors.find(function (doc) {
      return doc.employee_id.toString() === (employeeId ? employeeId.toString() : "");
    });
    var doctorName = selectedDoctor
      ? "Dr. " + selectedDoctor.first_name + " " + selectedDoctor.last_name
      : (selectedAppointment ? getAppointmentDoctorName(selectedAppointment) : "Doctor");

    var checkInData = {
      patient_id: selectedPatient.patient_id,
      appointment_id: selectedAppointment ? selectedAppointment.appointment_id : null,
      chief_complaint: chiefComplaint || (selectedAppointment && selectedAppointment.purpose) || "",
      department_name: departmentName,
      employee_id: employeeId ? parseInt(employeeId) : (selectedAppointment ? selectedAppointment.emp_id : null),
      slot_id: selectedSlotId || null,
      slot_no: selectedSlotNo || null,
      slot_time: selectedSlotTime || null,
      notes: notes || "",
      consultation_price: selectedDoctorPrice,
      service_id: selectedServiceId,
      service_name: "Consultation - " + doctorName,
      payment_mode: (payment && payment.payment_mode) || null,
      payment_reference: (payment && payment.payment_reference) || null,
      currency: (payment && payment.currency) || "INR",
      referralRequired: referralRequired,
      referralType: referralType,
      referralData: Object.assign({}, referralData, {
        emp_id: referralData.emp_id ? parseInt(referralData.emp_id) : null,
      }),
      internalReferrals: internalReferrals.map(function (ref) {
        return Object.assign({}, ref, { emp_id: parseInt(ref.emp_id) });
      }),
    };
    onCheckInSubmit(checkInData);
  };

  var isFormValid = function () {
    if (selectedAppointment) {
      return true;
    }
    if (!chiefComplaint.trim()) return false;
    if (!departmentName.trim()) return false;
    if (referralRequired === "yes") {
      if (referralType === "external") {
        return referralData.referring_physician_name && referralData.physician_phone_number && referralData.reason_for_referral;
      } else {
        return internalReferrals.length > 0;
      }
    }
    return true;
  };

  if (!selectedPatient) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="10px" border="1px solid #e8ecf1">
          <ModalBody py="40px">
            <Flex justify="center" align="center">
              <VStack spacing={3}>
                <Box w="24px" h="24px" border="2.5px solid #e8ecf1" borderTopColor="#1a73e8" borderRadius="50%" animation="cspin 0.6s linear infinite" sx={{ "@keyframes cspin": { to: { transform: "rotate(360deg)" } } }} />
                <Text fontSize="12px" color="#7f8c9b">Loading patient information…</Text>
              </VStack>
            </Flex>
          </ModalBody>
        </ModalContent>
      </Modal>
    );
  }

  var sectionLabel = function (label) {
    return (
      <Text fontSize="10px" fontWeight="600" color="#b0b8c4" textTransform="uppercase" letterSpacing="0.08em" mb="8px" pb="8px" borderBottom="1px solid #e8ecf1">
        {label}
      </Text>
    );
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} isCentered size="xl" closeOnOverlayClick={false}>
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          borderRadius="12px"
          border="1px solid #e8ecf1"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          maxW="800px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 60px)"
          my="auto"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #e8ecf1"
            align="center"
            gap="14px"
            flexShrink={0}
          >
            <Avatar
              size="sm"
              name={getPatientFullName(selectedPatient)}
              bg="#1a73e8"
              color="white"
              flexShrink={0}
            />
            <Box flex="1" minW="0">
              <Text fontSize="15px" fontWeight="600" color="#2c3e50" lineHeight="1.3" noOfLines={1}>
                {isFollowUp ? "Follow-up" : selectedAppointment ? "Appointment Check-in" : "Patient Check-in"}
              </Text>
              <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                {getPatientFullName(selectedPatient)} · UMR {selectedPatient.umr_no || selectedPatient.patient_id}
              </Text>
            </Box>
            {isFollowUp && (
              <Flex bg="#f3e8ff" borderRadius="4px" px="7px" py="2px" align="center" gap="4px" flexShrink={0}>
                <Box w="4px" h="4px" borderRadius="50%" bg="#a855f7" />
                <Text fontSize="11px" fontWeight="500" color="#9333ea">Follow-up</Text>
              </Flex>
            )}
            <ModalCloseButton position="static" size="sm" w="28px" h="28px" ml="8px" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#f5f7fa", color: "#2c3e50" }} />
          </Flex>

          {/* Body */}
          <Box
            px="24px"
            py="20px"
            overflowY="auto"
            flex="1"
            sx={{
              "&::-webkit-scrollbar": { width: "5px" },
              "&::-webkit-scrollbar-track": { background: "transparent" },
              "&::-webkit-scrollbar-thumb": { background: "#d0d5dd", borderRadius: "3px" },
              "&::-webkit-scrollbar-thumb:hover": { background: "#b0b8c4" },
            }}
          >
            <VStack spacing="18px" align="stretch">
              {/* Patient info row */}
              <Flex
                gap="20px"
                px="14px"
                py="10px"
                bg="#f8f9fb"
                borderRadius="8px"
                border="1px solid #e8ecf1"
                align="center"
                wrap="wrap"
              >
                {selectedPatient.age && (
                  <Flex align="center" gap="6px">
                    <Text fontSize="10px" color="#b0b8c4" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">Age</Text>
                    <Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedPatient.age}</Text>
                  </Flex>
                )}
                {selectedPatient.gender && (
                  <Flex align="center" gap="6px">
                    <Text fontSize="10px" color="#b0b8c4" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">Gender</Text>
                    <Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedPatient.gender}</Text>
                  </Flex>
                )}
                {selectedPatient.blood_group && (
                  <Flex align="center" gap="6px">
                    <Text fontSize="10px" color="#b0b8c4" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">Blood</Text>
                    <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="1px" align="center" gap="3px">
                      <Box w="3px" h="3px" borderRadius="50%" bg="#ef4444" />
                      <Text fontSize="11px" fontWeight="500" color="#dc2626">{selectedPatient.blood_group}</Text>
                    </Flex>
                  </Flex>
                )}
                {selectedPatient.phone_number && (
                  <Flex align="center" gap="6px">
                    <Text fontSize="10px" color="#b0b8c4" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">Phone</Text>
                    <Text fontSize="12px" color="#2c3e50">{selectedPatient.phone_number || selectedPatient.phone}</Text>
                  </Flex>
                )}
                {selectedPatient.emergency_contact_no && (
                  <Flex align="center" gap="6px">
                    <Text fontSize="10px" color="#b0b8c4" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">Emergency</Text>
                    <Text fontSize="12px" color="#2c3e50">{selectedPatient.emergency_contact_no}</Text>
                  </Flex>
                )}
              </Flex>

              {/* Appointment info */}
              {selectedAppointment && (
                <Box
                  p="14px"
                  bg="#fff7ed"
                  borderRadius="8px"
                  border="1px solid #fed7aa"
                >
                  <Flex justify="space-between" align="center" mb="8px">
                    <Flex align="center" gap="6px">
                      <Box w="6px" h="6px" borderRadius="50%" bg="#ea580c" />
                      <Text fontSize="12px" fontWeight="600" color="#9a3412">
                        Pre-booked Appointment
                      </Text>
                    </Flex>
                    <Flex bg="#ffedd5" borderRadius="4px" px="7px" py="2px" align="center">
                      <Text fontSize="10.5px" fontWeight="600" color="#c2410c">
                        Direct Check-in (No Payment)
                      </Text>
                    </Flex>
                  </Flex>

                  <SimpleGrid columns={3} spacing="10px">
                    <Box>
                      <Text fontSize="10px" color="#c2410c" fontWeight="600" textTransform="uppercase">Booking No</Text>
                      <Text fontSize="12px" color="#9a3412" fontWeight="600">{selectedAppointment.booking_number || "#" + selectedAppointment.appointment_id}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#c2410c" fontWeight="600" textTransform="uppercase">Doctor</Text>
                      <Text fontSize="12px" color="#9a3412" fontWeight="500">{getAppointmentDoctorName(selectedAppointment)}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#c2410c" fontWeight="600" textTransform="uppercase">Department</Text>
                      <Text fontSize="12px" color="#9a3412" fontWeight="500">{selectedAppointment.department_name || selectedAppointment.department}</Text>
                    </Box>
                  </SimpleGrid>

                  {selectedAppointment.slot_time && (
                    <Flex mt="8px" pt="8px" borderTop="1px dashed #fed7aa" align="center" gap="6px">
                      <Text fontSize="10.5px" color="#c2410c" fontWeight="600">Slot:</Text>
                      <Text fontSize="11.5px" color="#9a3412" fontWeight="500">
                        {selectedAppointment.slot_time} {selectedAppointment.slot_no ? "(Slot #" + selectedAppointment.slot_no + ")" : ""}
                      </Text>
                    </Flex>
                  )}
                </Box>
              )}

              {/* Chief Complaint */}
              {sectionLabel("Check-in Details")}
              <FormControl isRequired>
                <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Chief Complaint</FormLabel>
                <Textarea
                  value={chiefComplaint}
                  onChange={function (e) { setChiefComplaint(e.target.value); }}
                  placeholder="Enter chief complaint…"
                  rows={3}
                  sx={textAreaStyles}
                />
              </FormControl>

              <SimpleGrid columns={2} spacing="12px">
                <FormControl isRequired>
                  <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Department</FormLabel>
                  <Select
                    value={departmentName}
                    onChange={function (e) { handleDepartmentChange(e.target.value); }}
                    placeholder="Select department"
                    isDisabled={!!selectedAppointment}
                    sx={inputStyles}
                  >
                    {departments.map(function (dept) {
                      return (
                        <option key={dept.dept_id} value={dept.department}>{dept.department}</option>
                      );
                    })}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Doctor</FormLabel>
                  {loadingDoctors ? (
                    <Flex h="34px" align="center" px="10px" bg="#fafbfc" border="1px solid #e8ecf1" borderRadius="6px">
                      <Box w="14px" h="14px" border="2px solid #e8ecf1" borderTopColor="#1a73e8" borderRadius="50%" animation="cspin 0.6s linear infinite" sx={{ "@keyframes cspin": { to: { transform: "rotate(360deg)" } } }} />
                      <Text fontSize="11px" color="#7f8c9b" ml="8px">Loading…</Text>
                    </Flex>
                  ) : departmentDoctors.length > 0 || selectedAppointment ? (
                    <Select
                      value={employeeId}
                      onChange={function (e) { handleDoctorSelect(e.target.value); }}
                      placeholder="Select doctor"
                      isDisabled={!!selectedAppointment}
                      sx={inputStyles}
                    >
                      {selectedAppointment && !departmentDoctors.some(function (d) { return d.employee_id.toString() === (employeeId || "").toString(); }) && (
                        <option value={employeeId}>{getAppointmentDoctorName(selectedAppointment)}</option>
                      )}
                      {departmentDoctors.map(function (doctor) {
                        return (
                          <option key={doctor.employee_id} value={doctor.employee_id}>
                            {"Dr. " + doctor.first_name + " " + doctor.last_name + (doctor.specialization ? " — " + doctor.specialization : "")}
                          </option>
                        );
                      })}
                    </Select>
                  ) : (
                    <Flex h="34px" align="center" px="10px" bg="#fafbfc" border="1px solid #e8ecf1" borderRadius="6px">
                      <Text fontSize="11px" color="#b0b8c4">{departmentName ? "No doctors found" : "Select department first"}</Text>
                    </Flex>
                  )}
                </FormControl>
              </SimpleGrid>

              {employeeId && (
                <Flex align="center" gap="8px" px="2px">
                  <Box w="5px" h="5px" borderRadius="50%" bg="#27ae60" />
                  <Text fontSize="11px" color="#7f8c9b">Employee ID: {employeeId}</Text>
                </Flex>
              )}

              {/* Today's Doctor Slots for Walk-in */}
              {!selectedAppointment && employeeId && (
                <Box
                  p="14px"
                  bg="#f8f9fb"
                  borderRadius="8px"
                  border="1px solid #e8ecf1"
                >
                  <Flex justify="space-between" align="center" mb="10px">
                    <Flex align="center" gap="6px">
                      <Box w="6px" h="6px" borderRadius="50%" bg="#1a73e8" />
                      <Text fontSize="11.5px" fontWeight="600" color="#2c3e50">
                        Doctor's Today Time Slots
                      </Text>
                    </Flex>
                    {doctorSlots.length > 0 && (
                      <Flex gap="6px" align="center">
                        <Flex bg="#ecfdf5" borderRadius="4px" px="6px" py="1px" align="center" gap="3px">
                          <Box w="4px" h="4px" borderRadius="50%" bg="#10b981" />
                          <Text fontSize="10px" fontWeight="600" color="#059669">
                            {doctorSlots.filter(function (s) { return s.status === "Available"; }).length} Available
                          </Text>
                        </Flex>
                        <Flex bg="#f1f5f9" borderRadius="4px" px="6px" py="1px" align="center" gap="3px">
                          <Text fontSize="10px" color="#64748b">
                            {doctorSlots.length} Total
                          </Text>
                        </Flex>
                      </Flex>
                    )}
                  </Flex>

                  {loadingSlots ? (
                    <Flex h="50px" align="center" justify="center" gap="8px">
                      <Box
                        w="14px"
                        h="14px"
                        border="2px solid #e8ecf1"
                        borderTopColor="#1a73e8"
                        borderRadius="50%"
                        animation="cspin 0.6s linear infinite"
                        sx={{ "@keyframes cspin": { to: { transform: "rotate(360deg)" } } }}
                      />
                      <Text fontSize="11px" color="#7f8c9b">Fetching doctor's today slots…</Text>
                    </Flex>
                  ) : doctorSlots.length > 0 ? (
                    <Box>
                      <SimpleGrid
                        columns={{ base: 2, sm: 3, md: 4 }}
                        spacing="8px"
                        maxH="180px"
                        overflowY="auto"
                        pr="2px"
                        sx={{
                          "&::-webkit-scrollbar": { width: "4px" },
                          "&::-webkit-scrollbar-track": { background: "transparent" },
                          "&::-webkit-scrollbar-thumb": { background: "#d0d5dd", borderRadius: "2px" },
                        }}
                      >
                        {doctorSlots.map(function (slot) {
                          var isAvailable = slot.status === "Available";
                          var isSelected = selectedSlotId === slot.slot_id;
                          var timeRange = (slot.start_time ? slot.start_time.slice(0, 5) : "") + " - " + (slot.end_time ? slot.end_time.slice(0, 5) : "");

                          return (
                            <Box
                              key={slot.slot_id}
                              as="button"
                              type="button"
                              onClick={function () { handleSlotClick(slot); }}
                              disabled={!isAvailable}
                              p="8px 10px"
                              borderRadius="6px"
                              textAlign="left"
                              border="1px solid"
                              borderColor={
                                isSelected
                                  ? "#1a73e8"
                                  : isAvailable
                                  ? "#e2e8f0"
                                  : "#f1f5f9"
                              }
                              bg={
                                isSelected
                                  ? "#eff6ff"
                                  : isAvailable
                                  ? "white"
                                  : "#f8fafc"
                              }
                              opacity={isAvailable ? 1 : 0.6}
                              cursor={isAvailable ? "pointer" : "not-allowed"}
                              transition="all 0.15s ease"
                              _hover={
                                isAvailable && !isSelected
                                  ? { borderColor: "#93c5fd", bg: "#f0f7ff" }
                                  : {}
                              }
                              boxShadow={isSelected ? "0 0 0 1px #1a73e8" : "none"}
                            >
                              <Flex justify="space-between" align="center" mb="2px">
                                <Text fontSize="10px" fontWeight="600" color={isSelected ? "#1d4ed8" : isAvailable ? "#475569" : "#94a3b8"}>
                                  Slot #{slot.slot_no}
                                </Text>
                                <Text
                                  fontSize="9px"
                                  fontWeight="500"
                                  color={
                                    isSelected
                                      ? "#1d4ed8"
                                      : isAvailable
                                      ? "#16a34a"
                                      : "#ef4444"
                                  }
                                >
                                  {isSelected ? "Selected ✓" : slot.status}
                                </Text>
                              </Flex>
                              <Text fontSize="11px" fontWeight={isSelected ? "600" : "500"} color={isSelected ? "#1e40af" : isAvailable ? "#1e293b" : "#94a3b8"}>
                                {timeRange}
                              </Text>
                            </Box>
                          );
                        })}
                      </SimpleGrid>
                      {selectedSlotTime && (
                        <Flex mt="8px" align="center" gap="6px" px="2px">
                          <Box w="5px" h="5px" borderRadius="50%" bg="#1a73e8" />
                          <Text fontSize="11px" color="#1a73e8" fontWeight="600">
                            Selected Slot: #{selectedSlotNo} ({selectedSlotTime})
                          </Text>
                        </Flex>
                      )}
                    </Box>
                  ) : (
                    <Flex p="10px" bg="white" borderRadius="6px" border="1px dashed #e2e8f0" align="center" justify="center">
                      <Text fontSize="11px" color="#94a3b8">
                        No shifts/slots configured for this doctor today.
                      </Text>
                    </Flex>
                  )}
                </Box>
              )}

              {!selectedAppointment && selectedDoctorPrice && (
                <Flex
                  px="14px"
                  py="10px"
                  bg="#f0fdf4"
                  borderRadius="8px"
                  border="1px solid #bbf7d0"
                  align="center"
                  justify="space-between"
                >
                  <Flex align="center" gap="6px">
                    <Box w="5px" h="5px" borderRadius="50%" bg="#16a34a" />
                    <Text fontSize="11px" color="#166534" fontWeight="500">Consultation Fee</Text>
                  </Flex>
                  <Text fontSize="15px" fontWeight="600" color="#15803d">₹{selectedDoctorPrice}</Text>
                </Flex>
              )}

              <FormControl>
                <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Notes</FormLabel>
                <Textarea
                  value={notes}
                  onChange={function (e) { setNotes(e.target.value); }}
                  placeholder="Additional notes (optional)…"
                  rows={2}
                  sx={textAreaStyles}
                />
              </FormControl>

              {/* Medical info */}
              <Box mt="4px">
                {sectionLabel("Medical Info")}
                <SimpleGrid columns={2} spacing="12px">
                  <Flex justify="space-between" py="6px" borderBottom="1px solid #f0f2f5">
                    <Text fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="0">Blood Group</Text>
                    <Text fontSize="12px" color="#2c3e50">{selectedPatient.blood_group || "—"}</Text>
                  </Flex>
                  <Flex justify="space-between" py="6px" borderBottom="1px solid #f0f2f5">
                    <Text fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="0">Allergies</Text>
                    <Text fontSize="12px" color="#2c3e50" noOfLines={1}>{selectedPatient.allergies || "—"}</Text>
                  </Flex>
                </SimpleGrid>
              </Box>

              {/* Referral section */}
              <Box mt="4px">
                {sectionLabel("Referral")}
                <FormControl mb="10px">
                  <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Do you have any referrals?</FormLabel>
                  <RadioGroup value={referralRequired} onChange={setReferralRequired}>
                    <Stack direction="row" spacing="16px">
                      <Radio value="no" colorScheme="blue">No</Radio>
                      <Radio value="yes" colorScheme="blue">Yes</Radio>
                    </Stack>
                  </RadioGroup>
                </FormControl>

                {referralRequired === "yes" && (
                  <>
                    <FormControl mb="10px">
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Referral Type</FormLabel>
                      <RadioGroup value={referralType} onChange={handleReferralTypeChange}>
                        <Stack direction="row" spacing="16px">
                          <Radio value="external" colorScheme="blue">External Hospital</Radio>
                          <Radio value="internal" colorScheme="blue">Same Hospital</Radio>
                        </Stack>
                      </RadioGroup>
                    </FormControl>

                    {referralType === "external" && (
                      <Box bg="#fafbfc" borderRadius="8px" border="1px solid #e8ecf1" p="14px">
                        <SimpleGrid columns={2} spacing="12px">
                          <FormControl isRequired>
                            <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Physician Name</FormLabel>
                            <Input value={referralData.referring_physician_name} onChange={function (e) { setReferralData(function (p) { return Object.assign({}, p, { referring_physician_name: e.target.value }); }); }} placeholder="Dr. Name" sx={inputStyles} />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Hospital</FormLabel>
                            <Input value={referralData.referring_hospital_name} onChange={function (e) { setReferralData(function (p) { return Object.assign({}, p, { referring_hospital_name: e.target.value }); }); }} placeholder="Hospital name" sx={inputStyles} />
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Phone</FormLabel>
                            <Input value={referralData.physician_phone_number} onChange={function (e) { setReferralData(function (p) { return Object.assign({}, p, { physician_phone_number: e.target.value }); }); }} placeholder="+91…" sx={inputStyles} />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Email</FormLabel>
                            <Input value={referralData.physician_email} onChange={function (e) { setReferralData(function (p) { return Object.assign({}, p, { physician_email: e.target.value }); }); }} placeholder="email" sx={inputStyles} />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Priority</FormLabel>
                            <Select value={referralData.priority} onChange={function (e) { setReferralData(function (p) { return Object.assign({}, p, { priority: e.target.value }); }); }} sx={inputStyles}>
                              <option value="routine">Routine</option>
                              <option value="urgent">Urgent</option>
                              <option value="emergency">Emergency</option>
                            </Select>
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Reason</FormLabel>
                            <Input value={referralData.reason_for_referral} onChange={function (e) { setReferralData(function (p) { return Object.assign({}, p, { reason_for_referral: e.target.value }); }); }} placeholder="Reason…" sx={inputStyles} />
                          </FormControl>
                        </SimpleGrid>
                        <FormControl mt="10px">
                          <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Additional Notes</FormLabel>
                          <Textarea value={referralData.additional_notes} onChange={function (e) { setReferralData(function (p) { return Object.assign({}, p, { additional_notes: e.target.value }); }); }} placeholder="Notes…" rows={2} sx={textAreaStyles} />
                        </FormControl>
                      </Box>
                    )}

                    {referralType === "internal" && (
                      <VStack spacing="12px" align="stretch">
                        <Box bg="#fafbfc" borderRadius="8px" border="1px solid #e8ecf1" p="14px">
                          <Text fontSize="11px" fontWeight="600" color="#5f6b7a" mb="10px">Add Internal Referral</Text>
                          <SimpleGrid columns={2} spacing="12px">
                            <FormControl isRequired>
                              <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Department</FormLabel>
                              <Select value={currentInternalReferral.department} onChange={function (e) { handleInternalDepartmentChange(e.target.value); }} placeholder="Select" sx={inputStyles}>
                                {departments.filter(function (d) { return d.is_active; }).map(function (dept) {
                                  return <option key={dept.dept_id} value={dept.department}>{dept.department}</option>;
                                })}
                              </Select>
                            </FormControl>
                            <FormControl isRequired>
                              <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Doctor</FormLabel>
                              <Select value={currentInternalReferral.emp_id} onChange={function (e) { handleInternalDoctorSelect(e.target.value); }} placeholder="Select" isDisabled={!currentInternalReferral.department} sx={inputStyles}>
                                {doctors.filter(function (doc) { return doc.department === currentInternalReferral.department; }).map(function (doctor) {
                                  return <option key={doctor.employee_id} value={doctor.employee_id}>{"Dr. " + doctor.first_name + " " + doctor.last_name}</option>;
                                })}
                              </Select>
                            </FormControl>
                          </SimpleGrid>
                          <FormControl mt="10px">
                            <FormLabel fontSize="11.5px" fontWeight="500" color="#7f8c9b" mb="6px">Notes</FormLabel>
                            <Input value={currentInternalReferral.notes} onChange={function (e) { setCurrentInternalReferral(function (p) { return Object.assign({}, p, { notes: e.target.value }); }); }} placeholder="Referral notes…" sx={inputStyles} />
                          </FormControl>
                          <Button size="sm" h="28px" mt="8px" variant="outline" borderRadius="6px" fontSize="11.5px" fontWeight="500" borderColor="#d0d5dd" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }} onClick={addInternalReferral} isDisabled={!currentInternalReferral.department || !currentInternalReferral.emp_id}>
                            + Add Referral
                          </Button>
                        </Box>

                        {internalReferrals.length > 0 && (
                          <VStack spacing="6px" align="stretch">
                            {internalReferrals.map(function (referral) {
                              return (
                                <Flex key={referral.id} px="12px" py="8px" bg="#f8f9fb" borderRadius="6px" border="1px solid #e8ecf1" align="center" justify="space-between">
                                  <Box>
                                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">{referral.department}</Text>
                                    <Text fontSize="11px" color="#7f8c9b">{referral.doctor_name}</Text>
                                  </Box>
                                  <CloseButton size="sm" onClick={function () { removeInternalReferral(referral.id); }} />
                                </Flex>
                              );
                            })}
                          </VStack>
                        )}
                      </VStack>
                    )}
                  </>
                )}
              </Box>

              {/* Summary alert */}
              <Alert status="info" borderRadius="8px" border="1px solid #dbeafe" bg="#f8faff" mt="4px">
                <AlertIcon color="#3b82f6" />
                <Box>
                  <AlertTitle fontSize="12px" fontWeight="600" color="#1e40af">Summary</AlertTitle>
                  <AlertDescription fontSize="11px" color="#3b82f6" mt="4px">
                    <Text>{getPatientFullName(selectedPatient)} · {departmentName || "No dept"} · {chiefComplaint || "No complaint"}</Text>
                    {selectedAppointment ? (
                      <Text color="#059669" fontWeight="500">Pre-booked Appointment Check-in (Prepaid)</Text>
                    ) : selectedDoctorPrice ? (
                      <Text color="#16a34a" fontWeight="500">Fee: ₹{selectedDoctorPrice}</Text>
                    ) : null}
                  </AlertDescription>
                </Box>
              </Alert>
            </VStack>
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
            justify="flex-end"
            gap="10px"
            flexShrink={0}
          >
            <Button
              variant="outline"
              onClick={onClose}
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
            >
              Cancel
            </Button>
            <Button
              bg={selectedAppointment ? "#16a34a" : "#1a73e8"}
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: selectedAppointment ? "#15803d" : "#1557b0" }}
              _active={{ bg: selectedAppointment ? "#166534" : "#0d47a1" }}
              onClick={handleCheckInClick}
              isDisabled={!isFormValid() || checkingIn}
            >
              {checkingIn
                ? "Processing…"
                : selectedAppointment
                ? "Check In (Without Payment)"
                : "Check In"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      <PaymentModal
        isOpen={showPaymentModal}
        onClose={function () { setShowPaymentModal(false); }}
        onPaymentSubmit={handlePaymentSubmit}
        totalAmount={selectedDoctorPrice || 0}
        isLoading={paymentProcessing}
      />
    </>
  );
};

export default CheckInModal;