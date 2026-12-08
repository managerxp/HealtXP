import React, { useState, useEffect } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Badge,
  Input,
  Select,
  HStack,
  VStack,
  Center,
  useToast,
  IconButton,
  Avatar,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaUserInjured,
  FaBed,
  FaExchangeAlt,
  FaSyncAlt,
  FaPlus,
  FaEye,
  FaNotesMedical,
} from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import AdmissionRecord from "./AdmissionRecord";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDAdmittedPatients = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const navigate = useNavigate();
  const toast = useToast();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("admitted");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [departmentsList, setDepartmentsList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, total_pages: 1 });

  const [params] = useSearchParams();
  const admissionId = params.get("admission");
  const [submittedSearch, setSubmittedSearch] = useState("");

  useEffect(() => { if (hospitalId) fetchDepartments(); }, [hospitalId]);
  useEffect(() => {
    if (!hospitalId || admissionId) return;
    const controller = new AbortController();
    fetchPatients(controller.signal);
    return () => controller.abort();
  }, [hospitalId, admissionId, submittedSearch, statusFilter, departmentFilter, pagination.page]);

  const fetchDepartments = async () => {
    try {
      const res = await axios.get(`${BaseUrl}/departments?hospital_id=${hospitalId}`);
      setDepartmentsList(res.data?.departments || res.data?.data || []);
    } catch (e) {
      console.error("Error fetching departments:", e);
    }
  };

  const fetchPatients = async (signal) => {
    try {
      setLoading(true);
      let url = `${BaseUrl}/ipd/patients?hospital_id=${hospitalId}&status=${statusFilter}&page=${pagination.page}&limit=${pagination.limit}`;
      if (departmentFilter) url += `&department_id=${departmentFilter}`;
      if (submittedSearch) url += `&search=${encodeURIComponent(submittedSearch)}`;

      const res = await axios.get(url, { signal });
      if (res.data?.success) {
        setPatients(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, limit: 15, total: 0, total_pages: 1 });
      }
    } catch (error) {
      if (signal?.aborted) return;
      console.error("Error fetching admitted patients:", error);
      toast({
        title: "Error loading patients",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPagination({ ...pagination, page: 1 });
    setSubmittedSearch(searchTerm.trim());
  };

  const openRecord = (p, transfer = false) => navigate(
    "/ipd/patients?admission=" + encodeURIComponent(p.admission_id) + (transfer ? "&view=transfer" : "")
  );
  if (!hospitalId) return <Text role="alert">Hospital context is unavailable.</Text>;
  if (admissionId) return <AdmissionRecord key={hospitalId + ":" + admissionId} admissionId={admissionId} hospitalId={hospitalId}/>;

  return (
    <Box className="ip-census">
      {/* ── Page Header (matching Patients.jsx) ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Admitted patients
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#111111">
                {pagination.total} {statusFilter === "admitted" ? "Inpatients" : "Records"}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Active hospitalization records, bed allocation tracking, clinical history, and billing overview
          </Text>
        </Box>

        <HStack spacing="10px">
          <Button
            as={Link}
            to="/ipd/admission"
            leftIcon={<FaPlus fontSize="10px" />}
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
          >
            Admit Patient
          </Button>
          <Button
            as={Link}
            to="/ipd/bed-chart"
            leftIcon={<FaBed fontSize="11px" />}
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#161616"
            _hover={{ bg: "#F1F1F1" }}
          >
            Bed Chart
          </Button>
          <IconButton
            icon={<FaSyncAlt fontSize="11px" />}
            size="sm"
            h="32px"
            w="32px"
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#5f6b7a"
            _hover={{ bg: "#F1F1F1" }}
            onClick={() => fetchPatients()}
            isLoading={loading}
            aria-label="Refresh"
            title="Refresh List"
            borderRadius="6px"
          />
        </HStack>
      </Flex>

      {/* ── Search + Filters (matching Patients.jsx) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
        direction={{ base: "column", md: "row" }}
      >
        <Flex align="center" gap="10px" flex="1" w="100%">
          <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>⌕</Text>
          <Input
            placeholder="Search by Patient Name, UMR #, Admission #, Bed #, Phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearchSubmit(e)}
            variant="unstyled"
            fontSize="12.5px"
            color="#161616"
            _placeholder={{ color: "#b0b8c4" }}
            flex="1"
          />
          {searchTerm && (
            <Box
              as="button"
              w="16px"
              h="16px"
              borderRadius="4px"
              bg="#EFEFEF"
              color="#969696"
              fontSize="10px"
              fontWeight="700"
              display="flex"
              alignItems="center"
              justifyContent="center"
              cursor="pointer"
              border="none"
              onClick={() => {
                setSearchTerm("");
                setSubmittedSearch("");
                setPagination({ ...pagination, page: 1 });
              }}
              _hover={{ bg: "#d0d5dd" }}
              lineHeight="1"
              flexShrink={0}
            >
              ×
            </Box>
          )}
        </Flex>

        <HStack spacing="10px" w={{ base: "100%", md: "auto" }}>
          <Select
            size="sm"
            h="32px"
            w="180px"
            borderRadius="6px"
            fontSize="12px"
            borderColor="#EFEFEF"
            color="#161616"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination({ ...pagination, page: 1 });
            }}
          >
            <option value="admitted">Status: Admitted (Active)</option>
            <option value="discharged">Status: Discharged</option>
            <option value="all">Status: All Hospitalizations</option>
          </Select>

          <Select
            size="sm"
            h="32px"
            w="170px"
            borderRadius="6px"
            fontSize="12px"
            borderColor="#EFEFEF"
            color="#161616"
            value={departmentFilter}
            placeholder="All Departments"
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPagination({ ...pagination, page: 1 });
            }}
          >
            {departmentsList.map((d) => (
              <option key={d.dept_id} value={d.dept_id}>
                {d.department}
              </option>
            ))}
          </Select>

          <Button
            size="sm"
            h="32px"
            px="14px"
            bg="#111111"
            color="white"
            fontSize="12px"
            fontWeight="500"
            borderRadius="6px"
            _hover={{ bg: "#262629" }}
            onClick={handleSearchSubmit}
          >
            Filter
          </Button>

          <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
          <Text fontSize="11px" color="#969696" flexShrink={0} whiteSpace="nowrap">
            {patients.length} of {pagination.total}
          </Text>
        </HStack>
      </Flex>

      {/* ── ADMITTED PATIENTS TABLE (matching Patients.jsx) ── */}
      <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
        {loading ? (
          <Flex justify="center" align="center" h="300px">
            <VStack spacing={3}>
              <Box
                w="24px"
                h="24px"
                border="2.5px solid #EFEFEF"
                borderTopColor="#111111"
                borderRadius="50%"
                animation="spin 0.6s linear infinite"
                sx={{
                  "@keyframes spin": { to: { transform: "rotate(360deg)" } },
                }}
              />
              <Text fontSize="12px" color="#969696">
                Loading inpatient records…
              </Text>
            </VStack>
          </Flex>
        ) : patients.length > 0 ? (
          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF">Patient Information</Th>
                  <Th fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF">Admission # & Date</Th>
                  <Th fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF">Bed & Location</Th>
                  <Th fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF">Consultant Doctor</Th>
                  <Th fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF">Type & Diagnosis</Th>
                  <Th fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF">Stay (LOS)</Th>
                  <Th fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF">Status</Th>
                  <Th fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #EFEFEF" textAlign="center" w="140px">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {patients.map((p) => (
                  <Tr
                    key={p.admission_id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => {
                      openRecord(p);
                    }}
                  >
                    {/* Patient Info */}
                    <Td py="10px" pl="16px">
                      <HStack spacing="10px">
                        <Avatar
                          size="sm"
                          name={p.patient_name}
                          bg="#111111"
                          color="white"
                          fontSize="11px"
                        />
                        <Box>
                          <Text fontSize="12.5px" fontWeight="500" color="#161616" lineHeight="1.3">
                            {p.patient_name}
                          </Text>
                          <Text fontSize="11px" color="#969696" lineHeight="1.3">
                            UMR: {p.umr_no || "N/A"} · {p.gender || "—"}, {p.age ? `${p.age} yrs` : "—"}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Admission # & Date */}
                    <Td py="10px">
                      <Text fontSize="12px" fontWeight="600" color="#111111">
                        {p.admission_number || `#${p.admission_id}`}
                      </Text>
                      <Text fontSize="11px" color="#969696">
                        {new Date(p.admission_time).toLocaleString(undefined, {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </Text>
                    </Td>

                    {/* Bed & Location */}
                    <Td py="10px">
                      <Badge bg="#f3e8ff" color="#7e22ce" fontSize="10.5px" px="6px" py="1px" borderRadius="4px" mb="2px" fontWeight="600">
                        Bed {p.bed_number || "—"} ({p.bed_type || "General"})
                      </Badge>
                      <Text fontSize="11px" color="#969696" noOfLines={1} title={p.location_hierarchy}>
                        {p.location_hierarchy || "Location not assigned"}
                      </Text>
                    </Td>

                    {/* Doctor & Dept */}
                    <Td py="10px">
                      <Text fontSize="12px" fontWeight="500" color="#161616">
                        Dr. {p.doctor_name || "Assigned Doctor"}
                      </Text>
                      <Text fontSize="11px" color="#969696">
                        {p.department_name || p.doctor_specialization || "Inpatient"}
                      </Text>
                    </Td>

                    {/* Type & Diagnosis */}
                    <Td py="10px">
                      <Badge bg="#F0EEFE" color="#111111" fontSize="10px" mb="2px" px="6px" py="1px" borderRadius="4px" fontWeight="600">
                        {p.admission_type || "Planned"}
                      </Badge>
                      <Text fontSize="11px" color="#5f6b7a" maxW="180px" isTruncated title={p.diagnosis}>
                        {p.diagnosis || p.admission_reason || "Provisional Diagnosis"}
                      </Text>
                    </Td>

                    {/* Stay */}
                    <Td py="10px">
                      <Text fontSize="12px" fontWeight="600" color="#15803d">
                        {p.length_of_stay_days || 0} Days
                      </Text>
                      <Text fontSize="10px" color="#969696">
                        Admitted stay
                      </Text>
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Badge
                        bg={p.admission_status === "admitted" ? "#dcfce7" : "#f1f5f9"}
                        color={p.admission_status === "admitted" ? "#15803d" : "#969696"}
                        fontSize="10px"
                        px="6px"
                        py="2px"
                        borderRadius="4px"
                        fontWeight="600"
                      >
                        {p.admission_status === "admitted" ? "Admitted" : "Discharged"}
                      </Badge>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" textAlign="center">
                      <HStack spacing="4px" justify="center" onClick={(e) => e.stopPropagation()}>
                        <Tooltip label="View Complete Details">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="xs"
                            h="26px"
                            w="26px"
                            borderRadius="5px"
                            variant="outline"
                            borderColor="#EFEFEF"
                            color="#5f6b7a"
                            _hover={{ bg: "#f0f4fa", color: "#111111", borderColor: "#111111" }}
                            onClick={() => {
                              openRecord(p);
                            }}
                            aria-label="View Details"
                          />
                        </Tooltip>
                        <Tooltip label="Inpatient Clinical Chart">
                          <IconButton
                            icon={<FaNotesMedical fontSize="11px" />}
                            size="xs"
                            h="26px"
                            w="26px"
                            borderRadius="5px"
                            bg="#111111"
                            color="white"
                            _hover={{ bg: "#262629" }}
                            onClick={() => navigate(`/ipd/patient/${p.admission_id}`)}
                            aria-label="Inpatient Chart"
                          />
                        </Tooltip>
                        {p.admission_status === "admitted" && (
                          <Tooltip label="Transfer Bed">
                            <IconButton
                              icon={<FaExchangeAlt fontSize="10px" />}
                              size="xs"
                              h="26px"
                              w="26px"
                              borderRadius="5px"
                              variant="outline"
                              borderColor="#EFEFEF"
                              color="#5f6b7a"
                              _hover={{ bg: "#f0f4fa", color: "#111111", borderColor: "#111111" }}
                              onClick={() => openRecord(p, true)}
                              aria-label="Transfer Bed"
                            />
                          </Tooltip>
                        )}
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        ) : (
          <Flex justify="center" align="center" h="300px" p={6}>
            <VStack spacing={3}>
              <Text fontSize="14px" fontWeight="600" color="#161616">
                No Hospitalized Patients Found
              </Text>
              <Text fontSize="12px" color="#969696" maxW="400px" textAlign="center">
                {searchTerm ? "No patient matches your filter criteria." : "Admit a patient to populate the inpatient census."}
              </Text>
              <Button
                as={Link}
                to="/ipd/admission"
                leftIcon={<FaPlus fontSize="10px" />}
                size="sm"
                h="32px"
                px="14px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#111111"
                color="white"
                _hover={{ bg: "#262629" }}
                mt={2}
              >
                Admit Patient
              </Button>
            </VStack>
          </Flex>
        )}

        {/* ── PAGINATION ── */}
        {pagination.total_pages > 1 && (
          <Flex justify="space-between" align="center" p="10px 16px" borderTop="1px solid #EFEFEF" bg="#fafbfc">
            <Text fontSize="11.5px" color="#969696">
              Showing page {pagination.page} of {pagination.total_pages} ({pagination.total} records)
            </Text>
            <HStack spacing="6px">
              <Button
                size="xs"
                h="26px"
                borderRadius="5px"
                variant="outline"
                borderColor="#EFEFEF"
                isDisabled={pagination.page <= 1}
                onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
              >
                Previous
              </Button>
              <Button
                size="xs"
                h="26px"
                borderRadius="5px"
                variant="outline"
                borderColor="#EFEFEF"
                isDisabled={pagination.page >= pagination.total_pages}
                onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        )}
      </Box>

    </Box>
  );
};

export default IPDAdmittedPatients;
