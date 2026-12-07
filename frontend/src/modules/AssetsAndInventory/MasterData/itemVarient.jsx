import React, { useState, useEffect, useRef, useMemo } from "react";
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
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Select,
  Badge,
  Tag,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaBoxes,
  FaBoxOpen,
  FaBarcode,
  FaFilter,
  FaLayerGroup,
  FaCube,
  FaRedo,
  FaListUl,
  FaMagic,
} from "react-icons/fa";
import { itemVarientAPI, itemMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const ItemVariantPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // Data states
  const [variants, setVariants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter toolbar states
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [selectedSubcategoryFilter, setSelectedSubcategoryFilter] = useState("all");
  const [selectedItemFilter, setSelectedItemFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Modals
  const formModal = useDisclosure();
  const viewModal = useDisclosure();
  const deleteDialog = useDisclosure();
  const cancelDeleteRef = useRef();

  // Selected item states
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Form states (with cascading Category -> Subcategory -> Item selection)
  const initialFormState = {
    category_id: "",
    subcategory_id: "",
    item_id: "",
    varient_name: "",
    varient_code: "",
    pack_size: 1,
    sku_code: "",
  };
  const [formData, setFormData] = useState(initialFormState);
  const [formErrors, setFormErrors] = useState({});

  // 1. Load Dropdowns Metadata (Categories, Subcategories, Items Master)
  const loadMetadata = async () => {
    try {
      const [catRes, subRes, itemRes] = await Promise.allSettled([
        itemMasterAPI.getCategories(hospital_id),
        itemMasterAPI.getSubcategories(hospital_id),
        itemMasterAPI.getItems({ hospital_id, limit: 1000 }),
      ]);

      if (catRes.status === "fulfilled") {
        const catData = catRes.value.data?.data || catRes.value.data || [];
        setCategories(Array.isArray(catData) ? catData : []);
      }

      if (subRes.status === "fulfilled") {
        const subData = subRes.value.data?.data || subRes.value.data || [];
        setSubcategories(Array.isArray(subData) ? subData : []);
      }

      if (itemRes.status === "fulfilled") {
        const itemData = itemRes.value.data?.data || itemRes.value.data || [];
        setAllItems(Array.isArray(itemData) ? itemData : []);
      }
    } catch (err) {
      console.error("Error loading master data:", err);
      toast({
        title: "Warning",
        description: "Failed to load categories or items list",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  useEffect(() => {
    if (hospital_id) {
      loadMetadata();
    }
  }, [hospital_id]);

  // 2. Fetch Item Variants from Backend
  const fetchVariants = async () => {
    setLoading(true);
    try {
      const params = {
        hospital_id,
        limit: 1000,
        item_id: selectedItemFilter !== "all" ? selectedItemFilter : undefined,
        search: searchTerm.trim() || undefined,
        sortBy: "created_at",
        sortOrder: "DESC",
      };

      const res = await itemVarientAPI.getVariants(params);

      if (res.data?.success) {
        setVariants(res.data.data || []);
      } else if (Array.isArray(res.data?.data)) {
        setVariants(res.data.data);
      } else if (Array.isArray(res.data)) {
        setVariants(res.data);
      }
    } catch (error) {
      console.error("Error fetching item variants:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message || "Failed to fetch item variants",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVariants();
  }, [hospital_id, selectedItemFilter]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchVariants();
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategoryFilter, selectedSubcategoryFilter, selectedItemFilter, searchTerm]);

  // ── Cascading Data for Main Page Filter Toolbar ──
  const toolbarSubcategories = useMemo(() => {
    if (selectedCategoryFilter === "all") return subcategories;
    return subcategories.filter(
      (sc) => String(sc.category_id) === String(selectedCategoryFilter)
    );
  }, [subcategories, selectedCategoryFilter]);

  const toolbarItems = useMemo(() => {
    let filtered = allItems;
    if (selectedCategoryFilter !== "all") {
      filtered = filtered.filter(
        (it) => String(it.category_id) === String(selectedCategoryFilter)
      );
    }
    if (selectedSubcategoryFilter !== "all") {
      filtered = filtered.filter(
        (it) => String(it.subcategory_id) === String(selectedSubcategoryFilter)
      );
    }
    return filtered;
  }, [allItems, selectedCategoryFilter, selectedSubcategoryFilter]);

  // ── Cascading Data for the Form Modal (Category -> Subcategory -> Item Master) ──
  const modalSubcategories = useMemo(() => {
    if (!formData.category_id) return [];
    return subcategories.filter(
      (sc) => String(sc.category_id) === String(formData.category_id)
    );
  }, [subcategories, formData.category_id]);

  const modalItems = useMemo(() => {
    if (!formData.category_id) return [];
    let items = allItems.filter(
      (it) => String(it.category_id) === String(formData.category_id)
    );
    if (formData.subcategory_id) {
      items = items.filter(
        (it) => String(it.subcategory_id) === String(formData.subcategory_id)
      );
    }
    return items;
  }, [allItems, formData.category_id, formData.subcategory_id]);

  // Currently selected item object in Form Modal
  const selectedItemObj = useMemo(() => {
    if (!formData.item_id) return null;
    return allItems.find((it) => String(it.item_id) === String(formData.item_id)) || null;
  }, [allItems, formData.item_id]);

  // ── Filtered & Paginated Variants on Client ──
  const filteredVariants = useMemo(() => {
    let result = variants;

    // Filter by category if selected
    if (selectedCategoryFilter !== "all") {
      // Find item_ids belonging to this category
      const itemIdsInCat = new Set(
        allItems
          .filter((it) => String(it.category_id) === String(selectedCategoryFilter))
          .map((it) => String(it.item_id))
      );
      result = result.filter((v) => itemIdsInCat.has(String(v.item_id)));
    }

    // Filter by subcategory if selected
    if (selectedSubcategoryFilter !== "all") {
      const itemIdsInSub = new Set(
        allItems
          .filter((it) => String(it.subcategory_id) === String(selectedSubcategoryFilter))
          .map((it) => String(it.item_id))
      );
      result = result.filter((v) => itemIdsInSub.has(String(v.item_id)));
    }

    // Filter by item if selected
    if (selectedItemFilter !== "all") {
      result = result.filter((v) => String(v.item_id) === String(selectedItemFilter));
    }

    return result;
  }, [variants, allItems, selectedCategoryFilter, selectedSubcategoryFilter, selectedItemFilter]);

  const totalPages = Math.ceil(filteredVariants.length / pageSize) || 1;
  const paginatedVariants = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredVariants.slice(start, start + pageSize);
  }, [filteredVariants, currentPage, pageSize]);

  // Metrics summary
  const metrics = useMemo(() => {
    const distinctItemIds = new Set(variants.map((v) => v.item_id));
    const totalPacks = variants.reduce((sum, v) => sum + (parseInt(v.pack_size) || 0), 0);
    const avgPack = variants.length > 0 ? Math.round(totalPacks / variants.length) : 0;
    return {
      totalVariants: variants.length,
      itemsWithVariants: distinctItemIds.size,
      avgPackSize: avgPack,
      totalItemsAvailable: allItems.length,
    };
  }, [variants, allItems]);

  // Helpers
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Helper: Auto-generate Variant Code & SKU
  const handleAutoGenerateCodes = () => {
    if (!selectedItemObj) {
      toast({
        title: "Item Required",
        description: "Please select an Item Master first to generate codes.",
        status: "info",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const cleanItemCode = (selectedItemObj.item_code || "ITEM").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    const pack = parseInt(formData.pack_size) || 1;
    const cleanVariant = (formData.varient_name || "V")
      .split(" ")
      .map((w) => w[0])
      .join("")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 4);

    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const generatedVarCode = `VAR-${cleanItemCode}-${cleanVariant || "01"}-${pack}`;
    const generatedSkuCode = `SKU-${cleanItemCode}-${pack}P-${randomSuffix}`;

    setFormData((prev) => ({
      ...prev,
      varient_code: generatedVarCode,
      sku_code: generatedSkuCode,
    }));

    if (formErrors.varient_code || formErrors.sku_code) {
      setFormErrors((prev) => ({
        ...prev,
        varient_code: null,
        sku_code: null,
      }));
    }

    toast({
      title: "Codes Generated",
      description: "Auto-generated Variant Code and SKU Code based on selected Item.",
      status: "success",
      duration: 2500,
      isClosable: true,
    });
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setIsEditMode(false);
    setSelectedVariant(null);
    setFormData(initialFormState);
    setFormErrors({});
    formModal.onOpen();
  };

  // Open Edit Modal
  const handleOpenEdit = (variant) => {
    setIsEditMode(true);
    setSelectedVariant(variant);

    // Look up parent item in allItems to prepopulate Category and Subcategory
    const parentItem = allItems.find((it) => String(it.item_id) === String(variant.item_id));

    setFormData({
      category_id: parentItem ? String(parentItem.category_id) : "",
      subcategory_id: parentItem?.subcategory_id ? String(parentItem.subcategory_id) : "",
      item_id: String(variant.item_id),
      varient_name: variant.varient_name || "",
      varient_code: variant.varient_code || "",
      pack_size: parseInt(variant.pack_size) || 1,
      sku_code: variant.sku_code || "",
    });
    setFormErrors({});
    if (viewModal.isOpen) viewModal.onClose();
    formModal.onOpen();
  };

  // Open View Modal
  const handleOpenView = (variant) => {
    setSelectedVariant(variant);
    viewModal.onOpen();
  };

  // Open Delete Confirmation
  const handleOpenDelete = (variant) => {
    setDeleteTarget(variant);
    deleteDialog.onOpen();
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    if (!formData.category_id) errors.category_id = "Item Category is required";
    if (!formData.item_id) errors.item_id = "Item Master is required";
    if (!formData.varient_name.trim()) errors.varient_name = "Variant Name is required";
    if (!formData.varient_code.trim()) errors.varient_code = "Variant Code is required";
    if (!formData.pack_size || parseInt(formData.pack_size) <= 0) {
      errors.pack_size = "Pack size must be a positive number";
    }
    if (!formData.sku_code.trim()) errors.sku_code = "SKU Code is required";
    return errors;
  };

  // Submit Save Variant (Create or Edit)
  const handleSaveVariant = async () => {
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      toast({
        title: "Validation Error",
        description: "Please fill all required fields correctly.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        item_id: parseInt(formData.item_id),
        varient_name: formData.varient_name.trim(),
        varient_code: formData.varient_code.trim(),
        pack_size: parseInt(formData.pack_size),
        sku_code: formData.sku_code.trim(),
      };

      if (isEditMode) {
        await itemVarientAPI.updateVariant(selectedVariant.id, payload);
        toast({
          title: "Variant Updated",
          description: `Variant "${payload.varient_name}" was updated successfully.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        await itemVarientAPI.createVariant(payload);
        toast({
          title: "Variant Created",
          description: `Item Variant "${payload.varient_name}" created successfully.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      formModal.onClose();
      fetchVariants();
    } catch (err) {
      console.error("Error saving item variant:", err);
      toast({
        title: isEditMode ? "Update Failed" : "Creation Failed",
        description:
          err.response?.data?.message ||
          "Failed to save item variant. Please check for duplicate code or SKU.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Variant Confirmation
  const handleDeleteVariant = async () => {
    if (!deleteTarget?.id) return;
    try {
      await itemVarientAPI.deleteVariant(deleteTarget.id);
      toast({
        title: "Variant Deleted",
        description: `Variant "${deleteTarget.varient_name}" was successfully removed.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      deleteDialog.onClose();
      setDeleteTarget(null);
      fetchVariants();
    } catch (err) {
      console.error("Error deleting variant:", err);
      toast({
        title: "Delete Failed",
        description:
          err.response?.data?.message ||
          "Cannot delete variant because it is referenced in stock, GRN, or variants history.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  const inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #e8ecf1",
    borderRadius: "6px",
    fontSize: "12.5px",
    color: "#2c3e50",
    h: "36px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#1a73e8",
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
        borderBottom="1px solid #e8ecf1"
        wrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.2"
            >
              Item Variants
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
                {metrics.totalVariants} Variants
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Configure packaging specifications, pack sizes, and SKU codes categorized by Item Master
          </Text>
        </Box>

        <HStack spacing="10px">
          <Button
            size="sm"
            h="32px"
            px="12px"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaRedo fontSize="10px" />}
            onClick={() => {
              loadMetadata();
              fetchVariants();
            }}
            _hover={{ bg: "#f8f9fb" }}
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
            leftIcon={<FaPlus fontSize="10px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
            onClick={handleOpenCreate}
            isDisabled={categories.length === 0 || allItems.length === 0}
          >
            Add Item Variant
          </Button>
        </HStack>
      </Flex>

      {/* ── Metric Summary Strip ── */}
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
            border="1px solid #e8ecf1"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#e8f0fe"
              color="#1a73e8"
              icon={<FaBoxes fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#7f8c9b" fontWeight="500">
                Total Variants
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" lineHeight="1.2">
                {metrics.totalVariants}
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #e8ecf1"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#f0fdf4"
              color="#16a34a"
              icon={<FaCube fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#7f8c9b" fontWeight="500">
                Items with Variants
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" lineHeight="1.2">
                {metrics.itemsWithVariants}{" "}
                <Text as="span" fontSize="11px" color="#94a3b8" fontWeight="400">
                  / {metrics.totalItemsAvailable} items
                </Text>
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #e8ecf1"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#fef3c7"
              color="#d97706"
              icon={<FaBoxOpen fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#7f8c9b" fontWeight="500">
                Avg. Pack Size
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" lineHeight="1.2">
                {metrics.avgPackSize}{" "}
                <Text as="span" fontSize="11px" color="#94a3b8" fontWeight="400">
                  units/pack
                </Text>
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #e8ecf1"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#f3e8ff"
              color="#9333ea"
              icon={<FaLayerGroup fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="11px" color="#7f8c9b" fontWeight="500">
                Categories
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" lineHeight="1.2">
                {categories.length}
              </Text>
            </Box>
          </Flex>
        </GridItem>
      </Grid>

      {/* ── Cascading Filter & Search Toolbar (Category -> Subcategory -> Item Master) ── */}
      <Box
        mb="16px"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        p="12px 16px"
      >
        <Flex
          direction={{ base: "column", lg: "row" }}
          gap="12px"
          align={{ base: "stretch", lg: "center" }}
          justify="space-between"
        >
          {/* Cascading dropdown selectors */}
          <Flex gap="10px" wrap="wrap" flex="1" align="center">
            {/* 1. Category Filter */}
            <Flex align="center" gap="6px" minW={{ base: "100%", sm: "180px" }}>
              <Icon as={FaFilter} fontSize="11px" color="#7f8c9b" />
              <Text fontSize="11px" fontWeight="600" color="#5f6b7a" whiteSpace="nowrap">
                Category:
              </Text>
              <Select
                size="xs"
                h="28px"
                value={selectedCategoryFilter}
                onChange={(e) => {
                  setSelectedCategoryFilter(e.target.value);
                  setSelectedSubcategoryFilter("all");
                  setSelectedItemFilter("all");
                }}
                borderRadius="6px"
                borderColor="#e8ecf1"
                fontSize="11.5px"
                color="#2c3e50"
                fontWeight="500"
                bg="#fafbfc"
                _focus={{ borderColor: "#1a73e8" }}
              >
                <option value="all">All Categories ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.category_name}
                  </option>
                ))}
              </Select>
            </Flex>

            {/* 2. Subcategory Filter (Dependent on Category) */}
            <Flex align="center" gap="6px" minW={{ base: "100%", sm: "200px" }}>
              <Text fontSize="11px" fontWeight="600" color="#5f6b7a" whiteSpace="nowrap">
                Subcategory:
              </Text>
              <Select
                size="xs"
                h="28px"
                value={selectedSubcategoryFilter}
                onChange={(e) => {
                  setSelectedSubcategoryFilter(e.target.value);
                  setSelectedItemFilter("all");
                }}
                borderRadius="6px"
                borderColor="#e8ecf1"
                fontSize="11.5px"
                color="#2c3e50"
                fontWeight="500"
                bg="#fafbfc"
                _focus={{ borderColor: "#1a73e8" }}
              >
                <option value="all">
                  All Subcategories ({toolbarSubcategories.length})
                </option>
                {toolbarSubcategories.map((sc) => (
                  <option key={sc.subcategory_id} value={sc.subcategory_id}>
                    {sc.subcategory_name}
                  </option>
                ))}
              </Select>
            </Flex>

            {/* 3. Item Master Filter (Dependent on Category & Subcategory) */}
            <Flex align="center" gap="6px" minW={{ base: "100%", sm: "220px" }}>
              <Text fontSize="11px" fontWeight="600" color="#5f6b7a" whiteSpace="nowrap">
                Item:
              </Text>
              <Select
                size="xs"
                h="28px"
                value={selectedItemFilter}
                onChange={(e) => setSelectedItemFilter(e.target.value)}
                borderRadius="6px"
                borderColor="#e8ecf1"
                fontSize="11.5px"
                color="#2c3e50"
                fontWeight="500"
                bg="#fafbfc"
                _focus={{ borderColor: "#1a73e8" }}
              >
                <option value="all">All Items ({toolbarItems.length})</option>
                {toolbarItems.map((it) => (
                  <option key={it.item_id} value={it.item_id}>
                    {it.item_name} ({it.item_code})
                  </option>
                ))}
              </Select>
            </Flex>
          </Flex>

          {/* Search Bar & Clear Filters */}
          <Flex gap="10px" align="center" minW={{ base: "100%", md: "260px" }}>
            <Flex
              align="center"
              gap="8px"
              flex="1"
              bg="#fafbfc"
              border="1px solid #e8ecf1"
              borderRadius="6px"
              px="10px"
              h="28px"
            >
              <Text fontSize="12px" color="#b0b8c4">
                ⌕
              </Text>
              <Input
                placeholder="Search variant name, code, SKU, or item…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                variant="unstyled"
                fontSize="12px"
                color="#2c3e50"
                _placeholder={{ color: "#b0b8c4" }}
              />
              {searchTerm && (
                <Box
                  as="button"
                  w="14px"
                  h="14px"
                  borderRadius="3px"
                  bg="#e8ecf1"
                  color="#7f8c9b"
                  fontSize="9px"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  onClick={() => setSearchTerm("")}
                >
                  ×
                </Box>
              )}
            </Flex>

            {(selectedCategoryFilter !== "all" ||
              selectedSubcategoryFilter !== "all" ||
              selectedItemFilter !== "all" ||
              searchTerm) && (
              <Button
                size="xs"
                h="28px"
                variant="ghost"
                color="#1a73e8"
                fontSize="11px"
                onClick={() => {
                  setSelectedCategoryFilter("all");
                  setSelectedSubcategoryFilter("all");
                  setSelectedItemFilter("all");
                  setSearchTerm("");
                }}
              >
                Reset
              </Button>
            )}
          </Flex>
        </Flex>
      </Box>

      {/* ── Active Filter Indicator Banner ── */}
      {(selectedCategoryFilter !== "all" ||
        selectedSubcategoryFilter !== "all" ||
        selectedItemFilter !== "all") && (
        <Flex
          mb="14px"
          px="14px"
          py="8px"
          bg="#e8f0fe"
          border="1px solid #d2e3fc"
          borderRadius="6px"
          align="center"
          justify="space-between"
          wrap="wrap"
          gap="8px"
        >
          <HStack spacing="8px" wrap="wrap">
            <Icon as={FaFilter} color="#1a73e8" fontSize="11px" />
            <Text fontSize="12px" fontWeight="600" color="#1a73e8">
              Filtering by:
            </Text>
            {selectedCategoryFilter !== "all" && (
              <Tag size="sm" bg="white" color="#1a73e8" border="1px solid #c7dcfc">
                Category:{" "}
                {categories.find((c) => String(c.category_id) === String(selectedCategoryFilter))
                  ?.category_name || selectedCategoryFilter}
              </Tag>
            )}
            {selectedSubcategoryFilter !== "all" && (
              <Tag size="sm" bg="white" color="#1a73e8" border="1px solid #c7dcfc">
                Subcategory:{" "}
                {subcategories.find(
                  (sc) => String(sc.subcategory_id) === String(selectedSubcategoryFilter)
                )?.subcategory_name || selectedSubcategoryFilter}
              </Tag>
            )}
            {selectedItemFilter !== "all" && (
              <Tag size="sm" bg="white" color="#1a73e8" border="1px solid #c7dcfc">
                Item:{" "}
                {allItems.find((it) => String(it.item_id) === String(selectedItemFilter))
                  ?.item_name || selectedItemFilter}
              </Tag>
            )}
            <Badge bg="white" color="#1a73e8" borderRadius="4px">
              {filteredVariants.length} Variants
            </Badge>
          </HStack>
          <Button
            size="xs"
            h="22px"
            variant="link"
            color="#1a73e8"
            fontSize="11.5px"
            onClick={() => {
              setSelectedCategoryFilter("all");
              setSelectedSubcategoryFilter("all");
              setSelectedItemFilter("all");
            }}
          >
            Clear Filters
          </Button>
        </Flex>
      )}

      {/* ── Variants Table / States ── */}
      {loading ? (
        <Flex justify="center" align="center" h="340px">
          <VStack spacing={3}>
            <Box
              w="26px"
              h="26px"
              border="2.5px solid #e8ecf1"
              borderTopColor="#1a73e8"
              borderRadius="50%"
              animation="spin 0.6s linear infinite"
              sx={{
                "@keyframes spin": { to: { transform: "rotate(360deg)" } },
              }}
            />
            <Text fontSize="12px" color="#7f8c9b">
              Loading item variants…
            </Text>
          </VStack>
        </Flex>
      ) : paginatedVariants.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
          boxShadow="0 1px 3px rgba(0,0,0,0.02)"
        >
          <Table variant="simple" size="sm">
            <Thead bg="#fafbfc">
              <Tr>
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
                  Variant Name
                </Th>
                <Th
                  w="140px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Variant Code
                </Th>
                <Th
                  w="100px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Pack Size
                </Th>
                <Th
                  w="140px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  SKU Code
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Associated Item Master
                </Th>
                <Th
                  w="110px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Date Created
                </Th>
                <Th
                  w="100px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {paginatedVariants.map((v) => (
                <Tr
                  key={v.id}
                  _hover={{ bg: "#f8f9fb" }}
                  transition="background 0.1s"
                  borderBottom="1px solid #f0f2f5"
                  cursor="pointer"
                  onClick={() => handleOpenView(v)}
                >
                  {/* Variant Name & Icon */}
                  <Td py="10px" pl="16px">
                    <HStack spacing="10px">
                      <Avatar
                        size="sm"
                        bg="#0284c7"
                        color="white"
                        icon={<FaBoxes fontSize="11px" />}
                      />
                      <Box minW="0">
                        <Text
                          fontSize="13px"
                          fontWeight="600"
                          color="#2c3e50"
                          lineHeight="1.3"
                          noOfLines={1}
                        >
                          {v.varient_name}
                        </Text>
                        <Text
                          fontSize="11px"
                          color="#7f8c9b"
                          lineHeight="1.3"
                          fontFamily="mono"
                        >
                          Variant #{v.id}
                        </Text>
                      </Box>
                    </HStack>
                  </Td>

                  {/* Variant Code */}
                  <Td py="10px">
                    <Tag
                      size="sm"
                      bg="#f1f5f9"
                      border="1px solid #e2e8f0"
                      color="#0f172a"
                      fontFamily="mono"
                      fontSize="11px"
                      fontWeight="600"
                      borderRadius="4px"
                      px="8px"
                      py="2px"
                    >
                      {v.varient_code}
                    </Tag>
                  </Td>

                  {/* Pack Size */}
                  <Td py="10px">
                    <Badge
                      bg="#f0fdf4"
                      color="#16a34a"
                      border="1px solid #bbf7d0"
                      borderRadius="full"
                      px="8px"
                      py="2px"
                      fontSize="11px"
                      fontWeight="600"
                      textTransform="none"
                    >
                      {v.pack_size} {v.pack_size === 1 ? "unit" : "units"}
                    </Badge>
                  </Td>

                  {/* SKU Code */}
                  <Td py="10px">
                    <HStack spacing="4px">
                      <Icon as={FaBarcode} color="#64748b" fontSize="11px" />
                      <Text
                        fontSize="11.5px"
                        color="#334155"
                        fontFamily="mono"
                        fontWeight="500"
                        noOfLines={1}
                      >
                        {v.sku_code}
                      </Text>
                    </HStack>
                  </Td>

                  {/* Associated Item Master */}
                  <Td py="10px">
                    <Box minW="0">
                      <HStack spacing="6px" mb="2px">
                        <Text
                          fontSize="12.5px"
                          fontWeight="600"
                          color="#1a73e8"
                          noOfLines={1}
                        >
                          {v.item_name}
                        </Text>
                        <Tag
                          size="xs"
                          bg="#e8f0fe"
                          color="#1a73e8"
                          fontSize="10px"
                          fontFamily="mono"
                        >
                          {v.item_code}
                        </Tag>
                      </HStack>
                      {v.hsn_code && (
                        <Text fontSize="10.5px" color="#94a3b8">
                          HSN: {v.hsn_code}
                        </Text>
                      )}
                    </Box>
                  </Td>

                  {/* Date Created */}
                  <Td py="10px">
                    <Text fontSize="11.5px" color="#5f6b7a">
                      {formatDate(v.created_at)}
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
                          color="#7f8c9b"
                          borderRadius="6px"
                          _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                          onClick={() => handleOpenView(v)}
                          aria-label="View Details"
                        />
                      </Tooltip>

                      <Tooltip label="Edit Variant" hasArrow placement="top">
                        <IconButton
                          icon={<FaEdit fontSize="11px" />}
                          size="sm"
                          w="28px"
                          h="28px"
                          minW="28px"
                          variant="ghost"
                          color="#7f8c9b"
                          borderRadius="6px"
                          _hover={{ bg: "#fef3c7", color: "#d97706" }}
                          onClick={() => handleOpenEdit(v)}
                          aria-label="Edit Variant"
                        />
                      </Tooltip>

                      <Tooltip label="Delete Variant" hasArrow placement="top">
                        <IconButton
                          icon={<FaTrash fontSize="11px" />}
                          size="sm"
                          w="28px"
                          h="28px"
                          minW="28px"
                          variant="ghost"
                          color="#7f8c9b"
                          borderRadius="6px"
                          _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                          onClick={() => handleOpenDelete(v)}
                          aria-label="Delete Variant"
                        />
                      </Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>

          {/* Pagination Bar */}
          <Flex
            px="16px"
            py="12px"
            borderTop="1px solid #e8ecf1"
            bg="#fafbfc"
            justify="space-between"
            align="center"
            wrap="wrap"
            gap="8px"
          >
            <HStack spacing="8px">
              <Text fontSize="11.5px" color="#7f8c9b">
                Page {currentPage} of {totalPages}
              </Text>
              <Text fontSize="11px" color="#cbd5e1">
                •
              </Text>
              <Text fontSize="11.5px" color="#7f8c9b">
                Showing {paginatedVariants.length} of {filteredVariants.length} variants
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
                isDisabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                _hover={{ bg: "#f1f5f9" }}
              >
                Previous
              </Button>

              <Flex align="center" gap="4px" px="4px">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pNum = i + 1;
                  if (totalPages > 5 && currentPage > 3) {
                    pNum = currentPage - 2 + i;
                    if (pNum > totalPages) pNum = totalPages - (4 - i);
                  }
                  if (pNum <= 0 || pNum > totalPages) return null;

                  return (
                    <Button
                      key={pNum}
                      size="xs"
                      w="26px"
                      h="26px"
                      p={0}
                      borderRadius="5px"
                      fontSize="11.5px"
                      variant={currentPage === pNum ? "solid" : "ghost"}
                      bg={currentPage === pNum ? "#1a73e8" : "transparent"}
                      color={currentPage === pNum ? "white" : "#5f6b7a"}
                      _hover={{ bg: currentPage === pNum ? "#1557b0" : "#f1f5f9" }}
                      onClick={() => setCurrentPage(pNum)}
                    >
                      {pNum}
                    </Button>
                  );
                })}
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
                isDisabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                _hover={{ bg: "#f1f5f9" }}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        /* Empty State */
        <Flex
          justify="center"
          align="center"
          py="70px"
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
              <Icon as={FaListUl} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm ||
              selectedCategoryFilter !== "all" ||
              selectedSubcategoryFilter !== "all" ||
              selectedItemFilter !== "all"
                ? "No item variants match your filter criteria"
                : "No item variants created yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm ||
              selectedCategoryFilter !== "all" ||
              selectedSubcategoryFilter !== "all" ||
              selectedItemFilter !== "all"
                ? "Try resetting filters or adjusting search terms"
                : "Start by selecting an Item Category and Item Master to create variants"}
            </Text>
            <Button
              bg="#1a73e8"
              color="white"
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              leftIcon={<FaPlus fontSize="10px" />}
              _hover={{ bg: "#1557b0" }}
              mt="6px"
              onClick={handleOpenCreate}
            >
              Add Item Variant
            </Button>
          </VStack>
        </Flex>
      )}

      {/* ──────────────────────────────────────────────────────────
          1. CREATE / EDIT VARIANT MODAL (Cascading Selection)
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={formModal.isOpen}
        onClose={formModal.onClose}
        isCentered
        size="xl"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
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
            borderBottom="1px solid #e8ecf1"
            align="center"
            gap="14px"
            flexShrink={0}
          >
            <Avatar
              size="sm"
              bg={isEditMode ? "#d97706" : "#1a73e8"}
              color="white"
              icon={isEditMode ? <FaEdit fontSize="12px" /> : <FaPlus fontSize="12px" />}
            />
            <Box flex="1" minW="0">
              <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
                {isEditMode ? "Edit Item Variant" : "Create New Item Variant"}
              </Text>
              <Text fontSize="11.5px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                Select Item Category, Subcategory, and Item Master, then define packaging specifications
              </Text>
            </Box>
            <ModalCloseButton position="static" size="sm" color="#7f8c9b" />
          </Flex>

          {/* Form Body */}
          <Box
            px="24px"
            py="20px"
            overflowY="auto"
            flex="1"
            sx={{
              "&::-webkit-scrollbar": { width: "5px" },
              "&::-webkit-scrollbar-thumb": { background: "#d0d5dd", borderRadius: "3px" },
            }}
          >
            <VStack spacing="18px" align="stretch">
              {/* ── STEP 1: CASCADING ITEM SELECTION ── */}
              <Box
                p="14px"
                bg="#f8fafc"
                border="1px solid #e2e8f0"
                borderRadius="8px"
              >
                <Flex align="center" gap="8px" mb="12px">
                  <Icon as={FaLayerGroup} color="#1a73e8" fontSize="13px" />
                  <Text fontSize="12px" fontWeight="600" color="#1e293b" textTransform="uppercase" letterSpacing="0.04em">
                    Step 1: Select Item Master (Category → Subcategory → Item)
                  </Text>
                </Flex>

                <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap="12px" mb="10px">
                  {/* 1. Category */}
                  <GridItem>
                    <FormControl isRequired isInvalid={!!formErrors.category_id}>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Item Category
                      </FormLabel>
                      <Select
                        placeholder="-- Select Category --"
                        value={formData.category_id}
                        onChange={(e) => {
                          const newCatId = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            category_id: newCatId,
                            subcategory_id: "",
                            item_id: "",
                          }));
                          if (formErrors.category_id) {
                            setFormErrors((prev) => ({ ...prev, category_id: null }));
                          }
                        }}
                        sx={inputStyles}
                      >
                        {categories.map((c) => (
                          <option key={c.category_id} value={c.category_id}>
                            {c.category_name}
                          </option>
                        ))}
                      </Select>
                      {formErrors.category_id && (
                        <FormErrorMessage fontSize="10.5px">
                          {formErrors.category_id}
                        </FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>

                  {/* 2. Subcategory (Dependent on Category) */}
                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Subcategory (Optional)
                      </FormLabel>
                      <Select
                        placeholder={
                          !formData.category_id
                            ? "Select Category First"
                            : modalSubcategories.length === 0
                            ? "No Subcategories Found"
                            : "-- Select Subcategory --"
                        }
                        value={formData.subcategory_id}
                        isDisabled={!formData.category_id || modalSubcategories.length === 0}
                        onChange={(e) => {
                          const newSubId = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            subcategory_id: newSubId,
                            item_id: "",
                          }));
                        }}
                        sx={inputStyles}
                      >
                        {modalSubcategories.map((sc) => (
                          <option key={sc.subcategory_id} value={sc.subcategory_id}>
                            {sc.subcategory_name}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  </GridItem>

                  {/* 3. Item Master (Dependent on Category & Subcategory) */}
                  <GridItem>
                    <FormControl isRequired isInvalid={!!formErrors.item_id}>
                      <FormLabel fontSize="11px" fontWeight="600" color="#5f6b7a" mb="4px">
                        Item Master
                      </FormLabel>
                      <Select
                        placeholder={
                          !formData.category_id
                            ? "Select Category First"
                            : modalItems.length === 0
                            ? "No Items in Selection"
                            : "-- Select Item Master --"
                        }
                        value={formData.item_id}
                        isDisabled={!formData.category_id || modalItems.length === 0}
                        onChange={(e) => {
                          const newItemId = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            item_id: newItemId,
                          }));
                          if (formErrors.item_id) {
                            setFormErrors((prev) => ({ ...prev, item_id: null }));
                          }
                        }}
                        sx={inputStyles}
                      >
                        {modalItems.map((it) => (
                          <option key={it.item_id} value={it.item_id}>
                            {it.item_name} ({it.item_code})
                          </option>
                        ))}
                      </Select>
                      {formErrors.item_id && (
                        <FormErrorMessage fontSize="10.5px">
                          {formErrors.item_id}
                        </FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>
                </Grid>

                {/* Selected Item Master Details Preview Banner */}
                {selectedItemObj && (
                  <Flex
                    mt="8px"
                    p="10px 12px"
                    bg="white"
                    border="1px solid #d2e3fc"
                    borderRadius="6px"
                    align="center"
                    justify="space-between"
                    wrap="wrap"
                    gap="8px"
                  >
                    <HStack spacing="10px">
                      <Avatar
                        size="xs"
                        bg="#1a73e8"
                        color="white"
                        icon={<FaCube fontSize="10px" />}
                      />
                      <Box>
                        <HStack spacing="6px">
                          <Text fontSize="12px" fontWeight="600" color="#1a73e8">
                            {selectedItemObj.item_name}
                          </Text>
                          <Tag size="xs" bg="#e8f0fe" color="#1a73e8" fontFamily="mono">
                            {selectedItemObj.item_code}
                          </Tag>
                          {selectedItemObj.hsn_code && (
                            <Tag size="xs" bg="#f1f5f9" color="#64748b" fontFamily="mono">
                              HSN: {selectedItemObj.hsn_code}
                            </Tag>
                          )}
                        </HStack>
                        {selectedItemObj.description && (
                          <Text fontSize="11px" color="#64748b" noOfLines={1} mt="1px">
                            {selectedItemObj.description}
                          </Text>
                        )}
                      </Box>
                    </HStack>

                    <Button
                      size="xs"
                      h="24px"
                      px="8px"
                      bg="#e8f0fe"
                      color="#1a73e8"
                      fontSize="10.5px"
                      fontWeight="600"
                      leftIcon={<FaMagic fontSize="9px" />}
                      _hover={{ bg: "#1a73e8", color: "white" }}
                      onClick={handleAutoGenerateCodes}
                    >
                      Suggest Codes
                    </Button>
                  </Flex>
                )}
              </Box>

              {/* ── STEP 2: VARIANT SPECIFICATIONS ── */}
              <Box>
                <Flex align="center" justify="space-between" mb="12px">
                  <Flex align="center" gap="8px">
                    <Icon as={FaBoxes} color="#0284c7" fontSize="13px" />
                    <Text fontSize="12px" fontWeight="600" color="#1e293b" textTransform="uppercase" letterSpacing="0.04em">
                      Step 2: Variant Specification & Packaging
                    </Text>
                  </Flex>

                  {selectedItemObj && (
                    <Button
                      size="xs"
                      h="22px"
                      variant="link"
                      color="#1a73e8"
                      fontSize="11px"
                      leftIcon={<FaMagic fontSize="9px" />}
                      onClick={handleAutoGenerateCodes}
                    >
                      Auto-generate Codes
                    </Button>
                  )}
                </Flex>

                <VStack spacing="14px" align="stretch">
                  {/* Variant Name */}
                  <FormControl isRequired isInvalid={!!formErrors.varient_name}>
                    <FormLabel fontSize="11.5px" fontWeight="600" color="#5f6b7a" mb="4px">
                      Variant Name
                    </FormLabel>
                    <Input
                      placeholder="e.g. Paracetamol 500mg Strip of 10, Box of 100, 500ml Bottle"
                      value={formData.varient_name}
                      onChange={(e) => {
                        setFormData((prev) => ({ ...prev, varient_name: e.target.value }));
                        if (formErrors.varient_name) {
                          setFormErrors((prev) => ({ ...prev, varient_name: null }));
                        }
                      }}
                      sx={inputStyles}
                    />
                    {formErrors.varient_name && (
                      <FormErrorMessage fontSize="11px">
                        {formErrors.varient_name}
                      </FormErrorMessage>
                    )}
                  </FormControl>

                  {/* Pack Size + Quick Presets */}
                  <FormControl isRequired isInvalid={!!formErrors.pack_size}>
                    <Flex justify="space-between" align="center" mb="4px">
                      <FormLabel fontSize="11.5px" fontWeight="600" color="#5f6b7a" mb="0">
                        Pack Size (Units per package)
                      </FormLabel>
                      <HStack spacing="4px">
                        <Text fontSize="10px" color="#94a3b8">Presets:</Text>
                        {[1, 10, 20, 50, 100].map((num) => (
                          <Button
                            key={num}
                            size="xs"
                            h="20px"
                            px="6px"
                            fontSize="10px"
                            variant={parseInt(formData.pack_size) === num ? "solid" : "outline"}
                            colorScheme="blue"
                            onClick={() =>
                              setFormData((prev) => ({ ...prev, pack_size: num }))
                            }
                          >
                            {num}
                          </Button>
                        ))}
                      </HStack>
                    </Flex>
                    <NumberInput
                      min={1}
                      value={formData.pack_size}
                      onChange={(valString) => {
                        const parsed = parseInt(valString) || 1;
                        setFormData((prev) => ({ ...prev, pack_size: parsed }));
                        if (formErrors.pack_size) {
                          setFormErrors((prev) => ({ ...prev, pack_size: null }));
                        }
                      }}
                      sx={inputStyles}
                    >
                      <NumberInputField h="36px" fontSize="12.5px" />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                    {formErrors.pack_size && (
                      <FormErrorMessage fontSize="11px">
                        {formErrors.pack_size}
                      </FormErrorMessage>
                    )}
                  </FormControl>

                  {/* Variant Code & SKU Code Grid */}
                  <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="14px">
                    <GridItem>
                      <FormControl isRequired isInvalid={!!formErrors.varient_code}>
                        <FormLabel fontSize="11.5px" fontWeight="600" color="#5f6b7a" mb="4px">
                          Variant Code (Unique)
                        </FormLabel>
                        <Input
                          placeholder="e.g. VAR-PCM-500-10"
                          value={formData.varient_code}
                          onChange={(e) => {
                            setFormData((prev) => ({
                              ...prev,
                              varient_code: e.target.value.toUpperCase(),
                            }));
                            if (formErrors.varient_code) {
                              setFormErrors((prev) => ({ ...prev, varient_code: null }));
                            }
                          }}
                          fontFamily="mono"
                          sx={inputStyles}
                        />
                        {formErrors.varient_code && (
                          <FormErrorMessage fontSize="11px">
                            {formErrors.varient_code}
                          </FormErrorMessage>
                        )}
                      </FormControl>
                    </GridItem>

                    <GridItem>
                      <FormControl isRequired isInvalid={!!formErrors.sku_code}>
                        <FormLabel fontSize="11.5px" fontWeight="600" color="#5f6b7a" mb="4px">
                          SKU Code (Stock Keeping Unit)
                        </FormLabel>
                        <Input
                          placeholder="e.g. SKU-PCM-500-10P"
                          value={formData.sku_code}
                          onChange={(e) => {
                            setFormData((prev) => ({
                              ...prev,
                              sku_code: e.target.value.toUpperCase(),
                            }));
                            if (formErrors.sku_code) {
                              setFormErrors((prev) => ({ ...prev, sku_code: null }));
                            }
                          }}
                          fontFamily="mono"
                          sx={inputStyles}
                        />
                        {formErrors.sku_code && (
                          <FormErrorMessage fontSize="11px">
                            {formErrors.sku_code}
                          </FormErrorMessage>
                        )}
                      </FormControl>
                    </GridItem>
                  </Grid>
                </VStack>
              </Box>
            </VStack>
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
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
              bg="#1a73e8"
              color="white"
              size="sm"
              h="32px"
              px="18px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              _active={{ bg: "#0d47a1" }}
              isLoading={isSubmitting}
              loadingText={isEditMode ? "Saving…" : "Creating…"}
              onClick={handleSaveVariant}
            >
              {isEditMode ? "Save Changes" : "Create Variant"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          2. VIEW DETAILS MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={viewModal.isOpen}
        onClose={viewModal.onClose}
        isCentered
        size="lg"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
          maxW="580px"
          w="calc(100% - 48px)"
          my="auto"
          overflow="hidden"
        >
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #e8ecf1"
            align="center"
            gap="14px"
          >
            <Avatar size="sm" bg="#0284c7" color="white" icon={<FaBoxes fontSize="12px" />} />
            <Box flex="1" minW="0">
              <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.3" noOfLines={1}>
                {selectedVariant?.varient_name}
              </Text>
              <Text fontSize="12px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                Item: {selectedVariant?.item_name} ({selectedVariant?.item_code})
              </Text>
            </Box>
            <ModalCloseButton position="static" size="sm" color="#7f8c9b" />
          </Flex>

          <Box px="24px" py="20px">
            {selectedVariant && (
              <VStack spacing="16px" align="stretch">
                {/* Variant Specs */}
                <Box>
                  <Text
                    fontSize="10px"
                    fontWeight="600"
                    color="#b0b8c4"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    mb="8px"
                    pb="8px"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Packaging & SKU Details
                  </Text>
                  <VStack align="stretch" spacing="0">
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        Variant Name
                      </Text>
                      <Text fontSize="13px" color="#2c3e50" fontWeight="600">
                        {selectedVariant.varient_name}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        Variant Code
                      </Text>
                      <Text fontSize="12.5px" color="#0f172a" fontFamily="mono" fontWeight="600">
                        {selectedVariant.varient_code}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        Pack Size
                      </Text>
                      <Badge bg="#f0fdf4" color="#16a34a" borderRadius="full" px="8px" py="2px">
                        {selectedVariant.pack_size} units / package
                      </Badge>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        SKU Code
                      </Text>
                      <Text fontSize="12.5px" color="#2c3e50" fontFamily="mono">
                        {selectedVariant.sku_code}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        Variant ID
                      </Text>
                      <Text fontSize="12px" color="#64748b" fontFamily="mono">
                        #{selectedVariant.id}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        Created At
                      </Text>
                      <Text fontSize="12px" color="#5f6b7a">
                        {formatDate(selectedVariant.created_at)}
                      </Text>
                    </Flex>
                  </VStack>
                </Box>

                {/* Parent Item Master Details */}
                <Box>
                  <Text
                    fontSize="10px"
                    fontWeight="600"
                    color="#b0b8c4"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    mb="8px"
                    pb="8px"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Linked Item Master
                  </Text>
                  <VStack align="stretch" spacing="0">
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        Item Name
                      </Text>
                      <Text fontSize="13px" color="#1a73e8" fontWeight="600">
                        {selectedVariant.item_name}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                        Item Code
                      </Text>
                      <Tag size="sm" bg="#e8f0fe" color="#1a73e8" fontFamily="mono">
                        {selectedVariant.item_code}
                      </Tag>
                    </Flex>
                    {selectedVariant.hsn_code && (
                      <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                        <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                          HSN Code
                        </Text>
                        <Text fontSize="12.5px" color="#334155" fontFamily="mono">
                          {selectedVariant.hsn_code}
                        </Text>
                      </Flex>
                    )}
                    {selectedVariant.item_description && (
                      <Box pt="8px">
                        <Text fontSize="11px" fontWeight="500" color="#7f8c9b" mb="4px">
                          Description
                        </Text>
                        <Box p="8px" bg="#fafbfc" border="1px solid #e8ecf1" borderRadius="6px">
                          <Text fontSize="12px" color="#5f6b7a">
                            {selectedVariant.item_description}
                          </Text>
                        </Box>
                      </Box>
                    )}
                  </VStack>
                </Box>
              </VStack>
            )}
          </Box>

          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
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
              color="#5f6b7a"
            >
              Close
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              onClick={() => handleOpenEdit(selectedVariant)}
            >
              Edit Variant
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          3. DELETE CONFIRMATION DIALOG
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
            border="1px solid #e8ecf1"
          >
            <AlertDialogHeader fontSize="13px" fontWeight="600" color="#2c3e50" pb="8px">
              Delete Item Variant
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete variant{" "}
              <Text as="span" fontWeight="600" color="#2c3e50">
                "{deleteTarget?.varient_name}"
              </Text>{" "}
              (Code:{" "}
              <Text as="span" fontFamily="mono" color="#2c3e50">
                {deleteTarget?.varient_code}
              </Text>
              ) for item{" "}
              <Text as="span" fontWeight="600" color="#2c3e50">
                "{deleteTarget?.item_name}"
              </Text>
              ? This action cannot be undone.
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
                onClick={handleDeleteVariant}
                ml="8px"
              >
                Delete Variant
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default ItemVariantPage;
