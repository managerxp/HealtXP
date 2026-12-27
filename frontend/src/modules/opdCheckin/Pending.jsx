import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState } from "react";
import {
  Avatar,
  Box,
  Flex,
  HStack,
  Input,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import { Check, Search } from "lucide-react";

const PendingCheckInsTab = ({
  pendingCheckIns,
  loading,
  onCheckIn,
  activeVisits = [],
}) => {
  const [searchQuery, setSearchQuery] = useState("");

  const patientsWithActiveVisits = new Set(
    activeVisits.map((visit) => visit.patient_id)
  );

  const patientsWithoutActiveVisits = pendingCheckIns.filter(
    (patient) => !patientsWithActiveVisits.has(patient.patient_id)
  );

  const filteredCheckIns = patientsWithoutActiveVisits.filter((patient) => {
    if (searchQuery.trim() === "") return true;
    const query = searchQuery.toLowerCase().trim();
    const patientName = `${patient.first_name || ""} ${patient.last_name || ""}`
      .toLowerCase()
      .trim();
    const patientId = patient.patient_id ? patient.patient_id.toString().toLowerCase() : "";
    const umrNo = patient.umr_no ? patient.umr_no.toLowerCase() : "";
    const phone = patient.phone_number ? patient.phone_number.toLowerCase() : "";
    return (
      patientName.includes(query) ||
      patientId.includes(query) ||
      umrNo.includes(query) ||
      phone.includes(query)
    );
  });

  const getPatientFullName = (patient) => {
    if (patient.first_name && patient.last_name) {
      return `${patient.first_name} ${patient.last_name}`;
    }
    if (patient.full_name) return patient.full_name;
    return "Unknown Patient";
  };

  const getAvatarUrl = (photoUrl) => {
    if (photoUrl && photoUrl.indexOf("null") === -1) {
      const base = import.meta.env.VITE_API_BASE_URL || API_ORIGIN;
      return `${base}${photoUrl}`;
    }
    return null;
  };

  return (
    <Box>
      {/* Search */}
      <Flex
        mb="16px"
        gap="10px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="12px"
        px="16px"
        py="8px"
      >
        <Search size={16} color="#6B6B75" />
        <Input
          placeholder="Search patient by name, ID, UMR, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          variant="unstyled"
          fontSize="14px"
          color="#161616"
          _placeholder={{ color: "#6B6B75" }}
          flex="1"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            style={{
              border: 0,
              background: "#F1F1F1",
              color: "#5C5C66",
              padding: "3px 10px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Clear
          </button>
        )}
        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
        <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" whiteSpace="nowrap">
          {filteredCheckIns.length} of {patientsWithoutActiveVisits.length}
        </Text>
      </Flex>

      {/* Table */}
      {filteredCheckIns.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="12px"
          overflow="hidden"
          boxShadow="0 2px 10px rgba(13, 11, 22, 0.035)"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#F7F7F9">
                <Th py="12px" pl="18px" fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                  Patient
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                  Demographics
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                  Contact
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                  Status
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" textAlign="right" pr="18px">
                  Action
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredCheckIns.map((patient) => (
                <Tr
                  key={patient.patient_id}
                  _hover={{ bg: "#FAFAFC" }}
                  borderBottom="1px solid #EFEFEF"
                >
                  <Td py="12px" pl="18px">
                    <HStack spacing="12px">
                      <Avatar
                        size="sm"
                        name={getPatientFullName(patient)}
                        src={getAvatarUrl(patient.photo_url)}
                        bg="#F0EEFE"
                        color="#4A3FD1"
                      />
                      <Box>
                        <Text fontSize="14px" fontWeight="700" color="var(--hx-ink)">
                          {getPatientFullName(patient)}
                        </Text>
                        <Text fontSize="13px" color="var(--hx-muted)">
                          UMR: {patient.umr_no || "N/A"}, ID: {patient.patient_id}
                        </Text>
                      </Box>
                    </HStack>
                  </Td>

                  <Td py="12px">
                    <Text fontSize="13px" color="#161616">
                      {patient.age ? `${patient.age} yrs` : "—"}, {patient.gender || "—"}
                    </Text>
                    {patient.blood_group && (
                      <Text fontSize="13px" color="var(--hx-muted)">
                        Blood: {patient.blood_group}
                      </Text>
                    )}
                  </Td>

                  <Td py="12px">
                    <Text fontSize="13px" color="#161616">
                      {patient.phone_number || patient.phone || "—"}
                    </Text>
                    {patient.email_id && (
                      <Text fontSize="13px" color="var(--hx-muted)">
                        {patient.email_id}
                      </Text>
                    )}
                  </Td>

                  <Td py="12px">
                    <span className="hxp-status-pill is-lavender">Ready for Check-in</span>
                  </Td>

                  <Td py="12px" pr="18px" textAlign="right">
                    <button
                      type="button"
                      className="hxp-pill-btn is-sm"
                      onClick={() => onCheckIn(patient)}
                    >
                      <Check size={14} />
                      <span>Check In</span>
                    </button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="12px"
          textAlign="center"
          py="48px"
          px="20px"
        >
          <Text fontSize="14px" fontWeight="700" color="#161616">
            {loading ? "Loading patients…" : "No pending patients found"}
          </Text>
          <Text fontSize="14px" color="var(--hx-muted)" mt="4px">
            {loading ? "" : searchQuery
              ? "No patients match your search criteria."
              : "All registered patients without active visits have been checked in."}
          </Text>
        </Box>
      )}
    </Box>
  );
};

export default PendingCheckInsTab;
