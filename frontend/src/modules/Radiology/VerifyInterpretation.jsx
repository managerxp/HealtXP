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
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  SimpleGrid,
  Divider,
  Icon,
} from "@chakra-ui/react";
import { ExternalLinkIcon } from "@chakra-ui/icons";
import {
  FaCheckDouble,
  FaXRay,
  FaSignature,
  FaRedo,
  FaArrowLeft,
  FaArrowRight,
  FaTimes,
  FaTimesCircle,
} from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const VerifyInterpretation = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id;

  const {
    isOpen: isReviewOpen,
    onOpen: onReviewOpen,
    onClose: onReviewClose,
  } = useDisclosure();

  const {
    isOpen: isRejectConfirmOpen,
    onOpen: onRejectConfirmOpen,
    onClose: onRejectConfirmClose,
  } = useDisclosure();

  const [verifications, setVerifications] = useState([]);
  const [filteredList, setFilteredList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModality, setSelectedModality] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  // Review Form state
  const [empSign, setEmpSign] = useState("");
  const [remarks, setRemarks] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const modalities = [
    { value: "", label: "All Modalities" },
    { value: "CT", label: "CT Scan" },
    { value: "MR", label: "MRI" },
    { value: "X-Ray", label: "X-Ray" },
    { value: "CR", label: "CR (Computed Radiography)" },
    { value: "DX", label: "DX (Digital Radiography)" },
    { value: "US", label: "Ultrasound" },
  ];

  const fetchPendingVerifications = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${BaseUrl}/radiology-interpretation/pending-verifications?hospital_id=${hospitalId || ""}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!res.ok) throw new Error("Failed to load pending verifications");

      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setVerifications(data.data);
      } else {
        setVerifications([]);
      }
    } catch (err) {
      console.error("Error fetching verifications:", err);
      toast({
        title: "Error",
        description: err.message || "Failed to load verification queue",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, toast]);

  useEffect(() => {
    fetchPendingVerifications();
  }, [fetchPendingVerifications]);

  const filterList = useCallback(() => {
    let list = [...verifications];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      list = list.filter(
        (v) =>
          (v.patient_name && v.patient_name.toLowerCase().includes(term)) ||
          (v.umr_no && v.umr_no.toLowerCase().includes(term)) ||
          (v.radiology_name && v.radiology_name.toLowerCase().includes(term)) ||
          (v.order_id && v.order_id.toString().includes(term)) ||
          (v.created_by_name && v.created_by_name.toLowerCase().includes(term))
      );
    }

    if (selectedModality) {
      list = list.filter(
        (v) =>
          v.master_modality &&
          v.master_modality.toLowerCase().includes(selectedModality.toLowerCase())
      );
    }

    setFilteredList(list);
  }, [searchTerm, selectedModality, verifications]);

  useEffect(() => {
    filterList();
  }, [filterList]);

  const handleOpenReview = (item) => {
    setSelectedItem(item);
    setEmpSign(user?.name ? `Dr. ${user.name}` : "Consultant Radiologist");
    setRemarks("");
    setRejectionReason("");
    onReviewOpen();
  };

  // 1. VERIFY & ISSUE (Final approval -> order COMPLETED -> moves to DICOM viewer)
  const handleVerifyAndIssue = async () => {
    if (!selectedItem) return;

    try {
      setProcessing(true);
      const token = localStorage.getItem("token");

      const res = await fetch(
        `${BaseUrl}/radiology-interpretation/${selectedItem.interpretation_id}/issue`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            issued_by: employeeId || user?.employee_id || null,
            emp_sign: empSign || (user?.name ? `Dr. ${user.name}` : "Consultant Radiologist"),
            remarks: remarks || null,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to verify and issue report");
      }

      toast({
        title: "Report Verified & Issued",
        description: `Order #${selectedItem.order_id} verified. Report is now available in DICOM Viewer.`,
        status: "success",
        duration: 4000,
        isClosable: true,
      });

      onReviewClose();
      fetchPendingVerifications();
    } catch (err) {
      toast({
        title: "Verification Error",
        description: err.message,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setProcessing(false);
    }
  };

  // 2. REJECT (Sends report back to radiologist interpretation page for revision)
  const handleReject = async () => {
    if (!selectedItem || !rejectionReason.trim()) {
      toast({
        title: "Rejection Reason Required",
        description: "Please enter a specific reason why this interpretation is rejected.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setProcessing(true);
      const token = localStorage.getItem("token");

      const res = await fetch(
        `${BaseUrl}/radiology-interpretation/${selectedItem.interpretation_id}/reject`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            rejected_by: employeeId || user?.employee_id || null,
            rejection_reason: rejectionReason,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to reject interpretation");
      }

      toast({
        title: "Interpretation Returned for Revision",
        description: `Order #${selectedItem.order_id} returned to radiologist worklist for revision.`,
        status: "info",
        duration: 4000,
        isClosable: true,
      });

      onRejectConfirmClose();
      onReviewClose();
      fetchPendingVerifications();
    } catch (err) {
      toast({
        title: "Rejection Error",
        description: err.message,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setProcessing(false);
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

  const getPatientAvatar = (item) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#2563eb", "#059669"];
    const color = colors[(item.order_id || 1) % colors.length];
    return (
      <Avatar
        size="xs"
        name={item.patient_name || "Patient"}
        bg={color}
        color="white"
        fontSize="10px"
        fontWeight="600"
      />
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

  if (loading && verifications.length === 0) {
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
            Loading pending verifications…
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
              Radiology Verification & Sign-off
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
                {verifications.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Consultant physician review, electronic signature verification, and report issuance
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
            onClick={fetchPendingVerifications}
            isLoading={loading}
          >
            Refresh
          </Button>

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
            leftIcon={<FaArrowLeft fontSize="10px" />}
            _hover={{ bg: "#f5f7fa" }}
            onClick={() => navigate("/radiology-interpretation")}
          >
            Interpretation Worklist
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
            rightIcon={<FaArrowRight fontSize="10px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
            onClick={() => navigate("/dicomm-view")}
          >
            Issued DICOM Studies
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
          {/* Pending Verifications */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#d97706" />
              <Text fontSize="10px" fontWeight="600" color="#b45309" textTransform="uppercase" letterSpacing="0.04em">
                Pending Verification
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {verifications.length}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Workflow Action */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#16a34a" />
              <Text fontSize="10px" fontWeight="600" color="#15803d" textTransform="uppercase">
                Authentication
              </Text>
            </Flex>
            <Text fontSize="12px" fontWeight="500" color="#2c3e50" lineHeight="1.3">
              Verify & Complete Orders
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Quality Assurance */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#1a73e8" />
              <Text fontSize="10px" fontWeight="600" color="#1a73e8" textTransform="uppercase">
                Quality Assurance
              </Text>
            </Flex>
            <Text fontSize="12px" fontWeight="500" color="#2c3e50" lineHeight="1.3">
              Return Incomplete Scans for Revision
            </Text>
          </Box>
        </HStack>

        <Text fontSize="11px" color="#7f8c9b">
          Authorized consultant radiologist sign-off queue
        </Text>
      </Flex>

      {/* ── Search + Filter Bar (matching Patients.jsx) ── */}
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
        <Flex align="center" flex="1" minW="240px" gap="8px">
          <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
            ⌕
          </Text>
          <Input
            placeholder="Search by patient, UMR, order, test, radiologist…"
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

        {/* Modality Filter */}
        <Select
          size="xs"
          w="145px"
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

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Counter */}
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {filteredList.length} of {verifications.length}
        </Text>

        {/* Reset Filter Button */}
        {(searchTerm || selectedModality) && (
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
            }}
            _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
          >
            Reset
          </Button>
        )}
      </Flex>

      {/* ── Verifications Table (matching Patients.jsx) ── */}
      {filteredList.length > 0 ? (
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
                    Order / Interp ID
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
                    Submitted By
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
                    Impression Preview
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                    w="130px"
                    textAlign="center"
                  >
                    Actions
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredList.map((item) => {
                  const interpData = item.interpretation || {};
                  const impressionText =
                    interpData.impression || interpData.notes || "Report recorded.";

                  return (
                    <Tr
                      key={item.interpretation_id}
                      _hover={{ bg: "#f8f9fb" }}
                      transition="background 0.1s"
                      borderBottom="1px solid #f0f2f5"
                      cursor="pointer"
                      onClick={() => handleOpenReview(item)}
                    >
                      {/* Patient */}
                      <Td py="10px" pl="16px" borderLeft="none">
                        <HStack spacing="10px">
                          {getPatientAvatar(item)}
                          <Box>
                            <Text
                              fontSize="12.5px"
                              fontWeight="500"
                              color="#2c3e50"
                              lineHeight="1.3"
                            >
                              {item.patient_name || "Unknown Patient"}
                            </Text>
                            <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                              {item.umr_no ? `UMR ${item.umr_no}` : `Patient #${item.patient_id}`}
                              {item.patient_gender ? ` • ${item.patient_gender}` : ""}
                              {item.patient_age ? ` (${item.patient_age}y)` : ""}
                            </Text>
                          </Box>
                        </HStack>
                      </Td>

                      {/* Order / Interp ID */}
                      <Td py="10px">
                        <Text
                          fontSize="12px"
                          fontWeight="600"
                          color="#1a73e8"
                          fontFamily="mono"
                          lineHeight="1.3"
                        >
                          Order #{item.order_id}
                        </Text>
                        <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                          Interp #{item.interpretation_id}
                        </Text>
                      </Td>

                      {/* Modality & Test */}
                      <Td py="10px">
                        <HStack spacing="6px" align="center">
                          {getModalityBadge(item.master_modality)}
                          <Text
                            fontSize="12px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                            noOfLines={1}
                          >
                            {item.radiology_name || "Radiology Examination"}
                          </Text>
                        </HStack>
                      </Td>

                      {/* Submitted By */}
                      <Td py="10px">
                        <Text fontSize="12px" fontWeight="500" color="#2c3e50" lineHeight="1.3">
                          {item.created_by_name || "Radiologist Staff"}
                        </Text>
                        <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                          {formatDate(item.created_at)}
                        </Text>
                      </Td>

                      {/* Impression Preview */}
                      <Td py="10px" maxW="240px">
                        <Text fontSize="11.5px" color="#5f6b7a" noOfLines={2} lineHeight="1.4">
                          {impressionText}
                        </Text>
                      </Td>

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
                            leftIcon={<FaSignature fontSize="10px" />}
                            bg="#f0fdf4"
                            color="#15803d"
                            _hover={{ bg: "#dcfce7" }}
                            onClick={() => handleOpenReview(item)}
                          >
                            Review & Verify
                          </Button>

                          {item.study_instance_uid && (
                            <Button
                              size="xs"
                              h="26px"
                              w="26px"
                              minW="26px"
                              p="0"
                              variant="ghost"
                              color="#7f8c9b"
                              borderRadius="4px"
                              _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                              onClick={() =>
                                window.open(
                                  `http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${item.study_instance_uid}`,
                                  "_blank"
                                )
                              }
                              title="Open PACS Viewer"
                            >
                              <ExternalLinkIcon fontSize="11px" />
                            </Button>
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
        /* ── Empty State matching Patients.jsx ── */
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
              <Icon as={FaCheckDouble} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm || selectedModality
                ? "No pending verifications match your search"
                : "No reports pending verification"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm || selectedModality
                ? "Try clearing or adjusting your search filters"
                : "All submitted diagnostic interpretations have been verified and issued"}
            </Text>
            {(searchTerm || selectedModality) && (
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
                }}
              >
                Clear Filters
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── Review, Verification & Rejection Modal ── */}
      {selectedItem && (
        <Modal isOpen={isReviewOpen} onClose={onReviewClose} size="full">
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
                  {getPatientAvatar(selectedItem)}
                  <Box>
                    <HStack spacing="8px">
                      <Text fontSize="15px" fontWeight="600" color="#2c3e50">
                        Consultant Review & Report Sign-off
                      </Text>
                      {getModalityBadge(selectedItem.master_modality)}
                      <Text fontSize="12px" color="#7f8c9b">
                        Order #{selectedItem.order_id} • Interp #{selectedItem.interpretation_id}
                      </Text>
                    </HStack>
                    <Text fontSize="11.5px" color="#5f6b7a" mt="1px">
                      Patient: <strong>{selectedItem.patient_name}</strong>{" "}
                      {selectedItem.umr_no ? `(UMR: ${selectedItem.umr_no})` : ""}{" "}
                      • {selectedItem.patient_gender || "—"} • {selectedItem.patient_age ? `${selectedItem.patient_age}y` : ""}
                    </Text>
                  </Box>
                </HStack>

                <HStack spacing="8px">
                  {selectedItem.study_instance_uid && (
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
                          `http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${selectedItem.study_instance_uid}`,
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
              <SimpleGrid columns={{ base: 1, lg: 2 }} h="calc(95vh - 120px)">
                {/* Left Side: Embedded PACS DICOM Viewer */}
                <Box bg="#000" position="relative" borderRight="1px solid #e8ecf1" h="100%">
                  {selectedItem.study_instance_uid ? (
                    <iframe
                      src={`http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${selectedItem.study_instance_uid}`}
                      style={{
                        width: "100%",
                        height: "100%",
                        border: "none",
                      }}
                      title="Verification PACS Viewer"
                    />
                  ) : (
                    <Flex h="100%" direction="column" align="center" justify="center" color="#94a3b8">
                      <Icon as={FaXRay} fontSize="36px" mb="12px" color="#64748b" />
                      <Text fontSize="13px" color="#e2e8f0" fontWeight="600">
                        No Study UID Available for Viewport
                      </Text>
                    </Flex>
                  )}
                </Box>

                {/* Right Side: Written Interpretation Review & Sign-off */}
                <Box p="20px" bg="white" overflowY="auto" h="100%">
                  <VStack spacing="14px" align="stretch">
                    <Box pb="8px" borderBottom="1px solid #e8ecf1">
                      <Flex justify="space-between" align="center">
                        <Box>
                          <Text fontSize="13px" fontWeight="600" color="#2c3e50">
                            Radiologist's Report Review
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b">
                            Prepared by <b>{selectedItem.created_by_name || "Radiologist"}</b> on{" "}
                            {formatDate(selectedItem.created_at)}
                          </Text>
                        </Box>

                        <Flex
                          bg="#fffbeb"
                          borderRadius="4px"
                          px="6px"
                          py="2px"
                          align="center"
                          gap="4px"
                        >
                          <Box w="4px" h="4px" borderRadius="50%" bg="#d97706" />
                          <Text fontSize="11px" fontWeight="500" color="#b45309">
                            Awaiting Verification
                          </Text>
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Technique */}
                    <Box p="10px 14px" bg="#fafbfc" borderRadius="6px" border="1px solid #e8ecf1">
                      <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em" mb="2px">
                        Examination Technique / Protocol
                      </Text>
                      <Text fontSize="12px" color="#2c3e50">
                        {selectedItem.interpretation?.technique || "Standard diagnostic imaging protocol."}
                      </Text>
                    </Box>

                    {/* Radiological Findings */}
                    <Box p="12px 14px" bg="#fafbfc" borderRadius="6px" border="1px solid #e8ecf1">
                      <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em" mb="4px">
                        Radiological Findings
                      </Text>
                      <Text fontSize="12.5px" color="#2c3e50" whiteSpace="pre-wrap" lineHeight="1.5">
                        {selectedItem.interpretation?.findings ||
                          selectedItem.interpretation?.notes ||
                          "No findings provided."}
                      </Text>
                    </Box>

                    {/* Diagnostic Impression */}
                    <Box p="12px 14px" bg="#eff6ff" borderRadius="6px" border="1px solid #bfdbfe">
                      <Text fontSize="10px" fontWeight="600" color="#1d4ed8" textTransform="uppercase" letterSpacing="0.04em" mb="4px">
                        Diagnostic Impression (Conclusion)
                      </Text>
                      <Text fontSize="12.5px" fontWeight="600" color="#1e3a8a" whiteSpace="pre-wrap" lineHeight="1.5">
                        {selectedItem.interpretation?.impression || "No conclusion provided."}
                      </Text>
                    </Box>

                    {/* Recommendations */}
                    <Box p="10px 14px" bg="#fafbfc" borderRadius="6px" border="1px solid #e8ecf1">
                      <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em" mb="2px">
                        Recommendations / Advice
                      </Text>
                      <Text fontSize="12px" color="#2c3e50">
                        {selectedItem.interpretation?.recommendations || "Clinical correlation advised."}
                      </Text>
                    </Box>

                    <Divider my="4px" borderColor="#e8ecf1" />

                    {/* Consultant Electronic Signature & Approval */}
                    <Box p="14px" bg="#f0fdf4" borderRadius="8px" border="1px solid #bbf7d0">
                      <Text fontSize="12.5px" fontWeight="600" color="#166534" mb="8px">
                        Consultant Doctor Authentication (emp_sign)
                      </Text>

                      <FormControl mb="10px">
                        <FormLabel fontSize="11px" fontWeight="600" color="#15803d" mb="2px">
                          Electronic Signature / Doctor Name
                        </FormLabel>
                        <Input
                          size="sm"
                          fontSize="12px"
                          borderRadius="6px"
                          bg="white"
                          borderColor="#bbf7d0"
                          _focus={{ borderColor: "#16a34a", boxShadow: "0 0 0 1px #16a34a" }}
                          value={empSign}
                          onChange={(e) => setEmpSign(e.target.value)}
                          placeholder="Dr. Consultant Radiologist"
                        />
                      </FormControl>

                      <FormControl>
                        <FormLabel fontSize="11px" fontWeight="600" color="#15803d" mb="2px">
                          Verification Remarks (Optional)
                        </FormLabel>
                        <Input
                          size="sm"
                          fontSize="12px"
                          borderRadius="6px"
                          bg="white"
                          borderColor="#bbf7d0"
                          _focus={{ borderColor: "#16a34a", boxShadow: "0 0 0 1px #16a34a" }}
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                          placeholder="e.g. Verified with clinical history..."
                        />
                      </FormControl>
                    </Box>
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
              <HStack spacing="10px">
                <Button
                  size="sm"
                  h="30px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  variant="outline"
                  borderColor="#fecaca"
                  color="#dc2626"
                  _hover={{ bg: "#fef2f2" }}
                  leftIcon={<FaTimesCircle fontSize="10px" />}
                  onClick={onRejectConfirmOpen}
                  isLoading={processing}
                >
                  Reject & Return for Revision
                </Button>
              </HStack>

              <HStack spacing="8px">
                <Button
                  size="sm"
                  h="30px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  variant="ghost"
                  color="#5f6b7a"
                  onClick={onReviewClose}
                >
                  Close
                </Button>

                <Button
                  size="sm"
                  h="30px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  bg="#16a34a"
                  color="white"
                  _hover={{ bg: "#15803d" }}
                  _active={{ bg: "#166534" }}
                  leftIcon={<FaCheckDouble fontSize="10px" />}
                  onClick={handleVerifyAndIssue}
                  isLoading={processing}
                >
                  Verify & Issue Report
                </Button>
              </HStack>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}

      {/* ── Confirm Rejection Reason Modal (matching Patients.jsx AlertDialog) ── */}
      <Modal isOpen={isRejectConfirmOpen} onClose={onRejectConfirmClose} size="md" isCentered>
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(2px)" />
        <ModalContent
          borderRadius="10px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #e8ecf1"
          overflow="hidden"
        >
          <ModalHeader fontSize="13px" fontWeight="600" color="#dc2626" pb="8px" borderBottom="1px solid #fecaca" bg="#fef2f2">
            Reject Interpretation & Return to Worklist
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="14px">
            <Text fontSize="12px" color="#5f6b7a" mb="12px" lineHeight="1.4">
              State the reason why this interpretation is rejected. The radiologist will see this note on the
              Interpretation Page to revise the report.
            </Text>

            <FormControl isRequired>
              <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                Rejection Reason
              </FormLabel>
              <Textarea
                placeholder="e.g. Findings incomplete on coronal slice #12. Please re-evaluate lung base opacity."
                fontSize="12.5px"
                borderRadius="6px"
                borderColor="#d0d5dd"
                _focus={{ borderColor: "#dc2626", boxShadow: "0 0 0 1px #dc2626" }}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                minH="90px"
              />
            </FormControl>
          </ModalBody>
          <ModalFooter bg="#fafbfc" borderTop="1px solid #e8ecf1" py="10px">
            <Button
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              variant="outline"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              mr="8px"
              onClick={onRejectConfirmClose}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              bg="#dc2626"
              color="white"
              _hover={{ bg: "#b91c1c" }}
              leftIcon={<FaTimes fontSize="10px" />}
              onClick={handleReject}
              isLoading={processing}
            >
              Confirm Rejection
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default VerifyInterpretation;
