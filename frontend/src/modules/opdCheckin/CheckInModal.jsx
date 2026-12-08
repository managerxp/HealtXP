import VisitWorkspace from "../OPD/VisitWorkspace";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Avatar,
  Box,
  Button,
  CloseButton,
  Flex,
  FormControl,
  FormLabel,
  Input,
  Radio,
  RadioGroup,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { Stethoscope } from "lucide-react";

/* ── Payment Modal ──────────────────────────────────────────────── */
const PaymentModal = ({
  isOpen,
  onClose,
  onPaymentSubmit,
  totalAmount,
  isLoading,
}) => {
  const [paymentMode, setPaymentMode] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [currency, setCurrency] = useState("INR");

  const handleSubmit = () => {
    onPaymentSubmit({
      payment_mode: paymentMode,
      payment_reference: paymentReference || null,
      currency,
      amount: totalAmount,
    });
  };

  return (
    isOpen && (
      <VisitWorkspace title="Payment details" backLabel="Check-in details" onBack={onClose}>
        <Box px="24px" py="20px">
          <VStack spacing="16px">
            <Flex
              px="16px"
              py="12px"
              bg="#EAF9E7"
              borderRadius="16px"
              justify="space-between"
              align="center"
              w="100%"
            >
              <Text fontSize="12.5px" color="#166534" fontWeight="600">
                Consultation Fee
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616">
                ₹{Number(totalAmount || 0).toFixed(2)}
              </Text>
            </Flex>

            <FormControl isRequired>
              <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                Payment Mode
              </FormLabel>
              <Select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="insurance">Insurance</option>
                <option value="other">Other</option>
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                Reference (Optional)
              </FormLabel>
              <Input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Transaction ID, Ref No..."
              />
            </FormControl>

            <FormControl>
              <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                Currency
              </FormLabel>
              <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </Select>
            </FormControl>
          </VStack>
        </Box>

        <Flex
          px="24px"
          py="14px"
          borderTop="1px solid #EFEFEF"
          justify="flex-end"
          gap="10px"
        >
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            onClick={handleSubmit}
            isDisabled={isLoading}
          >
            {isLoading ? "Processing..." : "Confirm Payment & Check In"}
          </Button>
        </Flex>
      </VisitWorkspace>
    )
  );
};

/* ── Direct Walk-in Check-In Workspace (No Appointments / No Slots) ── */
const CheckInModal = ({
  isOpen,
  onClose,
  selectedPatient,
  onCheckInSubmit,
  checkingIn,
  departments = [],
  doctors = [],
  checkInNotes,
  setCheckInNotes,
  consultationPrices = {},
  opFlowConfig = null,
}) => {
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedDoctorPrice, setSelectedDoctorPrice] = useState(null);
  const [selectedServiceId, setSelectedServiceId] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const [referralRequired, setReferralRequired] = useState("no");
  const [referralType, setReferralType] = useState("external");
  const [referralData, setReferralData] = useState({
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
  const [internalReferrals, setInternalReferrals] = useState([]);
  const [currentInternalReferral, setCurrentInternalReferral] = useState({
    department: "",
    emp_id: "",
    doctor_name: "",
    notes: "",
  });

  const isFollowUp = selectedPatient && selectedPatient.follow_up_id;

  const getPatientFullName = (patient) => {
    if (!patient) return "Unknown Patient";
    if (patient.first_name && patient.last_name) {
      return `${patient.first_name} ${patient.last_name}`;
    }
    if (patient.full_name) return patient.full_name;
    return "Unknown Patient";
  };

  useEffect(() => {
    if (isOpen) {
      setChiefComplaint("");
      setDepartmentName("");
      setEmployeeId("");
      setNotes(checkInNotes || "");
      setSelectedDoctorPrice(null);
      setSelectedServiceId(null);
      setShowPaymentModal(false);
      setReferralRequired("no");
      setReferralType("external");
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

      if (isFollowUp && !checkInNotes) {
        const followUpNote = `Follow-up visit: ${
          selectedPatient.notes || selectedPatient.chief_complaint || "Routine consultation"
        }`;
        setNotes(followUpNote);
        setCheckInNotes(followUpNote);
      }
    }
  }, [isOpen, isFollowUp, selectedPatient, checkInNotes, setCheckInNotes]);

  const filteredDoctors = useMemo(() => {
    if (!departmentName) return doctors;
    return doctors.filter(
      (doc) => doc.department && doc.department.toLowerCase() === departmentName.toLowerCase()
    );
  }, [doctors, departmentName]);

  const handleDepartmentChange = (dept) => {
    setDepartmentName(dept);
    // Keep doctor if still belongs to this department, otherwise reset
    if (employeeId) {
      const stillMatches = doctors.some(
        (d) =>
          String(d.employee_id) === String(employeeId) &&
          (!dept || (d.department || "").toLowerCase() === dept.toLowerCase())
      );
      if (!stillMatches) {
        setEmployeeId("");
        setSelectedDoctorPrice(null);
        setSelectedServiceId(null);
      }
    }
  };

  const handleDoctorSelect = (empId) => {
    setEmployeeId(empId);
    if (!empId) {
      setSelectedDoctorPrice(null);
      setSelectedServiceId(null);
      return;
    }

    const docObj = doctors.find((d) => String(d.employee_id) === String(empId));
    if (docObj?.department && !departmentName) {
      setDepartmentName(docObj.department);
    }

    if (consultationPrices[empId]) {
      setSelectedDoctorPrice(consultationPrices[empId].price);
      setSelectedServiceId(consultationPrices[empId].service_id);
    } else {
      setSelectedDoctorPrice(null);
      setSelectedServiceId(null);
    }
  };

  // Resolve effective OP flow mode for selected doctor
  const effectiveFlowMode = useMemo(() => {
    const hospDefault = opFlowConfig?.default_op_flow_mode || "nurse_then_doctor";
    if (!employeeId) return hospDefault;
    const cfgDoc = (opFlowConfig?.doctors || []).find(
      (d) => String(d.employee_id) === String(employeeId)
    );
    if (cfgDoc) {
      return cfgDoc.effective_mode || hospDefault;
    }
    const localDoc = doctors.find((d) => String(d.employee_id) === String(employeeId));
    if (localDoc?.op_flow_mode && localDoc.op_flow_mode !== "hospital_default") {
      return localDoc.op_flow_mode;
    }
    return hospDefault;
  }, [employeeId, opFlowConfig, doctors]);

  const handleReferralTypeChange = (type) => {
    setReferralType(type);
    setReferralData((prev) => ({ ...prev, is_same_hospital: type === "internal" }));
    setInternalReferrals([]);
  };

  const addInternalReferral = () => {
    if (!currentInternalReferral.department || !currentInternalReferral.emp_id) return;
    setInternalReferrals((prev) => [
      ...prev,
      { id: Date.now(), ...currentInternalReferral },
    ]);
    setCurrentInternalReferral({ department: "", emp_id: "", doctor_name: "", notes: "" });
  };

  const handlePaymentSubmit = (payment) => {
    setShowPaymentModal(false);
    submitCheckIn(payment);
  };

  const handleCheckInClick = () => {
    if (selectedDoctorPrice && selectedDoctorPrice > 0) {
      setShowPaymentModal(true);
    } else {
      submitCheckIn(null);
    }
  };

  const submitCheckIn = (payment) => {
    const selectedDoctor = doctors.find(
      (doc) => String(doc.employee_id) === String(employeeId || "")
    );
    const doctorName = selectedDoctor
      ? `Dr. ${selectedDoctor.first_name} ${selectedDoctor.last_name}`
      : "Doctor";
    const resolvedDept = departmentName || selectedDoctor?.department || "General";

    onCheckInSubmit({
      patient_id: selectedPatient.patient_id,
      chief_complaint: chiefComplaint.trim(),
      department_name: resolvedDept,
      employee_id: employeeId ? parseInt(employeeId, 10) : null,
      notes: notes || "",
      consultation_price: selectedDoctorPrice,
      service_id: selectedServiceId,
      service_name: `Consultation - ${doctorName}`,
      payment_mode: payment?.payment_mode || null,
      payment_reference: payment?.payment_reference || null,
      currency: payment?.currency || "INR",
      referralRequired,
      referralType,
      referralData: {
        ...referralData,
        emp_id: referralData.emp_id ? parseInt(referralData.emp_id, 10) : null,
      },
      internalReferrals: internalReferrals.map((ref) => ({
        ...ref,
        emp_id: parseInt(ref.emp_id, 10),
      })),
    });
  };

  const isFormValid = () => {
    if (!chiefComplaint.trim()) return false;
    if (!employeeId) return false;
    if (referralRequired === "yes") {
      if (referralType === "external") {
        return (
          referralData.referring_physician_name &&
          referralData.physician_phone_number &&
          referralData.reason_for_referral
        );
      }
      return internalReferrals.length > 0;
    }
    return true;
  };

  if (!selectedPatient) {
    return (
      isOpen && (
        <VisitWorkspace title="Patient check-in" backLabel="Check-in queue" onBack={onClose}>
          <Box py="40px" textAlign="center">
            <Text fontSize="13px" color="#969696">
              Loading patient information...
            </Text>
          </Box>
        </VisitWorkspace>
      )
    );
  }

  return (
    <>
      {isOpen && !showPaymentModal && (
        <VisitWorkspace title="OPD Patient Check-in" backLabel="Check-in queue" onBack={onClose}>
          {/* Persistent Patient Banner */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            justify="space-between"
            flexWrap="wrap"
            gap="14px"
          >
            <Flex align="center" gap="14px">
              <Avatar
                size="sm"
                name={getPatientFullName(selectedPatient)}
                bg="#F0EEFE"
                color="#4A3FD1"
              />
              <Box>
                <Text fontSize="16px" fontWeight="700" color="#161616">
                  {getPatientFullName(selectedPatient)}
                </Text>
                <Text fontSize="12px" color="#969696">
                  UMR: {selectedPatient.umr_no || selectedPatient.patient_id}
                  {selectedPatient.age ? ` · ${selectedPatient.age} yrs` : ""}
                  {selectedPatient.gender ? ` · ${selectedPatient.gender}` : ""}
                  {selectedPatient.blood_group ? ` · Blood ${selectedPatient.blood_group}` : ""}
                </Text>
              </Box>
            </Flex>

            <span
              className={`hxp-status-pill ${
                effectiveFlowMode === "direct_to_doctor" ? "is-success" : "is-lavender"
              }`}
            >
              {effectiveFlowMode === "direct_to_doctor"
                ? "Direct to Doctor Queue"
                : "Nurse Queue → Doctor Queue"}
            </span>
          </Flex>

          <Box px="24px" py="20px">
            <VStack spacing="18px" align="stretch">
              {/* Step 1: Chief Complaint */}
              <FormControl isRequired>
                <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                  Chief Complaint
                </FormLabel>
                <Textarea
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="Describe the patient's chief complaint and symptoms..."
                  rows={3}
                />
              </FormControl>

              {/* Step 2: Select Doctor (with optional Department filter) */}
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing="14px">
                <FormControl isRequired>
                  <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                    Select Doctor
                  </FormLabel>
                  <Select
                    value={employeeId}
                    onChange={(e) => handleDoctorSelect(e.target.value)}
                    placeholder="Choose consulting doctor"
                  >
                    {filteredDoctors.map((doctor) => (
                      <option key={doctor.employee_id} value={doctor.employee_id}>
                        Dr. {doctor.first_name} {doctor.last_name}
                        {doctor.department ? ` (${doctor.department})` : ""}
                        {doctor.specialization ? ` — ${doctor.specialization}` : ""}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                    Department Filter (Optional)
                  </FormLabel>
                  <Select
                    value={departmentName}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    placeholder="All departments"
                  >
                    {departments.map((dept) => (
                      <option key={dept.dept_id} value={dept.department}>
                        {dept.department}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </SimpleGrid>

              {/* Routing Explanation Card */}
              {employeeId && (
                <Flex
                  px="16px"
                  py="12px"
                  bg={effectiveFlowMode === "direct_to_doctor" ? "#EAF9E7" : "#F0EEFE"}
                  borderRadius="16px"
                  align="center"
                  justify="space-between"
                  flexWrap="wrap"
                  gap="10px"
                >
                  <Flex align="center" gap="10px">
                    <Stethoscope
                      size={18}
                      color={effectiveFlowMode === "direct_to_doctor" ? "#166534" : "#4A3FD1"}
                    />
                    <Box>
                      <Text fontSize="13px" fontWeight="700" color="#161616">
                        {effectiveFlowMode === "direct_to_doctor"
                          ? "Direct Doctor Queue Enabled"
                          : "Nurse Vitals & Examination First"}
                      </Text>
                      <Text fontSize="12px" color="#5C5C66">
                        {effectiveFlowMode === "direct_to_doctor"
                          ? "Check-in immediately generates this doctor's consultation queue number for today."
                          : "Check-in generates a Nurse Queue token first. Doctor Queue token is generated once nurse vitals & examination are completed."}
                      </Text>
                    </Box>
                  </Flex>
                  {selectedDoctorPrice ? (
                    <Text fontSize="15px" fontWeight="700" color="#161616">
                      Fee: ₹{selectedDoctorPrice}
                    </Text>
                  ) : null}
                </Flex>
              )}

              <FormControl>
                <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                  Notes (Optional)
                </FormLabel>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any additional check-in notes..."
                  rows={2}
                />
              </FormControl>

              {/* Referral section */}
              <Box pt="6px" borderTop="1px solid #EFEFEF">
                <FormControl mb="10px">
                  <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                    Referral Required?
                  </FormLabel>
                  <RadioGroup value={referralRequired} onChange={setReferralRequired}>
                    <Stack direction="row" spacing="18px">
                      <Radio value="no" colorScheme="gray">
                        No
                      </Radio>
                      <Radio value="yes" colorScheme="gray">
                        Yes
                      </Radio>
                    </Stack>
                  </RadioGroup>
                </FormControl>

                {referralRequired === "yes" && (
                  <>
                    <FormControl mb="10px">
                      <FormLabel fontSize="12px" fontWeight="600" color="#4B4B55">
                        Referral Type
                      </FormLabel>
                      <RadioGroup value={referralType} onChange={handleReferralTypeChange}>
                        <Stack direction="row" spacing="18px">
                          <Radio value="external" colorScheme="gray">
                            External Hospital
                          </Radio>
                          <Radio value="internal" colorScheme="gray">
                            Same Hospital
                          </Radio>
                        </Stack>
                      </RadioGroup>
                    </FormControl>

                    {referralType === "external" ? (
                      <Box bg="#F7F7F9" borderRadius="16px" border="1px solid #EFEFEF" p="14px">
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                          <FormControl isRequired>
                            <FormLabel fontSize="12px">Physician Name</FormLabel>
                            <Input
                              value={referralData.referring_physician_name}
                              onChange={(e) =>
                                setReferralData((p) => ({
                                  ...p,
                                  referring_physician_name: e.target.value,
                                }))
                              }
                              placeholder="Dr. Name"
                            />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="12px">Hospital</FormLabel>
                            <Input
                              value={referralData.referring_hospital_name}
                              onChange={(e) =>
                                setReferralData((p) => ({
                                  ...p,
                                  referring_hospital_name: e.target.value,
                                }))
                              }
                              placeholder="Hospital name"
                            />
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel fontSize="12px">Phone</FormLabel>
                            <Input
                              value={referralData.physician_phone_number}
                              onChange={(e) =>
                                setReferralData((p) => ({
                                  ...p,
                                  physician_phone_number: e.target.value,
                                }))
                              }
                              placeholder="+91..."
                            />
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel fontSize="12px">Reason</FormLabel>
                            <Input
                              value={referralData.reason_for_referral}
                              onChange={(e) =>
                                setReferralData((p) => ({
                                  ...p,
                                  reason_for_referral: e.target.value,
                                }))
                              }
                              placeholder="Reason..."
                            />
                          </FormControl>
                        </SimpleGrid>
                      </Box>
                    ) : (
                      <VStack spacing="10px" align="stretch">
                        <Box bg="#F7F7F9" borderRadius="16px" border="1px solid #EFEFEF" p="14px">
                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                            <FormControl>
                              <FormLabel fontSize="12px">Department</FormLabel>
                              <Select
                                value={currentInternalReferral.department}
                                onChange={(e) =>
                                  setCurrentInternalReferral((p) => ({
                                    ...p,
                                    department: e.target.value,
                                    emp_id: "",
                                    doctor_name: "",
                                  }))
                                }
                                placeholder="Select"
                              >
                                {departments
                                  .filter((d) => d.is_active !== false)
                                  .map((dept) => (
                                    <option key={dept.dept_id} value={dept.department}>
                                      {dept.department}
                                    </option>
                                  ))}
                              </Select>
                            </FormControl>
                            <FormControl>
                              <FormLabel fontSize="12px">Doctor</FormLabel>
                              <Select
                                value={currentInternalReferral.emp_id}
                                onChange={(e) => {
                                  const empId = e.target.value;
                                  const doc = doctors.find(
                                    (d) => String(d.employee_id) === String(empId)
                                  );
                                  setCurrentInternalReferral((p) => ({
                                    ...p,
                                    emp_id: empId,
                                    doctor_name: doc
                                      ? `Dr. ${doc.first_name} ${doc.last_name}`
                                      : "",
                                  }));
                                }}
                                placeholder="Select"
                                isDisabled={!currentInternalReferral.department}
                              >
                                {doctors
                                  .filter(
                                    (doc) => doc.department === currentInternalReferral.department
                                  )
                                  .map((doctor) => (
                                    <option key={doctor.employee_id} value={doctor.employee_id}>
                                      Dr. {doctor.first_name} {doctor.last_name}
                                    </option>
                                  ))}
                              </Select>
                            </FormControl>
                          </SimpleGrid>
                          <Button
                            size="sm"
                            mt="10px"
                            variant="outline"
                            onClick={addInternalReferral}
                            isDisabled={
                              !currentInternalReferral.department ||
                              !currentInternalReferral.emp_id
                            }
                          >
                            + Add Referral
                          </Button>
                        </Box>

                        {internalReferrals.map((referral) => (
                          <Flex
                            key={referral.id}
                            px="12px"
                            py="8px"
                            bg="#F7F7F9"
                            borderRadius="12px"
                            align="center"
                            justify="space-between"
                          >
                            <Text fontSize="12.5px" fontWeight="600">
                              {referral.department} · {referral.doctor_name}
                            </Text>
                            <CloseButton
                              size="sm"
                              onClick={() =>
                                setInternalReferrals((p) =>
                                  p.filter((r) => r.id !== referral.id)
                                )
                              }
                            />
                          </Flex>
                        ))}
                      </VStack>
                    )}
                  </>
                )}
              </Box>

              {/* Summary */}
              <Alert status="info" borderRadius="16px" bg="#F7F7F9" border="1px solid #EFEFEF">
                <AlertIcon color="#4A3FD1" />
                <Box>
                  <AlertTitle fontSize="12.5px" fontWeight="700" color="#161616">
                    Check-in Summary
                  </AlertTitle>
                  <AlertDescription fontSize="12px" color="#5C5C66">
                    {getPatientFullName(selectedPatient)} ·{" "}
                    {departmentName || "General"} · {chiefComplaint || "No complaint entered"}
                  </AlertDescription>
                </Box>
              </Alert>
            </VStack>
          </Box>

          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="10px"
          >
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              bg="#111111"
              color="white"
              _hover={{ bg: "#262629" }}
              onClick={handleCheckInClick}
              isLoading={checkingIn}
              isDisabled={!isFormValid() || checkingIn}
            >
              {selectedDoctorPrice && selectedDoctorPrice > 0
                ? "Proceed to Payment & Check In"
                : "Create Check-in"}
            </Button>
          </Flex>
        </VisitWorkspace>
      )}

      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onPaymentSubmit={handlePaymentSubmit}
        totalAmount={selectedDoctorPrice || 0}
        isLoading={checkingIn}
      />
    </>
  );
};

export default CheckInModal;
