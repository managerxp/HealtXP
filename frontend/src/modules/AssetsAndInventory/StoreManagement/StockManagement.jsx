import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Grid,
  GridItem,
  Button,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Badge,
  Tag,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Collapse,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Checkbox,
  Tooltip,
  useToast,
  useDisclosure,
  Icon,
  Spinner,
  Avatar,
  Divider,
} from "@chakra-ui/react";
import {
  FaBoxes,
  FaWarehouse,
  FaSearch,
  FaFilter,
  FaRedo,
  FaChevronDown,
  FaChevronUp,
  FaTag,
  FaCalendarAlt,
  FaExclamationTriangle,
  FaCheckCircle,
  FaTimesCircle,
  FaEdit,
  FaLayerGroup,
  FaCube,
  FaFileInvoice,
  FaHistory,
  FaExchangeAlt,
} from "react-icons/fa";
import { stockAPI, storeMasterAPI, itemMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const StockManagementPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // ── States ──
  const [stockList, setStockList] = useState([]);
  const [metrics, setMetrics] = useState({
    total_items: 0,
    total_variants: 0,
    total_batches: 0,
    active_stores_count: 0,
    total_stock_units: 0,
    total_selling_units: 0,
    total_internal_units: 0,
    estimated_stock_valuation: 0,
    expired_batches_count: 0,
    expiring_soon_batches_count: 0,
  });
  const [stores, setStores] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  // ── Filters ──
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStore, setSelectedStore] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all"); // 'all', 'in_stock', 'low_stock', 'out_of_stock'
  const [selectedSellingFilter, setSelectedSellingFilter] = useState("all"); // 'all', 'true', 'false'
  const [viewMode, setViewMode] = useState("grouped"); // 'grouped' or 'batches'

  // ── Accordion expanded rows state (Set of composite keys: `${item_id}_${item_varient_id}`) ──
  const [expandedRows, setExpandedRows] = useState(new Set());

  // ── Batch Edit / Adjustment Modal ──
  const adjustModal = useDisclosure();
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [adjustFormData, setAdjustFormData] = useState({
    quantity: 0,
    selling_price: "",
    is_selling_item: false,
  });
  const [isUpdatingBatch, setIsUpdatingBatch] = useState(false);

  // ── Pagination ──
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // ── Helper to format dates ──
  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // ── Helper: Expiry Warning Evaluation ──
  const getExpiryStatus = (expiryDateStr) => {
    if (!expiryDateStr || expiryDateStr.trim() === "") {
      return { status: "no_expiry", label: "No Expiry", color: "gray" };
    }
    const expiry = new Date(expiryDateStr);
    if (isNaN(expiry.getTime())) {
      return { status: "valid", label: expiryDateStr, color: "gray" };
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { status: "expired", label: "Expired", color: "red", days: diffDays };
    }
    if (diffDays <= 60) {
      return {
        status: "expiring_soon",
        label: `Expiring in ${diffDays}d`,
        color: "orange",
        days: diffDays,
      };
    }
    return { status: "valid", label: formatDate(expiryDateStr), color: "green", days: diffDays };
  };

  // ── Load Dropdowns (Stores & Categories) ──
  const loadFilterDropdowns = async () => {
    try {
      const [storesRes, catRes] = await Promise.allSettled([
        storeMasterAPI.getAllStores
          ? storeMasterAPI.getAllStores({ hospital_id, limit: 1000 })
          : storeMasterAPI.getStores({ hospital_id, limit: 1000 }),
        itemMasterAPI.getCategories(hospital_id),
      ]);

      if (storesRes.status === "fulfilled") {
        const data = storesRes.value?.data;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
          ? data.data
          : [];
        setStores(list);
      }

      if (catRes.status === "fulfilled") {
        const data = catRes.value?.data;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.categories)
          ? data.categories
          : [];
        setCategories(list);
      }
    } catch (e) {
      console.warn("Error loading filter dropdowns:", e);
    }
  };

  // ── Fetch Stock Metrics ──
  const fetchMetrics = async () => {
    setLoadingMetrics(true);
    try {
      const params = { hospital_id };
      if (selectedStore !== "all") params.store_id = selectedStore;
      const res = await stockAPI.getStockMetrics(params);
      if (res.data?.success && res.data.data) {
        setMetrics(res.data.data);
      }
    } catch (err) {
      console.error("Error fetching stock metrics:", err);
    } finally {
      setLoadingMetrics(false);
    }
  };

  // ── Fetch Grouped Stock (Pass hospital_id as query param) ──
  const fetchStockData = async () => {
    setLoading(true);
    try {
      const params = {
        hospital_id,
        store_id: selectedStore !== "all" ? selectedStore : undefined,
        category_id: selectedCategory !== "all" ? selectedCategory : undefined,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
        is_selling_item:
          selectedSellingFilter !== "all" ? selectedSellingFilter : undefined,
        search: searchTerm.trim() ? searchTerm.trim() : undefined,
      };

      const res = await stockAPI.getGroupedStock(params);
      if (res.data?.success && Array.isArray(res.data.data)) {
        setStockList(res.data.data);
      } else {
        setStockList([]);
      }
    } catch (error) {
      console.error("Error fetching stock records:", error);
      toast({
        title: "Error Loading Stock",
        description: error.response?.data?.message || "Failed to fetch stock records",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
      setStockList([]);
    } finally {
      setLoading(false);
    }
  };

  // Load initial dropdowns
  useEffect(() => {
    loadFilterDropdowns();
  }, [hospital_id]);

  // Refetch when filters or hospital_id changes
  useEffect(() => {
    fetchMetrics();
    fetchStockData();
    setCurrentPage(1);
  }, [
    hospital_id,
    selectedStore,
    selectedCategory,
    selectedStatus,
    selectedSellingFilter,
  ]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStockData();
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // ── Expand / Collapse Handlers ──
  const toggleRowExpansion = (compositeKey) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(compositeKey)) {
        next.delete(compositeKey);
      } else {
        next.add(compositeKey);
      }
      return next;
    });
  };

  const expandAllRows = () => {
    const allKeys = paginatedStock.map(
      (item) => `${item.item_id}_${item.item_varient_id}`
    );
    setExpandedRows(new Set(allKeys));
  };

  const collapseAllRows = () => {
    setExpandedRows(new Set());
  };

  // ── Open Batch Adjustment Modal ──
  const handleOpenAdjustModal = (batch, item) => {
    setSelectedBatch({ ...batch, item_name: item.item_name, varient_name: item.varient_name });
    setAdjustFormData({
      quantity: batch.quantity || 0,
      selling_price: batch.selling_price || "",
      is_selling_item: !!batch.is_selling_item,
    });
    adjustModal.onOpen();
  };

  // ── Save Batch Adjustment ──
  const handleSaveBatchAdjustment = async () => {
    if (!selectedBatch) return;

    if (adjustFormData.quantity < 0 || isNaN(adjustFormData.quantity)) {
      toast({
        title: "Invalid Quantity",
        description: "Quantity must be 0 or greater.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (
      adjustFormData.is_selling_item &&
      (adjustFormData.selling_price === "" ||
        Number(adjustFormData.selling_price) <= 0)
    ) {
      toast({
        title: "Selling Price Required",
        description: "Please specify a valid selling price for selling items.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsUpdatingBatch(true);
    try {
      const res = await stockAPI.updateStockBatch(selectedBatch.stock_id || selectedBatch.id, {
        quantity: parseInt(adjustFormData.quantity, 10),
        selling_price: adjustFormData.is_selling_item
          ? parseInt(adjustFormData.selling_price, 10)
          : null,
        is_selling_item: adjustFormData.is_selling_item,
      });

      if (res.data?.success) {
        toast({
          title: "Batch Updated",
          description: "Stock batch quantity and pricing updated successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        adjustModal.onClose();
        fetchStockData();
        fetchMetrics();
      }
    } catch (err) {
      console.error("Error updating batch:", err);
      toast({
        title: "Update Failed",
        description: err.response?.data?.message || "Failed to update stock batch",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsUpdatingBatch(false);
    }
  };

  // ── Client Pagination ──
  const totalPages = Math.ceil(stockList.length / pageSize) || 1;
  const paginatedStock = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return stockList.slice(start, start + pageSize);
  }, [stockList, currentPage, pageSize]);

  // Flattened batches for Flat View
  const allFlattenedBatches = useMemo(() => {
    const list = [];
    stockList.forEach((item) => {
      if (item.batches && Array.isArray(item.batches)) {
        item.batches.forEach((b) => {
          list.push({
            ...b,
            item_name: item.item_name,
            item_code: item.item_code,
            category_name: item.category_name,
            varient_name: item.varient_name,
            sku_code: item.sku_code,
            pack_size: item.pack_size,
          });
        });
      }
    });
    return list;
  }, [stockList]);

  const paginatedFlatBatches = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return allFlattenedBatches.slice(start, start + pageSize);
  }, [allFlattenedBatches, currentPage, pageSize]);

  return (
    <Box p={{ base: "14px", md: "24px" }} bg="#F1F1F1" minH="100vh">
      {/* ── HEADER ── */}
      <Flex
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "flex-start", md: "center" }}
        mb="20px"
        gap="12px"
      >
        <Box>
          <HStack spacing="10px">
            <Avatar
              size="sm"
              bg="#111111"
              color="white"
              icon={<FaBoxes fontSize="14px" />}
            />
            <Box>
              <Heading size="md" color="#161616" fontWeight="700">
                Stock & Inventory Management
              </Heading>
              <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
                Real-time stock levels grouped by Item & Variant, batch tracking, and store allocation
              </Text>
            </Box>
          </HStack>
        </Box>

        <HStack spacing="10px">
          <Button
            as={Link}
            to="/inventory/non-asset-transfers"
            size="sm"
            colorScheme="teal"
            leftIcon={<Icon as={FaExchangeAlt} fontSize="13px" />}
            fontSize="13px"
          >
            Inter-Store Transfers
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Icon as={FaRedo} fontSize="13px" />}
            onClick={() => {
              fetchStockData();
              fetchMetrics();
            }}
            isLoading={loading}
            fontSize="13px"
            bg="white"
          >
            Refresh Stock
          </Button>
        </HStack>
      </Flex>

      {/* ── KPI METRICS CARDS ── */}
      <Grid
        templateColumns={{
          base: "repeat(2, 1fr)",
          md: "repeat(3, 1fr)",
          lg: "repeat(6, 1fr)",
        }}
        gap="12px"
        mb="20px"
      >
        {/* Total Distinct Items */}
        <Box
          bg="white"
          p="14px 16px"
          borderRadius="8px"
          border="1px solid #E5E5E5"
          boxShadow="0 1px 3px rgba(0,0,0,0.03)"
        >
          <HStack justify="space-between" mb="4px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">
              Distinct Items
            </Text>
            <Icon as={FaCube} color="#2563eb" fontSize="13px" />
          </HStack>
          <Text fontSize="20px" fontWeight="700" color="#161616">
            {metrics.total_items}
          </Text>
          <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
            {metrics.total_variants} Variant profiles
          </Text>
        </Box>

        {/* Total Stock Units */}
        <Box
          bg="white"
          p="14px 16px"
          borderRadius="8px"
          border="1px solid #bbf7d0"
          bg="#ffffff"
          boxShadow="0 1px 3px rgba(0,0,0,0.03)"
        >
          <HStack justify="space-between" mb="4px">
            <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="600">
              Total Units in Stock
            </Text>
            <Icon as={FaBoxes} color="#16a34a" fontSize="13px" />
          </HStack>
          <Text fontSize="20px" fontWeight="700" color="#15803d">
            {Number(metrics.total_stock_units).toLocaleString()}
          </Text>
          <Text fontSize="13px" color="var(--hxp-green-ink)" mt="1px">
            Across {metrics.active_stores_count || 1} destination stores
          </Text>
        </Box>

        {/* Total Batches */}
        <Box
          bg="white"
          p="14px 16px"
          borderRadius="8px"
          border="1px solid #E5E5E5"
          boxShadow="0 1px 3px rgba(0,0,0,0.03)"
        >
          <HStack justify="space-between" mb="4px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">
              Active Batches
            </Text>
            <Icon as={FaLayerGroup} color="#0284c7" fontSize="13px" />
          </HStack>
          <Text fontSize="20px" fontWeight="700" color="#0369a1">
            {metrics.total_batches}
          </Text>
          <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
            Lot & GRN tracked
          </Text>
        </Box>

        {/* Selling Items Units */}
        <Box
          bg="white"
          p="14px 16px"
          borderRadius="8px"
          border="1px solid #E5E5E5"
          boxShadow="0 1px 3px rgba(0,0,0,0.03)"
        >
          <HStack justify="space-between" mb="4px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">
              Selling Items Stock
            </Text>
            <Icon as={FaTag} color="#4A3FD1" fontSize="13px" />
          </HStack>
          <Text fontSize="20px" fontWeight="700" color="#4A3FD1">
            {Number(metrics.total_selling_units).toLocaleString()}
          </Text>
          <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
            For retail / billing
          </Text>
        </Box>

        {/* Internal Hospital Consumption */}
        <Box
          bg="white"
          p="14px 16px"
          borderRadius="8px"
          border="1px solid #E5E5E5"
          boxShadow="0 1px 3px rgba(0,0,0,0.03)"
        >
          <HStack justify="space-between" mb="4px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">
              Internal Stock
            </Text>
            <Icon as={FaWarehouse} color="#92400E" fontSize="13px" />
          </HStack>
          <Text fontSize="20px" fontWeight="700" color="#b45309">
            {Number(metrics.total_internal_units).toLocaleString()}
          </Text>
          <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
            Non-selling consumption
          </Text>
        </Box>

        {/* Expiring Soon / Alerts */}
        <Box
          bg={metrics.expiring_soon_batches_count > 0 ? "#fffbeb" : "white"}
          p="14px 16px"
          borderRadius="8px"
          border={
            metrics.expiring_soon_batches_count > 0
              ? "1px solid #fde68a"
              : "1px solid #E5E5E5"
          }
          boxShadow="0 1px 3px rgba(0,0,0,0.03)"
        >
          <HStack justify="space-between" mb="4px">
            <Text
              fontSize="13px"
              color={metrics.expiring_soon_batches_count > 0 ? "#b45309" : "#6B6B75"}
              fontWeight="600"

            >
              Expiring Soon
            </Text>
            <Icon
              as={FaExclamationTriangle}
              color={metrics.expiring_soon_batches_count > 0 ? "#f59e0b" : "#94a3b8"}
              fontSize="13px"
            />
          </HStack>
          <Text
            fontSize="20px"
            fontWeight="700"
            color={metrics.expiring_soon_batches_count > 0 ? "#92400E" : "#6B6B75"}
          >
            {metrics.expiring_soon_batches_count}
          </Text>
          <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
            Within next 60 days
          </Text>
        </Box>
      </Grid>

      {/* ── FILTER TOOLBAR ── */}
      <Box
        bg="white"
        p="16px"
        borderRadius="8px"
        border="1px solid #E5E5E5"
        boxShadow="0 1px 3px rgba(0,0,0,0.02)"
        mb="16px"
      >
        <Grid
          templateColumns={{
            base: "1fr",
            md: "2fr 1fr 1fr 1fr 1fr",
          }}
          gap="10px"
          alignItems="center"
        >
          {/* Search Box */}
          <GridItem>
            <InputGroup size="sm">
              <InputLeftElement pointerEvents="none">
                <Icon as={FaSearch} color="var(--hx-muted)" fontSize="13px" />
              </InputLeftElement>
              <Input
                placeholder="Search Item Name, Code, Variant, SKU, or Batch #..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                borderRadius="6px"
                fontSize="13px"
                bg="#F1F1F1"
              />
            </InputGroup>
          </GridItem>

          {/* Store Filter */}
          <GridItem>
            <Select
              size="sm"
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
              borderRadius="6px"
              fontSize="13px"
              bg="#F1F1F1"
            >
              <option value="all">-- All Stores --</option>
              {stores.map((s) => (
                <option key={s.store_id} value={s.store_id}>
                  {s.store_name} ({s.store_code || "STORE"})
                </option>
              ))}
            </Select>
          </GridItem>

          {/* Category Filter */}
          <GridItem>
            <Select
              size="sm"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              borderRadius="6px"
              fontSize="13px"
              bg="#F1F1F1"
            >
              <option value="all">-- All Categories --</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.category_name}
                </option>
              ))}
            </Select>
          </GridItem>

          {/* Selling Item Filter */}
          <GridItem>
            <Select
              size="sm"
              value={selectedSellingFilter}
              onChange={(e) => setSelectedSellingFilter(e.target.value)}
              borderRadius="6px"
              fontSize="13px"
              bg="#F1F1F1"
            >
              <option value="all">-- All Item Types --</option>
              <option value="true">Selling Items (Billable)</option>
              <option value="false">Internal Only (Consumption)</option>
            </Select>
          </GridItem>

          {/* Stock Status Filter */}
          <GridItem>
            <Select
              size="sm"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              borderRadius="6px"
              fontSize="13px"
              bg="#F1F1F1"
            >
              <option value="all">-- Stock Status --</option>
              <option value="in_stock">In Stock (&gt; 0)</option>
              <option value="low_stock">Low Stock (≤ 20)</option>
              <option value="out_of_stock">Out of Stock (0)</option>
            </Select>
          </GridItem>
        </Grid>

        {/* View Mode & Accordion Controls */}
        <Flex
          justify="space-between"
          align="center"
          mt="12px"
          pt="10px"
          borderTop="1px solid #f1f5f9"
        >
          <HStack spacing="6px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">
              View Mode:
            </Text>
            <Button
              size="xs"
              variant={viewMode === "grouped" ? "solid" : "outline"}
              colorScheme="blue"
              onClick={() => setViewMode("grouped")}
              leftIcon={<Icon as={FaLayerGroup} fontSize="13px" />}
            >
              Grouped by Item & Variant
            </Button>
            <Button
              size="xs"
              variant={viewMode === "batches" ? "solid" : "outline"}
              colorScheme="blue"
              onClick={() => setViewMode("batches")}
              leftIcon={<Icon as={FaBoxes} fontSize="13px" />}
            >
              All Batches Ledger
            </Button>
          </HStack>

          {viewMode === "grouped" && (
            <HStack spacing="8px">
              <Button
                size="xs"
                variant="ghost"
                color="#2563eb"
                onClick={expandAllRows}
                fontSize="13px"
              >
                Expand All Batches
              </Button>
              <Button
                size="xs"
                variant="ghost"
                color="#6B6B75"
                onClick={collapseAllRows}
                fontSize="13px"
              >
                Collapse All
              </Button>
            </HStack>
          )}
        </Flex>
      </Box>

      {/* ── STOCK CONTENT SECTION ── */}
      {loading ? (
        <Flex
          direction="column"
          justify="center"
          align="center"
          h="260px"
          bg="white"
          borderRadius="8px"
          border="1px solid #E5E5E5"
        >
          <Spinner size="lg" color="#111111" thickness="3px" mb="12px" />
          <Text fontSize="13px" color="#6B6B75" fontWeight="500">
            Loading real-time stock balances...
          </Text>
        </Flex>
      ) : stockList.length === 0 ? (
        /* Empty State */
        <Flex
          direction="column"
          justify="center"
          align="center"
          py="60px"
          bg="white"
          borderRadius="8px"
          border="1px solid #E5E5E5"
        >
          <Box
            w="54px"
            h="54px"
            borderRadius="12px"
            bg="#f1f5f9"
            display="flex"
            alignItems="center"
            justifyContent="center"
            mb="12px"
          >
            <Icon as={FaBoxes} fontSize="24px" color="#94a3b8" />
          </Box>
          <Heading size="sm" color="#334155" mb="4px">
            No Stock Records Found
          </Heading>
          <Text fontSize="13px" color="var(--hx-muted)" maxW="400px" textAlign="center">
            {searchTerm || selectedStore !== "all" || selectedCategory !== "all"
              ? "No inventory matches your active search or filters. Try resetting the filters."
              : "No items have been received into stock yet. Complete a Goods Receipt Note (GRN) to populate store stock."}
          </Text>
        </Flex>
      ) : viewMode === "grouped" ? (
        /* ──────────────────────────────────────────────────────────
           1. GROUPED VIEW (By Item Master & Variant)
        ────────────────────────────────────────────────────────── */
        <Box
          bg="white"
          borderRadius="8px"
          border="1px solid #E5E5E5"
          overflow="hidden"
          boxShadow="0 1px 3px rgba(0,0,0,0.02)"
        >
          <Table variant="simple" size="sm">
            <Thead bg="#F1F1F1">
              <Tr>
                <Th w="40px" textAlign="center" fontSize="13px" color="var(--hx-muted)">
                  #
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Item Details
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Variant & Pack Profile
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Item Type / Selling
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Batches
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Total Stock
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {paginatedStock.map((item, index) => {
                const compositeKey = `${item.item_id}_${item.item_varient_id}`;
                const isExpanded = expandedRows.has(compositeKey);
                const totalQty = parseInt(item.total_stock_quantity, 10) || 0;
                const batchCount = Array.isArray(item.batches)
                  ? item.batches.length
                  : 0;

                return (
                  <React.Fragment key={compositeKey}>
                    {/* Main Item Row */}
                    <Tr
                      bg={isExpanded ? "#F1F1F1" : "white"}
                      _hover={{ bg: "#f1f5f9" }}
                      transition="background 0.15s"
                      cursor="pointer"
                      onClick={() => toggleRowExpansion(compositeKey)}
                      borderBottom={isExpanded ? "none" : "1px solid #edf2f7"}
                    >
                      {/* Expand Chevron */}
                      <Td textAlign="center" py="12px">
                        <IconButton
                          icon={
                            <Icon
                              as={isExpanded ? FaChevronUp : FaChevronDown}
                              fontSize="13px"
                            />
                          }
                          size="xs"
                          variant="ghost"
                          color="#6B6B75"
                          aria-label="Toggle Batches"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowExpansion(compositeKey);
                          }}
                        />
                      </Td>

                      {/* Item Master Details */}
                      <Td py="12px">
                        <Box>
                          <HStack spacing="6px">
                            <Text
                              fontSize="13px"
                              fontWeight="600"
                              color="#111111"
                            >
                              {item.item_name}
                            </Text>
                            <Tag
                              size="xs"
                              bg="#f1f5f9"
                              color="#475569"
                              fontFamily="mono"
                            >
                              {item.item_code}
                            </Tag>
                          </HStack>
                          <HStack spacing="6px" mt="2px">
                            {item.category_name && (
                              <Tag size="xs" bg="#e0f2fe" color="#0369a1">
                                {item.category_name}
                              </Tag>
                            )}
                            {item.subcategory_name && (
                              <Tag size="xs" bg="#f3e8ff" color="#7e22ce">
                                {item.subcategory_name}
                              </Tag>
                            )}
                            {item.uom_unit && (
                              <Text fontSize="13px" color="var(--hx-muted)">
                                UOM: {item.uom_unit}
                              </Text>
                            )}
                          </HStack>
                        </Box>
                      </Td>

                      {/* Variant & Pack Profile */}
                      <Td py="12px">
                        <Box>
                          <Text fontSize="14px" fontWeight="600" color="var(--hx-ink-2)">
                            {item.varient_name}
                          </Text>
                          <HStack spacing="8px" mt="2px">
                            <Text fontSize="13px" color="var(--hx-muted)">
                              Pack: {item.pack_size || 1} units
                            </Text>
                            {item.sku_code && (
                              <Text
                                fontSize="13px"
                                color="#94a3b8"
                                fontFamily="mono"
                              >
                                SKU: {item.sku_code}
                              </Text>
                            )}
                          </HStack>
                        </Box>
                      </Td>

                      {/* Item Type & Selling Price */}
                      <Td py="12px">
                        <Box>
                          {item.is_selling_item ? (
                            <VStack align="flex-start" spacing="2px">
                              <Badge
                                bg="#e0f2fe"
                                color="#0369a1"
                                borderRadius="full"
                                px="8px"
                                fontSize="13px"
                              >
                                Selling Item
                              </Badge>
                              {item.min_selling_price ? (
                                <Text
                                  fontSize="13px"
                                  fontWeight="700"
                                  color="#16a34a"
                                >
                                  ₹{Number(item.min_selling_price).toLocaleString()}
                                  {item.max_selling_price &&
                                  item.max_selling_price !== item.min_selling_price
                                    ? ` - ₹${Number(item.max_selling_price).toLocaleString()}`
                                    : ""}
                                </Text>
                              ) : (
                                <Text fontSize="13px" color="var(--hx-muted)">
                                  Price not set
                                </Text>
                              )}
                            </VStack>
                          ) : (
                            <Badge
                              bg="#f1f5f9"
                              color="#6B6B75"
                              borderRadius="full"
                              px="8px"
                              fontSize="13px"
                            >
                              Internal Use
                            </Badge>
                          )}
                        </Box>
                      </Td>

                      {/* Batch Count */}
                      <Td py="12px" textAlign="center">
                        <Tag
                          size="sm"
                          bg="#F0EEFE"
                          color="#2563eb"
                          fontWeight="600"
                          fontSize="13px"
                        >
                          {batchCount} {batchCount === 1 ? "Batch" : "Batches"}
                        </Tag>
                      </Td>

                      {/* Total Stock Quantity */}
                      <Td py="12px" textAlign="center">
                        <Badge
                          bg={
                            totalQty > 20
                              ? "#f0fdf4"
                              : totalQty > 0
                              ? "#fffbeb"
                              : "#fef2f2"
                          }
                          color={
                            totalQty > 20
                              ? "#16a34a"
                              : totalQty > 0
                              ? "#92400E"
                              : "#B91C1C"
                          }
                          border={
                            totalQty > 20
                              ? "1px solid #bbf7d0"
                              : totalQty > 0
                              ? "1px solid #fde68a"
                              : "1px solid #fecaca"
                          }
                          px="10px"
                          py="3px"
                          borderRadius="full"
                          fontSize="13px"
                          fontWeight="700"
                        >
                          {Number(totalQty).toLocaleString()} Units
                        </Badge>
                        <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                          {totalQty > 20
                            ? "In Stock"
                            : totalQty > 0
                            ? "Low Stock"
                            : "Out of Stock"}
                        </Text>
                      </Td>

                      {/* Actions */}
                      <Td py="12px" textAlign="center">
                        <Button
                          size="xs"
                          variant="outline"
                          colorScheme="blue"
                          rightIcon={
                            <Icon
                              as={isExpanded ? FaChevronUp : FaChevronDown}
                              fontSize="13px"
                            />
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowExpansion(compositeKey);
                          }}
                        >
                          {isExpanded ? "Hide Batches" : "View Batches"}
                        </Button>
                      </Td>
                    </Tr>

                    {/* ── EXPANDED BATCHES BREAKDOWN ROW ── */}
                    {isExpanded && (
                      <Tr bg="#F1F1F1" borderBottom="2px solid #E5E5E5">
                        <Td colSpan={7} p="0">
                          <Box
                            p="14px 20px"
                            bg="#F1F1F1"
                            borderLeft="1px solid var(--hx-accent)"
                          >
                            <Flex align="center" justify="space-between" mb="8px">
                              <HStack spacing="8px">
                                <Icon as={FaLayerGroup} color="#2563eb" fontSize="13px" />
                                <Text
                                  fontSize="13px"
                                  fontWeight="700"
                                  color="#161616"


                                >
                                  Batch-Wise Stock Breakdown: {item.item_name} (
                                  {item.varient_name})
                                </Text>
                              </HStack>
                              <Text fontSize="13px" color="var(--hx-muted)">
                                Showing {batchCount} lot records in store inventory
                              </Text>
                            </Flex>

                            {batchCount === 0 ? (
                              <Box
                                p="12px"
                                bg="white"
                                borderRadius="6px"
                                border="1px dashed #cbd5e1"
                                textAlign="center"
                              >
                                <Text fontSize="13px" color="var(--hx-muted)">
                                  No batches recorded for this item variant.
                                </Text>
                              </Box>
                            ) : (
                              <Box
                                bg="white"
                                borderRadius="6px"
                                border="1px solid #E5E5E5"
                                overflow="hidden"
                              >
                                <Table size="xs" variant="simple">
                                  <Thead bg="#f1f5f9">
                                    <Tr>
                                      <Th fontSize="13px" color="var(--hx-ink-2)">
                                        Batch Number
                                      </Th>
                                      <Th fontSize="13px" color="var(--hx-ink-2)">
                                        Store
                                      </Th>
                                      <Th fontSize="13px" color="var(--hx-ink-2)">
                                        GRN Reference
                                      </Th>
                                      <Th fontSize="13px" color="var(--hx-ink-2)">
                                        Expiry Date
                                      </Th>
                                      <Th fontSize="13px" color="var(--hx-ink-2)" textAlign="right">
                                        Quantity
                                      </Th>
                                      <Th fontSize="13px" color="var(--hx-ink-2)" textAlign="right">
                                        Selling Price
                                      </Th>
                                      <Th fontSize="13px" color="var(--hx-ink-2)" textAlign="center">
                                        Selling Item?
                                      </Th>
                                      <Th fontSize="13px" color="var(--hx-ink-2)" textAlign="center">
                                        Action
                                      </Th>
                                    </Tr>
                                  </Thead>
                                  <Tbody>
                                    {item.batches.map((batch) => {
                                      const exp = getExpiryStatus(batch.expiry_date);
                                      return (
                                        <Tr
                                          key={batch.stock_id || batch.id}
                                          _hover={{ bg: "#fafafa" }}
                                        >
                                          {/* Batch Number */}
                                          <Td py="8px">
                                            <Tag
                                              size="sm"
                                              bg="#E5E5E5"
                                              color="#161616"
                                              fontFamily="mono"
                                              fontWeight="600"
                                            >
                                              {batch.batch_no}
                                            </Tag>
                                          </Td>

                                          {/* Store */}
                                          <Td py="8px">
                                            <HStack spacing="4px">
                                              <Icon
                                                as={FaWarehouse}
                                                color="#6B6B75"
                                                fontSize="13px"
                                              />
                                              <Text fontSize="13px" color="var(--hx-ink-2)">
                                                {batch.store_name || "Main Store"}
                                              </Text>
                                            </HStack>
                                          </Td>

                                          {/* GRN ID */}
                                          <Td py="8px">
                                            <Text
                                              fontSize="13px"
                                              fontFamily="mono"
                                              color="#2563eb"
                                            >
                                              {batch.grn_id || "Direct Entry"}
                                            </Text>
                                          </Td>

                                          {/* Expiry Date */}
                                          <Td py="8px">
                                            <Badge
                                              colorScheme={exp.color}
                                              fontSize="13px"
                                              borderRadius="full"
                                              px="6px"
                                            >
                                              {exp.label}
                                            </Badge>
                                          </Td>

                                          {/* Quantity */}
                                          <Td py="8px" textAlign="right">
                                            <Text
                                              fontSize="14px"
                                              fontWeight="700"
                                              color="#161616"
                                            >
                                              {Number(batch.quantity).toLocaleString()}{" "}
                                              units
                                            </Text>
                                          </Td>

                                          {/* Selling Price */}
                                          <Td py="8px" textAlign="right">
                                            {batch.is_selling_item && batch.selling_price ? (
                                              <Text
                                                fontSize="13px"
                                                fontWeight="600"
                                                color="#16a34a"
                                              >
                                                ₹{Number(batch.selling_price).toLocaleString()}
                                              </Text>
                                            ) : (
                                              <Text fontSize="13px" color="var(--hx-muted)">
                                                —
                                              </Text>
                                            )}
                                          </Td>

                                          {/* Is Selling Item */}
                                          <Td py="8px" textAlign="center">
                                            {batch.is_selling_item ? (
                                              <Badge bg="var(--hx-accent-soft)" color="var(--hx-accent-ink)" fontSize="13px">
                                                Yes
                                              </Badge>
                                            ) : (
                                              <Badge bg="var(--hx-surface-2)" color="var(--hx-muted)" fontSize="13px">
                                                No
                                              </Badge>
                                            )}
                                          </Td>

                                          {/* Action */}
                                          <Td py="8px" textAlign="center">
                                            <Tooltip
                                              label="Adjust Quantity / Selling Price"
                                              hasArrow
                                            >
                                              <IconButton
                                                icon={<FaEdit fontSize="13px" />}
                                                size="xs"
                                                variant="ghost"
                                                color="#2563eb"
                                                onClick={() =>
                                                  handleOpenAdjustModal(batch, item)
                                                }
                                                aria-label="Edit Batch"
                                              />
                                            </Tooltip>
                                          </Td>
                                        </Tr>
                                      );
                                    })}
                                  </Tbody>
                                </Table>
                              </Box>
                            )}
                          </Box>
                        </Td>
                      </Tr>
                    )}
                  </React.Fragment>
                );
              })}
            </Tbody>
          </Table>

          {/* Pagination Controls */}
          <Flex
            px="16px"
            py="12px"
            borderTop="1px solid #E5E5E5"
            bg="#fafbfc"
            justify="space-between"
            align="center"
          >
            <Text fontSize="13px" color="var(--hx-muted)">
              Page {currentPage} of {totalPages}, Showing {paginatedStock.length} of{" "}
              {stockList.length} grouped items
            </Text>

            <HStack spacing="6px">
              <Button
                size="xs"
                variant="outline"
                isDisabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="xs"
                variant="outline"
                isDisabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        /* ──────────────────────────────────────────────────────────
           2. FLAT BATCHES LEDGER VIEW
        ────────────────────────────────────────────────────────── */
        <Box
          bg="white"
          borderRadius="8px"
          border="1px solid #E5E5E5"
          overflow="hidden"
          boxShadow="0 1px 3px rgba(0,0,0,0.02)"
        >
          <Table variant="simple" size="sm">
            <Thead bg="#F1F1F1">
              <Tr>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Batch #
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Item & Variant
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Store
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  GRN #
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Expiry
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="right">
                  Quantity
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="right">
                  Selling Price
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Selling?
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Action
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {paginatedFlatBatches.map((b) => {
                const exp = getExpiryStatus(b.expiry_date);
                return (
                  <Tr key={b.stock_id || b.id} _hover={{ bg: "#F1F1F1" }}>
                    <Td py="10px">
                      <Tag
                        size="sm"
                        bg="#E5E5E5"
                        color="#161616"
                        fontFamily="mono"
                        fontWeight="600"
                      >
                        {b.batch_no}
                      </Tag>
                    </Td>
                    <Td py="10px">
                      <Box>
                        <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                          {b.item_name}
                        </Text>
                        <Text fontSize="13px" color="var(--hx-muted)">
                          Variant: {b.varient_name} ({b.sku_code || "SKU"})
                        </Text>
                      </Box>
                    </Td>
                    <Td py="10px">
                      <Text fontSize="13px" color="var(--hx-ink-2)">
                        {b.store_name || "Central Store"}
                      </Text>
                    </Td>
                    <Td py="10px">
                      <Text fontSize="13px" fontFamily="mono" color="var(--hx-accent)">
                        {b.grn_id || "Direct"}
                      </Text>
                    </Td>
                    <Td py="10px">
                      <Badge colorScheme={exp.color} fontSize="13px">
                        {exp.label}
                      </Badge>
                    </Td>
                    <Td py="10px" textAlign="right">
                      <Text fontSize="14px" fontWeight="700" color="var(--hx-ink)">
                        {Number(b.quantity).toLocaleString()} units
                      </Text>
                    </Td>
                    <Td py="10px" textAlign="right">
                      {b.is_selling_item && b.selling_price ? (
                        <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                          ₹{Number(b.selling_price).toLocaleString()}
                        </Text>
                      ) : (
                        <Text fontSize="13px" color="var(--hx-muted)">
                          —
                        </Text>
                      )}
                    </Td>
                    <Td py="10px" textAlign="center">
                      {b.is_selling_item ? (
                        <Badge bg="var(--hx-accent-soft)" color="var(--hx-accent-ink)" fontSize="13px">
                          Yes
                        </Badge>
                      ) : (
                        <Badge bg="var(--hx-surface-2)" color="var(--hx-muted)" fontSize="13px">
                          No
                        </Badge>
                      )}
                    </Td>
                    <Td py="10px" textAlign="center">
                      <IconButton
                        icon={<FaEdit fontSize="13px" />}
                        size="xs"
                        variant="ghost"
                        color="#2563eb"
                        onClick={() => handleOpenAdjustModal(b, b)}
                        aria-label="Edit Batch"
                      />
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>

          {/* Pagination Controls */}
          <Flex
            px="16px"
            py="12px"
            borderTop="1px solid #E5E5E5"
            bg="#fafbfc"
            justify="space-between"
            align="center"
          >
            <Text fontSize="13px" color="var(--hx-muted)">
              Showing {paginatedFlatBatches.length} of {allFlattenedBatches.length}{" "}
              batches
            </Text>
            <HStack spacing="6px">
              <Button
                size="xs"
                variant="outline"
                isDisabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="xs"
                variant="outline"
                isDisabled={
                  currentPage >= Math.ceil(allFlattenedBatches.length / pageSize)
                }
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      )}

      {/* ──────────────────────────────────────────────────────────
          BATCH ADJUSTMENT MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={adjustModal.isOpen}
        onClose={adjustModal.onClose}
        isCentered
        size="md"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" />
        <ModalContent borderRadius="8px">
          <ModalHeader fontSize="15px" fontWeight="700" color="#161616" pb="8px">
            Adjust Stock Batch
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedBatch && (
              <VStack spacing="14px" align="stretch">
                <Box
                  p="10px 12px"
                  bg="#F1F1F1"
                  border="1px solid #E5E5E5"
                  borderRadius="6px"
                >
                  <Text fontSize="13px" fontWeight="600" color="#111111">
                    {selectedBatch.item_name}
                  </Text>
                  <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
                    Variant: {selectedBatch.varient_name}, Batch:{" "}
                    <strong>{selectedBatch.batch_no}</strong>
                  </Text>
                  <Text fontSize="13px" color="var(--hx-muted)" mt="1px">
                    Store: {selectedBatch.store_name || "Central Store"}, GRN:{" "}
                    {selectedBatch.grn_id || "Direct"}
                  </Text>
                </Box>

                {/* Quantity */}
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                    Stock Quantity in Store
                  </FormLabel>
                  <NumberInput
                    min={0}
                    value={adjustFormData.quantity}
                    onChange={(val) =>
                      setAdjustFormData((prev) => ({
                        ...prev,
                        quantity: parseInt(val, 10) || 0,
                      }))
                    }
                  >
                    <NumberInputField fontSize="13px" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                    Update current physical units available in this batch.
                  </Text>
                </FormControl>

                {/* Selling Item Toggle */}
                <FormControl>
                  <Checkbox
                    isChecked={adjustFormData.is_selling_item}
                    onChange={(e) =>
                      setAdjustFormData((prev) => ({
                        ...prev,
                        is_selling_item: e.target.checked,
                        selling_price: !e.target.checked ? "" : prev.selling_price,
                      }))
                    }
                    colorScheme="blue"
                  >
                    <Text fontSize="14px" fontWeight="600" color="var(--hx-ink-2)">
                      Is this a Selling Item?
                    </Text>
                  </Checkbox>
                  <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                    If checked, item is dispensed / sold to patients at selling price.
                  </Text>
                </FormControl>

                {/* Selling Price (Conditional) */}
                {adjustFormData.is_selling_item && (
                  <FormControl isRequired>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-accent-ink)">
                      Selling Price (₹)
                    </FormLabel>
                    <Input
                      type="number"
                      min={1}
                      placeholder="e.g. 250"
                      value={adjustFormData.selling_price}
                      onChange={(e) =>
                        setAdjustFormData((prev) => ({
                          ...prev,
                          selling_price: e.target.value,
                        }))
                      }
                      fontSize="13px"
                    />
                  </FormControl>
                )}
              </VStack>
            )}
          </ModalBody>

          <ModalFooter bg="#fafbfc" borderTop="1px solid #f1f5f9" py="10px">
            <Button
              size="sm"
              variant="ghost"
              mr={3}
              onClick={adjustModal.onClose}
              fontSize="13px"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              colorScheme="blue"
              isLoading={isUpdatingBatch}
              onClick={handleSaveBatchAdjustment}
              fontSize="13px"
            >
              Save Changes
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default StockManagementPage;
