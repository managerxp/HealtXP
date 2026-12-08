import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Box,
  Heading,
  Button,
  ButtonGroup,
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
  Select,
  Badge,
  Checkbox,
  Tag,
  Spinner,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaLayerGroup,
  FaSlidersH,
  FaFilter,
  FaCheck,
  FaListUl,
  FaExclamationCircle,
  FaTable,
  FaExpandAlt,
  FaCompressAlt,
} from "react-icons/fa";
import {
  itemSpecsTemplateFieldsAPI,
  itemSpecsTemplateAPI,
  itemSpecsParameterAPI,
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const ItemSpecsTemplateFieldsPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // Data states
  const [templateFields, setTemplateFields] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [allParameters, setAllParameters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter, View & Pagination states
  const [selectedTemplateId, setSelectedTemplateId] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("accordion"); // "accordion" | "table"
  const [expandedIndices, setExpandedIndices] = useState([0]);
  const [tablePage, setTablePage] = useState(1);
  const tablePageSize = 10;

  // Modals
  const addModal = useDisclosure();
  const editModal = useDisclosure();
  const viewModal = useDisclosure();
  const deleteDialog = useDisclosure();
  const cancelDeleteRef = useRef();

  // Selected item states
  const [selectedField, setSelectedField] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Multiple add modal form state
  const [modalTargetTemplateId, setModalTargetTemplateId] = useState("");
  const [selectedParameterIds, setSelectedParameterIds] = useState([]);
  const [paramSearchInModal, setParamSearchInModal] = useState("");

  // Edit single field state
  const [editFormData, setEditFormData] = useState({
    template_id: "",
    parameter_id: "",
  });
  const [editFormErrors, setEditFormErrors] = useState({});

  // 1. Load Templates and Parameters metadata for dropdowns and multi-select
  const loadMetadata = async () => {
    try {
      const [tplRes, paramRes] = await Promise.all([
        itemSpecsTemplateAPI.getAllTemplates({ hospital_id, limit: 1000 }),
        itemSpecsParameterAPI.getAllParameters({ hospital_id, limit: 1000 }),
      ]);

      const tplList = tplRes.data?.data || (Array.isArray(tplRes.data) ? tplRes.data : []);
      const paramList = paramRes.data?.data || (Array.isArray(paramRes.data) ? paramRes.data : []);

      setTemplates(tplList);
      setAllParameters(paramList);
    } catch (err) {
      console.error("Error loading templates or parameters:", err);
      toast({
        title: "Warning",
        description: "Failed to load templates or parameters list",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  useEffect(() => {
    loadMetadata();
  }, [hospital_id]);

  // 2. Fetch template fields from backend
  const fetchTemplateFields = async () => {
    setLoading(true);
    try {
      const params = {
        hospital_id,
        limit: 1000,
        template_id: selectedTemplateId === "all" ? undefined : selectedTemplateId,
        search: searchTerm.trim() || undefined,
        sortBy: "created_at",
        sortOrder: "DESC",
      };

      const res = await itemSpecsTemplateFieldsAPI.getAllFields(params);

      if (res.data?.success) {
        setTemplateFields(res.data.data || []);
      } else if (Array.isArray(res.data?.data)) {
        setTemplateFields(res.data.data);
      } else if (Array.isArray(res.data)) {
        setTemplateFields(res.data);
      }
    } catch (error) {
      console.error("Error fetching template fields:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message || "Failed to fetch template fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplateFields();
  }, [hospital_id, selectedTemplateId]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchTemplateFields();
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

  const getActiveTemplateName = () => {
    if (selectedTemplateId === "all") return "All Templates";
    const found = templates.find((t) => String(t.id) === String(selectedTemplateId));
    return found ? found.template_name : "Selected Template";
  };

  // Find parameter IDs already mapped to the target template in modal
  const getMappedParamIdsForTemplate = (targetTplId) => {
    if (!targetTplId) return new Set();
    const mapped = new Set();
    templateFields.forEach((tf) => {
      if (String(tf.template_id) === String(targetTplId)) {
        mapped.add(tf.parameter_id);
      }
    });
    return mapped;
  };

  // Open "Add Multiple Fields" Modal
  const handleOpenAddMultiple = (targetTplId) => {
    let defaultTplId = "";
    if (targetTplId !== undefined && targetTplId !== null && targetTplId !== "") {
      defaultTplId = String(targetTplId);
    } else if (selectedTemplateId !== "all") {
      defaultTplId = String(selectedTemplateId);
    } else if (templates.length > 0) {
      defaultTplId = String(templates[0].id);
    }

    setModalTargetTemplateId(defaultTplId);
    setSelectedParameterIds([]);
    setParamSearchInModal("");
    addModal.onOpen();
  };

  // Toggle selection for individual parameter
  const handleToggleParamSelection = (paramId) => {
    setSelectedParameterIds((prev) =>
      prev.includes(paramId)
        ? prev.filter((id) => id !== paramId)
        : [...prev, paramId]
    );
  };

  // Select all unmapped visible parameters in modal
  const handleSelectAllVisible = (visibleUnmappedIds) => {
    if (selectedParameterIds.length === visibleUnmappedIds.length) {
      setSelectedParameterIds([]);
    } else {
      setSelectedParameterIds(visibleUnmappedIds);
    }
  };

  // Submit adding multiple fields to selected template
  const handleSaveMultipleFields = async () => {
    if (!modalTargetTemplateId) {
      toast({
        title: "Template Required",
        description: "Please select a target template.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (selectedParameterIds.length === 0) {
      toast({
        title: "No Parameters Selected",
        description: "Please select at least one specification parameter to add.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    let successCount = 0;
    let failCount = 0;

    try {
      const results = await Promise.allSettled(
        selectedParameterIds.map((paramId) =>
          itemSpecsTemplateFieldsAPI.createField({
            hospital_id,
            template_id: parseInt(modalTargetTemplateId),
            parameter_id: parseInt(paramId),
          })
        )
      );

      results.forEach((res) => {
        if (res.status === "fulfilled" && res.value?.data?.success) {
          successCount++;
        } else {
          failCount++;
        }
      });

      if (successCount > 0) {
        toast({
          title: "Parameters Added",
          description: `Successfully added ${successCount} parameter(s) to template.${
            failCount > 0 ? ` (${failCount} were already added or skipped)` : ""
          }`,
          status: "success",
          duration: 3500,
          isClosable: true,
        });
      } else {
        toast({
          title: "No Parameters Added",
          description: "Selected parameter(s) are already mapped or could not be added.",
          status: "warning",
          duration: 3500,
          isClosable: true,
        });
      }

      addModal.onClose();
      fetchTemplateFields();
    } catch (err) {
      console.error("Error creating template fields:", err);
      toast({
        title: "Error",
        description: "Failed to add parameters to template.",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Edit single field
  const handleOpenEdit = (field) => {
    setSelectedField(field);
    setEditFormData({
      template_id: String(field.template_id),
      parameter_id: String(field.parameter_id),
    });
    setEditFormErrors({});
    if (viewModal.isOpen) viewModal.onClose();
    editModal.onOpen();
  };

  const handleSaveEdit = async () => {
    const errors = {};
    if (!editFormData.template_id) errors.template_id = "Template is required";
    if (!editFormData.parameter_id) errors.parameter_id = "Parameter is required";
    if (Object.keys(errors).length > 0) {
      setEditFormErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      await itemSpecsTemplateFieldsAPI.updateField(selectedField.id, {
        template_id: parseInt(editFormData.template_id),
        parameter_id: parseInt(editFormData.parameter_id),
      });

      toast({
        title: "Field Updated",
        description: "Template field updated successfully.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      editModal.onClose();
      fetchTemplateFields();
    } catch (err) {
      console.error("Error updating field:", err);
      toast({
        title: "Update Failed",
        description:
          err.response?.data?.message || "Failed to update template field.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // View field
  const handleViewField = (field) => {
    setSelectedField(field);
    viewModal.onOpen();
  };

  // Delete field
  const handleConfirmDelete = (field) => {
    setDeleteTarget(field);
    deleteDialog.onOpen();
  };

  const handleDeleteField = async () => {
    if (!deleteTarget?.id) return;

    try {
      await itemSpecsTemplateFieldsAPI.deleteField(deleteTarget.id);
      toast({
        title: "Field Removed",
        description: `Parameter "${deleteTarget.parameter_name}" was removed from template "${deleteTarget.template_name}".`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      deleteDialog.onClose();
      setDeleteTarget(null);
      fetchTemplateFields();
    } catch (err) {
      console.error("Error deleting field:", err);
      toast({
        title: "Delete Failed",
        description:
          err.response?.data?.message ||
          "Cannot remove parameter because it is referenced by item variant values.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  // Computed modal parameters list with search & mapping check
  const mappedInModal = getMappedParamIdsForTemplate(modalTargetTemplateId);
  const filteredModalParameters = allParameters.filter((p) => {
    if (!paramSearchInModal.trim()) return true;
    const q = paramSearchInModal.toLowerCase();
    return (
      p.parameter_name?.toLowerCase().includes(q) ||
      p.parameter_unit?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q)
    );
  });

  const visibleUnmappedIds = filteredModalParameters
    .filter((p) => !mappedInModal.has(p.id))
    .map((p) => p.id);

  // Group template fields by template_id
  const templateFieldsMap = useMemo(() => {
    const map = {};
    (templateFields || []).forEach((field) => {
      const tid = String(field.template_id);
      if (!map[tid]) {
        map[tid] = [];
      }
      map[tid].push(field);
    });
    return map;
  }, [templateFields]);

  // Count templates that have at least one mapped parameter
  const templatesWithFieldsCount = useMemo(() => {
    return templates.filter((t) => (templateFieldsMap[String(t.id)] || []).length > 0).length;
  }, [templates, templateFieldsMap]);

  // Filter templates list to display based on selectedTemplateId & search
  const displayedTemplates = useMemo(() => {
    let list = templates;
    if (selectedTemplateId !== "all") {
      list = list.filter((t) => String(t.id) === String(selectedTemplateId));
    }

    // Include any template that exists in templateFields but missing from templates list
    const knownIds = new Set(list.map((t) => String(t.id)));
    const extra = [];
    (templateFields || []).forEach((tf) => {
      const tid = String(tf.template_id);
      if (
        !knownIds.has(tid) &&
        (selectedTemplateId === "all" || String(selectedTemplateId) === tid)
      ) {
        knownIds.add(tid);
        extra.push({
          id: tf.template_id,
          template_name: tf.template_name || `Template #${tf.template_id}`,
        });
      }
    });

    const combined = [...list, ...extra];

    if (!searchTerm.trim()) return combined;

    const q = searchTerm.toLowerCase().trim();
    return combined.filter((tpl) => {
      // Template name matches?
      if (tpl.template_name?.toLowerCase().includes(q)) return true;
      // Or any parameter mapped to this template matches?
      const fields = templateFieldsMap[String(tpl.id)] || [];
      return fields.some(
        (f) =>
          f.parameter_name?.toLowerCase().includes(q) ||
          f.parameter_unit?.toLowerCase().includes(q) ||
          f.parameter_description?.toLowerCase().includes(q)
      );
    });
  }, [templates, selectedTemplateId, searchTerm, templateFields, templateFieldsMap]);

  // When searching, auto-expand all matching templates; otherwise keep first expanded
  useEffect(() => {
    if (searchTerm.trim() && displayedTemplates.length > 0) {
      setExpandedIndices(displayedTemplates.map((_, i) => i));
    } else if (displayedTemplates.length > 0) {
      setExpandedIndices((prev) => (prev.length === 0 ? [0] : prev));
    }
  }, [searchTerm, displayedTemplates]);

  const handleExpandAll = () => {
    setExpandedIndices(displayedTemplates.map((_, i) => i));
  };

  const handleCollapseAll = () => {
    setExpandedIndices([]);
  };

  // Helper to filter fields inside a template accordion panel when searching
  const getFieldsForTemplate = (tpl) => {
    const fields = templateFieldsMap[String(tpl.id)] || [];
    if (!searchTerm.trim()) return fields;
    const q = searchTerm.toLowerCase().trim();
    const nameMatches = tpl.template_name?.toLowerCase().includes(q);
    if (nameMatches) return fields;
    return fields.filter(
      (f) =>
        f.parameter_name?.toLowerCase().includes(q) ||
        f.parameter_unit?.toLowerCase().includes(q) ||
        f.parameter_description?.toLowerCase().includes(q)
    );
  };

  // Flat table view fallback filtered fields & client pagination
  const filteredTableFields = useMemo(() => {
    let list = templateFields;
    if (selectedTemplateId !== "all") {
      list = list.filter((tf) => String(tf.template_id) === String(selectedTemplateId));
    }
    if (!searchTerm.trim()) return list;
    const q = searchTerm.toLowerCase().trim();
    return list.filter(
      (tf) =>
        tf.template_name?.toLowerCase().includes(q) ||
        tf.parameter_name?.toLowerCase().includes(q) ||
        tf.parameter_unit?.toLowerCase().includes(q) ||
        tf.parameter_description?.toLowerCase().includes(q)
    );
  }, [templateFields, selectedTemplateId, searchTerm]);

  const totalTablePages = Math.ceil(filteredTableFields.length / tablePageSize) || 1;
  const currentTableFields = filteredTableFields.slice(
    (tablePage - 1) * tablePageSize,
    tablePage * tablePageSize
  );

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
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="16px"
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
              Template Fields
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
                {templateFields.length} Mappings
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Configure, group, and map specification parameters to item templates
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
          onClick={() => handleOpenAddMultiple()}
          isDisabled={templates.length === 0}
        >
          Add Fields to Template
        </Button>
      </Flex>

      {/* ── Metric Summary Cards ── */}
      <Grid
        templateColumns={{
          base: "repeat(2, 1fr)",
          md: "repeat(4, 1fr)",
        }}
        gap="12px"
        mb="16px"
      >
        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#F0EEFE"
              color="#111111"
              icon={<FaLayerGroup fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#969696" fontWeight="500">
                Total Templates
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {templates.length}
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#f0fdf4"
              color="#16a34a"
              icon={<FaCheck fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#969696" fontWeight="500">
                Templates Configured
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {templatesWithFieldsCount}
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#fef3c7"
              color="#d97706"
              icon={<FaExclamationCircle fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#969696" fontWeight="500">
                Unmapped Templates
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {Math.max(0, templates.length - templatesWithFieldsCount)}
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#f3e8ff"
              color="#9333ea"
              icon={<FaSlidersH fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#969696" fontWeight="500">
                Mapped Parameters
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {templateFields.length}
              </Text>
            </Box>
          </Flex>
        </GridItem>
      </Grid>

      {/* ── Toolbar: Filter, Search & View Controls ── */}
      <Flex
        mb="16px"
        gap="10px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
        wrap="wrap"
        justify="space-between"
      >
        <HStack spacing="12px" wrap="wrap" flex="1" minW="280px">
          {/* Template Selector dropdown */}
          <Flex align="center" gap="8px" minW="220px">
            <Icon as={FaFilter} fontSize="11px" color="#969696" />
            <Text fontSize="11.5px" fontWeight="600" color="#5f6b7a" whiteSpace="nowrap">
              Template:
            </Text>
            <Select
              size="xs"
              h="28px"
              value={selectedTemplateId}
              onChange={(e) => {
                setSelectedTemplateId(e.target.value);
                setTablePage(1);
              }}
              borderRadius="6px"
              borderColor="#EFEFEF"
              fontSize="12px"
              color="#161616"
              fontWeight="500"
              _focus={{ borderColor: "#111111" }}
              bg="#fafbfc"
              maxW="220px"
            >
              <option value="all">All Templates ({templates.length})</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.template_name}
                </option>
              ))}
            </Select>
          </Flex>

          <Box w="1px" h="20px" bg="#EFEFEF" display={{ base: "none", md: "block" }} />

          {/* Search input */}
          <Flex align="center" gap="8px" flex="1" minW="200px">
            <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
              ⌕
            </Text>
            <Input
              placeholder="Search by template name, parameter name, or unit…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              variant="unstyled"
              fontSize="12.5px"
              color="#161616"
              _placeholder={{ color: "#b0b8c4" }}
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
          </Flex>
        </HStack>

        <HStack spacing="10px">
          {/* Accordion Expand / Collapse all buttons */}
          {viewMode === "accordion" && displayedTemplates.length > 0 && (
            <HStack spacing="4px">
              <Tooltip label="Expand All Templates" hasArrow placement="top">
                <Button
                  size="xs"
                  h="26px"
                  px="8px"
                  variant="outline"
                  borderColor="#EFEFEF"
                  color="#5f6b7a"
                  fontSize="11px"
                  leftIcon={<FaExpandAlt fontSize="9px" />}
                  onClick={handleExpandAll}
                  _hover={{ bg: "#F1F1F1", borderColor: "#d0d5dd" }}
                >
                  Expand All
                </Button>
              </Tooltip>
              <Tooltip label="Collapse All Templates" hasArrow placement="top">
                <Button
                  size="xs"
                  h="26px"
                  px="8px"
                  variant="outline"
                  borderColor="#EFEFEF"
                  color="#5f6b7a"
                  fontSize="11px"
                  leftIcon={<FaCompressAlt fontSize="9px" />}
                  onClick={handleCollapseAll}
                  _hover={{ bg: "#F1F1F1", borderColor: "#d0d5dd" }}
                >
                  Collapse All
                </Button>
              </Tooltip>
            </HStack>
          )}

          {/* View Mode Switcher */}
          <ButtonGroup
            size="xs"
            isAttached
            variant="outline"
            bg="#f1f5f9"
            p="2px"
            borderRadius="6px"
            borderColor="#E5E5E5"
          >
            <Button
              h="24px"
              px="8px"
              fontSize="11px"
              borderRadius="4px"
              bg={viewMode === "accordion" ? "white" : "transparent"}
              color={viewMode === "accordion" ? "#111111" : "#969696"}
              boxShadow={viewMode === "accordion" ? "0 1px 2px rgba(0,0,0,0.06)" : "none"}
              border="none"
              fontWeight={viewMode === "accordion" ? "600" : "500"}
              leftIcon={<FaLayerGroup fontSize="10px" />}
              onClick={() => setViewMode("accordion")}
            >
              Accordion
            </Button>
            <Button
              h="24px"
              px="8px"
              fontSize="11px"
              borderRadius="4px"
              bg={viewMode === "table" ? "white" : "transparent"}
              color={viewMode === "table" ? "#111111" : "#969696"}
              boxShadow={viewMode === "table" ? "0 1px 2px rgba(0,0,0,0.06)" : "none"}
              border="none"
              fontWeight={viewMode === "table" ? "600" : "500"}
              leftIcon={<FaTable fontSize="10px" />}
              onClick={() => setViewMode("table")}
            >
              Flat Table
            </Button>
          </ButtonGroup>
        </HStack>
      </Flex>

      {/* ── Active Template Context Banner ── */}
      {selectedTemplateId !== "all" && (
        <Flex
          mb="14px"
          px="14px"
          py="8px"
          bg="#F0EEFE"
          border="1px solid #d2e3fc"
          borderRadius="6px"
          align="center"
          justify="space-between"
          wrap="wrap"
          gap="8px"
        >
          <HStack spacing="8px">
            <Icon as={FaLayerGroup} color="#111111" fontSize="12px" />
            <Text fontSize="12px" fontWeight="600" color="#111111">
              Filtering by Template: {getActiveTemplateName()}
            </Text>
            <Badge bg="white" color="#111111" borderRadius="4px" fontSize="10.5px">
              {(templateFieldsMap[String(selectedTemplateId)] || []).length} Parameters
            </Badge>
          </HStack>
          <Button
            size="xs"
            h="22px"
            variant="link"
            color="#111111"
            fontSize="11.5px"
            onClick={() => setSelectedTemplateId("all")}
          >
            Show All Templates
          </Button>
        </Flex>
      )}

      {/* ── Main Content: Accordion or Table ── */}
      {loading ? (
        <Flex justify="center" align="center" h="340px">
          <VStack spacing={3}>
            <Box
              w="26px"
              h="26px"
              border="2.5px solid #EFEFEF"
              borderTopColor="#111111"
              borderRadius="50%"
              animation="spin 0.6s linear infinite"
              sx={{
                "@keyframes spin": { to: { transform: "rotate(360deg)" } },
              }}
            />
            <Text fontSize="12px" color="#969696">
              Loading template fields…
            </Text>
          </VStack>
        </Flex>
      ) : viewMode === "accordion" ? (
        /* ══════════════════════════════════════════════════════════
           ACCORDION VIEW (GROUPED BY TEMPLATE)
        ══════════════════════════════════════════════════════════ */
        displayedTemplates.length > 0 ? (
          <Accordion
            allowMultiple
            index={expandedIndices}
            onChange={(newIndices) => setExpandedIndices(newIndices)}
            reduceMotion
          >
            {displayedTemplates.map((tpl, index) => {
              const allFields = templateFieldsMap[String(tpl.id)] || [];
              const fieldsToShow = getFieldsForTemplate(tpl);
              const hasFields = allFields.length > 0;
              const isExpanded = expandedIndices.includes(index);

              return (
                <AccordionItem
                  key={tpl.id}
                  border="1px solid"
                  borderColor={isExpanded ? "#b9d5fd" : "#EFEFEF"}
                  borderRadius="10px"
                  bg="white"
                  mb="12px"
                  overflow="hidden"
                  boxShadow={
                    isExpanded
                      ? "0 4px 16px rgba(26,115,232,0.08)"
                      : "0 1px 3px rgba(0,0,0,0.02)"
                  }
                  _hover={{ borderColor: isExpanded ? "#93c5fd" : "#d0d5dd" }}
                  transition="all 0.15s ease"
                >
                  <h2>
                    <AccordionButton
                      px="16px"
                      py="12px"
                      bg={isExpanded ? "#f8fbff" : "white"}
                      _hover={{ bg: isExpanded ? "#F0EEFE" : "#F1F1F1" }}
                      transition="background 0.15s"
                    >
                      <Flex
                        align="center"
                        gap="12px"
                        flex="1"
                        minW="0"
                        textAlign="left"
                        wrap="wrap"
                      >
                        <Avatar
                          size="sm"
                          bg={hasFields ? "#111111" : "#94a3b8"}
                          color="white"
                          icon={<FaLayerGroup fontSize="12px" />}
                        />

                        <Box minW="0" flex="1">
                          <Flex align="center" gap="8px" wrap="wrap">
                            <Text
                              fontSize="13.5px"
                              fontWeight="600"
                              color="#161616"
                              lineHeight="1.3"
                            >
                              {tpl.template_name}
                            </Text>

                            <Tag
                              size="sm"
                              bg="#f1f5f9"
                              color="#969696"
                              fontSize="10.5px"
                              fontFamily="mono"
                              h="20px"
                            >
                              ID #{tpl.id}
                            </Tag>

                            {hasFields ? (
                              <Badge
                                bg="#F0EEFE"
                                color="#111111"
                                borderRadius="full"
                                px="8px"
                                py="2px"
                                fontSize="11px"
                                fontWeight="600"
                                textTransform="none"
                              >
                                {allFields.length}{" "}
                                {allFields.length === 1 ? "Parameter" : "Parameters"}
                              </Badge>
                            ) : (
                              <Badge
                                bg="#fef3c7"
                                color="#b45309"
                                borderRadius="full"
                                px="8px"
                                py="2px"
                                fontSize="10.5px"
                                fontWeight="500"
                                textTransform="none"
                              >
                                No Parameters Mapped
                              </Badge>
                            )}

                            {searchTerm.trim() &&
                              fieldsToShow.length !== allFields.length && (
                                <Badge
                                  bg="#f0fdf4"
                                  color="#16a34a"
                                  borderRadius="full"
                                  px="7px"
                                  py="1px"
                                  fontSize="10.5px"
                                  textTransform="none"
                                >
                                  {fieldsToShow.length} Matching
                                </Badge>
                              )}
                          </Flex>
                        </Box>

                        {/* Quick Add Parameters button inside AccordionButton */}
                        <Box mr="8px" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="xs"
                            h="26px"
                            px="10px"
                            bg="#F0EEFE"
                            color="#111111"
                            borderRadius="6px"
                            fontSize="11px"
                            fontWeight="600"
                            leftIcon={<FaPlus fontSize="9px" />}
                            _hover={{ bg: "#111111", color: "white" }}
                            transition="all 0.15s"
                            onClick={() => handleOpenAddMultiple(tpl.id)}
                          >
                            Add Parameters
                          </Button>
                        </Box>

                        <AccordionIcon color="#969696" fontSize="14px" />
                      </Flex>
                    </AccordionButton>
                  </h2>

                  <AccordionPanel px="0" py="0" borderTop="1px solid #EFEFEF">
                    {hasFields ? (
                      <Box>
                        <Table variant="simple" size="sm">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th
                                w="42px"
                                py="9px"
                                pl="16px"
                                fontSize="10px"
                                fontWeight="600"
                                color="#969696"
                                textTransform="uppercase"
                                letterSpacing="0.06em"
                                borderBottom="1px solid #EFEFEF"
                              >
                                #
                              </Th>
                              <Th
                                py="9px"
                                fontSize="10px"
                                fontWeight="600"
                                color="#969696"
                                textTransform="uppercase"
                                letterSpacing="0.06em"
                                borderBottom="1px solid #EFEFEF"
                              >
                                Parameter Name
                              </Th>
                              <Th
                                w="110px"
                                py="9px"
                                fontSize="10px"
                                fontWeight="600"
                                color="#969696"
                                textTransform="uppercase"
                                letterSpacing="0.06em"
                                borderBottom="1px solid #EFEFEF"
                              >
                                Unit
                              </Th>
                              <Th
                                py="9px"
                                fontSize="10px"
                                fontWeight="600"
                                color="#969696"
                                textTransform="uppercase"
                                letterSpacing="0.06em"
                                borderBottom="1px solid #EFEFEF"
                              >
                                Description
                              </Th>
                              <Th
                                w="120px"
                                py="9px"
                                fontSize="10px"
                                fontWeight="600"
                                color="#969696"
                                textTransform="uppercase"
                                letterSpacing="0.06em"
                                borderBottom="1px solid #EFEFEF"
                              >
                                Mapped Date
                              </Th>
                              <Th
                                w="110px"
                                py="9px"
                                fontSize="10px"
                                fontWeight="600"
                                color="#969696"
                                textTransform="uppercase"
                                letterSpacing="0.06em"
                                borderBottom="1px solid #EFEFEF"
                                textAlign="center"
                              >
                                Actions
                              </Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {fieldsToShow.map((tf, fIdx) => (
                              <Tr
                                key={tf.id}
                                _hover={{ bg: "#F1F1F1" }}
                                transition="background 0.1s"
                                borderBottom="1px solid #f0f2f5"
                                cursor="pointer"
                                onClick={() => handleViewField(tf)}
                              >
                                {/* # Index */}
                                <Td
                                  py="9px"
                                  pl="16px"
                                  fontSize="11px"
                                  color="#94a3b8"
                                  fontFamily="mono"
                                >
                                  {fIdx + 1}
                                </Td>

                                {/* Parameter Name */}
                                <Td py="9px">
                                  <HStack spacing="8px">
                                    <Avatar
                                      size="xs"
                                      bg="#166534"
                                      color="white"
                                      icon={<FaSlidersH fontSize="9px" />}
                                    />
                                    <Box minW="0">
                                      <Text
                                        fontSize="12.5px"
                                        fontWeight="500"
                                        color="#161616"
                                        lineHeight="1.3"
                                        noOfLines={1}
                                      >
                                        {tf.parameter_name}
                                      </Text>
                                      <Text
                                        fontSize="10.5px"
                                        color="#969696"
                                        lineHeight="1.2"
                                        fontFamily="mono"
                                      >
                                        Param #{tf.parameter_id}
                                      </Text>
                                    </Box>
                                  </HStack>
                                </Td>

                                {/* Unit */}
                                <Td py="9px">
                                  <Tag
                                    size="sm"
                                    bg="#f1f5f9"
                                    border="1px solid #E5E5E5"
                                    color="#0f172a"
                                    fontFamily="mono"
                                    fontSize="11px"
                                    fontWeight="600"
                                    borderRadius="4px"
                                    px="7px"
                                    py="1px"
                                  >
                                    {tf.parameter_unit || "—"}
                                  </Tag>
                                </Td>

                                {/* Description */}
                                <Td py="9px">
                                  <Text
                                    fontSize="12px"
                                    color={
                                      tf.parameter_description ? "#5f6b7a" : "#b0b8c4"
                                    }
                                    lineHeight="1.3"
                                    noOfLines={2}
                                  >
                                    {tf.parameter_description || "—"}
                                  </Text>
                                </Td>

                                {/* Date */}
                                <Td py="9px">
                                  <Text fontSize="11.5px" color="#5f6b7a">
                                    {formatDate(tf.created_at)}
                                  </Text>
                                </Td>

                                {/* Actions */}
                                <Td
                                  py="9px"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <HStack spacing="2px" justify="center">
                                    <Tooltip label="View Details" hasArrow placement="top">
                                      <IconButton
                                        icon={<FaEye fontSize="11px" />}
                                        size="sm"
                                        w="26px"
                                        h="26px"
                                        minW="26px"
                                        variant="ghost"
                                        color="#969696"
                                        borderRadius="5px"
                                        _hover={{ bg: "#F0EEFE", color: "#111111" }}
                                        onClick={() => handleViewField(tf)}
                                        aria-label="View Details"
                                      />
                                    </Tooltip>

                                    <Tooltip label="Edit Mapping" hasArrow placement="top">
                                      <IconButton
                                        icon={<FaEdit fontSize="11px" />}
                                        size="sm"
                                        w="26px"
                                        h="26px"
                                        minW="26px"
                                        variant="ghost"
                                        color="#969696"
                                        borderRadius="5px"
                                        _hover={{ bg: "#fef3c7", color: "#d97706" }}
                                        onClick={() => handleOpenEdit(tf)}
                                        aria-label="Edit Mapping"
                                      />
                                    </Tooltip>

                                    <Tooltip label="Remove Field" hasArrow placement="top">
                                      <IconButton
                                        icon={<FaTrash fontSize="11px" />}
                                        size="sm"
                                        w="26px"
                                        h="26px"
                                        minW="26px"
                                        variant="ghost"
                                        color="#969696"
                                        borderRadius="5px"
                                        _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                                        onClick={() => handleConfirmDelete(tf)}
                                        aria-label="Remove Field"
                                      />
                                    </Tooltip>
                                  </HStack>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>

                        {/* Panel footer bar */}
                        <Flex
                          px="16px"
                          py="8px"
                          bg="#fafbfc"
                          borderTop="1px solid #f0f2f5"
                          justify="space-between"
                          align="center"
                        >
                          <Text fontSize="11px" color="#969696">
                            {fieldsToShow.length} parameter
                            {fieldsToShow.length === 1 ? "" : "s"} shown
                            {fieldsToShow.length !== allFields.length &&
                              ` (of ${allFields.length} total)`}
                          </Text>
                          <Button
                            size="xs"
                            h="24px"
                            px="8px"
                            variant="link"
                            color="#111111"
                            fontSize="11.5px"
                            fontWeight="500"
                            leftIcon={<FaPlus fontSize="9px" />}
                            onClick={() => handleOpenAddMultiple(tpl.id)}
                          >
                            Add more parameters
                          </Button>
                        </Flex>
                      </Box>
                    ) : (
                      /* Empty state for template with 0 parameters */
                      <Flex
                        direction="column"
                        align="center"
                        justify="center"
                        py="24px"
                        px="16px"
                        bg="#fafbfc"
                      >
                        <Box
                          w="34px"
                          h="34px"
                          borderRadius="8px"
                          bg="#f1f5f9"
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          mb="6px"
                        >
                          <Icon as={FaSlidersH} color="#94a3b8" fontSize="13px" />
                        </Box>
                        <Text
                          fontSize="12px"
                          fontWeight="600"
                          color="#475569"
                          mb="2px"
                        >
                          No parameters mapped to "{tpl.template_name}"
                        </Text>
                        <Text
                          fontSize="11px"
                          color="#94a3b8"
                          mb="10px"
                          textAlign="center"
                        >
                          Standardize this item template by mapping technical specification parameters
                        </Text>
                        <Button
                          size="xs"
                          h="26px"
                          px="12px"
                          bg="#111111"
                          color="white"
                          borderRadius="6px"
                          fontSize="11.5px"
                          fontWeight="500"
                          leftIcon={<FaPlus fontSize="9px" />}
                          _hover={{ bg: "#262629" }}
                          onClick={() => handleOpenAddMultiple(tpl.id)}
                        >
                          Add Parameters to this Template
                        </Button>
                      </Flex>
                    )}
                  </AccordionPanel>
                </AccordionItem>
              );
            })}
          </Accordion>
        ) : (
          /* Empty state for accordion */
          <Flex
            justify="center"
            align="center"
            py="70px"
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
                <Icon as={FaListUl} boxSize={5} color="#b0b8c4" />
              </Box>
              <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
                {searchTerm
                  ? `No templates or parameters match "${searchTerm}"`
                  : selectedTemplateId !== "all"
                  ? `No fields mapped to "${getActiveTemplateName()}" yet`
                  : "No specification templates found"}
              </Text>
              <Text fontSize="11px" color="#b0b8c4">
                {searchTerm
                  ? "Try searching for a different parameter name, unit, or template"
                  : "Select a template and map specification parameters"}
              </Text>
              {searchTerm ? (
                <Button
                  size="xs"
                  h="28px"
                  px="12px"
                  variant="outline"
                  borderColor="#d0d5dd"
                  color="#111111"
                  onClick={() => setSearchTerm("")}
                >
                  Clear Search
                </Button>
              ) : (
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
                  onClick={() => handleOpenAddMultiple()}
                  isDisabled={templates.length === 0}
                >
                  Add Fields to Template
                </Button>
              )}
            </VStack>
          </Flex>
        )
      ) : (
        /* ══════════════════════════════════════════════════════════
           FLAT TABLE VIEW (FALLBACK)
        ══════════════════════════════════════════════════════════ */
        filteredTableFields.length > 0 ? (
          <Box
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            overflow="hidden"
          >
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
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
                    Parameter Name
                  </Th>
                  <Th
                    fontSize="10px"
                    fontWeight="600"
                    color="#969696"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #EFEFEF"
                    w="120px"
                  >
                    Unit
                  </Th>
                  <Th
                    fontSize="10px"
                    fontWeight="600"
                    color="#969696"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #EFEFEF"
                    w="240px"
                  >
                    Template
                  </Th>
                  <Th
                    fontSize="10px"
                    fontWeight="600"
                    color="#969696"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #EFEFEF"
                  >
                    Description
                  </Th>
                  <Th
                    fontSize="10px"
                    fontWeight="600"
                    color="#969696"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #EFEFEF"
                    w="120px"
                  >
                    Mapped Date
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
                {currentTableFields.map((tf) => (
                  <Tr
                    key={tf.id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewField(tf)}
                  >
                    <Td py="10px" pl="16px">
                      <HStack spacing="10px">
                        <Avatar
                          size="sm"
                          bg="#166534"
                          color="white"
                          fontWeight="600"
                          fontSize="11px"
                          icon={<FaSlidersH fontSize="11px" />}
                        />
                        <Box minW="0">
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#161616"
                            lineHeight="1.3"
                            noOfLines={1}
                          >
                            {tf.parameter_name}
                          </Text>
                          <Text
                            fontSize="11px"
                            color="#969696"
                            lineHeight="1.3"
                            fontFamily="mono"
                          >
                            Param #{tf.parameter_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    <Td py="10px">
                      <Flex
                        bg="#f1f5f9"
                        border="1px solid #E5E5E5"
                        borderRadius="4px"
                        px="8px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                      >
                        <Text
                          fontSize="11.5px"
                          fontWeight="600"
                          color="#0f172a"
                          fontFamily="mono"
                        >
                          {tf.parameter_unit || "—"}
                        </Text>
                      </Flex>
                    </Td>

                    <Td py="10px">
                      <Badge
                        bg="#F0EEFE"
                        color="#111111"
                        borderRadius="4px"
                        px="8px"
                        py="3px"
                        fontSize="11px"
                        fontWeight="500"
                        textTransform="none"
                        noOfLines={1}
                      >
                        {tf.template_name}
                      </Badge>
                    </Td>

                    <Td py="10px">
                      <Text
                        fontSize="12px"
                        color={tf.parameter_description ? "#5f6b7a" : "#b0b8c4"}
                        lineHeight="1.3"
                        noOfLines={2}
                      >
                        {tf.parameter_description || "—"}
                      </Text>
                    </Td>

                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(tf.created_at)}
                      </Text>
                    </Td>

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
                            onClick={() => handleViewField(tf)}
                            aria-label="View Details"
                          />
                        </Tooltip>

                        <Tooltip label="Edit Mapping" hasArrow placement="top">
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
                            onClick={() => handleOpenEdit(tf)}
                            aria-label="Edit Mapping"
                          />
                        </Tooltip>

                        <Tooltip label="Remove Field" hasArrow placement="top">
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
                            onClick={() => handleConfirmDelete(tf)}
                            aria-label="Remove Field"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>

            {/* Pagination for flat table */}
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
                  Page {tablePage} of {totalTablePages}
                </Text>
                <Text fontSize="11px" color="#cbd5e1">
                  •
                </Text>
                <Text fontSize="11.5px" color="#969696">
                  Showing {currentTableFields.length} of {filteredTableFields.length} mapped fields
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
                  isDisabled={tablePage <= 1}
                  onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                  _hover={{ bg: "#f1f5f9" }}
                >
                  Previous
                </Button>

                <Flex align="center" gap="4px" px="4px">
                  {Array.from(
                    { length: Math.min(5, totalTablePages) },
                    (_, i) => {
                      let pNum = i + 1;
                      if (totalTablePages > 5 && tablePage > 3) {
                        pNum = tablePage - 2 + i;
                        if (pNum > totalTablePages)
                          pNum = totalTablePages - (4 - i);
                      }
                      if (pNum <= 0 || pNum > totalTablePages) return null;

                      return (
                        <Button
                          key={pNum}
                          size="xs"
                          w="26px"
                          h="26px"
                          p={0}
                          borderRadius="5px"
                          fontSize="11.5px"
                          variant={tablePage === pNum ? "solid" : "ghost"}
                          bg={tablePage === pNum ? "#111111" : "transparent"}
                          color={tablePage === pNum ? "white" : "#5f6b7a"}
                          _hover={{ bg: tablePage === pNum ? "#262629" : "#f1f5f9" }}
                          onClick={() => setTablePage(pNum)}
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
                  isDisabled={tablePage >= totalTablePages}
                  onClick={() => setTablePage((p) => Math.min(totalTablePages, p + 1))}
                  _hover={{ bg: "#f1f5f9" }}
                >
                  Next
                </Button>
              </HStack>
            </Flex>
          </Box>
        ) : (
          <Flex
            justify="center"
            align="center"
            py="70px"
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
                <Icon as={FaListUl} boxSize={5} color="#b0b8c4" />
              </Box>
              <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
                No template fields match your filters
              </Text>
            </VStack>
          </Flex>
        )
      )}

      {/* ──────────────────────────────────────────────────────────
          1. ADD MULTIPLE FIELDS MODAL (Select template & add multiple fields)
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={addModal.isOpen}
        onClose={addModal.onClose}
        isCentered
        size="xl"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="720px"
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
            <Avatar
              size="sm"
              bg="#111111"
              color="white"
              icon={<FaLayerGroup fontSize="12px" />}
            />
            <Box flex="1" minW="0">
              <Text
                fontSize="16px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
              >
                Add Multiple Fields to Template
              </Text>
              <Text fontSize="11.5px" color="#969696" lineHeight="1.3" mt="2px">
                Select a template, then select multiple parameters to map together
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
            <VStack spacing="18px" align="stretch">
              {/* Step 1: Select Target Template */}
              <FormControl isRequired>
                <FormLabel
                  fontSize="11.5px"
                  fontWeight="600"
                  color="#5f6b7a"
                  textTransform="uppercase"
                  letterSpacing="0.04em"
                  mb="4px"
                >
                  Target Template
                </FormLabel>
                <Select
                  value={modalTargetTemplateId}
                  onChange={(e) => {
                    setModalTargetTemplateId(e.target.value);
                    setSelectedParameterIds([]);
                  }}
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  fontSize="13px"
                  color="#161616"
                  fontWeight="500"
                  bg="#fafbfc"
                  _focus={{ borderColor: "#111111" }}
                >
                  <option value="" disabled>
                    -- Select Template --
                  </option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.template_name} (ID #{t.id})
                    </option>
                  ))}
                </Select>
              </FormControl>

              {/* Step 2: Select Multiple Parameters */}
              <Box>
                <Flex
                  justify="space-between"
                  align="center"
                  mb="8px"
                  wrap="wrap"
                  gap="8px"
                >
                  <Box>
                    <Text
                      fontSize="11.5px"
                      fontWeight="600"
                      color="#5f6b7a"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Available Specification Parameters
                    </Text>
                    <Text fontSize="11px" color="#969696">
                      Select checkboxes for all parameters you wish to add
                    </Text>
                  </Box>

                  <HStack spacing="6px">
                    <Button
                      size="xs"
                      h="24px"
                      px="8px"
                      variant="outline"
                      fontSize="11px"
                      borderColor="#d0d5dd"
                      onClick={() => handleSelectAllVisible(visibleUnmappedIds)}
                      isDisabled={visibleUnmappedIds.length === 0}
                    >
                      {selectedParameterIds.length === visibleUnmappedIds.length &&
                      visibleUnmappedIds.length > 0
                        ? "Deselect All"
                        : "Select All Visible"}
                    </Button>
                    {selectedParameterIds.length > 0 && (
                      <Badge bg="#F0EEFE" color="#111111" borderRadius="4px" px="6px" py="2px">
                        {selectedParameterIds.length} Selected
                      </Badge>
                    )}
                  </HStack>
                </Flex>

                {/* Search inside parameters list */}
                <Input
                  size="sm"
                  placeholder="Filter parameters by name or unit…"
                  value={paramSearchInModal}
                  onChange={(e) => setParamSearchInModal(e.target.value)}
                  mb="10px"
                  sx={inputStyles}
                />

                {/* Parameters checklist container */}
                <Box
                  border="1px solid #EFEFEF"
                  borderRadius="8px"
                  maxH="280px"
                  overflowY="auto"
                  bg="white"
                  sx={{
                    "&::-webkit-scrollbar": { width: "4px" },
                    "&::-webkit-scrollbar-thumb": { background: "#d0d5dd" },
                  }}
                >
                  {filteredModalParameters.length === 0 ? (
                    <Flex justify="center" align="center" py="32px">
                      <Text fontSize="12px" color="#94a3b8">
                        No parameters found matching "{paramSearchInModal}"
                      </Text>
                    </Flex>
                  ) : (
                    filteredModalParameters.map((param) => {
                      const isAlreadyMapped = mappedInModal.has(param.id);
                      const isChecked = selectedParameterIds.includes(param.id);

                      return (
                        <Flex
                          key={param.id}
                          px="12px"
                          py="9px"
                          borderBottom="1px solid #f0f2f5"
                          align="center"
                          justify="space-between"
                          bg={
                            isAlreadyMapped
                              ? "#fafbfc"
                              : isChecked
                              ? "#f0fdf4"
                              : "transparent"
                          }
                          _hover={
                            isAlreadyMapped ? {} : { bg: isChecked ? "#f0fdf4" : "#F1F1F1" }
                          }
                          cursor={isAlreadyMapped ? "not-allowed" : "pointer"}
                          onClick={() => {
                            if (!isAlreadyMapped) {
                              handleToggleParamSelection(param.id);
                            }
                          }}
                        >
                          <HStack spacing="10px" flex="1" minW="0">
                            <Checkbox
                              isChecked={isChecked}
                              isDisabled={isAlreadyMapped}
                              colorScheme="green"
                              onChange={() => {
                                if (!isAlreadyMapped) {
                                  handleToggleParamSelection(param.id);
                                }
                              }}
                            />
                            <Box minW="0">
                              <HStack spacing="6px">
                                <Text
                                  fontSize="12.5px"
                                  fontWeight="500"
                                  color={isAlreadyMapped ? "#94a3b8" : "#161616"}
                                  noOfLines={1}
                                >
                                  {param.parameter_name}
                                </Text>
                                <Tag
                                  size="sm"
                                  bg="#f1f5f9"
                                  color="#334155"
                                  fontFamily="mono"
                                  fontSize="11px"
                                  h="18px"
                                >
                                  {param.parameter_unit}
                                </Tag>
                              </HStack>
                              {param.description && (
                                <Text
                                  fontSize="11px"
                                  color="#94a3b8"
                                  noOfLines={1}
                                  mt="1px"
                                >
                                  {param.description}
                                </Text>
                              )}
                            </Box>
                          </HStack>

                          {isAlreadyMapped && (
                            <Badge
                              bg="#f1f5f9"
                              color="#969696"
                              borderRadius="4px"
                              fontSize="10px"
                              px="6px"
                              py="1px"
                            >
                              Already Added
                            </Badge>
                          )}
                        </Flex>
                      );
                    })
                  )}
                </Box>
              </Box>
            </VStack>
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            justify="space-between"
            align="center"
            flexShrink={0}
          >
            <Text fontSize="11.5px" color="#969696">
              {selectedParameterIds.length} parameter(s) ready to be added
            </Text>

            <HStack spacing="10px">
              <Button
                variant="outline"
                onClick={addModal.onClose}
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
                loadingText="Adding Fields…"
                onClick={handleSaveMultipleFields}
                isDisabled={selectedParameterIds.length === 0}
              >
                Add {selectedParameterIds.length > 0 ? `(${selectedParameterIds.length})` : ""} Fields
              </Button>
            </HStack>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          2. EDIT SINGLE FIELD MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={editModal.isOpen}
        onClose={editModal.onClose}
        isCentered
        size="md"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="540px"
          w="calc(100% - 48px)"
          my="auto"
          overflow="hidden"
        >
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="14px"
          >
            <Avatar size="sm" bg="#d97706" color="white" icon={<FaEdit fontSize="12px" />} />
            <Box flex="1" minW="0">
              <Text fontSize="16px" fontWeight="600" color="#161616" lineHeight="1.3">
                Edit Template Field Mapping
              </Text>
              <Text fontSize="11.5px" color="#969696" lineHeight="1.3" mt="2px">
                Modify template or specification parameter assignment
              </Text>
            </Box>
            <ModalCloseButton position="static" size="sm" color="#969696" />
          </Flex>

          <Box px="24px" py="20px">
            <VStack spacing="16px" align="stretch">
              <FormControl isRequired isInvalid={!!editFormErrors.template_id}>
                <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                  Template
                </FormLabel>
                <Select
                  value={editFormData.template_id}
                  onChange={(e) =>
                    setEditFormData((prev) => ({ ...prev, template_id: e.target.value }))
                  }
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  fontSize="12.5px"
                  color="#161616"
                  sx={inputStyles}
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.template_name}
                    </option>
                  ))}
                </Select>
                {editFormErrors.template_id && (
                  <FormErrorMessage fontSize="11px">
                    {editFormErrors.template_id}
                  </FormErrorMessage>
                )}
              </FormControl>

              <FormControl isRequired isInvalid={!!editFormErrors.parameter_id}>
                <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                  Specification Parameter
                </FormLabel>
                <Select
                  value={editFormData.parameter_id}
                  onChange={(e) =>
                    setEditFormData((prev) => ({ ...prev, parameter_id: e.target.value }))
                  }
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  fontSize="12.5px"
                  color="#161616"
                  sx={inputStyles}
                >
                  {allParameters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.parameter_name} ({p.parameter_unit})
                    </option>
                  ))}
                </Select>
                {editFormErrors.parameter_id && (
                  <FormErrorMessage fontSize="11px">
                    {editFormErrors.parameter_id}
                  </FormErrorMessage>
                )}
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
            <Button
              variant="outline"
              onClick={editModal.onClose}
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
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
              isLoading={isSubmitting}
              onClick={handleSaveEdit}
            >
              Save Changes
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          3. VIEW FIELD MODAL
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
          maxW="600px"
          w="calc(100% - 48px)"
          my="auto"
          overflow="hidden"
        >
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="14px"
          >
            <Avatar size="sm" bg="#166534" color="white" icon={<FaSlidersH fontSize="12px" />} />
            <Box flex="1" minW="0">
              <Text fontSize="17px" fontWeight="600" color="#161616" lineHeight="1.3" noOfLines={1}>
                {selectedField?.parameter_name}
              </Text>
              <Text fontSize="12px" color="#969696" lineHeight="1.3" mt="2px">
                Mapped to Template: {selectedField?.template_name}
              </Text>
            </Box>
            <ModalCloseButton position="static" size="sm" color="#969696" />
          </Flex>

          <Box px="24px" py="20px">
            {selectedField && (
              <VStack spacing="16px" align="stretch">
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
                    Mapping Specifications
                  </Text>
                  <VStack align="stretch" spacing="0">
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696">
                        Parameter Name
                      </Text>
                      <Text fontSize="13px" color="#161616" fontWeight="500">
                        {selectedField.parameter_name}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696">
                        Measurement Unit
                      </Text>
                      <Text fontSize="13px" color="#0f172a" fontFamily="mono" fontWeight="600">
                        {selectedField.parameter_unit || "—"}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696">
                        Assigned Template
                      </Text>
                      <Text fontSize="13px" color="#111111" fontWeight="500">
                        {selectedField.template_name}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696">
                        Mapping ID
                      </Text>
                      <Text fontSize="13px" color="#161616" fontFamily="mono">
                        #{selectedField.id}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696">
                        Mapped Date
                      </Text>
                      <Text fontSize="13px" color="#161616">
                        {formatDate(selectedField.created_at)}
                      </Text>
                    </Flex>
                  </VStack>
                </Box>

                {selectedField.parameter_description && (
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
                      Parameter Description
                    </Text>
                    <Box p="10px" bg="#fafbfc" border="1px solid #EFEFEF" borderRadius="6px">
                      <Text fontSize="12px" color="#5f6b7a" lineHeight="1.4">
                        {selectedField.parameter_description}
                      </Text>
                    </Box>
                  </Box>
                )}
              </VStack>
            )}
          </Box>

          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="10px"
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
              onClick={() => handleOpenEdit(selectedField)}
            >
              Edit Mapping
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          4. DELETE CONFIRMATION DIALOG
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
              Remove Parameter from Template
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to remove parameter{" "}
              <Text as="span" fontWeight="600" color="#161616">
                "{deleteTarget?.parameter_name}"
              </Text>{" "}
              from template{" "}
              <Text as="span" fontWeight="600" color="#161616">
                "{deleteTarget?.template_name}"
              </Text>
              ? This action will disassociate this field from the template.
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
                onClick={handleDeleteField}
                ml="8px"
              >
                Remove Field
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default ItemSpecsTemplateFieldsPage;
