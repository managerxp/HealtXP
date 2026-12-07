import React, { useState, useEffect } from "react";
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  IconButton,
  Input,
  Select,
  Badge,
  Card,
  CardBody,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  useToast,
  SimpleGrid,
  Divider,
  Tooltip,
  HStack,
  VStack,
  Spinner,
  Center,
  FormControl,
  FormLabel,
  Textarea,
  Progress,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
} from "@chakra-ui/react";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  FileCheck,
  Search,
  RotateCcw,
  User,
  Bed,
  Stethoscope,
  Pill,
  FlaskConical,
  CreditCard,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDDischargeClearance = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [admissions, setAdmissions] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("admitted");

  // Manage Clearance Modal
  const {
    isOpen: isManageOpen,
    onOpen: onManageOpen,
    onClose: onManageClose,
  } = useDisclosure();

  const [selectedAdmission, setSelectedAdmission] = useState(null);
  const [stayDetails, setStayDetails] = useState(null);
  const [generatingBedBill, setGeneratingBedBill] = useState(false);
  const [actionLoadingDept, setActionLoadingDept] = useState(null);
  const [remarksInput, setRemarksInput] = useState({});
  const [discharging, setDischarging] = useState(false);

  // Fetch all clearances
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${BaseUrl}/ipd/clearances`, {
        params: {
          hospital_id: hospitalId,
          status: statusFilter !== "all" ? statusFilter : undefined,
          search: searchQuery || undefined,
        },
      });

      if (res.data?.success) {
        setAdmissions(res.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching clearances:", error);
      toast({
        title: "Error loading clearances",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [hospitalId, statusFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchData();
  };

  // Fetch admission detailed stay calculation
  const fetchAdmissionDetails = async (admId) => {
    try {
      const res = await axios.get(`${BaseUrl}/ipd/clearances/${admId}`);
      if (res.data?.success && res.data.stay_calculation) {
        setStayDetails(res.data.stay_calculation);
      }
    } catch (err) {
      console.error("Error fetching admission stay details:", err);
    }
  };

  // Open Manage Modal
  const handleOpenManage = (adm) => {
    setSelectedAdmission(adm);
    const initialRemarks = {};
    (adm.clearances || []).forEach((c) => {
      initialRemarks[c.department] = c.remarks || "";
    });
    setRemarksInput(initialRemarks);
    setStayDetails(null);
    fetchAdmissionDetails(adm.admission_id);
    onManageOpen();
  };

  // Generate / Recalculate Bed Bill
  const handleGenerateBedBill = async () => {
    if (!selectedAdmission) return;
    try {
      setGeneratingBedBill(true);
      const res = await axios.post(
        `${BaseUrl}/ipd/generate-bed-bill/${selectedAdmission.admission_id}`,
        { hospital_id: hospitalId }
      );
      toast({
        title: "Bed Stay Bill Generated",
        description:
          res.data?.message || "Bill calculated and posted to invoice successfully.",
        status: "success",
        duration: 4000,
      });
      await fetchAdmissionDetails(selectedAdmission.admission_id);
      await fetchData();
    } catch (err) {
      console.error("Error generating bed bill:", err);
      toast({
        title: "Failed to generate bed bill",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setGeneratingBedBill(false);
    }
  };

  // Toggle Clearance Approval / Revoke
  const handleToggleClearance = async (dept, currentCleared) => {
    if (!selectedAdmission) return;
    try {
      setActionLoadingDept(dept);
      const newStatus = !currentCleared;
      const res = await axios.put(
        `${BaseUrl}/ipd/clearance/${selectedAdmission.admission_id}/${dept}`,
        {
          is_cleared: newStatus,
          remarks: remarksInput[dept] || (newStatus ? "Cleared by department staff" : "Clearance pending"),
          cleared_by: user?.employee_id || user?.id || 1,
          hospital_id: hospitalId,
        }
      );

      toast({
        title: `${dept} Clearance ${newStatus ? "Approved" : "Revoked"}`,
        status: newStatus ? "success" : "info",
        duration: 2500,
      });

      // Update local state in modal
      const updatedClearances = (selectedAdmission.clearances || []).map((c) =>
        c.department === dept
          ? {
              ...c,
              is_cleared: newStatus,
              cleared_at: newStatus ? new Date().toISOString() : null,
              remarks: remarksInput[dept] || "",
              cleared_by_name: `${user?.first_name || "Staff"} ${user?.last_name || ""}`,
            }
          : c
      );

      const clearedCount = updatedClearances.filter((c) => c.is_cleared).length;
      const totalDepts = updatedClearances.length;

      const updatedSelected = {
        ...selectedAdmission,
        clearances: updatedClearances,
        cleared_count: clearedCount,
        is_fully_cleared: totalDepts > 0 && clearedCount >= totalDepts,
      };

      setSelectedAdmission(updatedSelected);

      // Refresh background table
      fetchData();
    } catch (error) {
      console.error("Error updating clearance:", error);
      toast({
        title: "Action failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setActionLoadingDept(null);
    }
  };

  // Final Discharge Action
  const handleExecuteFinalDischarge = async (admId) => {
    if (!window.confirm("Are you sure you want to execute final discharge for this patient? The bed will be released to 'Cleaning' status.")) {
      return;
    }

    try {
      setDischarging(true);
      const res = await axios.post(`${BaseUrl}/ipd/final-discharge`, {
        admission_id: admId,
        discharge_reason: "Routine Medical Discharge",
        discharge_condition: "Stable",
      });

      toast({
        title: "Patient Discharged",
        description: res.data?.message || "Patient successfully discharged and bed released",
        status: "success",
        duration: 4000,
      });

      onManageClose();
      fetchData();
    } catch (error) {
      console.error("Error executing final discharge:", error);
      toast({
        title: "Discharge Blocked",
        description: error.response?.data?.message || error.message,
        status: "error",
        duration: 5000,
      });
    } finally {
      setDischarging(false);
    }
  };

  // Helper Department Icon
  const getDeptIcon = (dept) => {
    switch (dept?.toLowerCase()) {
      case "doctor":
        return <Stethoscope size={16} color="#319795" />;
      case "nursing":
        return <ShieldCheck size={16} color="#3182CE" />;
      case "pharmacy":
        return <Pill size={16} color="#D69E2E" />;
      case "laboratory":
      case "radiology":
        return <FlaskConical size={16} color="#805AD5" />;
      case "billing":
        return <CreditCard size={16} color="#38A169" />;
      case "housekeeping":
        return <Sparkles size={16} color="#E53E3E" />;
      default:
        return <CheckCircle2 size={16} color="#718096" />;
    }
  };

  // KPI calculations
  const totalUnderClearance = admissions.length;
  const fullyClearedCount = admissions.filter((a) => a.is_fully_cleared).length;
  const pendingClearanceCount = totalUnderClearance - fullyClearedCount;
  const pendingBillingCount = admissions.filter((a) => {
    const billClear = (a.clearances || []).find((c) => c.department === "Billing");
    return !billClear || !billClear.is_cleared || (a.balance_due && a.balance_due > 0);
  }).length;

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#f8f9fb" minH="calc(100vh - 70px)">
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
        direction={{ base: "column", md: "row" }}
        gap={4}
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Discharge Clearances
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {totalUnderClearance}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Multi-department discharge approvals, pending clinical balances, bed settlement, and final patient clearance
          </Text>
        </Box>
        <HStack spacing={3}>
          <Button
            leftIcon={<RotateCcw size={14} />}
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#2c3e50"
            _hover={{ bg: "#f8f9fb" }}
            onClick={fetchData}
            isLoading={loading}
          >
            Refresh Clearances
          </Button>
          <Button
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg="#1a73e8"
            color="white"
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            onClick={() => navigate("/ipd/discharge-summary")}
          >
            View Discharge Summaries
          </Button>
        </HStack>
      </Flex>

      {/* ── KPI Stat Cards ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing="12px" mb="16px">
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Under Clearance
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#2c3e50" mt="2px">
              {totalUnderClearance}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              Inpatient admissions evaluated
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Fully Cleared (Ready)
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#16a34a" mt="2px">
              {fullyClearedCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              All 7 departments approved
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Pending Approvals
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#d97706" mt="2px">
              {pendingClearanceCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              Awaiting department sign-off
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Pending Billing / Balance
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#e53e3e" mt="2px">
              {pendingBillingCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              Outstanding dues or unbilled items
            </StatHelpText>
          </Stat>
        </Box>
      </SimpleGrid>

      {/* ── Search & Filter Bar ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
        direction={{ base: "column", md: "row" }}
      >
        <Flex align="center" gap="10px" flex="1" w="100%">
          <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>⌕</Text>
          <Input
            placeholder="Search by Patient name, UMR, Admission No, Bed..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
              onClick={() => setSearchQuery("")}
              _hover={{ bg: "#d0d5dd" }}
              lineHeight="1"
              flexShrink={0}
            >
              ×
            </Box>
          )}
        </Flex>
        <HStack spacing={3} w={{ base: "100%", md: "auto" }}>
          <Select
            size="sm"
            h="32px"
            w="180px"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            borderRadius="6px"
            borderColor="#e8ecf1"
            fontSize="12px"
            color="#2c3e50"
          >
            <option value="admitted">Currently Admitted</option>
            <option value="discharged">Discharged Patients</option>
            <option value="all">All Inpatients</option>
          </Select>
          <Button
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg="#1a73e8"
            color="white"
            _hover={{ bg: "#1557b0" }}
            onClick={handleSearch}
          >
            Filter
          </Button>
          {(searchQuery || statusFilter !== "admitted") && (
            <Button
              size="sm"
              h="32px"
              px="10px"
              borderRadius="6px"
              fontSize="12px"
              variant="outline"
              borderColor="#e8ecf1"
              color="#7f8c9b"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("admitted");
              }}
            >
              Reset
            </Button>
          )}
        </HStack>
      </Flex>

      {/* ── Clearances Census Table ── */}
      <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
        {loading ? (
          <Flex justify="center" align="center" h="300px">
            <VStack spacing={3}>
              <Box
                w="24px"
                h="24px"
                border="2.5px solid #e8ecf1"
                borderTopColor="#1a73e8"
                borderRadius="50%"
                animation="spin 0.6s linear infinite"
                sx={{
                  "@keyframes spin": { to: { transform: "rotate(360deg)" } },
                }}
              />
              <Text fontSize="12px" color="#7f8c9b">
                Loading discharge clearances…
              </Text>
            </VStack>
          </Flex>
        ) : admissions.length === 0 ? (
          <Flex justify="center" align="center" h="300px" p={6}>
            <VStack spacing={3}>
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">
                No Inpatients Pending Clearance
              </Text>
              <Text fontSize="12px" color="#7f8c9b" maxW="420px" textAlign="center">
                There are no patients currently under discharge clearance evaluation.
              </Text>
              <Button
                size="sm"
                h="32px"
                px="14px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#1a73e8"
                color="white"
                _hover={{ bg: "#1557b0" }}
                onClick={() => navigate("/ipd/patients")}
                mt={2}
              >
                View Admitted Patients
              </Button>
            </VStack>
          </Flex>
        ) : (
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Patient & Admission</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Bed / Ward</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Doctor</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Stay (LOS)</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Department Clearances Matrix</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Clearance Progress</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Balance Due</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center" w="180px">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {admissions.map((adm) => {
                  const depts = adm.clearances || [];
                  const totalDepts = parseInt(adm.total_departments, 10) || 7;
                  const clearedCount = parseInt(adm.cleared_count, 10) || 0;
                  const percent = Math.round((clearedCount / totalDepts) * 100);

                  return (
                    <Tr key={adm.admission_id} _hover={{ bg: "#f8f9fb" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                      <Td py="10px" pl="16px">
                        <Text fontWeight="500" fontSize="12.5px" color="#2c3e50" lineHeight="1.3">
                          {adm.patient_first_name} {adm.patient_last_name}
                        </Text>
                        <HStack spacing={1} fontSize="11px" color="#7f8c9b">
                          <Text>UMR: {adm.umr_no || "N/A"}</Text>
                          <Text>•</Text>
                          <Text color="#1a73e8">
                            {adm.admission_number || `ADM-${adm.admission_id}`}
                          </Text>
                        </HStack>
                      </Td>
                      <Td py="10px" fontSize="12px">
                        <Text fontWeight="500" color="#2c3e50">
                          {adm.bed_number ? `Bed ${adm.bed_number}` : "Unassigned"}
                        </Text>
                        <HStack spacing={1} fontSize="11px" wrap="wrap">
                          <Text color="#7f8c9b">{adm.ward_name || adm.bed_type || ""}</Text>
                          {adm.bed_hourly_rate > 0 && (
                            <>
                              <Text color="#7f8c9b">•</Text>
                              <Badge colorScheme="teal" variant="subtle" fontSize="10px" px={1.5} py={0} borderRadius="3px">
                                ₹{parseFloat(adm.bed_hourly_rate).toFixed(0)}/hr
                              </Badge>
                            </>
                          )}
                        </HStack>
                      </Td>
                      <Td py="10px" fontSize="12px" color="#5f6b7a">
                        {adm.doctor_name || "Attending Doctor"}
                      </Td>
                      <Td py="10px" fontSize="12px">
                        <Badge bg="#f3e8ff" color="#7e22ce" fontSize="11px" borderRadius="4px" px="6px" py="1px" fontWeight="600">
                          {adm.stay_duration_hours || Math.round((adm.length_of_stay_days || 0) * 24)} hrs
                        </Badge>
                        <Text fontSize="10.5px" color="#7f8c9b" mt={0.5}>
                          ({adm.length_of_stay_days || 0} days)
                        </Text>
                      </Td>
                      <Td py="10px">
                        <HStack spacing={1} wrap="wrap">
                          {depts.map((d) => (
                            <Tooltip
                              key={d.clearance_id || d.department}
                              label={`${d.department}: ${
                                d.is_cleared
                                  ? `Cleared (${d.cleared_by_name || "Staff"})`
                                  : "Pending"
                              }`}
                            >
                              <Badge
                                bg={d.is_cleared ? "#dcfce7" : "#fef3c7"}
                                color={d.is_cleared ? "#15803d" : "#b45309"}
                                fontSize="10px"
                                px="6px"
                                py="1px"
                                borderRadius="4px"
                                fontWeight="600"
                              >
                                {d.department.slice(0, 4)}
                              </Badge>
                            </Tooltip>
                          ))}
                        </HStack>
                      </Td>
                      <Td py="10px" w="140px">
                        <HStack spacing={2}>
                          <Progress
                            value={percent}
                            size="xs"
                            colorScheme={percent === 100 ? "green" : "orange"}
                            borderRadius="full"
                            flex="1"
                          />
                          <Text fontSize="11px" fontWeight="600" color="#2c3e50">
                            {clearedCount}/{totalDepts}
                          </Text>
                        </HStack>
                      </Td>
                      <Td py="10px" fontSize="12px">
                        {adm.balance_due > 0 ? (
                          <Text fontWeight="600" color="#e53e3e">
                            ₹{adm.balance_due.toFixed(2)}
                          </Text>
                        ) : (
                          <Badge bg="#dcfce7" color="#15803d" fontSize="11px" borderRadius="4px" px="6px" py="1px" fontWeight="600">
                            Cleared (₹0)
                          </Badge>
                        )}
                      </Td>
                      <Td py="10px" textAlign="center">
                        <HStack spacing={2} justify="center">
                          <Button
                            size="xs"
                            h="26px"
                            px="8px"
                            borderRadius="5px"
                            fontSize="11px"
                            variant="outline"
                            borderColor="#e8ecf1"
                            color="#1a73e8"
                            _hover={{ bg: "#f0f4fa", borderColor: "#1a73e8" }}
                            onClick={() => handleOpenManage(adm)}
                          >
                            Manage Clearances
                          </Button>
                          {adm.is_fully_cleared && adm.admission_status === "admitted" && (
                            <Button
                              size="xs"
                              h="26px"
                              px="8px"
                              borderRadius="5px"
                              fontSize="11px"
                              bg="#16a34a"
                              color="white"
                              _hover={{ bg: "#15803d" }}
                              onClick={() => handleExecuteFinalDischarge(adm.admission_id)}
                            >
                              Discharge
                            </Button>
                          )}
                        </HStack>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
              </Table>
            </TableContainer>
          )}
      </Box>

      {/* ── Manage Department Clearances Modal ── */}
      {selectedAdmission && (
        <Modal isOpen={isManageOpen} onClose={onManageClose} size="3xl" scrollBehavior="inside">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader bg="teal.600" color="white" borderTopRadius="md">
              <HStack spacing={2}>
                <FileCheck size={20} />
                <Text fontSize="md">Multi-Department Discharge Clearance Checklist</Text>
              </HStack>
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              <VStack spacing={4} align="stretch">
                {/* Patient Header Banner */}
                <Box bg="teal.50" p={4} borderRadius="md" border="1px" borderColor="teal.200">
                  <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
                    <Box>
                      <Heading size="sm" color="teal.800">
                        {selectedAdmission.patient_first_name}{" "}
                        {selectedAdmission.patient_last_name}
                      </Heading>
                      <HStack spacing={3} fontSize="xs" color="gray.600" mt={1}>
                        <Text>UMR: {selectedAdmission.umr_no || "N/A"}</Text>
                        <Text>•</Text>
                        <Text>
                          Bed:{" "}
                          {selectedAdmission.bed_number
                            ? `Bed ${selectedAdmission.bed_number}`
                            : "Unassigned"}
                        </Text>
                        <Text>•</Text>
                        <Text>Doctor: {selectedAdmission.doctor_name || "Physician"}</Text>
                      </HStack>
                    </Box>
                    <Box textAlign={{ base: "left", md: "right" }}>
                      <Text fontSize="xs" color="gray.500">
                        Financial Status
                      </Text>
                      {selectedAdmission.balance_due > 0 ? (
                        <Text fontWeight="bold" color="red.500" fontSize="sm">
                          Balance Due: ₹{selectedAdmission.balance_due.toFixed(2)}
                        </Text>
                      ) : (
                        <Badge colorScheme="green">Settled / No Dues</Badge>
                      )}
                    </Box>
                  </Flex>
                </Box>

                {/* Bed Stay & Hourly Bill Breakdown Card */}
                <Box
                  bg="#f0fdfa"
                  p={4}
                  borderRadius="md"
                  border="1px solid #99f6e4"
                  boxShadow="0 1px 3px rgba(0,0,0,0.05)"
                >
                  <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={3}>
                    <HStack spacing={2}>
                      <Bed size={18} color="#0f766e" />
                      <Text fontWeight="700" fontSize="13px" color="#0f766e">
                        Bed Stay Duration & Hourly Bill Calculation
                      </Text>
                    </HStack>
                    <Button
                      size="xs"
                      colorScheme="teal"
                      variant="solid"
                      leftIcon={<CreditCard size={13} />}
                      isLoading={generatingBedBill}
                      onClick={handleGenerateBedBill}
                    >
                      Generate / Update Bed Bill
                    </Button>
                  </Flex>

                  <SimpleGrid
                    columns={{ base: 2, sm: 4 }}
                    spacing={3}
                    bg="white"
                    p={3}
                    borderRadius="6px"
                    border="1px solid #ccfbf1"
                  >
                    <Box>
                      <Text
                        fontSize="10.5px"
                        fontWeight="600"
                        color="#64748b"
                        textTransform="uppercase"
                      >
                        Admitted At
                      </Text>
                      <Text fontSize="12px" fontWeight="600" color="#1e293b" mt={0.5}>
                        {selectedAdmission.admission_time
                          ? new Date(selectedAdmission.admission_time).toLocaleString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )
                          : "N/A"}
                      </Text>
                    </Box>

                    <Box>
                      <Text
                        fontSize="10.5px"
                        fontWeight="600"
                        color="#64748b"
                        textTransform="uppercase"
                      >
                        Discharge / Current
                      </Text>
                      <Text fontSize="12px" fontWeight="600" color="#1e293b" mt={0.5}>
                        {stayDetails?.discharge_time
                          ? new Date(stayDetails.discharge_time).toLocaleString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )
                          : new Date().toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                      </Text>
                    </Box>

                    <Box>
                      <Text
                        fontSize="10.5px"
                        fontWeight="600"
                        color="#64748b"
                        textTransform="uppercase"
                      >
                        Stay Hours
                      </Text>
                      <HStack spacing={1} mt={0.5}>
                        <Badge
                          colorScheme="purple"
                          fontSize="12px"
                          px={2}
                          py={0.5}
                          borderRadius="4px"
                        >
                          {stayDetails?.total_hours ||
                            selectedAdmission.stay_duration_hours ||
                            1}{" "}
                          Hours
                        </Badge>
                      </HStack>
                    </Box>

                    <Box>
                      <Text
                        fontSize="10.5px"
                        fontWeight="600"
                        color="#64748b"
                        textTransform="uppercase"
                      >
                        Bed Hourly Rate
                      </Text>
                      <Text fontSize="12px" fontWeight="700" color="#0f766e" mt={0.5}>
                        ₹
                        {parseFloat(
                          stayDetails?.hourly_rate ||
                            selectedAdmission.bed_hourly_rate ||
                            0
                        ).toFixed(2)}{" "}
                        / hr
                      </Text>
                    </Box>
                  </SimpleGrid>

                  {/* Formula Breakdown Banner */}
                  <Flex
                    justify="space-between"
                    align="center"
                    mt={3}
                    pt={2.5}
                    borderTop="1px dashed #99f6e4"
                    wrap="wrap"
                    gap={2}
                  >
                    <HStack spacing={2} fontSize="12px" color="#0f766e">
                      <Text fontWeight="500">Bill Formula:</Text>
                      <Text
                        fontWeight="700"
                        bg="#ccfbf1"
                        px={2}
                        py={0.5}
                        borderRadius="4px"
                      >
                        {stayDetails?.total_hours ||
                          selectedAdmission.stay_duration_hours ||
                          1}{" "}
                        hrs × ₹
                        {parseFloat(
                          stayDetails?.hourly_rate ||
                            selectedAdmission.bed_hourly_rate ||
                            0
                        ).toFixed(2)}
                        /hr
                      </Text>
                    </HStack>

                    <HStack spacing={2} align="center">
                      <Text fontSize="12px" fontWeight="600" color="#0f766e">
                        Total Bed Accommodation Bill:
                      </Text>
                      <Text fontSize="15px" fontWeight="800" color="#0f766e">
                        ₹
                        {parseFloat(
                          stayDetails?.calculated_bed_charges ||
                            selectedAdmission.calculated_bed_charges ||
                            0
                        ).toFixed(2)}
                      </Text>
                    </HStack>
                  </Flex>
                </Box>

                {/* Balance Alert if billing is pending */}
                {selectedAdmission.balance_due > 0 && (
                  <Alert status="warning" borderRadius="md" py={2}>
                    <AlertIcon />
                    <Box fontSize="xs">
                      <AlertTitle fontWeight="bold">Outstanding Dues Detected</AlertTitle>
                      <AlertDescription>
                        This patient has a pending balance of ₹
                        {selectedAdmission.balance_due.toFixed(2)}. Invoices must be paid and
                        settled before Billing Clearance is approved.
                      </AlertDescription>
                    </Box>
                  </Alert>
                )}

                {/* Department Checklist Cards */}
                <VStack spacing={3} align="stretch">
                  {(selectedAdmission.clearances || []).map((clearance) => {
                    const isCleared = clearance.is_cleared;
                    const dept = clearance.department;

                    return (
                      <Box
                        key={clearance.clearance_id || dept}
                        p={3}
                        borderRadius="md"
                        border="1px solid"
                        borderColor={isCleared ? "green.200" : "gray.200"}
                        bg={isCleared ? "green.50" : "white"}
                      >
                        <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
                          <HStack spacing={3} flex="1">
                            <Box
                              p={2}
                              bg={isCleared ? "green.100" : "gray.100"}
                              borderRadius="md"
                            >
                              {getDeptIcon(dept)}
                            </Box>
                            <Box>
                              <HStack spacing={2}>
                                <Text fontWeight="bold" fontSize="sm" color="gray.800">
                                  {dept} Clearance
                                </Text>
                                <Badge colorScheme={isCleared ? "green" : "orange"} fontSize="2xs">
                                  {isCleared ? "Approved" : "Pending Approval"}
                                </Badge>
                              </HStack>
                              <Text fontSize="2xs" color="gray.500" mt={0.5}>
                                {isCleared
                                  ? `Approved by ${
                                      clearance.cleared_by_name || "Authorized Staff"
                                    } on ${new Date(clearance.cleared_at).toLocaleString()}`
                                  : "Requires departmental sign-off"}
                              </Text>
                            </Box>
                          </HStack>

                          {/* Action Button */}
                          <HStack spacing={2}>
                            <Input
                              size="xs"
                              placeholder="Add approval remarks..."
                              w="220px"
                              value={remarksInput[dept] || ""}
                              onChange={(e) =>
                                setRemarksInput((prev) => ({
                                  ...prev,
                                  [dept]: e.target.value,
                                }))
                              }
                            />
                            <Button
                              size="xs"
                              colorScheme={isCleared ? "red" : "green"}
                              variant={isCleared ? "outline" : "solid"}
                              isLoading={actionLoadingDept === dept}
                              onClick={() => handleToggleClearance(dept, isCleared)}
                            >
                              {isCleared ? "Revoke" : "Approve"}
                            </Button>
                          </HStack>
                        </Flex>
                      </Box>
                    );
                  })}
                </VStack>

                {/* Final Discharge Ready Banner */}
                {selectedAdmission.is_fully_cleared && (
                  <Box
                    p={4}
                    bg="green.50"
                    border="1px solid"
                    borderColor="green.300"
                    borderRadius="md"
                  >
                    <Flex justify="space-between" align="center">
                      <HStack spacing={2}>
                        <CheckCircle2 size={24} color="#38A169" />
                        <Box>
                          <Text fontWeight="bold" color="green.800">
                            100% Clearances Approved
                          </Text>
                          <Text fontSize="xs" color="green.700">
                            All 7 departments have approved clearance. The patient is ready for final
                            discharge.
                          </Text>
                        </Box>
                      </HStack>
                      <Button
                        colorScheme="green"
                        size="sm"
                        isLoading={discharging}
                        onClick={() =>
                          handleExecuteFinalDischarge(selectedAdmission.admission_id)
                        }
                      >
                        Execute Final Discharge
                      </Button>
                    </Flex>
                  </Box>
                )}
              </VStack>
            </ModalBody>
            <ModalFooter bg="gray.50" borderBottomRadius="md">
              <Button variant="ghost" onClick={onManageClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </Box>
  );
};

export default IPDDischargeClearance;
