import React from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  Box,
  Text,
  Avatar,
  Grid,
  HStack,
  VStack,
  Flex,
  Button,
  ModalCloseButton,
  Badge,
} from "@chakra-ui/react";
import { FaExchangeAlt, FaNotesMedical, FaExternalLinkAlt } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

const IPDAdmittedPatientDetailModal = ({
  isOpen,
  onClose,
  data,
  onOpenTransfer,
}) => {
  const navigate = useNavigate();

  if (!data) return null;

  const displayValue = (value, type) => {
    if (value === null || value === undefined || value === "") return "—";
    if (type === "date") {
      try {
        return new Date(value).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
      } catch (e) {
        return String(value);
      }
    }
    if (type === "datetime") {
      try {
        return new Date(value).toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        });
      } catch (e) {
        return String(value);
      }
    }
    return String(value);
  };

  const FieldRow = ({ label, value, type, highlight }) => (
    <Flex
      justify="space-between"
      align="baseline"
      py="8px"
      borderBottom="1px solid #f0f2f5"
    >
      <Text
        fontSize="12px"
        fontWeight="500"
        color="#969696"
        flexShrink={0}
        mr="16px"
      >
        {label}
      </Text>
      <Text
        fontSize="13px"
        fontWeight={highlight ? "600" : "400"}
        color={highlight ? "#111111" : "#161616"}
        textAlign="right"
        wordBreak="break-word"
        lineHeight="1.4"
      >
        {displayValue(value, type)}
      </Text>
    </Flex>
  );

  const SectionBlock = ({ label, children }) => (
    <Box>
      <Text
        fontSize="10px"
        fontWeight="600"
        color="#b0b8c4"
        textTransform="uppercase"
        letterSpacing="0.08em"
        mb="8px"
        pb="8px"
        borderBottom="1px solid #EFEFEF"
      >
        {label}
      </Text>
      {children}
    </Box>
  );

  const patientName =
    data.patient_name ||
    `${data.first_name || ""} ${data.last_name || ""}`.trim() ||
    "Inpatient";

  const isAdmitted =
    (data.admission_status || data.status || "").toLowerCase() === "admitted";

  return (
    <Modal onClose={onClose} isOpen={isOpen} isCentered size="xl">
      <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />

      <ModalContent
        bg="white"
        borderRadius="12px"
        boxShadow="0 16px 48px rgba(0,0,0,0.18)"
        border="1px solid #EFEFEF"
        maxW="960px"
        w="calc(100% - 48px)"
        maxH="calc(100vh - 80px)"
        my="auto"
        overflow="hidden"
      >
        {/* ── Modal Header (matching Patients.jsx DialogModal) ── */}
        <Flex
          px="24px"
          py="16px"
          borderBottom="1px solid #EFEFEF"
          align="center"
          gap="14px"
          flexShrink={0}
        >
          <Avatar
            size="md"
            name={patientName}
            bg="#111111"
            color="white"
            flexShrink={0}
          />

          <Box flex="1" minW="0">
            <Flex align="center" gap="8px" flexWrap="wrap">
              <Text
                fontSize="18px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
                noOfLines={1}
              >
                {patientName}
              </Text>
              <Flex
                bg="#F0EEFE"
                borderRadius="6px"
                px="8px"
                py="2px"
                align="center"
                h="20px"
              >
                <Text fontSize="11px" fontWeight="600" color="#111111">
                  {data.admission_number || `ADM-${data.admission_id}`}
                </Text>
              </Flex>
            </Flex>
            <Text fontSize="12px" color="#969696" lineHeight="1.3" mt="2px">
              UMR: {data.umr_no || "N/A"} · ID: #{data.patient_id}
            </Text>
          </Box>

          <Flex align="center" gap="5px" flexShrink={0}>
            <Box
              w="6px"
              h="6px"
              borderRadius="50%"
              bg={isAdmitted ? "#27ae60" : "#94a3b8"}
            />
            <Text fontSize="11px" fontWeight="500" color={isAdmitted ? "#27ae60" : "#969696"}>
              {isAdmitted ? "Active Inpatient" : "Discharged"}
            </Text>
          </Flex>

          <ModalCloseButton
            position="static"
            size="sm"
            w="28px"
            h="28px"
            ml="8px"
            color="#969696"
            borderRadius="6px"
            _hover={{ bg: "#f5f7fa", color: "#161616" }}
          />
        </Flex>

        {/* ── Modal Body ── */}
        <Box
          px="24px"
          py="20px"
          overflowY="auto"
          flex="1"
          sx={{
            "&::-webkit-scrollbar": { width: "5px" },
            "&::-webkit-scrollbar-track": { background: "transparent" },
            "&::-webkit-scrollbar-thumb": {
              background: "#d0d5dd",
              borderRadius: "3px",
            },
            "&::-webkit-scrollbar-thumb:hover": { background: "#b0b8c4" },
          }}
        >
          <VStack spacing="20px" align="stretch">
            {/* ── Summary Quick Bar (identical to Patients.jsx DialogModal) ── */}
            <Flex
              gap="20px"
              px="16px"
              py="12px"
              bg="#F1F1F1"
              borderRadius="8px"
              border="1px solid #EFEFEF"
              align="center"
              wrap="wrap"
            >
              {data.gender && (
                <Flex align="center" gap="6px">
                  <Text
                    fontSize="10px"
                    color="#b0b8c4"
                    fontWeight="600"
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                  >
                    Gender
                  </Text>
                  <Text fontSize="13px" color="#161616" fontWeight="500">
                    {data.gender}
                  </Text>
                </Flex>
              )}

              {(data.age || data.date_of_birth) && (
                <Flex align="center" gap="6px">
                  <Text
                    fontSize="10px"
                    color="#b0b8c4"
                    fontWeight="600"
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                  >
                    Age
                  </Text>
                  <Text fontSize="13px" color="#161616" fontWeight="500">
                    {data.age ? `${data.age} yrs` : "—"}
                  </Text>
                </Flex>
              )}

              {data.blood_group && (
                <Flex align="center" gap="6px">
                  <Text
                    fontSize="10px"
                    color="#b0b8c4"
                    fontWeight="600"
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                  >
                    Blood
                  </Text>
                  <Flex
                    bg="#fef2f2"
                    borderRadius="4px"
                    px="7px"
                    py="2px"
                    align="center"
                    gap="4px"
                  >
                    <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
                    <Text fontSize="12px" fontWeight="500" color="#dc2626">
                      {data.blood_group}
                    </Text>
                  </Flex>
                </Flex>
              )}

              {data.bed_number && (
                <Flex align="center" gap="6px">
                  <Text
                    fontSize="10px"
                    color="#b0b8c4"
                    fontWeight="600"
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                  >
                    Bed
                  </Text>
                  <Flex
                    bg="#F0EEFE"
                    borderRadius="4px"
                    px="7px"
                    py="2px"
                    align="center"
                  >
                    <Text fontSize="12px" fontWeight="600" color="#111111">
                      Bed {data.bed_number}
                    </Text>
                  </Flex>
                </Flex>
              )}

              {data.ward_name && (
                <Flex align="center" gap="6px">
                  <Text
                    fontSize="10px"
                    color="#b0b8c4"
                    fontWeight="600"
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                  >
                    Ward
                  </Text>
                  <Text fontSize="13px" color="#161616" fontWeight="500">
                    {data.ward_name}
                  </Text>
                </Flex>
              )}

              {data.length_of_stay_days !== undefined && (
                <Flex align="center" gap="6px">
                  <Text
                    fontSize="10px"
                    color="#b0b8c4"
                    fontWeight="600"
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                  >
                    Stay
                  </Text>
                  <Text fontSize="13px" color="#15803d" fontWeight="600">
                    {data.length_of_stay_days || 0} Days
                  </Text>
                </Flex>
              )}

              {data.phone_number && (
                <Flex align="center" gap="6px">
                  <Text
                    fontSize="10px"
                    color="#b0b8c4"
                    fontWeight="600"
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                  >
                    Phone
                  </Text>
                  <Text fontSize="13px" color="#161616" fontWeight="400">
                    {data.phone_number}
                  </Text>
                </Flex>
              )}
            </Flex>

            {/* ── Two-Column Structured Field Grid ── */}
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="24px">
              {/* Left Column */}
              <VStack spacing="20px" align="stretch">
                <SectionBlock label="Patient Demographic Details">
                  <FieldRow label="First Name" value={data.first_name} />
                  <FieldRow label="Last Name" value={data.last_name} />
                  <FieldRow label="UMR Number" value={data.umr_no} highlight />
                  <FieldRow label="Gender" value={data.gender} />
                  <FieldRow label="Date of Birth" value={data.date_of_birth} type="date" />
                  <FieldRow label="Age" value={data.age ? `${data.age} yrs` : "—"} />
                  <FieldRow label="Blood Group" value={data.blood_group} />
                  <FieldRow label="Primary Phone" value={data.phone_number} />
                  <FieldRow label="Emergency / Attender" value={data.attender_ph_no || data.emergency_contact_no} />
                  <FieldRow label="Attender Name" value={data.attender_name} />
                  {data.email_id && <FieldRow label="Email" value={data.email_id} />}
                  {data.address_line1 && (
                    <FieldRow
                      label="Address"
                      value={`${data.address_line1 || ""} ${data.city || ""} ${data.state || ""}`.trim()}
                    />
                  )}
                </SectionBlock>

                <SectionBlock label="Bed & Location Hierarchy">
                  <FieldRow
                    label="Assigned Bed"
                    value={data.bed_number ? `Bed ${data.bed_number} (${data.bed_type || "General"})` : "Unassigned"}
                    highlight
                  />
                  <FieldRow label="Bed Status" value={data.bed_status || "Occupied"} />
                  <FieldRow label="Ward / Unit" value={data.ward_name || "General Ward"} />
                  {data.room_name && <FieldRow label="Room" value={`Room ${data.room_name} (${data.room_type || ""})`} />}
                  {data.floor_name && <FieldRow label="Floor" value={data.floor_name} />}
                  {data.building_name && <FieldRow label="Building" value={data.building_name} />}
                  <FieldRow
                    label="Location Hierarchy"
                    value={data.location_hierarchy || `${data.ward_name || "Ward"} · Bed ${data.bed_number || ""}`}
                  />
                </SectionBlock>
              </VStack>

              {/* Right Column */}
              <VStack spacing="20px" align="stretch">
                <SectionBlock label="Inpatient Admission Details">
                  <FieldRow label="Admission No" value={data.admission_number || `#${data.admission_id}`} highlight />
                  <FieldRow label="Admission Date & Time" value={data.admission_time} type="datetime" />
                  <FieldRow label="Admission Type" value={data.admission_type || "Planned Admission"} />
                  <FieldRow
                    label="Attending Consultant"
                    value={data.doctor_name ? `Dr. ${data.doctor_name}` : "Attending Physician"}
                    highlight
                  />
                  <FieldRow
                    label="Specialization / Dept"
                    value={data.department_name || data.doctor_specialization || "Inpatient Care"}
                  />
                  <FieldRow label="Primary Diagnosis" value={data.diagnosis || "Provisional Diagnosis"} />
                  <FieldRow label="Admission Reason" value={data.admission_reason || "Hospitalization"} />
                  {data.allergies && <FieldRow label="Known Allergies" value={data.allergies} />}
                </SectionBlock>

                <SectionBlock label="Hospitalization & Stay Summary">
                  <FieldRow
                    label="Hospitalization Status"
                    value={isAdmitted ? "Currently Admitted" : "Discharged"}
                    highlight
                  />
                  <FieldRow
                    label="Length of Stay (LOS)"
                    value={`${data.length_of_stay_days || 0} Days`}
                  />
                  {data.discharge_time && (
                    <FieldRow label="Discharge Date" value={data.discharge_time} type="datetime" />
                  )}
                  {data.discharge_reason && (
                    <FieldRow label="Discharge Reason" value={data.discharge_reason} />
                  )}
                  {data.discharge_condition && (
                    <FieldRow label="Discharge Condition" value={data.discharge_condition} />
                  )}
                  {data.notes && <FieldRow label="Clinical Notes" value={data.notes} />}
                </SectionBlock>
              </VStack>
            </Grid>
          </VStack>
        </Box>

        {/* ── Footer ── */}
        <Flex
          px="24px"
          py="14px"
          borderTop="1px solid #EFEFEF"
          justify="space-between"
          align="center"
          gap="10px"
          flexShrink={0}
        >
          <HStack spacing="10px">
            {isAdmitted && onOpenTransfer && (
              <Button
                variant="outline"
                size="sm"
                h="32px"
                px="14px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                borderColor="#EFEFEF"
                bg="white"
                color="#161616"
                _hover={{ bg: "#F1F1F1" }}
                leftIcon={<FaExchangeAlt fontSize="10px" />}
                onClick={() => {
                  onClose();
                  onOpenTransfer(data);
                }}
              >
                Transfer Bed
              </Button>
            )}
          </HStack>

          <HStack spacing="10px">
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
              Close
            </Button>
            {data.admission_id && (
              <Button
                bg="#111111"
                color="white"
                size="sm"
                h="32px"
                px="16px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#262629" }}
                _active={{ bg: "#111111" }}
                leftIcon={<FaNotesMedical fontSize="11px" />}
                onClick={() => {
                  onClose();
                  navigate(`/ipd/patient/${data.admission_id}`);
                }}
              >
                Inpatient Chart
              </Button>
            )}
          </HStack>
        </Flex>
      </ModalContent>
    </Modal>
  );
};

export default IPDAdmittedPatientDetailModal;
