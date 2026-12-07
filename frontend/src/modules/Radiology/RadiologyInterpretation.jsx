import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Text,
  Flex,
  Input,
  HStack,
  useToast,
  useDisclosure,
  Select,
  VStack,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Textarea,
  FormControl,
  FormLabel,
  SimpleGrid,
  Alert,
  AlertIcon,
  Icon,
  IconButton,
} from "@chakra-ui/react";
import { ExternalLinkIcon } from "@chakra-ui/icons";
import {
  FaFileMedical,
  FaXRay,
  FaStethoscope,
  FaPaperPlane,
  FaExclamationTriangle,
  FaCheckCircle,
  FaRedo,
  FaEye,
} from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const RadiologyInterpretation = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id;

  const {
    isOpen: isEditorOpen,
    onOpen: onEditorOpen,
    onClose: onEditorClose,
  } = useDisclosure();

  const [studies, setStudies] = useState([]);
  const [filteredStudies, setFilteredStudies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModality, setSelectedModality] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedStudy, setSelectedStudy] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    technique: "",
    findings: "",
    impression: "",
    recommendations: "",
    emp_sign: "",
  });

  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    drafts: 0,
    rejected: 0,
  });

  const modalities = [
    { value: "", label: "All Modalities" },
    { value: "CT", label: "CT Scan" },
    { value: "MR", label: "MRI" },
    { value: "X-Ray", label: "X-Ray" },
    { value: "CR", label: "CR (Computed Radiography)" },
    { value: "DX", label: "DX (Digital Radiography)" },
    { value: "US", label: "Ultrasound" },
    { value: "XA", label: "X-Ray Angiography" },
    { value: "MG", label: "Mammography" },
  ];

  const calculateStats = (data) => {
    let pending = 0;
    let drafts = 0;
    let rejected = 0;

    data.forEach((item) => {
      if (item.interpretation_status === "Rejected") {
        rejected++;
      } else if (
        item.interpretation_status === "Created" ||
        item.interpretation_status === "Draft"
      ) {
        drafts++;
      } else {
        pending++;
      }
    });

    setStats({
      total: data.length,
      pending,
      drafts,
      rejected,
    });
  };

  const fetchPendingStudies = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${BaseUrl}/radiology-interpretation/pending?hospital_id=${hospitalId || ""}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!res.ok) throw new Error("Failed to load studies for interpretation");

      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setStudies(data.data);
        calculateStats(data.data);
      } else {
        setStudies([]);
        calculateStats([]);
      }
    } catch (err) {
      console.error("Error fetching studies:", err);
      toast({
        title: "Error",
        description: err.message || "Failed to load radiology interpretation queue",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, toast]);

  useEffect(() => {
    fetchPendingStudies();
  }, [fetchPendingStudies]);

  const filterStudies = useCallback(() => {
    let filtered = [...studies];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          (s.patient_name && s.patient_name.toLowerCase().includes(term)) ||
          (s.umr_no && s.umr_no.toLowerCase().includes(term)) ||
          (s.radiology_name && s.radiology_name.toLowerCase().includes(term)) ||
          (s.modality && s.modality.toLowerCase().includes(term)) ||
          (s.order_id && s.order_id.toString().includes(term)) ||
          (s.file_id && s.file_id.toString().includes(term))
      );
    }

    if (selectedModality) {
      filtered = filtered.filter(
        (s) =>
          s.modality &&
          s.modality.toLowerCase().includes(selectedModality.toLowerCase())
      );
    }

    if (statusFilter === "rejected") {
      filtered = filtered.filter((s) => s.interpretation_status === "Rejected");
    } else if (statusFilter === "drafts") {
      filtered = filtered.filter(
        (s) =>
          s.interpretation_status === "Created" ||
          s.interpretation_status === "Draft"
      );
    } else if (statusFilter === "pending") {
      filtered = filtered.filter((s) => !s.interpretation_status);
    }

    setFilteredStudies(filtered);
  }, [searchTerm, selectedModality, statusFilter, studies]);

  useEffect(() => {
    filterStudies();
  }, [filterStudies]);

  const handleOpenEditor = (study) => {
    setSelectedStudy(study);
    const existing = study.interpretation || {};
    setFormData({
      technique: existing.technique || `Standard ${study.modality || "imaging"} protocol.`,
      findings: existing.findings || existing.notes || "",
      impression: existing.impression || "",
      recommendations: existing.recommendations || "Clinical correlation advised.",
      emp_sign: study.emp_sign || (user?.name ? `Dr. ${user.name}` : ""),
    });
    onEditorOpen();
  };

  const handleSubmitInterpretation = async (submitStatus = "Created") => {
    if (!selectedStudy) return;

    if (!formData.findings.trim() || !formData.impression.trim()) {
      toast({
        title: "Required Fields Missing",
        description: "Please enter both Radiological Findings and Diagnostic Impression.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setSubmitting(true);
      const token = localStorage.getItem("token");

      const payload = {
        order_id: selectedStudy.order_id,
        file_id: selectedStudy.file_id,
        hospital_id: hospitalId,
        created_by: employeeId || user?.employee_id || null,
        interpretation: {
          technique: formData.technique,
          findings: formData.findings,
          impression: formData.impression,
          recommendations: formData.recommendations,
        },
        emp_sign: formData.emp_sign || (user?.name ? `Dr. ${user.name}` : "Radiologist"),
        status: submitStatus,
      };

      const res = await fetch(`${BaseUrl}/radiology-interpretation`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to submit interpretation");
      }

      toast({
        title: submitStatus === "Draft" ? "Draft Saved" : "Interpretation Submitted",
        description:
          submitStatus === "Draft"
            ? "Interpretation draft saved successfully."
            : "Interpretation submitted! It is now pending verification by consultant.",
        status: "success",
        duration: 3500,
        isClosable: true,
      });

      onEditorClose();
      fetchPendingStudies();
    } catch (err) {
      toast({
        title: "Submission Error",
        description: err.message,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const getPatientAvatar = (study) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#2563eb", "#059669"];
    const color = colors[(study.order_id || 1) % colors.length];
    return (
      <Avatar
        size="xs"
        name={study.patient_name || "Patient"}
        bg={color}
        color="white"
        fontSize="10px"
        fontWeight="600"
      />
    );
  };

  const getStatusBadge = (study) => {
    const isRejected = study.interpretation_status === "Rejected";
    const isDraft =
      study.interpretation_status === "Created" ||
      study.interpretation_status === "Draft";

    if (isRejected) {
      return (
        <Tooltip label={study.rejection_reason || "Check rejection note"} placement="top" hasArrow>
          <Flex
            bg="#fef2f2"
            borderRadius="4px"
            px="6px"
            py="2px"
            display="inline-flex"
            align="center"
            gap="4px"
            cursor="pointer"
          >
            <Box w="4px" h="4px" borderRadius="50%" bg="#dc2626" />
            <Text fontSize="11px" fontWeight="500" color="#b91c1c">
              Rejected: Needs Revision
            </Text>
          </Flex>
        </Tooltip>
      );
    }

    if (isDraft) {
      return (
        <Flex
          bg="#fffbeb"
          borderRadius="4px"
          px="6px"
          py="2px"
          display="inline-flex"
          align="center"
          gap="4px"
        >
          <Box w="4px" h="4px" borderRadius="50%" bg="#d97706" />
          <Text fontSize="11px" fontWeight="500" color="#b45309">
            Draft in Progress
          </Text>
        </Flex>
      );
    }

    return (
      <Flex
        bg="#f5f7fa"
        borderRadius="4px"
        px="6px"
        py="2px"
        display="inline-flex"
        align="center"
        gap="4px"
      >
        <Box w="4px" h="4px" borderRadius="50%" bg="#7f8c9b" />
        <Text fontSize="11px" fontWeight="500" color="#5f6b7a">
          Needs Interpretation
        </Text>
      </Flex>
    );
  };

  const getModalityBadge = (modality) => {
    return (
      <Flex
        bg="#e8f0fe"
        borderRadius="4px"
        px="6px"
        py="1.5px"
        display="inline-flex"
        align="center"
      >
        <Text fontSize="10px" fontWeight="600" color="#1a73e8" fontFamily="mono">
          {modality || "Planar"}
        </Text>
      </Flex>
    );
  };

  if (loading && studies.length === 0) {
    return (
      <Flex justify="center" align="center" h="400px">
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
            Loading studies for interpretation…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Page Header (matching Patients.jsx) ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Radiology Interpretation Worklist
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
                {studies.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Inspect DICOM imaging studies and author diagnostic clinical reports
          </Text>
        </Box>

        <HStack spacing="8px">
          <Button
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaRedo fontSize="10px" />}
            _hover={{ bg: "#f5f7fa" }}
            onClick={fetchPendingStudies}
            isLoading={loading}
          >
            Refresh
          </Button>

          <Button
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaCheckCircle fontSize="10px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
            onClick={() => navigate("/radiology-verify-interpretation")}
          >
            Verification Queue
          </Button>
        </HStack>
      </Flex>

      {/* ── Compact Metric Strip (matching Patients.jsx) ── */}
      <Flex
        mb="16px"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        p="12px 16px"
        align="center"
        justify="space-between"
        flexWrap="wrap"
        gap="14px"
      >
        <HStack spacing="18px" flexWrap="wrap">
          {/* Total Worklist */}
          <Box>
            <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">
              Total Studies
            </Text>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {stats.total}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Pending */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#1a73e8" />
              <Text fontSize="10px" fontWeight="600" color="#1a73e8" textTransform="uppercase">
                Needs Report
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {stats.pending}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Drafts in Progress */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#d97706" />
              <Text fontSize="10px" fontWeight="600" color="#b45309" textTransform="uppercase">
                Drafts
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {stats.drafts}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Rejected for Revision */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#dc2626" />
              <Text fontSize="10px" fontWeight="600" color="#b91c1c" textTransform="uppercase">
                Needs Revision
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color={stats.rejected > 0 ? "#dc2626" : "#2c3e50"} lineHeight="1.3">
              {stats.rejected}
            </Text>
          </Box>
        </HStack>

        <Text fontSize="11px" color="#7f8c9b">
          Awaiting consultant verification queue approval
        </Text>
      </Flex>

      {/* ── Search + Filters Bar (matching Patients.jsx) ── */}
      <Flex
        mb="16px"
        gap="10px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="8px"
        flexWrap="wrap"
      >
        {/* Search Input */}
        <Flex align="center" flex="1" minW="220px" gap="8px">
          <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
            ⌕
          </Text>
          <Input
            placeholder="Search by patient, UMR, order, test, modality…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            variant="unstyled"
            fontSize="12.5px"
            color="#2c3e50"
            _placeholder={{ color: "#b0b8c4" }}
          />
          {searchTerm && (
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
              onClick={() => setSearchTerm("")}
              _hover={{ bg: "#d0d5dd" }}
              lineHeight="1"
              flexShrink={0}
            >
              ×
            </Box>
          )}
        </Flex>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Modality Dropdown */}
        <Select
          size="xs"
          w="140px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          cursor="pointer"
          value={selectedModality}
          onChange={(e) => setSelectedModality(e.target.value)}
        >
          {modalities.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Status Dropdown */}
        <Select
          size="xs"
          w="145px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          cursor="pointer"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="pending">Needs Interpretation</option>
          <option value="drafts">Drafts in Progress</option>
          <option value="rejected">Rejected (Needs Revision)</option>
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Counter */}
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {filteredStudies.length} of {studies.length}
        </Text>

        {/* Reset Filter Button */}
        {(searchTerm || selectedModality || statusFilter !== "all") && (
          <Button
            size="xs"
            variant="ghost"
            color="#7f8c9b"
            h="22px"
            px="6px"
            fontSize="11px"
            onClick={() => {
              setSearchTerm("");
              setSelectedModality("");
              setStatusFilter("all");
            }}
            _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
          >
            Reset
          </Button>
        )}
      </Flex>

      {/* ── Studies Table (matching Patients.jsx) ── */}
      {filteredStudies.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
        >
          <Box overflowX="auto">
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
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Study & Order
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Modality & Test
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Study Date
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Report Status
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                    w="140px"
                    textAlign="center"
                  >
                    Actions
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredStudies.map((study) => {
                  const isRejected = study.interpretation_status === "Rejected";
                  const isDraft =
                    study.interpretation_status === "Created" ||
                    study.interpretation_status === "Draft";

                  return (
                    <Tr
                      key={study.file_id}
                      _hover={{ bg: "#f8f9fb" }}
                      transition="background 0.1s"
                      borderBottom="1px solid #f0f2f5"
                      cursor="pointer"
                      onClick={() => handleOpenEditor(study)}
                      bg={isRejected ? "#fffdfd" : undefined}
                      borderLeft={isRejected ? "3px solid #dc2626" : undefined}
                    >
                      {/* Patient */}
                      <Td py="10px" pl="16px" borderLeft="none">
                        <HStack spacing="10px">
                          {getPatientAvatar(study)}
                          <Box>
                            <Text
                              fontSize="12.5px"
                              fontWeight="500"
                              color="#2c3e50"
                              lineHeight="1.3"
                            >
                              {study.patient_name || "Unknown Patient"}
                            </Text>
                            <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                              {study.umr_no ? `UMR ${study.umr_no}` : `Patient #${study.patient_id}`}
                              {study.gender ? ` • ${study.gender}` : ""}
                              {study.age ? ` (${study.age}y)` : ""}
                            </Text>
                          </Box>
                        </HStack>
                      </Td>

                      {/* Study & Order */}
                      <Td py="10px">
                        <Text
                          fontSize="12px"
                          fontWeight="600"
                          color="#1a73e8"
                          fontFamily="mono"
                          lineHeight="1.3"
                        >
                          File #{study.file_id}
                        </Text>
                        <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                          Order #{study.order_id}
                        </Text>
                      </Td>

                      {/* Modality & Test */}
                      <Td py="10px">
                        <HStack spacing="6px" align="center">
                          {getModalityBadge(study.modality)}
                          <Text
                            fontSize="12px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                            noOfLines={1}
                          >
                            {study.radiology_name || "Radiology Examination"}
                          </Text>
                        </HStack>
                      </Td>

                      {/* Study Date */}
                      <Td py="10px">
                        <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                          {formatDate(study.study_date || study.dicom_uploaded_at)}
                        </Text>
                      </Td>

                      {/* Status */}
                      <Td py="10px">{getStatusBadge(study)}</Td>

                      {/* Actions */}
                      <Td py="10px" onClick={(e) => e.stopPropagation()}>
                        <HStack spacing="4px" justify="center">
                          <Button
                            size="xs"
                            h="26px"
                            px="8px"
                            borderRadius="4px"
                            fontSize="11px"
                            fontWeight="500"
                            leftIcon={isRejected ? <FaExclamationTriangle fontSize="10px" /> : <FaStethoscope fontSize="10px" />}
                            bg={isRejected ? "#fef2f2" : isDraft ? "#fffbeb" : "#e8f0fe"}
                            color={isRejected ? "#dc2626" : isDraft ? "#b45309" : "#1a73e8"}
                            _hover={{
                              bg: isRejected ? "#fee2e2" : isDraft ? "#fef3c7" : "#d2e3fc",
                            }}
                            onClick={() => handleOpenEditor(study)}
                          >
                            {isRejected ? "Revise" : isDraft ? "Continue" : "Interpret"}
                          </Button>

                          {study.study_instance_uid && (
                            <Tooltip label="Open PACS Viewer" hasArrow placement="top">
                              <IconButton
                                icon={<ExternalLinkIcon fontSize="11px" />}
                                size="xs"
                                w="26px"
                                h="26px"
                                minW="26px"
                                variant="ghost"
                                color="#7f8c9b"
                                borderRadius="4px"
                                _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                                onClick={() =>
                                  window.open(
                                    `http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${study.study_instance_uid}`,
                                    "_blank"
                                  )
                                }
                                aria-label="Open PACS"
                              />
                            </Tooltip>
                          )}
                        </HStack>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </Box>
        </Box>
      ) : (
        /* ── Empty state matching Patients.jsx ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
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
              <Icon as={FaFileMedical} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm || selectedModality || statusFilter !== "all"
                ? "No studies match your filter criteria"
                : "No studies awaiting interpretation"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm || selectedModality || statusFilter !== "all"
                ? "Try clearing or adjusting your search filters"
                : "All uploaded DICOM imaging studies have been interpreted"}
            </Text>
            {(searchTerm || selectedModality || statusFilter !== "all") && (
              <Button
                bg="#1a73e8"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#1557b0" }}
                mt="8px"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedModality("");
                  setStatusFilter("all");
                }}
              >
                Clear Filters
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── Interpretation Reporting & PACS Viewer Modal ── */}
      {selectedStudy && (
        <Modal isOpen={isEditorOpen} onClose={onEditorClose} size="full">
          <ModalOverlay bg="rgba(0,0,0,0.4)" backdropFilter="blur(4px)" />
          <ModalContent
            maxW="96vw"
            maxH="95vh"
            m="auto"
            borderRadius="12px"
            overflow="hidden"
            bg="white"
            boxShadow="0 8px 32px rgba(0,0,0,0.14)"
            border="1px solid #e8ecf1"
          >
            {/* Header matching Patients.jsx / DialogModal style */}
            <ModalHeader
              bg="white"
              borderBottom="1px solid #e8ecf1"
              py="12px"
              px="20px"
            >
              <Flex justify="space-between" align="center" pr="28px">
                <HStack spacing="10px">
                  {getPatientAvatar(selectedStudy)}
                  <Box>
                    <HStack spacing="8px">
                      <Text fontSize="15px" fontWeight="600" color="#2c3e50">
                        Radiological Clinical Report
                      </Text>
                      {getModalityBadge(selectedStudy.modality)}
                      <Text fontSize="12px" color="#7f8c9b">
                        Order #{selectedStudy.order_id} • File #{selectedStudy.file_id}
                      </Text>
                    </HStack>
                    <Text fontSize="11.5px" color="#5f6b7a" mt="1px">
                      Patient: <strong>{selectedStudy.patient_name}</strong>{" "}
                      {selectedStudy.umr_no ? `(UMR: ${selectedStudy.umr_no})` : ""}{" "}
                      • {selectedStudy.gender || "—"} • {selectedStudy.age ? `${selectedStudy.age}y` : ""}
                    </Text>
                  </Box>
                </HStack>

                <HStack spacing="8px">
                  {selectedStudy.study_instance_uid && (
                    <Button
                      size="xs"
                      h="28px"
                      borderRadius="6px"
                      fontSize="11px"
                      fontWeight="500"
                      variant="outline"
                      borderColor="#d0d5dd"
                      color="#5f6b7a"
                      leftIcon={<ExternalLinkIcon fontSize="10px" />}
                      _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
                      onClick={() =>
                        window.open(
                          `http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${selectedStudy.study_instance_uid}`,
                          "_blank"
                        )
                      }
                    >
                      PACS Full Window
                    </Button>
                  )}
                </HStack>
              </Flex>
              <ModalCloseButton color="#7f8c9b" top="12px" right="16px" />
            </ModalHeader>

            <ModalBody p="0" bg="#fafbfc">
              {/* Rejection Alert Banner if previously rejected */}
              {selectedStudy.interpretation_status === "Rejected" && (
                <Alert
                  status="error"
                  borderRadius="0"
                  py="8px"
                  px="20px"
                  bg="#fef2f2"
                  borderBottom="1px solid #fecaca"
                >
                  <AlertIcon color="#dc2626" />
                  <Box>
                    <Text fontSize="12px" fontWeight="600" color="#991b1b">
                      Report Rejected by Consultant Verifier:
                    </Text>
                    <Text fontSize="11.5px" color="#b91c1c">
                      {selectedStudy.rejection_reason ||
                        "Please address the clinical queries and revise your findings before re-submitting."}
                    </Text>
                  </Box>
                </Alert>
              )}

              <SimpleGrid columns={{ base: 1, lg: 2 }} h="calc(95vh - 120px)">
                {/* Left Side: Embedded PACS DICOM Viewer */}
                <Box bg="#000" position="relative" borderRight="1px solid #e8ecf1" h="100%">
                  {selectedStudy.study_instance_uid ? (
                    <iframe
                      src={`http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${selectedStudy.study_instance_uid}`}
                      style={{
                        width: "100%",
                        height: "100%",
                        border: "none",
                      }}
                      title="PACS DICOM Viewer"
                    />
                  ) : (
                    <Flex h="100%" direction="column" align="center" justify="center" color="#94a3b8">
                      <Icon as={FaXRay} fontSize="36px" mb="12px" color="#64748b" />
                      <Text fontSize="13px" color="#e2e8f0" fontWeight="600">
                        No Study UID Available for Viewport
                      </Text>
                      <Text fontSize="11px" color="#94a3b8" mt="4px">
                        Orthanc Instance: {selectedStudy.orthnanc_instance_id || "N/A"}
                      </Text>
                    </Flex>
                  )}
                </Box>

                {/* Right Side: Clinical Reporting Form */}
                <Box p="20px" bg="white" overflowY="auto" h="100%">
                  <VStack spacing="14px" align="stretch">
                    <Box pb="8px" borderBottom="1px solid #e8ecf1">
                      <Text fontSize="13px" fontWeight="600" color="#2c3e50">
                        Diagnostic Report Editor
                      </Text>
                      <Text fontSize="11px" color="#7f8c9b">
                        Complete observations, clinical impression, and submit for verification.
                      </Text>
                    </Box>

                    {/* Examination Protocol / Technique */}
                    <FormControl>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Examination Technique / Protocol
                      </FormLabel>
                      <Input
                        size="sm"
                        fontSize="12px"
                        borderRadius="6px"
                        borderColor="#d0d5dd"
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        value={formData.technique}
                        onChange={(e) => setFormData({ ...formData, technique: e.target.value })}
                        placeholder="e.g. Axial and coronal CT reconstructions with IV contrast..."
                      />
                    </FormControl>

                    {/* Radiological Findings */}
                    <FormControl isRequired>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Radiological Findings
                      </FormLabel>
                      <Textarea
                        value={formData.findings}
                        onChange={(e) => setFormData({ ...formData, findings: e.target.value })}
                        placeholder="Describe anatomical findings, normal structures, abnormalities, lesion sizes, densities..."
                        minH="150px"
                        fontSize="12.5px"
                        borderRadius="6px"
                        borderColor="#d0d5dd"
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                      />
                    </FormControl>

                    {/* Diagnostic Impression */}
                    <FormControl isRequired>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Diagnostic Impression (Conclusion)
                      </FormLabel>
                      <Textarea
                        value={formData.impression}
                        onChange={(e) => setFormData({ ...formData, impression: e.target.value })}
                        placeholder="Primary radiological conclusion, diagnosis, differentials..."
                        minH="90px"
                        fontSize="12.5px"
                        borderRadius="6px"
                        borderColor="#d0d5dd"
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                      />
                    </FormControl>

                    {/* Recommendations */}
                    <FormControl>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Recommendations / Advice
                      </FormLabel>
                      <Input
                        size="sm"
                        fontSize="12px"
                        borderRadius="6px"
                        borderColor="#d0d5dd"
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        value={formData.recommendations}
                        onChange={(e) => setFormData({ ...formData, recommendations: e.target.value })}
                        placeholder="e.g. Advise clinical correlation or repeat scan in 3 months..."
                      />
                    </FormControl>

                    {/* Radiologist Signature */}
                    <FormControl>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Radiologist Electronic Signature (emp_sign)
                      </FormLabel>
                      <Input
                        size="sm"
                        fontSize="12px"
                        borderRadius="6px"
                        borderColor="#d0d5dd"
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        value={formData.emp_sign}
                        onChange={(e) => setFormData({ ...formData, emp_sign: e.target.value })}
                        placeholder="Dr. Name / Radiologist"
                      />
                    </FormControl>
                  </VStack>
                </Box>
              </SimpleGrid>
            </ModalBody>

            <ModalFooter
              bg="#fafbfc"
              borderTop="1px solid #e8ecf1"
              py="10px"
              px="20px"
              justifyContent="space-between"
            >
              <Text fontSize="11px" color="#7f8c9b">
                Submitting forwards this report to the <b>Verification Queue</b> for consultant approval.
              </Text>

              <HStack spacing="8px">
                <Button
                  size="sm"
                  h="30px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  variant="ghost"
                  color="#5f6b7a"
                  onClick={onEditorClose}
                >
                  Cancel
                </Button>

                <Button
                  size="sm"
                  h="30px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  variant="outline"
                  borderColor="#d0d5dd"
                  color="#5f6b7a"
                  _hover={{ bg: "#f5f7fa" }}
                  onClick={() => handleSubmitInterpretation("Draft")}
                  isLoading={submitting}
                >
                  Save Draft
                </Button>

                <Button
                  size="sm"
                  h="30px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  bg="#1a73e8"
                  color="white"
                  _hover={{ bg: "#1557b0" }}
                  _active={{ bg: "#0d47a1" }}
                  leftIcon={<FaPaperPlane fontSize="10px" />}
                  onClick={() => handleSubmitInterpretation("Created")}
                  isLoading={submitting}
                >
                  Submit for Verification
                </Button>
              </HStack>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </Box>
  );
};

export default RadiologyInterpretation;
