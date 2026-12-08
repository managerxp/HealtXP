import React, { useState, useEffect, useRef } from "react";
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
  VStack,
  Grid,
  GridItem,
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  IconButton,
  Icon,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Badge,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaLayerGroup,
  FaFileAlt,
  FaHospital,
  FaInfoCircle,
} from "react-icons/fa";
import { itemSpecsTemplateAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

// Example suggestions for quick naming reference
const PRESET_SUGGESTIONS = [
  "Biomedical Monitor Specs",
  "Laboratory Analyzer Specs",
  "Ventilator Technical Specs",
  "Ultrasound Machine Specs",
  "Infusion Pump Specifications",
  "Defibrillator Technical Specs",
];

const INITIAL_FORM = {
  template_name: "",
};

const ItemSpecsTemplatePage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // Data states
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Search & Pagination states
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    pages: 1,
  });

  // Modals
  const viewModal = useDisclosure();
  const formModal = useDisclosure();
  const deleteDialog = useDisclosure();
  const cancelDeleteRef = useRef();

  // Selected item states
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [isEditing, setIsEditing] = useState(false);

  // Fetch templates from backend
  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const params = {
        hospital_id,
        page,
        limit: pageSize,
        search: searchTerm.trim() || undefined,
        sortBy: "created_at",
        sortOrder: "DESC",
      };

      const res = await itemSpecsTemplateAPI.getAllTemplates(params);

      if (res.data?.success) {
        setTemplates(res.data.data || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        } else {
          setPagination({
            total: (res.data.data || []).length,
            page,
            limit: pageSize,
            pages: Math.ceil((res.data.data || []).length / pageSize) || 1,
          });
        }
      } else if (Array.isArray(res.data?.data)) {
        setTemplates(res.data.data);
        setPagination({
          total: res.data.data.length,
          page,
          limit: pageSize,
          pages: Math.ceil(res.data.data.length / pageSize) || 1,
        });
      } else if (Array.isArray(res.data)) {
        setTemplates(res.data);
        setPagination({
          total: res.data.length,
          page,
          limit: pageSize,
          pages: Math.ceil(res.data.length / pageSize) || 1,
        });
      }
    } catch (error) {
      console.error("Error fetching specification templates:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message ||
          "Failed to fetch specification templates",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, [hospital_id, page, pageSize]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      setPage(1);
      fetchTemplates();
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Helpers
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getTemplateAvatar = (tpl) => {
    const colors = [
      "#111111",
      "#166534",
      "#4A3FD1",
      "#ea580c",
      "#dc2626",
      "#0284c7",
    ];
    const idVal = tpl?.id || tpl?.template_name?.length || 0;
    const color = colors[idVal % colors.length];

    return (
      <Avatar
        size="sm"
        name={tpl?.template_name || "Template"}
        bg={color}
        color="white"
        fontWeight="600"
        fontSize="11px"
        icon={<FaLayerGroup fontSize="12px" />}
      />
    );
  };

  // Validation
  const validateForm = () => {
    const errors = {};

    if (!formData.template_name.trim()) {
      errors.template_name = "Template name is required";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Form Handlers
  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedTemplate(null);
    setFormData(INITIAL_FORM);
    setFormErrors({});
    formModal.onOpen();
  };

  const handleOpenEdit = (tpl) => {
    setIsEditing(true);
    setSelectedTemplate(tpl);
    setFormData({
      template_name: tpl.template_name || "",
    });
    setFormErrors({});
    if (viewModal.isOpen) viewModal.onClose();
    formModal.onOpen();
  };

  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSaveTemplate = async () => {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid template name.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        template_name: formData.template_name.trim(),
      };

      if (isEditing && selectedTemplate?.id) {
        await itemSpecsTemplateAPI.updateTemplate(selectedTemplate.id, payload);
        toast({
          title: "Template Updated",
          description: "Specification template updated successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        await itemSpecsTemplateAPI.createTemplate({
          hospital_id,
          ...payload,
        });
        toast({
          title: "Template Created",
          description: "New specification template created successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      formModal.onClose();
      fetchTemplates();
    } catch (error) {
      console.error("Error saving specification template:", error);
      toast({
        title: "Save Failed",
        description:
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Could not save specification template",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // View Handler
  const handleViewTemplate = (tpl) => {
    setSelectedTemplate(tpl);
    viewModal.onOpen();
  };

  // Delete Handlers
  const handleConfirmDelete = (tpl) => {
    setDeleteTarget(tpl);
    deleteDialog.onOpen();
  };

  const handleDeleteTemplate = async () => {
    if (!deleteTarget?.id) return;

    try {
      await itemSpecsTemplateAPI.deleteTemplate(deleteTarget.id);
      toast({
        title: "Template Removed",
        description: `Specification template "${deleteTarget.template_name}" deleted successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      deleteDialog.onClose();
      setDeleteTarget(null);
      fetchTemplates();
    } catch (error) {
      console.error("Error deleting template:", error);
      toast({
        title: "Delete Failed",
        description:
          error.response?.data?.message ||
          "Could not delete specification template. It may be linked to active template fields or item variant values.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  // Input styles matching Patients.jsx & VendorMasterPage.jsx
  const inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #EFEFEF",
    borderRadius: "6px",
    fontSize: "12.5px",
    color: "#161616",
    h: "34px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#111111",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  return (
    <Box>
      {/* ── Page Header (Identical pattern to Patients.jsx) ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#161616"
              lineHeight="1.2"
            >
              Specification Templates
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
                {pagination.total}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Standardized technical specification templates for equipment
            categories and item models
          </Text>
        </Box>

        <Button
          bg="#111111"
          color="white"
          size="sm"
          h="32px"
          px="14px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          leftIcon={<FaPlus fontSize="10px" />}
          _hover={{ bg: "#262629" }}
          _active={{ bg: "#111111" }}
          transition="background 0.1s"
          onClick={handleOpenAdd}
        >
          New Template
        </Button>
      </Flex>

      {/* ── Search Bar ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
        wrap="wrap"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search templates by template name…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="240px"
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
            onClick={() => setSearchTerm("")}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            ×
          </Box>
        )}

        <Box
          w="1px"
          h="20px"
          bg="#EFEFEF"
          flexShrink={0}
          display={{ base: "none", md: "block" }}
        />

        <Text
          fontSize="11px"
          color="#969696"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {templates.length} of {pagination.total} templates
        </Text>
      </Flex>

      {/* ── Templates Table / States ── */}
      {loading ? (
        <Flex justify="center" align="center" h="400px">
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
              Loading specification templates…
            </Text>
          </VStack>
        </Flex>
      ) : templates.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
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
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Template Name
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="200px"
                >
                  Facility / Hospital
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="140px"
                >
                  Created Date
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="140px"
                >
                  Last Updated
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="110px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {templates.map((tpl) => {
                return (
                  <Tr
                    key={tpl.id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewTemplate(tpl)}
                  >
                    {/* Template Name */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getTemplateAvatar(tpl)}
                        <Box minW="0">
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#161616"
                            lineHeight="1.3"
                            noOfLines={1}
                          >
                            {tpl.template_name}
                          </Text>
                          <Text
                            fontSize="11px"
                            color="#969696"
                            lineHeight="1.3"
                            fontFamily="mono"
                          >
                            Template ID #{tpl.id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Facility */}
                    <Td py="10px">
                      <Text
                        fontSize="12px"
                        color="#161616"
                        lineHeight="1.3"
                        noOfLines={1}
                      >
                        {tpl.hospital_name || `Hospital #${tpl.hospital_id}`}
                      </Text>
                      {tpl.hospital_code && (
                        <Text fontSize="10.5px" color="#969696" fontFamily="mono">
                          {tpl.hospital_code}
                        </Text>
                      )}
                    </Td>

                    {/* Created Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(tpl.created_at)}
                      </Text>
                    </Td>

                    {/* Last Updated */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(tpl.updated_at || tpl.created_at)}
                      </Text>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View Details" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#F0EEFE", color: "#111111" }}
                            onClick={() => handleViewTemplate(tpl)}
                            aria-label="View Details"
                          />
                        </Tooltip>

                        <Tooltip label="Edit Template" hasArrow placement="top">
                          <IconButton
                            icon={<FaEdit fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef3c7", color: "#d97706" }}
                            onClick={() => handleOpenEdit(tpl)}
                            aria-label="Edit Template"
                          />
                        </Tooltip>

                        <Tooltip label="Delete" hasArrow placement="top">
                          <IconButton
                            icon={<FaTrash fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleConfirmDelete(tpl)}
                            aria-label="Delete Template"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>

          {/* Pagination Bar */}
          <Flex
            px="16px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            bg="#fafbfc"
            justify="space-between"
            align="center"
            wrap="wrap"
            gap="8px"
          >
            <HStack spacing="8px">
              <Text fontSize="11.5px" color="#969696">
                Page {pagination.page} of {pagination.pages || 1}
              </Text>
              <Text fontSize="11px" color="#cbd5e1">
                •
              </Text>
              <Text fontSize="11.5px" color="#969696">
                Showing {templates.length} templates
              </Text>
            </HStack>

            <HStack spacing="6px">
              <Button
                size="xs"
                h="26px"
                px="10px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                borderRadius="5px"
                fontSize="11.5px"
                isDisabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                _hover={{ bg: "#f1f5f9" }}
              >
                Previous
              </Button>

              <Flex align="center" gap="4px" px="4px">
                {Array.from(
                  { length: Math.min(5, pagination.pages || 1) },
                  (_, i) => {
                    let pNum = i + 1;
                    if (pagination.pages > 5 && page > 3) {
                      pNum = page - 2 + i;
                      if (pNum > pagination.pages)
                        pNum = pagination.pages - (4 - i);
                    }
                    if (pNum <= 0 || pNum > pagination.pages) return null;

                    return (
                      <Button
                        key={pNum}
                        size="xs"
                        w="26px"
                        h="26px"
                        p={0}
                        borderRadius="5px"
                        fontSize="11.5px"
                        variant={page === pNum ? "solid" : "ghost"}
                        bg={page === pNum ? "#111111" : "transparent"}
                        color={page === pNum ? "white" : "#5f6b7a"}
                        _hover={{ bg: page === pNum ? "#262629" : "#f1f5f9" }}
                        onClick={() => setPage(pNum)}
                      >
                        {pNum}
                      </Button>
                    );
                  }
                )}
              </Flex>

              <Button
                size="xs"
                h="26px"
                px="10px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                borderRadius="5px"
                fontSize="11.5px"
                isDisabled={page >= (pagination.pages || 1)}
                onClick={() =>
                  setPage((p) => Math.min(pagination.pages || 1, p + 1))
                }
                _hover={{ bg: "#f1f5f9" }}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        /* ── Empty State ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #EFEFEF"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaLayerGroup} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm
                ? "No specification templates match your search"
                : "No specification templates created yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search terms"
                : "Add your first specification template to standardize equipment requirements"}
            </Text>
            {!searchTerm && (
              <Button
                bg="#111111"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#262629" }}
                mt="8px"
                onClick={handleOpenAdd}
              >
                New Template
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ──────────────────────────────────────────────────────────
          1. VIEW TEMPLATE MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        onClose={viewModal.onClose}
        isOpen={viewModal.isOpen}
        isCentered
        size="lg"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="640px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 80px)"
          my="auto"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="14px"
            flexShrink={0}
          >
            {selectedTemplate && getTemplateAvatar(selectedTemplate)}

            <Box flex="1" minW="0">
              <Text
                fontSize="18px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
                noOfLines={1}
              >
                {selectedTemplate?.template_name || "Template Details"}
              </Text>
              <Text fontSize="12px" color="#969696" lineHeight="1.3" mt="2px">
                Template ID #{selectedTemplate?.id} • Facility:{" "}
                {selectedTemplate?.hospital_name || `#${selectedTemplate?.hospital_id}`}
              </Text>
            </Box>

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

          {/* Body */}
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
            {selectedTemplate && (
              <VStack spacing="20px" align="stretch">
                {/* Summary bar */}
                <Flex
                  gap="24px"
                  px="16px"
                  py="12px"
                  bg="#F1F1F1"
                  borderRadius="8px"
                  border="1px solid #EFEFEF"
                  align="center"
                  wrap="wrap"
                >
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Template ID
                    </Text>
                    <Text
                      fontSize="13px"
                      color="#161616"
                      fontWeight="600"
                      fontFamily="mono"
                    >
                      #{selectedTemplate.id}
                    </Text>
                  </Flex>

                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Facility
                    </Text>
                    <Text fontSize="13px" color="#161616" fontWeight="500">
                      {selectedTemplate.hospital_name || `#${selectedTemplate.hospital_id}`}
                    </Text>
                  </Flex>

                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Created
                    </Text>
                    <Text fontSize="13px" color="#161616" fontWeight="400">
                      {formatDate(selectedTemplate.created_at)}
                    </Text>
                  </Flex>
                </Flex>

                {/* Details Breakdown */}
                <VStack spacing="18px" align="stretch">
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
                      Template Information
                    </Text>
                    <VStack align="stretch" spacing="0">
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#969696">
                          Template Name
                        </Text>
                        <Text fontSize="13px" color="#161616" fontWeight="500">
                          {selectedTemplate.template_name}
                        </Text>
                      </Flex>
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#969696">
                          System Identifier
                        </Text>
                        <Text fontSize="13px" color="#161616" fontFamily="mono">
                          ID #{selectedTemplate.id}
                        </Text>
                      </Flex>
                    </VStack>
                  </Box>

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
                      Facility & Audit Info
                    </Text>
                    <VStack align="stretch" spacing="0">
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#969696">
                          Hospital
                        </Text>
                        <Text fontSize="13px" color="#161616">
                          {selectedTemplate.hospital_name ||
                            `Hospital ID #${selectedTemplate.hospital_id}`}
                        </Text>
                      </Flex>
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#969696">
                          Registration Date
                        </Text>
                        <Text fontSize="13px" color="#161616">
                          {formatDate(selectedTemplate.created_at)}
                        </Text>
                      </Flex>
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#969696">
                          Last Modified
                        </Text>
                        <Text fontSize="13px" color="#161616">
                          {formatDate(
                            selectedTemplate.updated_at ||
                              selectedTemplate.created_at
                          )}
                        </Text>
                      </Flex>
                    </VStack>
                  </Box>

                  <Box
                    p="12px"
                    bg="#fafbfc"
                    border="1px solid #EFEFEF"
                    borderRadius="8px"
                  >
                    <Flex align="start" gap="10px">
                      <Icon as={FaInfoCircle} color="#111111" mt="2px" />
                      <Box>
                        <Text
                          fontSize="12px"
                          fontWeight="600"
                          color="#161616"
                          mb="2px"
                        >
                          Specification Fields Association
                        </Text>
                        <Text fontSize="11.5px" color="#969696" lineHeight="1.4">
                          Specification parameters can be mapped to this
                          template to define standard properties for specific
                          equipment types and item variants.
                        </Text>
                      </Box>
                    </Flex>
                  </Box>
                </VStack>
              </VStack>
            )}
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="10px"
            flexShrink={0}
          >
            <Button
              variant="outline"
              onClick={viewModal.onClose}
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
              onClick={() => handleOpenEdit(selectedTemplate)}
            >
              Edit Template
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          2. ADD / EDIT TEMPLATE MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={formModal.isOpen}
        onClose={formModal.onClose}
        isCentered
        size="md"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="560px"
          w="calc(100% - 48px)"
          my="auto"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="14px"
            flexShrink={0}
          >
            <Avatar
              size="sm"
              bg="#111111"
              color="white"
              icon={<FaLayerGroup fontSize="13px" />}
            />
            <Box flex="1" minW="0">
              <Text
                fontSize="16px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
              >
                {isEditing
                  ? "Edit Specification Template"
                  : "New Specification Template"}
              </Text>
              <Text fontSize="11.5px" color="#969696" lineHeight="1.3" mt="2px">
                {isEditing
                  ? `Updating template name for ${selectedTemplate?.template_name}`
                  : "Define a standardized specification template name for items and equipment"}
              </Text>
            </Box>

            <Badge
              bg={isEditing ? "#fef3c7" : "#F0EEFE"}
              color={isEditing ? "#d97706" : "#111111"}
              borderRadius="4px"
              px="8px"
              py="3px"
              fontSize="10px"
              fontWeight="600"
              textTransform="uppercase"
            >
              {isEditing ? "Editing" : "New"}
            </Badge>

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

          {/* Form Body */}
          <Box px="24px" py="20px">
            <VStack spacing="18px" align="stretch">
              <FormControl isRequired isInvalid={!!formErrors.template_name}>
                <FormLabel
                  fontSize="11.5px"
                  fontWeight="500"
                  color="#969696"
                  mb="4px"
                >
                  Template Name
                </FormLabel>
                <Input
                  placeholder="e.g. Ventilator Technical Specs, ECG Machine Specs"
                  value={formData.template_name}
                  onChange={(e) =>
                    handleFormChange("template_name", e.target.value)
                  }
                  maxLength={100}
                  sx={inputStyles}
                />
                {formErrors.template_name ? (
                  <FormErrorMessage fontSize="11px">
                    {formErrors.template_name}
                  </FormErrorMessage>
                ) : (
                  <Text fontSize="11px" color="#94a3b8" mt="3px">
                    Template name must be unique within your hospital
                  </Text>
                )}
              </FormControl>

              {/* Suggestions Chips for quick inspiration */}
              {!isEditing && (
                <Box>
                  <Text fontSize="10.5px" color="#969696" mb="6px">
                    Quick suggestions:
                  </Text>
                  <Wrap spacing="6px">
                    {PRESET_SUGGESTIONS.map((preset) => (
                      <WrapItem key={preset}>
                        <Button
                          size="xs"
                          h="22px"
                          px="8px"
                          borderRadius="4px"
                          fontSize="10.5px"
                          fontWeight="500"
                          variant="outline"
                          borderColor={
                            formData.template_name === preset
                              ? "#111111"
                              : "#E5E5E5"
                          }
                          bg={
                            formData.template_name === preset
                              ? "#F0EEFE"
                              : "#F1F1F1"
                          }
                          color={
                            formData.template_name === preset
                              ? "#111111"
                              : "#475569"
                          }
                          onClick={() =>
                            handleFormChange("template_name", preset)
                          }
                          _hover={{ bg: "#f1f5f9" }}
                        >
                          {preset}
                        </Button>
                      </WrapItem>
                    ))}
                  </Wrap>
                </Box>
              )}
            </VStack>
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="10px"
            flexShrink={0}
          >
            <Button
              variant="outline"
              onClick={formModal.onClose}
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
              bg="#111111"
              color="white"
              size="sm"
              h="32px"
              px="18px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              isLoading={isSubmitting}
              loadingText="Saving…"
              onClick={handleSaveTemplate}
            >
              {isEditing ? "Save Changes" : "Create Template"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          3. DELETE ALERT DIALOG
      ────────────────────────────────────────────────────────── */}
      <AlertDialog
        isOpen={deleteDialog.isOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={deleteDialog.onClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #EFEFEF"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#161616"
              pb="8px"
            >
              Delete Specification Template
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete template{" "}
              <Text as="span" fontWeight="600" color="#161616">
                "{deleteTarget?.template_name}"
              </Text>
              ? This action cannot be undone and will permanently remove this
              specification template.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={deleteDialog.onClose}
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              <Button
                bg="#dc2626"
                color="white"
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#b91c1c" }}
                onClick={handleDeleteTemplate}
                ml="8px"
              >
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default ItemSpecsTemplatePage;
