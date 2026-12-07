import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Icon,
  Input,
  Select,
  useToast,
  Divider,
  SimpleGrid,
  Badge,
  Collapse,
  IconButton,
  Tooltip,
  Spinner,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaBoxes,
  FaExclamationTriangle,
  FaFileDownload,
  FaPills,
  FaStore,
  FaChevronDown,
  FaChevronUp,
  FaLayerGroup,
  FaCube,
  FaCheckCircle,
  FaSyncAlt,
  FaWarehouse,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";

const BaseUrl = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

const PharmacyStockVisibility = () => {
  const { user } = useAuth();
  const toast = useToast();
  const hospitalId = user?.hospital_id || 1;

  // Auto-selected Store based on logged-in user
  const {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
  } = usePharmacyStore();

  // Store-wise summaries (Item count & Unit breakdown across all stores)
  const [storeSummaries, setStoreSummaries] = useState([]);
  const [overallTotals, setOverallTotals] = useState({
    total_stores: 0,
    total_units: 0,
    total_valuation: 0,
    total_expired: 0,
    total_expiring_soon: 0,
    all_stores_items: 0,
    all_stores_batches: 0,
  });
  const [loadingSummary, setLoadingSummary] = useState(false);

  // Stock Items State
  const [stockItems, setStockItems] = useState([]);
  const [loadingStock, setLoadingStock] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [expiryFilter, setExpiryFilter] = useState(""); // "" | "expired" | "near_expiry_30" | "near_expiry_90"
  const [viewMode, setViewMode] = useState("grouped"); // 'grouped' | 'batches'
  const [pagination, setPagination] = useState({ page: 1, limit: 30, total: 0, total_pages: 1 });

  // Store-specific metrics for the active filter
  const [metrics, setMetrics] = useState({
    total_items: 0,
    total_variants: 0,
    total_batches: 0,
    active_stores_count: 0,
    total_stock_units: 0,
    estimated_stock_valuation: 0,
    expired_batches_count: 0,
    critical_batches_count: 0,
    near_expiry_batches_count: 0,
  });

  // Accordion expanded item keys: `${item.item_id}_${item.store_id}`
  const [expandedRows, setExpandedRows] = useState(new Set());

  // Fetch store-wise summary counts
  const fetchStoreSummaries = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await axios.get(`${BaseUrl}/pharmacy/stores/stock-summary`, {
        params: { hospital_id: hospitalId },
      });
      if (res.data?.success) {
        setStoreSummaries(res.data.data || []);
        if (res.data.overall_totals) {
          setOverallTotals(res.data.overall_totals);
        }
      }
    } catch (err) {
      console.error("Error fetching store summaries:", err);
    } finally {
      setLoadingSummary(false);
    }
  }, [hospitalId]);

  // Fetch stock list (grouped by item or flat batches)
  const fetchStock = useCallback(async () => {
    setLoadingStock(true);
    try {
      let url = `${BaseUrl}/pharmacy/stock?hospital_id=${hospitalId}&page=${pagination.page}&limit=${pagination.limit}&view_mode=${viewMode}`;
      if (selectedStoreId && selectedStoreId !== "all") {
        url += `&store_id=${selectedStoreId}`;
      }
      if (expiryFilter) {
        url += `&expiry_filter=${expiryFilter}`;
      }
      if (searchTerm.trim()) {
        url += `&search=${encodeURIComponent(searchTerm.trim())}`;
      }

      const res = await axios.get(url);
      if (res.data?.success) {
        setStockItems(res.data.data || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
        if (res.data.metrics) {
          setMetrics(res.data.metrics);
        }
      }
    } catch (err) {
      console.error("Error fetching stock:", err);
      toast({
        title: "Failed to load stock inventory",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setLoadingStock(false);
    }
  }, [hospitalId, selectedStoreId, expiryFilter, searchTerm, viewMode, pagination.page, pagination.limit, toast]);

  useEffect(() => {
    fetchStoreSummaries();
  }, [fetchStoreSummaries]);

  useEffect(() => {
    fetchStock();
  }, [fetchStock]);

  // Toggle single row expansion
  const toggleRowExpansion = (key) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const expandAllRows = () => {
    const keys = stockItems.map((item) => `${item.item_id}_${item.store_id}`);
    setExpandedRows(new Set(keys));
  };

  const collapseAllRows = () => {
    setExpandedRows(new Set());
  };

  const handleExportCSV = () => {
    if (stockItems.length === 0) {
      toast({ title: "No records to export", status: "info" });
      return;
    }

    if (viewMode === "grouped") {
      const headers = [
        "Medicine Name",
        "Item Code",
        "Store Name",
        "Total Quantity",
        "Batches Count",
        "Min Rate (₹)",
        "Max Rate (₹)",
        "Total Valuation (₹)",
      ];
      const rows = stockItems.map((s) => [
        `"${s.item_name}"`,
        s.item_code,
        `"${s.store_name}"`,
        s.total_quantity,
        s.total_batches_count,
        s.min_selling_price || 0,
        s.max_selling_price || 0,
        s.total_inventory_value || 0,
      ]);
      const csvContent =
        "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `pharmacy_grouped_stock_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const headers = [
        "Medicine Name",
        "Item Code",
        "Batch No",
        "Store",
        "Expiry Date",
        "Expiry Status",
        "Quantity",
        "Selling Rate (₹)",
        "Stock Value (₹)",
      ];
      const rows = stockItems.map((s) => [
        `"${s.item_name}"`,
        s.item_code,
        s.batch_no,
        `"${s.store_name}"`,
        s.expiry_date,
        s.expiry_status,
        s.quantity,
        s.selling_price,
        s.total_inventory_value,
      ]);
      const csvContent =
        "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `pharmacy_batches_stock_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const getExpiryPill = (status, dateStr) => {
    switch (status) {
      case "EXPIRED":
        return (
          <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
            <Text fontSize="11px" fontWeight="600" color="#dc2626">Expired ({dateStr})</Text>
          </Flex>
        );
      case "CRITICAL_30":
        return (
          <Flex bg="#fffbeb" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#f59e0b" />
            <Text fontSize="11px" fontWeight="600" color="#b45309">Critical &lt;30d ({dateStr})</Text>
          </Flex>
        );
      case "NEAR_EXPIRY_90":
        return (
          <Flex bg="#fefce8" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#eab308" />
            <Text fontSize="11px" fontWeight="500" color="#854d0e">Near Expiry &lt;90d ({dateStr})</Text>
          </Flex>
        );
      default:
        return (
          <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#22c55e" />
            <Text fontSize="11px" fontWeight="500" color="#15803d">Healthy ({dateStr || "Valid"})</Text>
          </Flex>
        );
    }
  };

  const activeStoreSummary = useMemo(() => {
    if (!selectedStoreId || selectedStoreId === "all") return null;
    return storeSummaries.find((s) => String(s.store_id) === String(selectedStoreId)) || null;
  }, [selectedStoreId, storeSummaries]);

  return (
    <Box p={{ base: "16px", md: "24px" }} maxW="1600px" mx="auto">
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="16px"
        pb="14px"
        borderBottom="1px solid #e8ecf1"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Pharmacy Store Stock Visibility & Analytics
            </Heading>
            <Flex bg="#e8f0fe" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {selectedStoreId && selectedStoreId !== "all"
                  ? `${activeStoreSummary?.store_name || "Store"} Stock`
                  : `${storeSummaries.length} Pharmacy Stores`}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Store-wise inventory breakdown, distinct item counts, batch FEFO tracking, and stock valuation
          </Text>
        </Box>

        <HStack spacing="10px">
          <Button
            as={Link}
            to="/pharmacy/dispense"
            size="sm"
            h="32px"
            bg="#1a73e8"
            color="white"
            fontSize="12px"
            fontWeight="500"
            _hover={{ bg: "#1557b0" }}
          >
            Go to Dispensing
          </Button>
          <Button
            size="sm"
            h="32px"
            variant="outline"
            borderColor="#e8ecf1"
            fontSize="12px"
            fontWeight="500"
            color="#5f6b7a"
            leftIcon={<FaFileDownload fontSize="10px" />}
            onClick={handleExportCSV}
            _hover={{ bg: "#f8f9fb" }}
          >
            Export CSV
          </Button>
          <IconButton
            icon={<FaSyncAlt fontSize="11px" />}
            size="sm"
            h="32px"
            w="32px"
            variant="outline"
            borderColor="#e8ecf1"
            color="#5f6b7a"
            onClick={() => {
              fetchStoreSummaries();
              fetchStock();
            }}
            isLoading={loadingStock || loadingSummary}
            aria-label="Refresh"
            title="Refresh All Data"
          />
        </HStack>
      </Flex>

      {/* ── STORE SELECTION CARDS (Store-Wise Overview like Inventory Module) ── */}
      <Box mb="20px">
        <Flex justify="space-between" align="center" mb="10px">
          <Text fontSize="11.5px" fontWeight="700" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em">
            Select Store to View Stock Breakdown ({storeSummaries.length} Stores Available)
          </Text>
          <Text fontSize="11px" color="#64748b">
            Click any store card to see its distinct items & stock units
          </Text>
        </Flex>

        <SimpleGrid columns={{ base: 1, sm: 2, lg: 3, xl: 4 }} spacing="12px">
          {/* Card: All Stores */}
          <Box
            p="12px 14px"
            borderRadius="8px"
            border="1px solid"
            borderColor={!selectedStoreId || selectedStoreId === "all" ? "#1a73e8" : "#e8ecf1"}
            bg={!selectedStoreId || selectedStoreId === "all" ? "#f0f7ff" : "white"}
            cursor="pointer"
            transition="all 0.15s ease"
            onClick={() => {
              setSelectedStoreId("all");
              setPagination({ ...pagination, page: 1 });
            }}
            _hover={{ borderColor: "#1a73e8", shadow: "sm" }}
          >
            <Flex justify="space-between" align="center" mb="6px">
              <HStack spacing="6px">
                <Icon as={FaWarehouse} color="#1a73e8" boxSize="13px" />
                <Text fontSize="13px" fontWeight="700" color="#2c3e50">
                  All Pharmacy Stores
                </Text>
              </HStack>
              {(!selectedStoreId || selectedStoreId === "all") && (
                <Badge colorScheme="blue" fontSize="9.5px">Active</Badge>
              )}
            </Flex>
            <SimpleGrid columns={2} spacing="6px" mt="6px">
              <Box>
                <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase">Total Items</Text>
                <Text fontSize="15px" fontWeight="700" color="#1a73e8">
                  {overallTotals.all_stores_items || storeSummaries.reduce((a, s) => a + parseInt(s.total_items || 0, 10), 0)}
                </Text>
              </Box>
              <Box>
                <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase">Total Units</Text>
                <Text fontSize="15px" fontWeight="700" color="#15803d">
                  {Number(overallTotals.total_units || 0).toLocaleString()}
                </Text>
              </Box>
            </SimpleGrid>
            <Text fontSize="11px" color="#7f8c9b" mt="6px">
              Valuation: ₹{Number(overallTotals.total_valuation || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </Text>
          </Box>

          {/* Cards for each Store */}
          {storeSummaries.map((s) => {
            const isSelected = String(selectedStoreId) === String(s.store_id);
            return (
              <Box
                key={s.store_id}
                p="12px 14px"
                borderRadius="8px"
                border="1px solid"
                borderColor={isSelected ? "#15803d" : "#e8ecf1"}
                bg={isSelected ? "#f0fdf4" : "white"}
                cursor="pointer"
                transition="all 0.15s ease"
                onClick={() => {
                  setSelectedStoreId(String(s.store_id));
                  setPagination({ ...pagination, page: 1 });
                }}
                _hover={{ borderColor: "#15803d", shadow: "sm" }}
              >
                <Flex justify="space-between" align="center" mb="6px">
                  <HStack spacing="6px">
                    <Icon as={FaStore} color={isSelected ? "#15803d" : "#64748b"} boxSize="13px" />
                    <Text fontSize="13px" fontWeight="700" color={isSelected ? "#15803d" : "#2c3e50"} noOfLines={1}>
                      {s.store_name}
                    </Text>
                  </HStack>
                  {isSelected && (
                    <Badge colorScheme="green" fontSize="9.5px">Selected</Badge>
                  )}
                </Flex>
                <Text fontSize="10.5px" color="#7f8c9b" mb="6px">
                  Code: {s.store_code || "STORE"} · {s.store_type || "Pharmacy"}
                </Text>

                <SimpleGrid columns={2} spacing="6px">
                  <Box>
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase">Items in Store</Text>
                    <Text fontSize="15px" fontWeight="700" color="#2c3e50">
                      {s.total_items}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase">Units in Stock</Text>
                    <Text fontSize="15px" fontWeight="700" color="#15803d">
                      {Number(s.total_units || 0).toLocaleString()}
                    </Text>
                  </Box>
                </SimpleGrid>

                <Flex justify="space-between" align="center" mt="6px">
                  <Text fontSize="10.5px" color="#7f8c9b">
                    {s.total_batches} Batches
                  </Text>
                  <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                    ₹{Number(s.total_valuation || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </Text>
                </Flex>
              </Box>
            );
          })}
        </SimpleGrid>
      </Box>

      {/* ── KPI METRICS CARDS (Store-Specific Metrics identical to StockManagement.jsx) ── */}
      <SimpleGrid columns={{ base: 2, sm: 3, lg: 5 }} spacing="12px" mb="20px">
        {/* Distinct Items in Store */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Flex justify="space-between" align="center" mb="4px">
            <Text fontSize="10.5px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
              Distinct Items
            </Text>
            <Icon as={FaCube} color="#1a73e8" fontSize="13px" />
          </Flex>
          <Heading fontSize="20px" fontWeight="700" color="#2c3e50">
            {metrics.total_items}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b" mt="2px">
            {selectedStoreId && selectedStoreId !== "all"
              ? `In ${activeStoreSummary?.store_name || "selected store"}`
              : "Across all stores"}
          </Text>
        </Box>

        {/* Total Stock Units */}
        <Box bg="white" border="1px solid #bbf7d0" borderRadius="8px" p="14px" bgGradient="linear(to-br, #ffffff, #f0fdf4)">
          <Flex justify="space-between" align="center" mb="4px">
            <Text fontSize="10.5px" fontWeight="600" color="#166534" textTransform="uppercase">
              Total Units
            </Text>
            <Icon as={FaBoxes} color="#15803d" fontSize="13px" />
          </Flex>
          <Heading fontSize="20px" fontWeight="700" color="#15803d">
            {Number(metrics.total_stock_units || 0).toLocaleString()}
          </Heading>
          <Text fontSize="10.5px" color="#166534" mt="2px">
            Available for dispensing
          </Text>
        </Box>

        {/* Active Batches */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Flex justify="space-between" align="center" mb="4px">
            <Text fontSize="10.5px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
              Active Batches
            </Text>
            <Icon as={FaLayerGroup} color="#0284c7" fontSize="13px" />
          </Flex>
          <Heading fontSize="20px" fontWeight="700" color="#0369a1">
            {metrics.total_batches}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b" mt="2px">
            FEFO lot tracked
          </Text>
        </Box>

        {/* Stock Valuation */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Flex justify="space-between" align="center" mb="4px">
            <Text fontSize="10.5px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
              Stock Valuation
            </Text>
            <Icon as={FaPills} color="#7c3aed" fontSize="13px" />
          </Flex>
          <Heading fontSize="20px" fontWeight="700" color="#7c3aed">
            ₹{Number(metrics.estimated_stock_valuation || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b" mt="2px">
            Retail inventory value
          </Text>
        </Box>

        {/* Expired / Critical */}
        <Box
          bg={metrics.expired_batches_count > 0 ? "#fef2f2" : metrics.critical_batches_count > 0 ? "#fffbeb" : "white"}
          border="1px solid"
          borderColor={metrics.expired_batches_count > 0 ? "#fecaca" : metrics.critical_batches_count > 0 ? "#fde68a" : "#e8ecf1"}
          borderRadius="8px"
          p="14px"
        >
          <Flex justify="space-between" align="center" mb="4px">
            <Text
              fontSize="10.5px"
              fontWeight="600"
              color={metrics.expired_batches_count > 0 ? "#dc2626" : metrics.critical_batches_count > 0 ? "#b45309" : "#7f8c9b"}
              textTransform="uppercase"
            >
              Expiry Alerts
            </Text>
            <Icon
              as={FaExclamationTriangle}
              color={metrics.expired_batches_count > 0 ? "#ef4444" : metrics.critical_batches_count > 0 ? "#f59e0b" : "#7f8c9b"}
              fontSize="13px"
            />
          </Flex>
          <Heading
            fontSize="20px"
            fontWeight="700"
            color={metrics.expired_batches_count > 0 ? "#dc2626" : metrics.critical_batches_count > 0 ? "#b45309" : "#2c3e50"}
          >
            {metrics.expired_batches_count} Expired
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b" mt="2px">
            +{metrics.critical_batches_count} Critical (&lt;30d)
          </Text>
        </Box>
      </SimpleGrid>

      {/* ── FILTER & VIEW MODE TOOLBAR (Patients.jsx Style) ── */}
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
        {/* Search */}
        <HStack spacing="6px" flex="1" minW="220px">
          <Icon as={FaSearch} color="#7f8c9b" boxSize="11px" />
          <Input
            placeholder={`Search medicine name, code, or batch in ${selectedStoreId && selectedStoreId !== "all" ? activeStoreSummary?.store_name || "store" : "all stores"}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchStock()}
            variant="unstyled"
            fontSize="12px"
            color="#2c3e50"
          />
          {searchTerm && (
            <Button size="2xs" variant="ghost" color="#7f8c9b" onClick={() => setSearchTerm("")}>
              Clear
            </Button>
          )}
        </HStack>

        <Divider orientation="vertical" h="20px" borderColor="#e8ecf1" />

        {/* Store Selector Dropdown */}
        <Select
          size="sm"
          w="220px"
          h="30px"
          fontSize="12px"
          borderRadius="6px"
          borderColor="#e8ecf1"
          value={selectedStoreId || "all"}
          onChange={(e) => {
            setSelectedStoreId(e.target.value);
            setPagination({ ...pagination, page: 1 });
          }}
        >
          <option value="all">-- All Pharmacy Stores --</option>
          {storeSummaries.map((s) => (
            <option key={s.store_id} value={s.store_id}>
              {s.store_name} ({s.total_items} items · {s.total_units} units)
            </option>
          ))}
        </Select>

        {/* Expiry Filter */}
        <Select
          size="sm"
          w="170px"
          h="30px"
          fontSize="12px"
          borderRadius="6px"
          borderColor="#e8ecf1"
          value={expiryFilter}
          onChange={(e) => {
            setExpiryFilter(e.target.value);
            setPagination({ ...pagination, page: 1 });
          }}
        >
          <option value="">All Expiry Statuses</option>
          <option value="expired">Expired Batches</option>
          <option value="near_expiry_30">Critical (&lt; 30 Days)</option>
          <option value="near_expiry_90">Near Expiry (&lt; 90 Days)</option>
        </Select>

        <Divider orientation="vertical" h="20px" borderColor="#e8ecf1" />

        {/* View Mode Switcher: Grouped by Item vs Flat Batches */}
        <HStack spacing="4px">
          <Button
            size="xs"
            h="28px"
            px="10px"
            borderRadius="4px"
            fontSize="11.5px"
            fontWeight="500"
            bg={viewMode === "grouped" ? "#1a73e8" : "transparent"}
            color={viewMode === "grouped" ? "white" : "#5f6b7a"}
            _hover={{ bg: viewMode === "grouped" ? "#1557b0" : "#f8f9fb" }}
            onClick={() => setViewMode("grouped")}
          >
            Item-Wise (Grouped)
          </Button>
          <Button
            size="xs"
            h="28px"
            px="10px"
            borderRadius="4px"
            fontSize="11.5px"
            fontWeight="500"
            bg={viewMode === "batches" ? "#1a73e8" : "transparent"}
            color={viewMode === "batches" ? "white" : "#5f6b7a"}
            _hover={{ bg: viewMode === "batches" ? "#1557b0" : "#f8f9fb" }}
            onClick={() => setViewMode("batches")}
          >
            Batch-Wise (Flat)
          </Button>
        </HStack>

        {viewMode === "grouped" && stockItems.length > 0 && (
          <HStack spacing="4px">
            <Button size="2xs" variant="ghost" color="#1a73e8" onClick={expandAllRows}>
              Expand All
            </Button>
            <Button size="2xs" variant="ghost" color="#7f8c9b" onClick={collapseAllRows}>
              Collapse All
            </Button>
          </HStack>
        )}
      </Flex>

      {/* ── STOCK TABLE ── */}
      {loadingStock ? (
        <Flex justify="center" align="center" py="50px" gap="10px">
          <Spinner size="md" color="#1a73e8" />
          <Text fontSize="13px" color="#7f8c9b">
            Loading {selectedStoreId && selectedStoreId !== "all" ? activeStoreSummary?.store_name || "store" : "pharmacy"} stock items...
          </Text>
        </Flex>
      ) : stockItems.length === 0 ? (
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" textAlign="center" py="48px">
          <Icon as={FaBoxes} boxSize="36px" color="#d0d5dd" mb="12px" />
          <Heading fontSize="15px" fontWeight="600" color="#2c3e50">
            No Stock Records Found
          </Heading>
          <Text fontSize="12px" color="#7f8c9b" mt="4px">
            No stock items exist in {selectedStoreId && selectedStoreId !== "all" ? activeStoreSummary?.store_name || "this store" : "pharmacy"} matching your filters.
          </Text>
        </Box>
      ) : viewMode === "grouped" ? (
        /* ── VIEW 1: ITEM-WISE (GROUPED) ACCORDION TABLE (Identical to Inventory Stock Management) ── */
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th w="36px" borderBottom="1px solid #e8ecf1"></Th>
                <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Medicine / Item Name
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Store Location
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Total Stock Qty
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Batches
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Rate Range (₹)
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Total Value (₹)
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center">
                  Action
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {stockItems.map((item) => {
                const rowKey = `${item.item_id}_${item.store_id}`;
                const isExpanded = expandedRows.has(rowKey);
                const batches = item.batches || [];

                return (
                  <React.Fragment key={rowKey}>
                    <Tr
                      borderBottom="1px solid #f0f2f5"
                      _hover={{ bg: "#f8f9fb" }}
                      cursor="pointer"
                      onClick={() => toggleRowExpansion(rowKey)}
                      bg={isExpanded ? "#f8fafd" : "white"}
                    >
                      <Td py="10px" pl="12px">
                        <IconButton
                          icon={isExpanded ? <FaChevronUp fontSize="9px" /> : <FaChevronDown fontSize="9px" />}
                          size="xs"
                          h="22px"
                          w="22px"
                          variant="ghost"
                          color="#7f8c9b"
                          aria-label="Toggle batches"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowExpansion(rowKey);
                          }}
                        />
                      </Td>

                      <Td py="10px">
                        <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">
                          {item.item_name}
                        </Text>
                        <Text fontSize="11px" color="#7f8c9b">
                          Code: {item.item_code} {item.varient_name ? `· ${item.varient_name}` : ""} {item.uom_name ? `(${item.uom_name})` : ""}
                        </Text>
                      </Td>

                      <Td py="10px">
                        <Badge colorScheme="blue" fontSize="10px" px="6px">
                          {item.store_name}
                        </Badge>
                      </Td>

                      <Td py="10px" isNumeric fontSize="13px" fontWeight="700" color="#15803d">
                        {item.total_quantity} {item.uom_name || "units"}
                      </Td>

                      <Td py="10px" isNumeric fontSize="12px" fontWeight="600" color="#0369a1">
                        {item.total_batches_count} batch{item.total_batches_count !== 1 ? "es" : ""}
                      </Td>

                      <Td py="10px" isNumeric fontSize="12px">
                        {item.min_selling_price === item.max_selling_price
                          ? `₹${parseFloat(item.min_selling_price || 0).toFixed(2)}`
                          : `₹${parseFloat(item.min_selling_price || 0).toFixed(2)} - ₹${parseFloat(item.max_selling_price || 0).toFixed(2)}`}
                      </Td>

                      <Td py="10px" isNumeric fontSize="12.5px" fontWeight="600" color="#1a73e8">
                        ₹{parseFloat(item.total_inventory_value || 0).toFixed(2)}
                      </Td>

                      <Td py="10px" textAlign="center">
                        <Button
                          size="xs"
                          h="24px"
                          fontSize="11px"
                          variant="outline"
                          borderColor="#e8ecf1"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowExpansion(rowKey);
                          }}
                        >
                          {isExpanded ? "Hide Batches" : `View ${batches.length} Batches`}
                        </Button>
                      </Td>
                    </Tr>

                    {/* Expandable Batches Sub-table */}
                    {isExpanded && (
                      <Tr bg="#f8fafc">
                        <Td colSpan={8} p="10px 16px 14px 44px">
                          <Box bg="white" border="1px solid #e2e8f0" borderRadius="6px" overflow="hidden" p="6px">
                            <Text fontSize="11px" fontWeight="700" color="#475569" mb="6px" textTransform="uppercase" letterSpacing="0.05em">
                              Batches for {item.item_name} in {item.store_name} ({batches.length} Batches)
                            </Text>
                            <Table variant="simple" size="sm">
                              <Thead bg="#f1f5f9">
                                <Tr>
                                  <Th fontSize="9.5px" color="#64748b" py="4px">Batch #</Th>
                                  <Th fontSize="9.5px" color="#64748b" py="4px">Expiry Date</Th>
                                  <Th fontSize="9.5px" color="#64748b" py="4px">Status</Th>
                                  <Th fontSize="9.5px" color="#64748b" py="4px" isNumeric>Available Units</Th>
                                  <Th fontSize="9.5px" color="#64748b" py="4px" isNumeric>Unit Rate</Th>
                                  <Th fontSize="9.5px" color="#64748b" py="4px" isNumeric>Batch Value</Th>
                                  <Th fontSize="9.5px" color="#64748b" py="4px" textAlign="center">Dispense Eligibility</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {batches.map((b) => (
                                  <Tr key={b.stock_id} borderBottom="1px solid #f1f5f9">
                                    <Td py="6px" fontSize="11px" fontWeight="600" color="#7e22ce">
                                      {b.batch_no}
                                    </Td>
                                    <Td py="6px" fontSize="11px" color="#475569">
                                      {b.expiry_date}
                                    </Td>
                                    <Td py="6px">
                                      {getExpiryPill(b.expiry_status, b.expiry_date)}
                                    </Td>
                                    <Td py="6px" isNumeric fontSize="11.5px" fontWeight="600" color="#15803d">
                                      {b.quantity}
                                    </Td>
                                    <Td py="6px" isNumeric fontSize="11px">
                                      ₹{parseFloat(b.selling_price || 0).toFixed(2)}
                                    </Td>
                                    <Td py="6px" isNumeric fontSize="11.5px" fontWeight="600" color="#1a73e8">
                                      ₹{(parseFloat(b.quantity || 0) * parseFloat(b.selling_price || 0)).toFixed(2)}
                                    </Td>
                                    <Td py="6px" textAlign="center">
                                      {b.expiry_status === "EXPIRED" ? (
                                        <Badge colorScheme="red" fontSize="9px">BLOCKED (EXPIRED)</Badge>
                                      ) : parseFloat(b.quantity || 0) <= 0 ? (
                                        <Badge colorScheme="gray" fontSize="9px">OUT OF STOCK</Badge>
                                      ) : (
                                        <Badge colorScheme="green" fontSize="9px">FEFO DISPENSABLE</Badge>
                                      )}
                                    </Td>
                                  </Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </Box>
                        </Td>
                      </Tr>
                    )}
                  </React.Fragment>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        /* ── VIEW 2: FLAT BATCHES VIEW ── */
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Medicine / Item Name
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Batch #
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Store Location
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Expiry Status
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Available Units
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Selling Rate
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Stock Value
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center">
                  Dispense Status
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {stockItems.map((item) => (
                <Tr
                  key={item.stock_id}
                  _hover={{ bg: "#f8f9fb" }}
                  transition="background 0.1s"
                  borderBottom="1px solid #f0f2f5"
                >
                  <Td py="10px" pl="16px">
                    <Text fontSize="12.5px" fontWeight="500" color="#2c3e50">
                      {item.item_name}
                    </Text>
                    <Text fontSize="11px" color="#7f8c9b">
                      Code: {item.item_code} | UOM: {item.uom_name || item.pack_size || "Units"}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <Flex bg="#f3e8ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                      <Text fontSize="11px" fontWeight="600" color="#7e22ce">{item.batch_no}</Text>
                    </Flex>
                  </Td>

                  <Td py="10px" fontSize="12px" color="#5f6b7a">
                    <Badge colorScheme="blue" fontSize="10px">{item.store_name}</Badge>
                  </Td>

                  <Td py="10px">
                    {getExpiryPill(item.expiry_status, item.expiry_date)}
                  </Td>

                  <Td py="10px" isNumeric fontSize="12px" fontWeight="600" color="#2c3e50">
                    {item.quantity}
                  </Td>

                  <Td py="10px" isNumeric fontSize="11.5px">
                    ₹{parseFloat(item.selling_price || 0).toFixed(2)}
                  </Td>

                  <Td py="10px" isNumeric fontSize="12px" fontWeight="600" color="#1a73e8">
                    ₹{parseFloat(item.total_inventory_value || 0).toFixed(2)}
                  </Td>

                  <Td py="10px" textAlign="center">
                    {item.expiry_status === "EXPIRED" ? (
                      <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                        <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
                        <Text fontSize="10.5px" fontWeight="600" color="#dc2626">BLOCKED</Text>
                      </Flex>
                    ) : parseFloat(item.quantity || 0) <= 0 ? (
                      <Flex bg="#f3f4f6" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                        <Text fontSize="10.5px" color="#6b7280">OUT OF STOCK</Text>
                      </Flex>
                    ) : (
                      <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                        <Box w="4px" h="4px" borderRadius="50%" bg="#22c55e" />
                        <Text fontSize="10.5px" fontWeight="600" color="#15803d">DISPENSABLE (FEFO)</Text>
                      </Flex>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      )}

      {/* ── Pagination Bar ── */}
      {pagination.total_pages > 1 && (
        <Flex justify="space-between" align="center" mt="16px">
          <Text fontSize="11px" color="#7f8c9b">
            Page {pagination.page} of {pagination.total_pages} ({pagination.total} records)
          </Text>
          <HStack spacing="6px">
            <Button
              size="xs"
              h="26px"
              variant="outline"
              borderColor="#e8ecf1"
              fontSize="11px"
              isDisabled={pagination.page <= 1}
              onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
            >
              Previous
            </Button>
            <Button
              size="xs"
              h="26px"
              variant="outline"
              borderColor="#e8ecf1"
              fontSize="11px"
              isDisabled={pagination.page >= pagination.total_pages}
              onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
            >
              Next
            </Button>
          </HStack>
        </Flex>
      )}
    </Box>
  );
};

export default PharmacyStockVisibility;
