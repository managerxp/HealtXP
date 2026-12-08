import VisitWorkspace from "../OPD/VisitWorkspace";
import React, { useState, useEffect } from "react";
import {
  Box,
  Text,
  Flex,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  useDisclosure,
  useToast,
  } from "@chakra-ui/react";
import PendingCheckInsTab from "./Pending";
import CheckedInPatientsTab from "./CheckedInPatientsTab";
import CheckInModal from "./CheckInModal";
import OPDReceipt from "./Receipt";
import { useAuth } from "../../context/AuthContext";

const BaseURL = import.meta.env.VITE_API_URL;

const PatientCheckInPage = () => {
  const [patients, setPatients] = useState([]);
  const { user } = useAuth();
  const [checkedInPatients, setCheckedInPatients] = useState([]);
  const [inpatientAdmissions, setInpatientAdmissions] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [consultationPrices, setConsultationPrices] = useState({});
  const [loading, setLoading] = useState(true);
  const [checkInLoading, setCheckInLoading] = useState(true);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [preferredDepartments, setPreferredDepartments] = useState([]);
  const [checkInNotes, setCheckInNotes] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptData, setReceiptData] = useState(null);
  const [activeVisits, setActiveVisits] = useState([]);
  const [activeVisitsLoading, setActiveVisitsLoading] = useState(false);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const hospital_id = user ? user.hospital_id : null;

  useEffect(function () {
    fetchPatients();
    fetchCheckedInPatients();
    fetchInpatientAdmissions();
    fetchAppointments();
    fetchDepartments();
    fetchConsultationPrices();
    fetchActiveVisits();
  }, []);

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

  var fetchAppointments = async function () {
    try {
      setAppointmentsLoading(true);
      var response = await fetch(
        BaseURL + "/appointments?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        if (data.success && data.data) {
          var transformedAppointments = data.data.map(function (appointment) {
            return {
              appointment_id: appointment.appointment_id,
              patient_id: appointment.patient_id,
              emp_id: appointment.emp_id,
              patient_first_name:
                (appointment.patient && appointment.patient.first_name) ||
                "Unknown",
              patient_last_name:
                (appointment.patient && appointment.patient.last_name) || "",
              patient_phone:
                (appointment.patient && appointment.patient.phone) || "N/A",
              patient_email:
                (appointment.patient && appointment.patient.email) || "N/A",
              doctor_first_name:
                (appointment.doctor && appointment.doctor.first_name) ||
                "Unknown",
              doctor_last_name:
                (appointment.doctor && appointment.doctor.last_name) || "Doctor",
              department:
                (appointment.doctor && appointment.doctor.specialization) ||
                "General",
              department_name:
                (appointment.doctor && appointment.doctor.specialization) ||
                "General",
              purpose: appointment.notes || "Regular Consultation",
              appointment_date: appointment.created_at,
              status: appointment.status,
            };
          });
          setAppointments(transformedAppointments);
        }
      }
    } catch (error) {
      console.error("Error fetching appointments:", error);
      toast({
        title: "Error",
        description: "Failed to load appointments",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setAppointments([]);
    } finally {
      setAppointmentsLoading(false);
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

  var fetchDoctorsByDepartment = async function (department) {
    try {
      var response = await fetch(
        BaseURL + "/employees/doctors/all?hospital_id=" + hospital_id
      );
      if (response.ok) {
        var data = await response.json();
        if (data.doctors) {
          var filteredDoctors = data.doctors.filter(function (doctor) {
            return doctor.department === department;
          });
          setDoctors(filteredDoctors);
        }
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
    var regularPatients = patients.filter(function (patient) {
      return !isPatientCheckedIn(patient.patient_id);
    });

    var appointmentPatients = appointments
      .filter(function (appointment) {
        return !isPatientCheckedIn(appointment.patient_id);
      })
      .map(function (appointment) {
        return Object.assign({}, appointment, {
          is_appointment: true,
          first_name: appointment.patient_first_name,
          last_name: appointment.patient_last_name,
          phone_number: appointment.patient_phone,
          email_id: appointment.patient_email,
          patient_id: appointment.patient_id,
          photo_url: appointment.patient_photo_url || null,
          age: appointment.patient_age || "N/A",
          gender: appointment.patient_gender || "N/A",
        });
      });

    var combined = regularPatients.concat(appointmentPatients);

    var uniquePatients = combined.reduce(function (acc, current) {
      var exists = acc.find(function (item) {
        return item.patient_id === current.patient_id;
      });
      if (!exists) {
        return acc.concat([current]);
      }
      return acc;
    }, []);

    return uniquePatients;
  };

  var getPendingAppointments = function () {
    return appointments.filter(function (appointment) {
      return !isPatientCheckedIn(appointment.patient_id);
    });
  };

  var getAppointmentDetailsForPatient = function (patientId) {
    return (
      appointments.find(function (appt) {
        return appt.patient_id === patientId;
      }) || null
    );
  };

  var getAppointmentDoctorName = function (appointment) {
    if (appointment.doctor_first_name && appointment.doctor_last_name) {
      return (
        "Dr. " +
        appointment.doctor_first_name +
        " " +
        appointment.doctor_last_name
      );
    }
    if (appointment.doctor && appointment.doctor.first_name && appointment.doctor.last_name) {
      return (
        "Dr. " +
        appointment.doctor.first_name +
        " " +
        appointment.doctor.last_name
      );
    }
    if (appointment.doctor_name) {
      return appointment.doctor_name;
    }
    return "Unknown Doctor";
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
      hospital_name: (user && user.hospital_name) || 'VGi Hospital',
      hospital_address: (user && user.hospital_address) || '123, Main Road, City - 600001',
      hospital_phone: (user && user.hospital_phone) || '+91 1234567890',
      hospital_email: (user && user.hospital_email) || 'info@vghospital.com',
      seq_number: visit.seq_number || null,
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
    setSelectedAppointment(null);
    setPreferredDepartments([]);
    setCheckInNotes("");
    onOpen();
  };

  var handleAppointmentCheckIn = function (appointment) {
    if (isPatientCheckedIn(appointment.patient_id)) {
      toast({
        title: "Already Checked In",
        description: "This patient is already checked in",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    setSelectedAppointment(appointment);
    setSelectedPatient({
      patient_id: appointment.patient_id,
      first_name: appointment.patient_first_name,
      last_name: appointment.patient_last_name,
      phone_number: appointment.patient_phone,
      email_id: appointment.patient_email,
      age: appointment.patient_age || "N/A",
      gender: appointment.patient_gender || "N/A",
      blood_group: appointment.patient_blood_group || "N/A",
      allergies: appointment.patient_allergies || "None reported",
      emergency_contact_name: appointment.emergency_contact_name || "N/A",
      emergency_contact_no: appointment.emergency_contact_no || "N/A",
    });
    var appointmentPreferredDepartment = {
      department: appointment.department_name || appointment.department,
      emp_id: appointment.emp_id,
      doctor_name: getAppointmentDoctorName(appointment),
      priority: "routine",
      notes:
        "Appointment with " +
        getAppointmentDoctorName(appointment) +
        " in " +
        (appointment.department_name || appointment.department),
    };
    setPreferredDepartments([appointmentPreferredDepartment]);
    setCheckInNotes("");
    onOpen();
  };

  var handleCheckInSubmit = async function (checkInData) {
    try {
      setCheckingIn(true);

      if (!hospital_id) {
        throw new Error("Hospital ID is required");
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
        : (selectedAppointment ? getAppointmentDoctorName(selectedAppointment) : "Unknown Doctor");

      var endpoint = checkInData.appointment_id
        ? BaseURL + "/checkins/opd/without-payment"
        : BaseURL + "/checkins/opd";

      var payload;
      if (checkInData.appointment_id) {
        payload = {
          hospital_id: hospital_id,
          patient_id: checkInData.patient_id,
          appointment_id: checkInData.appointment_id,
          chief_complaint: checkInData.chief_complaint || "Regular Consultation",
          department_name: checkInData.department_name,
          employee_id: checkInData.employee_id || null,
          notes: checkInData.notes || "",
        };
      } else {
        var invoice_items = [];
        if (checkInData.consultation_price && checkInData.service_id) {
          invoice_items.push({
            service_id: checkInData.service_id,
            service_name: checkInData.service_name || "Consultation",
            quantity: 1,
            unit_price: checkInData.consultation_price,
          });
        }

        payload = {
          hospital_id: hospital_id,
          patient_id: checkInData.patient_id,
          chief_complaint: checkInData.chief_complaint,
          department_name: checkInData.department_name,
          employee_id: checkInData.employee_id || null,
          slot_id: checkInData.slot_id || null,
          slot_no: checkInData.slot_no || null,
          notes: checkInData.notes || "",
          total_amount: checkInData.consultation_price || 0,
          is_paid: !!checkInData.payment_mode,
          payment_mode: checkInData.payment_mode || null,
          payment_reference: checkInData.payment_reference || null,
          currency: checkInData.currency || "INR",
          invoice_items: invoice_items,
        };
      }

      var response = await fetch(endpoint, {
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
              patient_id: selectedPatient.patient_id,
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
              patient_id: selectedPatient.patient_id,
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

      // Get sequence number and visit info from the response
      var resData = result.data || {};
      var seqNumber = resData.seq_number || (resData.visit && resData.visit.seq_number) || null;
      var formattedSeqNumber = seqNumber ? String(seqNumber).padStart(5, "0") : null;
      var visitId = resData.visit_id || (resData.visit && resData.visit.visit_id) || "N/A";
      var qrCodeVal = resData.qr_code_value || (resData.visit && resData.visit.qr_code_value) || visitId;
      var validDateVal = resData.valid_date || (resData.visit && resData.visit.valid_date) || null;
      var resolvedDoctorName = (resData.doctor && resData.doctor.name) || doctorName;

      var receiptInfo = {
        patient_name:
          selectedPatient.first_name + " " + selectedPatient.last_name,
        age: selectedPatient.age || "N/A",
        gender: selectedPatient.gender || "N/A",
        umr_no: selectedPatient.umr_no || "N/A",
        visit_id: visitId,
        visit_date: new Date(),
        doctor_name: resolvedDoctorName,
        department: checkInData.department_name,
        chief_complaint: checkInData.chief_complaint,
        total_amount: checkInData.consultation_price || 0,
        payment_mode: checkInData.payment_mode || (checkInData.appointment_id ? "Prepaid" : "cash"),
        invoice_number: resData.invoice?.number || resData.invoice_number || (checkInData.appointment_id ? "Prepaid" : "N/A"),
        qr_code_value: qrCodeVal,
        hospital_name: (user && user.hospital_name) || "VGi Hospital",
        hospital_address:
          (user && user.hospital_address) || "123, Main Road, City - 600001",
        hospital_phone:
          (user && user.hospital_phone) || "+91 1234567890",
        hospital_email:
          (user && user.hospital_email) || "info@vghospital.com",
        seq_number: formattedSeqNumber,
        valid_date: validDateVal ? new Date(validDateVal) : null,
      };

      setReceiptData(receiptInfo);
      setShowReceipt(true);

      toast({
        title: "Check-in Successful",
        description:
          "Patient " +
          selectedPatient.first_name +
          " " +
          selectedPatient.last_name +
          " has been checked in" +
          (formattedSeqNumber ? " (Seq: " + formattedSeqNumber + ")" : ""),
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      await fetchCheckedInPatients();
      await fetchInpatientAdmissions();
      await fetchPatients();
      await fetchAppointments();
      await fetchActiveVisits();
      onClose();
    } catch (error) {
      console.error("Error during check-in:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to complete check-in",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setCheckingIn(false);
    }
  };

  var pendingCheckIns = getPendingCheckIns();
  var pendingAppointments = getPendingAppointments();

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
          <Text fontSize="12px" color="#969696">
            Manage patient arrivals and check-ins
          </Text>
        </Box>

        {/* Inline stats */}
        <Flex gap="16px" align="center">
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
            <Text fontSize="11px" color="#969696">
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
            <Text fontSize="11px" color="#969696">
              Active
            </Text>
            <Text fontSize="13px" fontWeight="600" color="#161616">
              {activeVisits.length}
            </Text>
          </Flex>
        </Flex>
      </Flex>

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
              color="#969696"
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
                    <Text fontSize="10px" fontWeight="600" lineHeight="16px">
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
              fontSize="12px"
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
                    <Text fontSize="10px" fontWeight="600" lineHeight="16px">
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
                patients={patients}
                appointments={appointments}
                onCheckIn={handleCheckIn}
                onAppointmentCheckIn={handleAppointmentCheckIn}
                isPatientCheckedIn={isPatientCheckedIn}
                getAppointmentDetailsForPatient={getAppointmentDetailsForPatient}
                getAppointmentDoctorName={getAppointmentDoctorName}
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
        selectedAppointment={selectedAppointment}
        onCheckInSubmit={handleCheckInSubmit}
        checkingIn={checkingIn}
        departments={departments}
        doctors={doctors}
        fetchDoctorsByDepartment={fetchDoctorsByDepartment}
        preferredDepartments={preferredDepartments}
        checkInNotes={checkInNotes}
        setCheckInNotes={setCheckInNotes}
        consultationPrices={consultationPrices}
      />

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