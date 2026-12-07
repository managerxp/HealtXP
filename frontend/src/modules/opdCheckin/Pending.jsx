import React, { useState } from "react";
import {
  Box,
  Text,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Button,
  VStack,
  HStack,
  Input,
  Flex,
} from "@chakra-ui/react";

const PendingCheckInsTab = ({
  pendingCheckIns,
  patients,
  appointments,
  onCheckIn,
  onAppointmentCheckIn,
  isPatientCheckedIn,
  activeVisits = [],
}) => {
  const [searchQuery, setSearchQuery] = useState("");

  // Get patient IDs that have active visits
  const patientsWithActiveVisits = new Set(
    activeVisits.map(visit => visit.patient_id)
  );

  // First filter: Remove patients who already have active visits
  const patientsWithoutActiveVisits = pendingCheckIns.filter(function (patient) {
    return !patientsWithActiveVisits.has(patient.patient_id);
  });

  // Second filter: Apply search filter
  const filteredCheckIns = patientsWithoutActiveVisits.filter(function (patient) {
    if (searchQuery.trim() === "") return true;
    var query = searchQuery.toLowerCase().trim();
    var patientName = (
      patient.first_name +
      " " +
      patient.last_name
    ).toLowerCase();
    var patientId =
      (patient.patient_id && patient.patient_id.toString().toLowerCase()) || "";
    var umrNo =
      (patient.umr_no && patient.umr_no.toLowerCase()) || "";
    return (
      patientName.includes(query) ||
      patientId.includes(query) ||
      umrNo.includes(query)
    );
  });

  var getPatientFullName = function (patient) {
    if (patient.first_name && patient.last_name) {
      return patient.first_name + " " + patient.last_name;
    }
    if (patient.full_name) return patient.full_name;
    if (patient.patient_first_name && patient.patient_last_name) {
      return patient.patient_first_name + " " + patient.patient_last_name;
    }
    return "Unknown Patient";
  };

  var getAvatarUrl = function (photoUrl, name) {
    if (photoUrl && photoUrl.indexOf("null") === -1) {
      return "http://localhost:6100" + photoUrl;
    }
    return null;
  };

  var getAppointmentDetailsForPatient = function (patientId) {
    return (
      appointments.find(function (appt) {
        return appt.patient_id === patientId;
      }) || null
    );
  };

  var getAppointmentDetailsDisplay = function (patient) {
    if (patient.today_appointment) {
      var appt = patient.today_appointment;
      var docName = appt.doctor
        ? "Dr. " + [appt.doctor.first_name, appt.doctor.last_name].filter(Boolean).join(" ")
        : "Unknown Doctor";
      var deptName = (appt.doctor && (appt.doctor.specialization || appt.doctor.designation)) || "General";
      var slotStr = appt.slot && appt.slot.start_time
        ? (appt.slot.start_time.slice(0, 5) + (appt.slot.end_time ? " - " + appt.slot.end_time.slice(0, 5) : ""))
        : null;
      return {
        appointment_id: appt.appointment_id,
        booking_number: appt.booking_number,
        doctor: docName,
        department: deptName,
        purpose: appt.notes || "Regular Consultation",
        slot_time: slotStr,
        slot_no: appt.slot ? appt.slot.slot_no : null,
      };
    }
    if (patient.is_appointment) {
      return {
        appointment_id: patient.appointment_id,
        booking_number: patient.booking_number,
        doctor:
          "Dr. " + patient.doctor_first_name + " " + patient.doctor_last_name,
        department: patient.department_name || patient.department,
        purpose: patient.purpose || "Regular Consultation",
      };
    }
    var appointment = getAppointmentDetailsForPatient(patient.patient_id);
    if (appointment) {
      return {
        appointment_id: appointment.appointment_id,
        booking_number: appointment.booking_number,
        doctor:
          "Dr. " +
          appointment.doctor_first_name +
          " " +
          appointment.doctor_last_name,
        department: appointment.department_name || appointment.department,
        purpose: appointment.purpose || "Regular Consultation",
      };
    }
    return null;
  };

  return (
    <Box>
      {/* Search */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by name, ID, UMR…"
          value={searchQuery}
          onChange={function (e) {
            setSearchQuery(e.target.value);
          }}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />
        {searchQuery && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#e8ecf1"
            color="#7f8c9b"
            fontSize="10px"
            fontWeight="700"
            display="flex"
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            border="none"
            onClick={function () {
              setSearchQuery("");
            }}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            ×
          </Box>
        )}
        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
        <Text
          fontSize="11px"
          color="#7f8c9b"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {filteredCheckIns.length} of {patientsWithoutActiveVisits.length}
        </Text>
      </Flex>

      {/* Table */}
      {filteredCheckIns.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th
                  py="10px"
                  pl="16px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Patient
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Contact
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Appointment
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Type
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="100px"
                  textAlign="center"
                >
                  Action
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredCheckIns.map(function (patient) {
                var appointmentDetails = getAppointmentDetailsDisplay(patient);
                var hasAppointment =
                  patient.is_appointment || appointmentDetails;

                return (
                  <Tr
                    key={patient.patient_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                  >
                    {/* Patient */}
                    <Td py="10px" pl="16px">
                      <HStack spacing="10px">
                        <Avatar
                          size="sm"
                          name={getPatientFullName(patient)}
                          src={getAvatarUrl(
                            patient.photo_url,
                            getPatientFullName(patient)
                          )}
                          bg="#1a73e8"
                          color="white"
                        />
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {getPatientFullName(patient)}
                          </Text>
                          <Text
                            fontSize="11px"
                            color="#7f8c9b"
                            lineHeight="1.3"
                          >
                            UMR {patient.umr_no || patient.patient_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Contact */}
                    <Td py="10px">
                      <VStack align="start" spacing="2px">
                        {patient.phone_number && (
                          <HStack spacing="5px">
                            <Box
                              w="3px"
                              h="3px"
                              borderRadius="50%"
                              bg="#bdc3c7"
                              flexShrink={0}
                            />
                            <Text
                              fontSize="11.5px"
                              color="#5f6b7a"
                              noOfLines={1}
                            >
                              {patient.phone_number}
                            </Text>
                          </HStack>
                        )}
                        {patient.email_id && (
                          <HStack spacing="5px">
                            <Box
                              w="3px"
                              h="3px"
                              borderRadius="50%"
                              bg="#bdc3c7"
                              flexShrink={0}
                            />
                            <Text
                              fontSize="11.5px"
                              color="#5f6b7a"
                              noOfLines={1}
                            >
                              {patient.email_id}
                            </Text>
                          </HStack>
                        )}
                        {!patient.phone_number && !patient.email_id && (
                          <Text fontSize="11px" color="#b0b8c4">
                            —
                          </Text>
                        )}
                      </VStack>
                    </Td>

                    {/* Appointment */}
                    <Td py="10px">
                      {hasAppointment ? (
                        <VStack align="start" spacing="2px">
                          <Text
                            fontSize="12px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {appointmentDetails
                              ? appointmentDetails.doctor
                              : "Unknown Doctor"}
                          </Text>
                          <Text
                            fontSize="11px"
                            color="#7f8c9b"
                            lineHeight="1.3"
                          >
                            {appointmentDetails
                              ? appointmentDetails.department
                              : "General"}
                            {appointmentDetails && appointmentDetails.slot_time
                              ? " · " + appointmentDetails.slot_time
                              : ""}
                          </Text>
                        </VStack>
                      ) : (
                        <Text fontSize="11px" color="#b0b8c4">
                          —
                        </Text>
                      )}
                    </Td>

                    {/* Type */}
                    <Td py="10px">
                      {hasAppointment ? (
                        <Flex
                          bg="#fff7ed"
                          borderRadius="4px"
                          px="7px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="4px"
                        >
                          <Box
                            w="3px"
                            h="3px"
                            borderRadius="50%"
                            bg="#f59e0b"
                          />
                          <Text
                            fontSize="11px"
                            fontWeight="500"
                            color="#d97706"
                          >
                            Appt
                          </Text>
                        </Flex>
                      ) : (
                        <Flex
                          bg="#e8f0fe"
                          borderRadius="4px"
                          px="7px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="4px"
                        >
                          <Box
                            w="3px"
                            h="3px"
                            borderRadius="50%"
                            bg="#3b82f6"
                          />
                          <Text
                            fontSize="11px"
                            fontWeight="500"
                            color="#1d4ed8"
                          >
                            Walk-in
                          </Text>
                        </Flex>
                      )}
                    </Td>

                    {/* Action */}
                    <Td py="10px">
                      <Flex justify="center">
                        <Button
                          size="sm"
                          h="28px"
                          px="12px"
                          borderRadius="6px"
                          fontSize="11.5px"
                          fontWeight="500"
                          bg="#16a34a"
                          color="white"
                          _hover={{ bg: "#15803d" }}
                          _active={{ bg: "#166534" }}
                          transition="background 0.1s"
                          onClick={function () {
                            if (patient.today_appointment) {
                              var appt = patient.today_appointment;
                              return onAppointmentCheckIn({
                                appointment_id: appt.appointment_id,
                                patient_id: patient.patient_id,
                                patient_first_name: patient.first_name,
                                patient_last_name: patient.last_name,
                                patient_phone: patient.phone_number,
                                patient_email: patient.email_id,
                                emp_id: appt.emp_id || (appt.doctor && appt.doctor.id),
                                doctor_first_name: appt.doctor && appt.doctor.first_name,
                                doctor_last_name: appt.doctor && appt.doctor.last_name,
                                department: (appt.doctor && (appt.doctor.specialization || appt.doctor.designation)) || "General",
                                department_name: (appt.doctor && (appt.doctor.specialization || appt.doctor.designation)) || "General",
                                purpose: appt.notes || "Regular Consultation",
                                booking_number: appt.booking_number,
                                slot_time: appt.slot && appt.slot.start_time
                                  ? (appt.slot.start_time.slice(0, 5) + (appt.slot.end_time ? " - " + appt.slot.end_time.slice(0, 5) : ""))
                                  : null,
                                slot_no: appt.slot ? appt.slot.slot_no : null,
                                doctor_queue_no: appt.doctor_queue_no,
                                today_appointment: appt
                              });
                            }
                            if (hasAppointment) {
                              return onAppointmentCheckIn(
                                patient.is_appointment
                                  ? patient
                                  : getAppointmentDetailsForPatient(
                                      patient.patient_id
                                    )
                              );
                            }
                            return onCheckIn(patient);
                          }}
                        >
                          Check in
                        </Button>
                      </Flex>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Flex
          justify="center"
          align="center"
          py="60px"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #e8ecf1"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Text fontSize="20px" opacity={0.4}>
                {searchQuery ? "⌕" : "✓"}
              </Text>
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchQuery
                ? "No patients match your search"
                : "No pending check-ins"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchQuery
                ? "Try adjusting your search terms"
                : patientsWithActiveVisits.size > 0
                  ? "All patients are either checked in or have active visits"
                  : "All patients are checked in"}
            </Text>
            {searchQuery && (
              <Button
                size="sm"
                h="28px"
                px="12px"
                borderRadius="6px"
                fontSize="11.5px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                _hover={{ bg: "#f5f7fa" }}
                mt="4px"
                onClick={function () {
                  setSearchQuery("");
                }}
              >
                Clear search
              </Button>
            )}
          </VStack>
        </Flex>
      )}
    </Box>
  );
};

export default PendingCheckInsTab;