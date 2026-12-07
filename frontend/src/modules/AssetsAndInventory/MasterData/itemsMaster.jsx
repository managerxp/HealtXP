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
  Select,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Textarea,
  Grid,
  GridItem,
  Switch,
  Badge,
  Tag,
  TagLabel,
  TagLeftIcon,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaBoxes,
  FaCube,
  FaTag,
  FaHashtag,
  FaBalanceScale,
  FaCalendarAlt,
  FaBuilding,
  FaCheck,
  FaCheckCircle,
  FaTimes,
  FaTimesCircle,
} from "react-icons/fa";
import { itemMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import {
  fetchHsnData,
  getHsnCategories,
  getHsnCodesByCategory,
  findHsnByCode,
} from "../../../utils/hsnService";

const ItemsMaster = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;

  // Data states
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [uoms, setUoms] = useState([]);

  // HSN Lookup & Selector states
  const [hsnCategories, setHsnCategories] = useState([]);
  const [selectedHsnCategory, setSelectedHsnCategory] = useState("");
  const [selectedHsnCode, setSelectedHsnCode] = useState("");
  const [availableHsnCodes, setAvailableHsnCodes] = useState([]);
  const [selectedHsnItem, setSelectedHsnItem] = useState(null);
  const [isHsnLoading, setIsHsnLoading] = useState(false);

  // Filter & Pagination states
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [subcategoryFilter, setSubcategoryFilter] = useState("");
  const [uomFilter, setUomFilter] = useState("");
  const [assetFilter, setAssetFilter] = useState("");
  const [issueableFilter, setIssueableFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    pages: 1,
  });

  // UI status states
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Selected item states
  const [selectedItem, setSelectedItem] = useState(null);
  const [deleteItemTarget, setDeleteItemTarget] = useState(null);

  // Modals disclosure
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const cancelDeleteRef = useRef();

  // Form data & errors state
  const initialFormState = {
    item_code: "",
    item_name: "",
    category_id: "",
    subcategory_id: "",
    uom_id: "",
    hsn_code: "",
    description: "",
    is_asset: false,
    is_issueable: false,
  };
  const [formData, setFormData] = useState(initialFormState);
  const [formErrors, setFormErrors] = useState({});

  const toast = useToast();

  // Load HSN data from Free Open API on component mount
  useEffect(() => {
    const loadHsn = async () => {
      setIsHsnLoading(true);
      try {
        setHsnCategories(getHsnCategories());
        setAvailableHsnCodes(getHsnCodesByCategory(""));
        const { categories: fetchedCats, codes: fetchedCodes } = await fetchHsnData();
        if (fetchedCats && fetchedCats.length > 0) {
          setHsnCategories(fetchedCats);
        }
        if (fetchedCodes && fetchedCodes.length > 0) {
          setAvailableHsnCodes(fetchedCodes);
        }
      } catch (err) {
        console.warn("Failed to fetch external HSN data:", err);
      } finally {
        setIsHsnLoading(false);
      }
    };
    loadHsn();
  }, []);

  // Filter HSN codes whenever selected HSN category changes
  useEffect(() => {
    if (selectedHsnCategory) {
      const filtered = getHsnCodesByCategory(selectedHsnCategory);
      setAvailableHsnCodes(filtered);
    } else {
      setAvailableHsnCodes(getHsnCodesByCategory(""));
    }
  }, [selectedHsnCategory]);

  const handleSelectHsnCode = (code) => {
    if (!code) {
      setSelectedHsnItem(null);
      setSelectedHsnCode("");
      return;
    }
    const found = findHsnByCode(code);
    setSelectedHsnItem(found);
    setSelectedHsnCode(code);
    setFormData((prev) => ({
      ...prev,
      hsn_code: code,
    }));
    if (formErrors.hsn_code) {
      setFormErrors((prev) => ({ ...prev, hsn_code: null }));
    }
  };


  // Fetch Dropdowns (Categories, Subcategories, UOMs)
  useEffect(() => {
    if (hospital_id) {
      fetchDropdowns();
    }
  }, [hospital_id]);

  // Fetch Items whenever filters, page, or limit change
  useEffect(() => {
    if (hospital_id) {
      const delayDebounce = setTimeout(() => {
        fetchItems(currentPage);
      }, 250);
      return () => clearTimeout(delayDebounce);
    }
  }, [
    hospital_id,
    currentPage,
    itemsPerPage,
    searchTerm,
    categoryFilter,
    subcategoryFilter,
    uomFilter,
    assetFilter,
    issueableFilter,
  ]);

  const fetchDropdowns = async () => {
    try {
      const [catRes, subRes, uomRes] = await Promise.allSettled([
        itemMasterAPI.getCategories(hospital_id),
        itemMasterAPI.getSubcategories(hospital_id),
        itemMasterAPI.getUOMs(hospital_id),
      ]);

      if (catRes.status === "fulfilled") {
        const catData = catRes.value.data?.data || catRes.value.data || [];
        setCategories(Array.isArray(catData) ? catData : []);
      }

      if (subRes.status === "fulfilled") {
        const subData = subRes.value.data?.data || subRes.value.data || [];
        setSubcategories(Array.isArray(subData) ? subData : []);
      }

      if (uomRes.status === "fulfilled") {
        const uomData = uomRes.value.data?.data || uomRes.value.data || [];
        setUoms(Array.isArray(uomData) ? uomData : []);
      }
    } catch (error) {
      console.error("Error fetching dropdowns:", error);
    }
  };

  const fetchItems = async (page = 1) => {
    if (!hospital_id) return;
    setLoading(true);
    try {
      const params = {
        hospital_id,
        page,
        limit: itemsPerPage,
        sortBy: "created_at",
        sortOrder: "DESC",
      };

      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (categoryFilter) params.category_id = categoryFilter;
      if (subcategoryFilter) params.subcategory_id = subcategoryFilter;
      if (uomFilter) params.uom_id = uomFilter;
      if (assetFilter !== "") params.is_asset = assetFilter;
      if (issueableFilter !== "") params.is_issueable = issueableFilter;

      const response = await itemMasterAPI.getItems(params);
      if (response.data && response.data.success) {
        setItems(response.data.data || []);
        setPagination(
          response.data.pagination || {
            total: 0,
            page: 1,
            limit: itemsPerPage,
            pages: 1,
          }
        );
      } else {
        setItems([]);
      }
    } catch (error) {
      console.error("Error fetching items:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to fetch items",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  // Subcategories filtered for form / filter
  const getSubcategoriesForCategory = (catId) => {
    if (!catId) return subcategories;
    return subcategories.filter(
      (sub) => String(sub.category_id) === String(catId)
    );
  };

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Avatar initial color generator
  const getItemAvatar = (item) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#dc2626", "#0284c7"];
    const color = colors[(item.item_id || 0) % colors.length];
    return (
      <Avatar
        size="sm"
        name={item.item_name}
        bg={color}
        color="white"
        icon={<FaCube fontSize="12px" />}
      />
    );
  };

  // Open view modal
  const handleViewItem = (item) => {
    setSelectedItem(item);
    setIsViewOpen(true);
  };

  // Open create modal
  const handleOpenCreateModal = () => {
    setIsEditMode(false);
    setSelectedItem(null);
    setFormData(initialFormState);
    setFormErrors({});
    setSelectedHsnCategory("");
    setSelectedHsnCode("");
    setSelectedHsnItem(null);
    setIsFormOpen(true);
  };

  // Open edit modal
  const handleOpenEditModal = (item) => {
    setIsEditMode(true);
    setSelectedItem(item);
    setFormData({
      item_code: item.item_code || "",
      item_name: item.item_name || "",
      category_id: item.category_id ? String(item.category_id) : "",
      subcategory_id: item.subcategory_id ? String(item.subcategory_id) : "",
      uom_id: item.uom_id ? String(item.uom_id) : "",
      hsn_code: item.hsn_code || "",
      description: item.description || "",
      is_asset: Boolean(item.is_asset),
      is_issueable: Boolean(item.is_issueable),
    });
    setFormErrors({});
    const foundHsn = findHsnByCode(item.hsn_code);
    setSelectedHsnItem(foundHsn);
    if (foundHsn) {
      setSelectedHsnCategory(foundHsn.categoryId);
      setSelectedHsnCode(foundHsn.code);
    } else {
      setSelectedHsnCategory("");
      setSelectedHsnCode(item.hsn_code || "");
    }
    setIsViewOpen(false);
    setIsFormOpen(true);
  };

  // Form validation
  const validateForm = () => {
    const errors = {};
    if (!formData.item_code.trim()) errors.item_code = "Item code is required";
    if (!formData.item_name.trim()) errors.item_name = "Item name is required";
    if (!formData.category_id) errors.category_id = "Category is required";
    if (!formData.uom_id) errors.uom_id = "UOM is required";
    if (!formData.hsn_code.trim()) errors.hsn_code = "HSN code is required";

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save form (Create or Update)
  const handleSaveItem = async () => {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        hospital_id,
        item_code: formData.item_code.trim(),
        item_name: formData.item_name.trim(),
        category_id: parseInt(formData.category_id, 10),
        subcategory_id: formData.subcategory_id
          ? parseInt(formData.subcategory_id, 10)
          : null,
        uom_id: parseInt(formData.uom_id, 10),
        hsn_code: formData.hsn_code.trim(),
        description: formData.description?.trim() || null,
        is_asset: Boolean(formData.is_asset),
        is_issueable: Boolean(formData.is_issueable),
      };

      if (isEditMode && selectedItem) {
        const res = await itemMasterAPI.updateItem(selectedItem.item_id, payload);
        toast({
          title: "Item updated",
          description: res.data?.message || "Item updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        const res = await itemMasterAPI.createItem(payload);
        toast({
          title: "Item created",
          description: res.data?.message || "Item created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      setIsFormOpen(false);
      setSelectedItem(null);
      setFormData(initialFormState);
      fetchItems(currentPage);
    } catch (error) {
      console.error("Error saving item:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Failed to save item",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete item handler
  const handleDeleteItem = async () => {
    if (!deleteItemTarget) return;

    try {
      await itemMasterAPI.deleteItem(deleteItemTarget.item_id);
      toast({
        title: "Item removed",
        description: `"${deleteItemTarget.item_name}" deleted successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onDeleteClose();
      setDeleteItemTarget(null);
      // If last item on page, go to previous page
      if (items.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      } else {
        fetchItems(currentPage);
      }
    } catch (error) {
      console.error("Error deleting item:", error);
      toast({
        title: "Cannot delete item",
        description:
          error.response?.data?.message ||
          "Failed to delete item because it might be referenced by other records.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
      onDeleteClose();
    }
  };

  // Reset filters
  const handleClearFilters = () => {
    setSearchTerm("");
    setCategoryFilter("");
    setSubcategoryFilter("");
    setUomFilter("");
    setAssetFilter("");
    setIssueableFilter("");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchTerm || categoryFilter || subcategoryFilter || uomFilter || assetFilter !== "" || issueableFilter !== "";

  // View Modal Key-Value Field Row
  const FieldRow = ({ label, value }) => (
    <Flex
      justify="space-between"
      align="baseline"
      py="8px"
      borderBottom="1px solid #f0f2f5"
    >
      <Text
        fontSize="12px"
        fontWeight="500"
        color="#7f8c9b"
        flexShrink={0}
        mr="16px"
      >
        {label}
      </Text>
      <Text
        fontSize="13px"
        fontWeight="400"
        color="#2c3e50"
        textAlign="right"
        wordBreak="break-word"
        lineHeight="1.4"
      >
        {value || "—"}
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
        borderBottom="1px solid #e8ecf1"
      >
        {label}
      </Text>
      {children}
    </Box>
  );

  // Common input styles matching Patients.jsx & EditFormModal
  const inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #e8ecf1",
    borderRadius: "6px",
    fontSize: "13px",
    color: "#2c3e50",
    h: "34px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#1a73e8",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  const selectStyles = {
    bg: "#fafbfc",
    border: "1px solid #e8ecf1",
    borderRadius: "6px",
    fontSize: "13px",
    color: "#2c3e50",
    h: "34px",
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
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.2"
            >
              Item Master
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
                {pagination.total || items.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Manage inventory item catalog, categories, HSN codes, and units of measurement
          </Text>
        </Box>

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
          onClick={handleOpenCreateModal}
        >
          New Item
        </Button>
      </Flex>

      {/* ── Search + Filters Bar ── */}
      <Flex
        mb="16px"
        gap="10px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
        wrap="wrap"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by code, item name, HSN, description…"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="200px"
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

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Category Filter */}
        <Select
          size="sm"
          w="160px"
          h="30px"
          fontSize="12px"
          color="#2c3e50"
          borderColor="#e8ecf1"
          borderRadius="6px"
          bg="#fafbfc"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setSubcategoryFilter("");
            setCurrentPage(1);
          }}
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.category_id} value={cat.category_id}>
              {cat.category_name}
            </option>
          ))}
        </Select>

        {/* Subcategory Filter */}
        <Select
          size="sm"
          w="160px"
          h="30px"
          fontSize="12px"
          color="#2c3e50"
          borderColor="#e8ecf1"
          borderRadius="6px"
          bg="#fafbfc"
          value={subcategoryFilter}
          onChange={(e) => {
            setSubcategoryFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="">All Subcategories</option>
          {getSubcategoriesForCategory(categoryFilter).map((sub) => (
            <option key={sub.subcategory_id} value={sub.subcategory_id}>
              {sub.subcategory_name}
            </option>
          ))}
        </Select>

        {/* UOM Filter */}
        <Select
          size="sm"
          w="140px"
          h="30px"
          fontSize="12px"
          color="#2c3e50"
          borderColor="#e8ecf1"
          borderRadius="6px"
          bg="#fafbfc"
          value={uomFilter}
          onChange={(e) => {
            setUomFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="">All UOMs</option>
          {uoms.map((u) => (
            <option key={u.uom_id} value={u.uom_id}>
              {u.uom_name} {u.unit ? `(${u.unit})` : ""}
            </option>
          ))}
        </Select>

        {/* Asset Filter */}
        <Select
          size="sm"
          w="130px"
          h="30px"
          fontSize="12px"
          color="#2c3e50"
          borderColor="#e8ecf1"
          borderRadius="6px"
          bg="#fafbfc"
          value={assetFilter}
          onChange={(e) => {
            setAssetFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="">All Types</option>
          <option value="true">Assets Only</option>
          <option value="false">Consumables</option>
        </Select>

        {/* Issueable Filter */}
        <Select
          size="sm"
          w="135px"
          h="30px"
          fontSize="12px"
          color="#2c3e50"
          borderColor="#e8ecf1"
          borderRadius="6px"
          bg="#fafbfc"
          value={issueableFilter}
          onChange={(e) => {
            setIssueableFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="">All Issuance</option>
          <option value="true">Issueable Only</option>
          <option value="false">Non-Issueable</option>
        </Select>

        {hasActiveFilters && (
          <Button
            size="sm"
            h="28px"
            px="10px"
            variant="ghost"
            fontSize="11px"
            color="#dc2626"
            onClick={handleClearFilters}
            _hover={{ bg: "#fef2f2" }}
          >
            Clear Filters
          </Button>
        )}

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        <Text
          fontSize="11px"
          color="#7f8c9b"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {items.length} of {pagination.total || items.length}
        </Text>
      </Flex>

      {/* ── Table Loading Spinner ── */}
      {loading ? (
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
              Loading inventory items…
            </Text>
          </VStack>
        </Flex>
      ) : items.length > 0 ? (
        /* ── Items Table ── */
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
                  Item
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Category / Subcategory
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  HSN Code
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  UOM / Unit
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Asset / Issuance
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Description
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Created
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
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.map((item) => (
                <Tr
                  key={item.item_id}
                  _hover={{ bg: "#f8f9fb" }}
                  transition="background 0.1s"
                  borderBottom="1px solid #f0f2f5"
                  cursor="pointer"
                  onClick={() => handleViewItem(item)}
                >
                  {/* Item (Avatar + Name + Code) */}
                  <Td py="10px" pl="16px">
                    <HStack spacing="10px">
                      {getItemAvatar(item)}
                      <Box>
                        <Text
                          fontSize="12.5px"
                          fontWeight="500"
                          color="#2c3e50"
                          lineHeight="1.3"
                        >
                          {item.item_name}
                        </Text>
                        <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                          CODE:{" "}
                          <Text as="span" fontWeight="600" color="#1a73e8">
                            {item.item_code}
                          </Text>
                        </Text>
                      </Box>
                    </HStack>
                  </Td>

                  {/* Category / Subcategory */}
                  <Td py="10px">
                    <Flex
                      bg="#e8f0fe"
                      borderRadius="4px"
                      px="6px"
                      py="2px"
                      display="inline-flex"
                      align="center"
                      gap="4px"
                      mb="2px"
                    >
                      <Box w="3px" h="3px" borderRadius="50%" bg="#1a73e8" />
                      <Text fontSize="11px" fontWeight="500" color="#1a73e8">
                        {item.category_name || "—"}
                      </Text>
                    </Flex>
                    {item.subcategory_name && (
                      <Text
                        fontSize="11px"
                        color="#7f8c9b"
                        lineHeight="1.3"
                        noOfLines={1}
                      >
                        {item.subcategory_name}
                      </Text>
                    )}
                  </Td>

                  {/* HSN Code */}
                  <Td py="10px">
                    <Text
                      fontSize="11.5px"
                      fontFamily="monospace"
                      fontWeight="600"
                      color="#475569"
                      bg="#f1f5f9"
                      px="6px"
                      py="2px"
                      borderRadius="4px"
                      display="inline-block"
                    >
                      {item.hsn_code || "—"}
                    </Text>
                  </Td>

                  {/* UOM / Unit */}
                  <Td py="10px">
                    <HStack spacing="4px">
                      <Text fontSize="12px" color="#2c3e50" fontWeight="500">
                        {item.uom_name || "—"}
                      </Text>
                      {item.unit && (
                        <Text fontSize="11px" color="#7f8c9b">
                          ({item.unit})
                        </Text>
                      )}
                    </HStack>
                  </Td>

                  {/* Asset / Issuance Policy */}
                  <Td py="10px">
                    <VStack align="flex-start" spacing="4px">
                      {item.is_asset ? (
                        <Tag
                          size="sm"
                          bg="#eff6ff"
                          color="#1d4ed8"
                          border="1px solid #bfdbfe"
                          borderRadius="4px"
                          px="6px"
                          py="1px"
                          fontWeight="600"
                        >
                          <TagLeftIcon as={FaCube} boxSize="10px" />
                          Asset
                        </Tag>
                      ) : (
                        <Tag
                          size="sm"
                          bg="#f8fafc"
                          color="#64748b"
                          border="1px solid #e2e8f0"
                          borderRadius="4px"
                          px="6px"
                          py="1px"
                          fontWeight="500"
                        >
                          Consumable
                        </Tag>
                      )}

                      {item.is_issueable ? (
                        <Tag
                          size="sm"
                          bg="#f0fdf4"
                          color="#15803d"
                          border="1px solid #bbf7d0"
                          borderRadius="4px"
                          px="6px"
                          py="1px"
                          fontWeight="600"
                        >
                          <TagLeftIcon as={FaCheck} boxSize="9px" />
                          Issueable
                        </Tag>
                      ) : (
                        <Tag
                          size="sm"
                          bg="#fef2f2"
                          color="#991b1b"
                          border="1px solid #fecaca"
                          borderRadius="4px"
                          px="6px"
                          py="1px"
                          fontWeight="500"
                        >
                          Non-Issueable
                        </Tag>
                      )}
                    </VStack>
                  </Td>

                  {/* Description */}
                  <Td py="10px">
                    <Text
                      fontSize="11.5px"
                      color="#5f6b7a"
                      noOfLines={1}
                      maxW="200px"
                    >
                      {item.description || "—"}
                    </Text>
                  </Td>

                  {/* Created Date */}
                  <Td py="10px">
                    <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                      {formatDate(item.created_at)}
                    </Text>
                  </Td>

                  {/* Actions */}
                  <Td py="10px" onClick={(e) => e.stopPropagation()}>
                    <HStack spacing="2px" justify="center">
                      <Tooltip label="View Item" hasArrow placement="top">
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
                          onClick={() => handleViewItem(item)}
                          aria-label="View"
                        />
                      </Tooltip>
                      <Tooltip label="Edit Item" hasArrow placement="top">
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
                          onClick={() => handleOpenEditModal(item)}
                          aria-label="Edit"
                        />
                      </Tooltip>
                      <Tooltip label="Delete Item" hasArrow placement="top">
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
                          onClick={() => {
                            setDeleteItemTarget(item);
                            onDeleteOpen();
                          }}
                          aria-label="Delete"
                        />
                      </Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>

          {/* ── Pagination Controls ── */}
          <Flex
            justify="space-between"
            align="center"
            px="16px"
            py="10px"
            borderTop="1px solid #e8ecf1"
            bg="#fafbfc"
          >
            <HStack spacing="12px">
              <Text fontSize="11.5px" color="#7f8c9b">
                Showing{" "}
                {pagination.total > 0
                  ? (currentPage - 1) * itemsPerPage + 1
                  : 0}{" "}
                to{" "}
                {Math.min(currentPage * itemsPerPage, pagination.total || 0)}{" "}
                of {pagination.total || items.length} items
              </Text>

              <HStack spacing="6px">
                <Text fontSize="11px" color="#7f8c9b">
                  Rows:
                </Text>
                <Select
                  size="xs"
                  w="65px"
                  h="24px"
                  fontSize="11px"
                  borderRadius="4px"
                  borderColor="#e8ecf1"
                  bg="white"
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </Select>
              </HStack>
            </HStack>

            <HStack spacing="6px">
              <Button
                size="sm"
                h="28px"
                px="10px"
                fontSize="11.5px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                isDisabled={currentPage <= 1}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                _hover={{ bg: "#f5f7fa" }}
              >
                Previous
              </Button>
              <Text fontSize="11.5px" color="#5f6b7a" px="4px">
                Page {currentPage} of {pagination.pages || 1}
              </Text>
              <Button
                size="sm"
                h="28px"
                px="10px"
                fontSize="11.5px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                isDisabled={currentPage >= (pagination.pages || 1)}
                onClick={() =>
                  setCurrentPage((prev) =>
                    Math.min(prev + 1, pagination.pages || 1)
                  )
                }
                _hover={{ bg: "#f5f7fa" }}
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
              <Icon as={FaBoxes} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {hasActiveFilters
                ? "No items match your filters"
                : "No inventory items yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {hasActiveFilters
                ? "Try clearing or adjusting your search filters"
                : "Add your first item to get started"}
            </Text>
            {!hasActiveFilters && (
              <Button
                bg="#1a73e8"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#1557b0" }}
                mt="8px"
                onClick={handleOpenCreateModal}
              >
                New Item
              </Button>
            )}
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                color="#5f6b7a"
                borderColor="#d0d5dd"
                mt="8px"
                onClick={handleClearFilters}
              >
                Clear Filters
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── View Item Modal (DialogModal Style) ── */}
      <Modal
        isOpen={isViewOpen}
        onClose={() => setIsViewOpen(false)}
        isCentered
        size="xl"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
          maxW="800px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 80px)"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #e8ecf1"
            align="center"
            gap="14px"
          >
            {selectedItem && getItemAvatar(selectedItem)}
            <Box flex="1" minW="0">
              <Text
                fontSize="16px"
                fontWeight="600"
                color="#2c3e50"
                lineHeight="1.3"
                noOfLines={1}
              >
                {selectedItem?.item_name || "Item Details"}
              </Text>
              {selectedItem && (
                <Text fontSize="12px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                  Item Code:{" "}
                  <Text as="span" fontWeight="600" color="#1a73e8">
                    {selectedItem.item_code}
                  </Text>
                </Text>
              )}
            </Box>

            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="3px"
              align="center"
              gap="5px"
            >
              <Box w="6px" h="6px" borderRadius="50%" bg="#27ae60" />
              <Text fontSize="11px" fontWeight="500" color="#1a73e8">
                Active Item
              </Text>
            </Flex>

            <ModalCloseButton
              position="static"
              size="sm"
              w="28px"
              h="28px"
              ml="8px"
              color="#7f8c9b"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
            />
          </Flex>

          {/* Body */}
          <Box px="24px" py="20px" overflowY="auto" maxH="calc(100vh - 200px)">
            {selectedItem && (
              <VStack spacing="20px" align="stretch">
                {/* Summary quick bar */}
                <Flex
                  gap="20px"
                  px="16px"
                  py="12px"
                  bg="#f8f9fb"
                  borderRadius="8px"
                  border="1px solid #e8ecf1"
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
                      Category
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="500">
                      {selectedItem.category_name || "—"}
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
                      Subcategory
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="500">
                      {selectedItem.subcategory_name || "—"}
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
                      UOM
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="500">
                      {selectedItem.uom_name || "—"}{" "}
                      {selectedItem.unit ? `(${selectedItem.unit})` : ""}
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
                      HSN
                    </Text>
                    <Text
                      fontSize="12px"
                      fontFamily="monospace"
                      fontWeight="600"
                      color="#475569"
                    >
                      {selectedItem.hsn_code || "—"}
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
                      Type
                    </Text>
                    {selectedItem.is_asset ? (
                      <Tag size="sm" bg="#eff6ff" color="#1d4ed8" border="1px solid #bfdbfe" borderRadius="4px" px="6px" py="1px" fontWeight="600">
                        <TagLeftIcon as={FaCube} boxSize="10px" /> Asset Item
                      </Tag>
                    ) : (
                      <Tag size="sm" bg="#f8fafc" color="#64748b" border="1px solid #e2e8f0" borderRadius="4px" px="6px" py="1px" fontWeight="500">
                        Consumable
                      </Tag>
                    )}
                  </Flex>

                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Issuance
                    </Text>
                    {selectedItem.is_issueable ? (
                      <Tag size="sm" bg="#f0fdf4" color="#15803d" border="1px solid #bbf7d0" borderRadius="4px" px="6px" py="1px" fontWeight="600">
                        <TagLeftIcon as={FaCheck} boxSize="9px" /> Issueable
                      </Tag>
                    ) : (
                      <Tag size="sm" bg="#fef2f2" color="#b91c1c" border="1px solid #fecaca" borderRadius="4px" px="6px" py="1px" fontWeight="500">
                        Non-Issueable
                      </Tag>
                    )}
                  </Flex>
                </Flex>

                {/* Two Column Layout */}
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="24px">
                  <VStack spacing="16px" align="stretch">
                    <SectionBlock label="Item Specifications">
                      <FieldRow label="Item ID" value={selectedItem.item_id} />
                      <FieldRow
                        label="Item Code"
                        value={selectedItem.item_code}
                      />
                      <FieldRow
                        label="Item Name"
                        value={selectedItem.item_name}
                      />
                      <FieldRow
                        label="HSN Code"
                        value={selectedItem.hsn_code}
                      />
                      {findHsnByCode(selectedItem.hsn_code) && (
                        <FieldRow
                          label="HSN Description"
                          value={findHsnByCode(selectedItem.hsn_code)?.name}
                        />
                      )}
                      <FieldRow
                        label="Description"
                        value={selectedItem.description}
                      />
                    </SectionBlock>
                  </VStack>

                  <VStack spacing="16px" align="stretch">
                    <SectionBlock label="Classification & Unit">
                      <FieldRow
                        label="Category"
                        value={selectedItem.category_name}
                      />
                      <FieldRow
                        label="Subcategory"
                        value={selectedItem.subcategory_name}
                      />
                      <FieldRow
                        label="Unit of Measure (UOM)"
                        value={selectedItem.uom_name}
                      />
                      <FieldRow
                        label="Unit Symbol"
                        value={selectedItem.unit}
                      />
                      <FieldRow
                        label="Asset Tracking"
                        value={selectedItem.is_asset ? "Yes (Tracked as Asset in GRN)" : "No (Consumable Stock)"}
                      />
                      <FieldRow
                        label="Issuance Status"
                        value={selectedItem.is_issueable ? "Yes (Issueable to Wards/Depts)" : "No (Non-Issueable)"}
                      />
                    </SectionBlock>

                    <SectionBlock label="System & Audit">
                      <FieldRow
                        label="Hospital"
                        value={
                          selectedItem.hospital_name ||
                          `ID: ${selectedItem.hospital_id}`
                        }
                      />
                      <FieldRow
                        label="Created At"
                        value={formatDate(selectedItem.created_at)}
                      />
                      <FieldRow
                        label="Last Updated"
                        value={formatDate(selectedItem.updated_at)}
                      />
                    </SectionBlock>
                  </VStack>
                </Grid>
              </VStack>
            )}
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
            justify="flex-end"
            gap="10px"
          >
            <Button
              variant="outline"
              onClick={() => setIsViewOpen(false)}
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
              bg="#1a73e8"
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              _active={{ bg: "#0d47a1" }}
              leftIcon={<FaEdit fontSize="11px" />}
              onClick={() => handleOpenEditModal(selectedItem)}
            >
              Edit Item
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ── Create / Edit Form Modal (EditFormModal Style) ── */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        isCentered
        size="lg"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
          maxW="680px"
          w="calc(100% - 48px)"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #e8ecf1"
            align="center"
            gap="14px"
          >
            <Box
              w="32px"
              h="32px"
              borderRadius="8px"
              bg="#e8f0fe"
              color="#1a73e8"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={isEditMode ? FaEdit : FaPlus} boxSize={3.5} />
            </Box>
            <Box flex="1" minW="0">
              <Text
                fontSize="15px"
                fontWeight="600"
                color="#2c3e50"
                lineHeight="1.3"
              >
                {isEditMode ? "Edit Item" : "New Item"}
              </Text>
              <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                {isEditMode
                  ? `Updating ${selectedItem?.item_name || "item"}`
                  : "Add a new inventory master record"}
              </Text>
            </Box>

            <Text
              fontSize="10px"
              fontWeight="500"
              color="#7f8c9b"
              bg="#f0f2f5"
              borderRadius="4px"
              px="8px"
              py="3px"
            >
              {isEditMode ? "Editing" : "Creating"}
            </Text>

            <ModalCloseButton
              position="static"
              size="sm"
              w="28px"
              h="28px"
              ml="8px"
              color="#7f8c9b"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
            />
          </Flex>

          {/* Body */}
          <Box px="24px" py="20px" maxH="calc(100vh - 200px)" overflowY="auto">
            <Grid templateColumns="repeat(2, 1fr)" gap="16px">
              {/* Item Code */}
              <GridItem colSpan={{ base: 2, sm: 1 }}>
                <FormControl isRequired isInvalid={!!formErrors.item_code}>
                  <FormLabel
                    fontSize="11.5px"
                    fontWeight="500"
                    color="#7f8c9b"
                    mb="6px"
                  >
                    Item Code
                  </FormLabel>
                  <Input
                    placeholder="e.g. MED-001, GLOV-75"
                    value={formData.item_code}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        item_code: e.target.value.toUpperCase(),
                      })
                    }
                    sx={inputStyles}
                  />
                  {formErrors.item_code && (
                    <FormErrorMessage fontSize="11px">
                      {formErrors.item_code}
                    </FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>

              {/* Item Name */}
              <GridItem colSpan={{ base: 2, sm: 1 }}>
                <FormControl isRequired isInvalid={!!formErrors.item_name}>
                  <FormLabel
                    fontSize="11.5px"
                    fontWeight="500"
                    color="#7f8c9b"
                    mb="6px"
                  >
                    Item Name
                  </FormLabel>
                  <Input
                    placeholder="e.g. Paracetamol 500mg, Examination Gloves Medium"
                    value={formData.item_name}
                    onChange={(e) =>
                      setFormData({ ...formData, item_name: e.target.value })
                    }
                    sx={inputStyles}
                  />
                  {formErrors.item_name && (
                    <FormErrorMessage fontSize="11px">
                      {formErrors.item_name}
                    </FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>

              {/* HSN Code Lookup & Selector (Free Harmonized System API) */}
              <GridItem colSpan={2}>
                <Box
                  bg="#f8f9fb"
                  border="1px solid #e8ecf1"
                  borderRadius="8px"
                  p="14px"
                >
                  <Flex justify="space-between" align="center" mb="12px">
                    <HStack spacing="6px">
                      <Icon as={FaTag} color="#1a73e8" fontSize="12px" />
                      <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                        HSN / SAC Code Selection
                      </Text>
                    </HStack>
                    <Flex align="center" gap="6px">
                      <Box
                        w="6px"
                        h="6px"
                        borderRadius="50%"
                        bg={isHsnLoading ? "#f59e0b" : "#10b981"}
                      />
                      <Text fontSize="10px" color="#7f8c9b" fontWeight="500">
                        {isHsnLoading
                          ? "Connecting to HSN API…"
                          : "Free Harmonized System API"}
                      </Text>
                    </Flex>
                  </Flex>

                  <Grid
                    templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                    gap="12px"
                    mb="10px"
                  >
                    {/* HSN Category (Chapter) */}
                    <GridItem colSpan={1}>
                      <FormControl>
                        <FormLabel
                          fontSize="11px"
                          fontWeight="500"
                          color="#5f6b7a"
                          mb="4px"
                        >
                          1. Select HSN Category
                        </FormLabel>
                        <Select
                          placeholder="Select HSN Category / Chapter"
                          value={selectedHsnCategory}
                          onChange={(e) => {
                            const catId = e.target.value;
                            setSelectedHsnCategory(catId);
                            setSelectedHsnCode("");
                          }}
                          sx={selectStyles}
                          fontSize="12px"
                        >
                          {hsnCategories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </Select>
                      </FormControl>
                    </GridItem>

                    {/* HSN Code with Name (Filtered by Category) */}
                    <GridItem colSpan={1}>
                      <FormControl isRequired isInvalid={!!formErrors.hsn_code}>
                        <FormLabel
                          fontSize="11px"
                          fontWeight="500"
                          color="#5f6b7a"
                          mb="4px"
                        >
                          2. Select HSN Code & Name
                        </FormLabel>
                        <Select
                          placeholder={
                            selectedHsnCategory
                              ? `Select from ${availableHsnCodes.length} codes`
                              : "Pick a category first, or select code"
                          }
                          value={selectedHsnCode}
                          onChange={(e) => {
                            const code = e.target.value;
                            handleSelectHsnCode(code);
                          }}
                          sx={selectStyles}
                          fontSize="12px"
                        >
                          {availableHsnCodes.slice(0, 150).map((item) => (
                            <option key={item.code} value={item.code}>
                              {item.code} - {item.name.length > 55 ? `${item.name.slice(0, 55)}…` : item.name}
                            </option>
                          ))}
                        </Select>
                      </FormControl>
                    </GridItem>
                  </Grid>

                  {/* Confirmed HSN Code and Details Tag */}
                  <Grid
                    templateColumns={{ base: "1fr", md: "160px 1fr" }}
                    gap="12px"
                    alignItems="center"
                  >
                    <GridItem colSpan={1}>
                      <FormControl isRequired isInvalid={!!formErrors.hsn_code}>
                        <FormLabel
                          fontSize="11px"
                          fontWeight="500"
                          color="#5f6b7a"
                          mb="4px"
                        >
                          Confirmed HSN Code
                        </FormLabel>
                        <Input
                          placeholder="e.g. 300490"
                          value={formData.hsn_code}
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            setFormData((prev) => ({ ...prev, hsn_code: val }));
                            setSelectedHsnCode(val);
                            const found = findHsnByCode(val);
                            setSelectedHsnItem(found);
                            if (found) setSelectedHsnCategory(found.categoryId);
                            if (formErrors.hsn_code) {
                              setFormErrors((prev) => ({ ...prev, hsn_code: null }));
                            }
                          }}
                          sx={inputStyles}
                          fontFamily="monospace"
                          fontWeight="600"
                        />
                        {formErrors.hsn_code && (
                          <FormErrorMessage fontSize="11px">
                            {formErrors.hsn_code}
                          </FormErrorMessage>
                        )}
                      </FormControl>
                    </GridItem>

                    <GridItem colSpan={1}>
                      {selectedHsnItem ? (
                        <Flex
                          bg="#e8f0fe"
                          border="1px solid #c2e7ff"
                          borderRadius="6px"
                          p="8px 12px"
                          mt={{ base: "2px", md: "20px" }}
                          align="center"
                          justify="space-between"
                        >
                          <Box pr="8px">
                            <Text
                              fontSize="10px"
                              fontWeight="700"
                              color="#1a73e8"
                              letterSpacing="0.04em"
                            >
                              HSN {selectedHsnItem.code}
                            </Text>
                            <Text
                              fontSize="11.5px"
                              color="#2c3e50"
                              lineHeight="1.3"
                              noOfLines={2}
                            >
                              {selectedHsnItem.name}
                            </Text>
                          </Box>
                          <Button
                            size="xs"
                            h="20px"
                            px="6px"
                            variant="ghost"
                            color="#7f8c9b"
                            onClick={() => {
                              setSelectedHsnItem(null);
                              setSelectedHsnCode("");
                              setFormData((prev) => ({ ...prev, hsn_code: "" }));
                            }}
                            _hover={{ bg: "#d0e1fd", color: "#1a73e8" }}
                          >
                            ×
                          </Button>
                        </Flex>
                      ) : (
                        <Box mt={{ base: "2px", md: "20px" }}>
                          <Text fontSize="11px" color="#7f8c9b">
                            Choose an HSN category above to pick from official GST medical & inventory codes, or enter a custom code directly.
                          </Text>
                        </Box>
                      )}
                    </GridItem>
                  </Grid>
                </Box>
              </GridItem>

              {/* Category */}
              <GridItem colSpan={{ base: 2, sm: 1 }}>
                <FormControl isRequired isInvalid={!!formErrors.category_id}>
                  <FormLabel
                    fontSize="11.5px"
                    fontWeight="500"
                    color="#7f8c9b"
                    mb="6px"
                  >
                    Category
                  </FormLabel>
                  <Select
                    placeholder="Select Category"
                    value={formData.category_id}
                    onChange={(e) => {
                      setFormData({
                        ...formData,
                        category_id: e.target.value,
                        subcategory_id: "",
                      });
                    }}
                    sx={selectStyles}
                  >
                    {categories.map((cat) => (
                      <option key={cat.category_id} value={cat.category_id}>
                        {cat.category_name}
                      </option>
                    ))}
                  </Select>
                  {formErrors.category_id && (
                    <FormErrorMessage fontSize="11px">
                      {formErrors.category_id}
                    </FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>

              {/* Subcategory */}
              <GridItem colSpan={{ base: 2, sm: 1 }}>
                <FormControl>
                  <FormLabel
                    fontSize="11.5px"
                    fontWeight="500"
                    color="#7f8c9b"
                    mb="6px"
                  >
                    Subcategory (Optional)
                  </FormLabel>
                  <Select
                    placeholder="Select Subcategory"
                    value={formData.subcategory_id}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        subcategory_id: e.target.value,
                      })
                    }
                    sx={selectStyles}
                  >
                    {getSubcategoriesForCategory(formData.category_id).map(
                      (sub) => (
                        <option
                          key={sub.subcategory_id}
                          value={sub.subcategory_id}
                        >
                          {sub.subcategory_name}
                        </option>
                      )
                    )}
                  </Select>
                </FormControl>
              </GridItem>

              {/* Unit of Measurement (UOM) */}
              <GridItem colSpan={2}>
                <FormControl isRequired isInvalid={!!formErrors.uom_id}>
                  <FormLabel
                    fontSize="11.5px"
                    fontWeight="500"
                    color="#7f8c9b"
                    mb="6px"
                  >
                    Unit of Measurement (UOM)
                  </FormLabel>
                  <Select
                    placeholder="Select UOM"
                    value={formData.uom_id}
                    onChange={(e) =>
                      setFormData({ ...formData, uom_id: e.target.value })
                    }
                    sx={selectStyles}
                  >
                    {uoms.map((u) => (
                      <option key={u.uom_id} value={u.uom_id}>
                        {u.uom_name} {u.unit ? `(${u.unit})` : ""}
                      </option>
                    ))}
                  </Select>
                  {formErrors.uom_id && (
                    <FormErrorMessage fontSize="11px">
                      {formErrors.uom_id}
                    </FormErrorMessage>
                  )}
                </FormControl>
              </GridItem>

              {/* Asset & Issuance Policy Configuration */}
              <GridItem colSpan={2}>
                <Box
                  p="14px"
                  bg="#fafbfc"
                  border="1px solid #e8ecf1"
                  borderRadius="8px"
                >
                  <Text
                    fontSize="11px"
                    fontWeight="600"
                    color="#475569"
                    textTransform="uppercase"
                    letterSpacing="0.05em"
                    mb="10px"
                  >
                    Inventory & Asset Policy
                  </Text>
                  <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap="12px">
                    {/* Is Asset Checkbox Card */}
                    <Box
                      p="12px"
                      bg={formData.is_asset ? "#eff6ff" : "white"}
                      border="1px solid"
                      borderColor={formData.is_asset ? "#93c5fd" : "#e8ecf1"}
                      borderRadius="6px"
                      cursor="pointer"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          is_asset: !prev.is_asset,
                        }))
                      }
                      transition="all 0.15s ease"
                    >
                      <HStack justify="space-between" align="center" mb="4px">
                        <HStack spacing="6px">
                          <Icon as={FaCube} color={formData.is_asset ? "#2563eb" : "#94a3b8"} boxSize={3.5} />
                          <Text
                            fontSize="12.5px"
                            fontWeight="600"
                            color={formData.is_asset ? "#1e40af" : "#2c3e50"}
                          >
                            Fixed Asset Item
                          </Text>
                        </HStack>
                        <Switch
                          colorScheme="blue"
                          size="sm"
                          isChecked={formData.is_asset}
                          onChange={(e) => {
                            e.stopPropagation();
                            setFormData((prev) => ({
                              ...prev,
                              is_asset: e.target.checked,
                            }));
                          }}
                        />
                      </HStack>
                      <Text fontSize="11px" color={formData.is_asset ? "#3b82f6" : "#7f8c9b"} lineHeight="1.3">
                        On GRN entry, automatically registers unit records in the Assets register with unique asset codes.
                      </Text>
                    </Box>

                    {/* Is Issueable Checkbox Card */}
                    <Box
                      p="12px"
                      bg={formData.is_issueable ? "#f0fdf4" : "white"}
                      border="1px solid"
                      borderColor={formData.is_issueable ? "#86efac" : "#e8ecf1"}
                      borderRadius="6px"
                      cursor="pointer"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          is_issueable: !prev.is_issueable,
                        }))
                      }
                      transition="all 0.15s ease"
                    >
                      <HStack justify="space-between" align="center" mb="4px">
                        <HStack spacing="6px">
                          <Icon as={FaCheckCircle} color={formData.is_issueable ? "#16a34a" : "#94a3b8"} boxSize={3.5} />
                          <Text
                            fontSize="12.5px"
                            fontWeight="600"
                            color={formData.is_issueable ? "#14532d" : "#2c3e50"}
                          >
                            Issueable Item
                          </Text>
                        </HStack>
                        <Switch
                          colorScheme="green"
                          size="sm"
                          isChecked={formData.is_issueable}
                          onChange={(e) => {
                            e.stopPropagation();
                            setFormData((prev) => ({
                              ...prev,
                              is_issueable: e.target.checked,
                            }));
                          }}
                        />
                      </HStack>
                      <Text fontSize="11px" color={formData.is_issueable ? "#16a34a" : "#7f8c9b"} lineHeight="1.3">
                        Can be issued to hospital wards, clinical departments, and staff requisitions.
                      </Text>
                    </Box>
                  </Grid>
                </Box>
              </GridItem>

              {/* Description */}
              <GridItem colSpan={2}>
                <FormControl>
                  <FormLabel
                    fontSize="11.5px"
                    fontWeight="500"
                    color="#7f8c9b"
                    mb="6px"
                  >
                    Description
                  </FormLabel>
                  <Textarea
                    placeholder="Add item specifications, storage notes, or manufacturer details..."
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    rows={3}
                    bg="#fafbfc"
                    border="1px solid #e8ecf1"
                    borderRadius="6px"
                    fontSize="13px"
                    color="#2c3e50"
                    _hover={{ borderColor: "#d0d5dd" }}
                    _focus={{
                      borderColor: "#1a73e8",
                      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
                      bg: "white",
                    }}
                  />
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
            justify="flex-end"
            gap="10px"
          >
            <Button
              variant="outline"
              onClick={() => setIsFormOpen(false)}
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
              isDisabled={submitting}
            >
              Cancel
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
              _active={{ bg: "#0d47a1" }}
              isLoading={submitting}
              loadingText={isEditMode ? "Saving…" : "Creating…"}
              onClick={handleSaveItem}
            >
              {isEditMode ? "Save Changes" : "Create Item"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation Dialog (AlertDialog) ── */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #e8ecf1"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#2c3e50"
              pb="8px"
            >
              Delete Item
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete item{" "}
              <Text as="span" fontWeight="600" color="#2c3e50">
                "{deleteItemTarget?.item_name}"
              </Text>{" "}
              ({deleteItemTarget?.item_code})? This action cannot be undone.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={onDeleteClose}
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
                onClick={handleDeleteItem}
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

export default ItemsMaster;