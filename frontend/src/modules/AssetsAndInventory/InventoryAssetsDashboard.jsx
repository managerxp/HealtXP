import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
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
  Select,
  useToast,
  Badge,
  SimpleGrid,
  Progress,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
} from "@chakra-ui/react";
import {
  FaCube,
  FaBed,
  FaWarehouse,
  FaRedo,
  FaExchangeAlt,
  FaBoxes,
  FaExclamationTriangle,
  FaHistory,
  FaMapMarkerAlt,
  FaArrowRight,
  FaFileInvoice,
  FaCheckCircle,
} from "react-icons/fa";
import {
  inventoryAssetsDashboardAPI,
  storeMasterAPI,
} from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

const InventoryAssetsDashboard = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const hospital_id = searchParams.get("hospital_id") || user?.hospital_id || 1;

  // ── States ──
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState([]);
  const [selectedStore, setSelectedStore] = useState("all");

  // Summary Metrics
  const [summary, setSummary] = useState({
    assets: {
      total_assets: 0,
      in_store: 0,
      assigned: 0,
      maintenance: 0,
      disposed: 0,
      total_valuation: 0,
    },
    locations_and_beds: {
      total_assigned: 0,
      floor_level: 0,
      ward_level: 0,
      room_level: 0,
      total_beds: 0,
      occupied_beds: 0,
      available_beds: 0,
      occupancy_rate: 0,
    },
    inventory_stock: {
      total_unique_items: 0,
      total_variants: 0,
      total_batches: 0,
      total_stock_units: 0,
      estimated_stock_valuation: 0,
      out_of_stock_batches: 0,
      low_stock_batches: 0,
      expired_batches: 0,
      expiring_soon_batches: 0,
    },
    operations: {
      active_stores: 0,
      total_grns: 0,
      total_movements: 0,
    },
  });

  const [statusDistribution, setStatusDistribution] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [storeAllocation, setStoreAllocation] = useState([]);
  const [recentMovements, setRecentMovements] = useState([]);
  const [recentGRNs, setRecentGRNs] = useState([]);
  const [alerts, setAlerts] = useState({
    low_stock: [],
    expiring_soon: [],
    in_maintenance: [],
    total_alerts: 0,
  });

  // ── Format Currency ──
  const formatINR = (val) => {
    const num = parseFloat(val) || 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // ── Fetch Stores for Filter ──
  const fetchStores = useCallback(async () => {
    try {
      const res = await storeMasterAPI.getStores({ hospital_id });
      if (res.data?.success) {
        setStores(res.data.data || []);
      }
    } catch (err) {
      console.warn("Could not load stores for filter:", err);
    }
  }, [hospital_id]);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  // ── Fetch All Dashboard Data ──
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        hospital_id,
        store_id: selectedStore !== "all" ? selectedStore : undefined,
      };

      const [
        sumRes,
        distRes,
        catRes,
        storeRes,
        movRes,
        grnRes,
        alertRes,
      ] = await Promise.allSettled([
        inventoryAssetsDashboardAPI.getSummary(params),
        inventoryAssetsDashboardAPI.getStatusDistribution(params),
        inventoryAssetsDashboardAPI.getCategoryBreakdown(params),
        inventoryAssetsDashboardAPI.getStoreAllocation(params),
        inventoryAssetsDashboardAPI.getRecentMovements({ hospital_id, limit: 6 }),
        inventoryAssetsDashboardAPI.getRecentGRNs({ hospital_id, limit: 5 }),
        inventoryAssetsDashboardAPI.getAlerts(params),
      ]);

      if (sumRes.status === "fulfilled" && sumRes.value.data?.success) {
        setSummary(sumRes.value.data.data);
      }
      if (distRes.status === "fulfilled" && distRes.value.data?.success) {
        setStatusDistribution(distRes.value.data.data || []);
      }
      if (catRes.status === "fulfilled" && catRes.value.data?.success) {
        setCategoryBreakdown(catRes.value.data.data || []);
      }
      if (storeRes.status === "fulfilled" && storeRes.value.data?.success) {
        setStoreAllocation(storeRes.value.data.data || []);
      }
      if (movRes.status === "fulfilled" && movRes.value.data?.success) {
        setRecentMovements(movRes.value.data.data || []);
      }
      if (grnRes.status === "fulfilled" && grnRes.value.data?.success) {
        setRecentGRNs(grnRes.value.data.data || []);
      }
      if (alertRes.status === "fulfilled" && alertRes.value.data?.success) {
        setAlerts(alertRes.value.data.data || { low_stock: [], expiring_soon: [], in_maintenance: [], total_alerts: 0 });
      }
    } catch (err) {
      console.error("Dashboard data fetch error:", err);
      toast({
        title: "Error Loading Dashboard",
        description: err.message || "Failed to load dashboard metrics.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [hospital_id, selectedStore, toast]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleStoreChange = (e) => {
    const val = e.target.value;
    setSelectedStore(val);
    const newParams = new URLSearchParams(searchParams);
    newParams.set("hospital_id", hospital_id);
    if (val !== "all") newParams.set("store_id", val);
    else newParams.delete("store_id");
    setSearchParams(newParams, { replace: true });
  };

  return (
    <Box>
      {/* ── Page Header (Patients.jsx pattern) ── */}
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
              Assets & Inventory Executive Dashboard
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                Hospital #{hospital_id}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Real-time asset fleet valuation, inventory stock health, bed tracking, and inward procurement metrics
          </Text>
        </Box>

        <HStack spacing="8px" flexWrap="wrap">
          {/* Store Filter Selector */}
          <Select
            size="sm"
            h="32px"
            w="180px"
            value={selectedStore}
            onChange={handleStoreChange}
            bg="white"
            borderColor="#d0d5dd"
            borderRadius="6px"
            fontSize="13px"
            color="#161616"
          >
            <option value="all">All Stores & Warehouses</option>
            {stores.map((s) => (
              <option key={s.store_id} value={s.store_id}>
                {s.store_name} ({s.store_code || "Main"})
              </option>
            ))}
          </Select>

          <Button
            as={Link}
            to="/inventory/assets"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaCube fontSize="13px" />}
            _hover={{ bg: "#f5f7fa" }}
          >
            Assets
          </Button>

          <Button
            as={Link}
            to="/inventory/assets/movement"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaExchangeAlt fontSize="13px" />}
            _hover={{ bg: "#f5f7fa" }}
          >
            Movements
          </Button>

          <Button
            as={Link}
            to="/inventory/stock"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaBoxes fontSize="13px" />}
            _hover={{ bg: "#f5f7fa" }}
          >
            Stock
          </Button>

          <Button
            bg="#111111"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaRedo fontSize="13px" />}
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
            transition="background 0.1s"
            isLoading={loading}
            onClick={fetchDashboardData}
          >
            Refresh
          </Button>
        </HStack>
      </Flex>

      {/* ── Top Executive KPI Strip (Patients.jsx / AssetManagement.jsx pattern) ── */}
      <Flex
        mb="20px"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        p="14px 18px"
        align="center"
        justify="space-between"
        flexWrap="wrap"
        gap="16px"
      >
        <HStack spacing="20px" flexWrap="wrap">
          {/* Total Assets */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#111111" />
              <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">
                Total Assets
              </Text>
            </Flex>
            <Text fontSize="15px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.assets.total_assets.toLocaleString()}
            </Text>
          </Box>

          <Box w="1px" h="26px" bg="#EFEFEF" />

          {/* Asset Valuation */}
          <Box>
            <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">
              Asset Valuation
            </Text>
            <Text fontSize="15px" fontWeight="600" color="#111111" lineHeight="1.3">
              {formatINR(summary.assets.total_valuation)}
            </Text>
          </Box>

          <Box w="1px" h="26px" bg="#EFEFEF" />

          {/* Stock Units */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#16a34a" />
              <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                Stock Units
              </Text>
            </Flex>
            <Text fontSize="15px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.inventory_stock.total_stock_units.toLocaleString()}
            </Text>
          </Box>

          <Box w="1px" h="26px" bg="#EFEFEF" />

          {/* Inventory Valuation */}
          <Box>
            <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">
              Stock Valuation
            </Text>
            <Text fontSize="15px" fontWeight="600" color="#15803d" lineHeight="1.3">
              {formatINR(summary.inventory_stock.estimated_stock_valuation)}
            </Text>
          </Box>

          <Box w="1px" h="26px" bg="#EFEFEF" />

          {/* Bed Occupancy */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#4A3FD1" />
              <Text fontSize="13px" fontWeight="600" color="var(--hx-accent-ink)">
                Hospital Beds
              </Text>
            </Flex>
            <HStack spacing="4px">
              <Text fontSize="15px" fontWeight="600" color="#161616" lineHeight="1.3">
                {summary.locations_and_beds.total_beds}
              </Text>
              <Text fontSize="13px" color="var(--hx-muted)">
                ({summary.locations_and_beds.occupancy_rate}% Occupied)
              </Text>
            </HStack>
          </Box>

          <Box w="1px" h="26px" bg="#EFEFEF" />

          {/* Critical Alerts */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg={alerts.total_alerts > 0 ? "#B91C1C" : "#22c55e"} />
              <Text fontSize="13px" fontWeight="600" color={alerts.total_alerts > 0 ? "var(--hx-danger)" : "var(--hxp-green-ink)"}>
                Alerts & Risks
              </Text>
            </Flex>
            <Text fontSize="15px" fontWeight="600" color={alerts.total_alerts > 0 ? "#B91C1C" : "#161616"} lineHeight="1.3">
              {alerts.total_alerts} Pending
            </Text>
          </Box>
        </HStack>

        <HStack spacing="6px">
          <Badge bg="#f1f3f4" color="#5f6368" fontSize="13px" px="8px" py="3px" borderRadius="4px">
            Stores: {summary.operations.active_stores}
          </Badge>
          <Badge bg="var(--hx-accent-soft)" color="var(--hx-ink)" fontSize="13px" px="8px" py="3px" borderRadius="4px">
            Movements: {summary.operations.total_movements}
          </Badge>
          <Badge bg="#e6f4ea" color="#137333" fontSize="13px" px="8px" py="3px" borderRadius="4px">
            GRNs: {summary.operations.total_grns}
          </Badge>
        </HStack>
      </Flex>

      {/* ── Main Analytical Grid ── */}
      <SimpleGrid columns={{ base: 1, lg: 3 }} spacing="16px" mb="20px">
        {/* Card 1: Asset Fleet Status */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #f0f2f5">
            <HStack spacing="8px">
              <FaCube color="#111111" fontSize="13px" />
              <Heading fontSize="13px" fontWeight="600" color="#161616">
                Asset Status Fleet
              </Heading>
            </HStack>
            <Button
              as={Link}
              to="/inventory/assets"
              size="xs"
              variant="link"
              color="#111111"
              fontSize="13px"
            >
              View Assets &rarr;
            </Button>
          </Flex>

          <VStack spacing="12px" align="stretch">
            {statusDistribution && statusDistribution.length > 0 ? (
              statusDistribution.map((item) => {
                const colorScheme =
                  item.status === "ASSIGNED"
                    ? "blue"
                    : item.status === "IN_STORE"
                    ? "green"
                    : item.status === "IN_MAINTENANCE"
                    ? "orange"
                    : "gray";
                const dotColor =
                  item.status === "ASSIGNED"
                    ? "#111111"
                    : item.status === "IN_STORE"
                    ? "#16a34a"
                    : item.status === "IN_MAINTENANCE"
                    ? "#C2410C"
                    : "#94a3b8";
                const label =
                  item.status === "ASSIGNED"
                    ? "Assigned to Location"
                    : item.status === "IN_STORE"
                    ? "In Store (Available)"
                    : item.status === "IN_MAINTENANCE"
                    ? "In Maintenance / Repair"
                    : item.status === "DISPOSED"
                    ? "Disposed"
                    : item.status;
                return (
                  <Box key={item.status}>
                    <Flex justify="space-between" fontSize="13px" mb="4px">
                      <HStack spacing="5px">
                        <Box w="3px" h="3px" borderRadius="50%" bg={dotColor} />
                        <Text fontWeight="500" color="#161616">
                          {label}
                        </Text>
                      </HStack>
                      <HStack spacing="8px">
                        <Text fontSize="13px" color="var(--hx-muted)">
                          {formatINR(item.total_valuation)}
                        </Text>
                        <Text fontWeight="600" color="#161616">
                          {item.count}{" "}
                          <Text as="span" color="#6B6B75" fontWeight="400">
                            ({item.percentage}%)
                          </Text>
                        </Text>
                      </HStack>
                    </Flex>
                    <Progress
                      value={parseFloat(item.percentage) || 0}
                      size="xs"
                      colorScheme={colorScheme}
                      borderRadius="2px"
                    />
                  </Box>
                );
              })
            ) : (
              <Box py="10px" textAlign="center" color="var(--hx-muted)" fontSize="13px">
                No asset status data recorded yet.
              </Box>
            )}
          </VStack>

          <Flex justify="space-between" align="center" mt="14px" pt="10px" borderTop="1px solid var(--hx-surface-2)" fontSize="13px">
            <Text color="#6B6B75">Total Fleet Value:</Text>
            <Text fontWeight="600" color="#111111">
              {formatINR(summary.assets.total_valuation)}
            </Text>
          </Flex>
        </Box>

        {/* Card 2: Bed Tracking & Location Hierarchy */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #f0f2f5">
            <HStack spacing="8px">
              <FaBed color="#4A3FD1" fontSize="13px" />
              <Heading fontSize="13px" fontWeight="600" color="#161616">
                Bed Capacity & Location Levels
              </Heading>
            </HStack>
            <Button
              as={Link}
              to="/inventory/assets/movement"
              size="xs"
              variant="link"
              color="#111111"
              fontSize="13px"
            >
              Movements &rarr;
            </Button>
          </Flex>

          {/* Bed Occupancy Meter */}
          <Box mb="14px" p="10px 12px" bg="#fafbfc" border="1px solid #EFEFEF" borderRadius="6px">
            <Flex justify="space-between" align="center" mb="6px">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">
                Bed Occupancy Rate
              </Text>
              <Text fontSize="13px" fontWeight="700" color="#4A3FD1">
                {summary.locations_and_beds.occupancy_rate}%
              </Text>
            </Flex>
            <Progress
              value={summary.locations_and_beds.occupancy_rate}
              size="sm"
              colorScheme="purple"
              borderRadius="3px"
            />
            <Flex justify="space-between" mt="6px" fontSize="13px" color="var(--hx-ink-2)">
              <Text>Occupied: {summary.locations_and_beds.occupied_beds}</Text>
              <Text>Available: {summary.locations_and_beds.available_beds}</Text>
              <Text>Total: {summary.locations_and_beds.total_beds}</Text>
            </Flex>
          </Box>

          {/* Location Assignment Levels */}
          <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="6px">
            Active Assignments by Level
          </Text>
          <VStack spacing="6px" align="stretch">
            <Flex justify="space-between" align="center" p="6px 8px" bg="#F1F1F1" borderRadius="4px">
              <HStack spacing="6px">
                <Box w="3px" h="3px" borderRadius="50%" bg="#2563eb" />
                <Text fontSize="13px" color="var(--hx-ink)">
                  Room Level Assignments
                </Text>
              </HStack>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {summary.locations_and_beds.room_level}
              </Text>
            </Flex>

            <Flex justify="space-between" align="center" p="6px 8px" bg="#F1F1F1" borderRadius="4px">
              <HStack spacing="6px">
                <Box w="3px" h="3px" borderRadius="50%" bg="#166534" />
                <Text fontSize="13px" color="var(--hx-ink)">
                  Ward Level Assignments
                </Text>
              </HStack>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {summary.locations_and_beds.ward_level}
              </Text>
            </Flex>

            <Flex justify="space-between" align="center" p="6px 8px" bg="#F1F1F1" borderRadius="4px">
              <HStack spacing="6px">
                <Box w="3px" h="3px" borderRadius="50%" bg="#6366f1" />
                <Text fontSize="13px" color="var(--hx-ink)">
                  Floor Level Assignments
                </Text>
              </HStack>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {summary.locations_and_beds.floor_level}
              </Text>
            </Flex>
          </VStack>
        </Box>

        {/* Card 3: Inventory Health & Stock Risk */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #f0f2f5">
            <HStack spacing="8px">
              <FaBoxes color="#16a34a" fontSize="13px" />
              <Heading fontSize="13px" fontWeight="600" color="#161616">
                Inventory Stock Health
              </Heading>
            </HStack>
            <Button
              as={Link}
              to="/inventory/stock"
              size="xs"
              variant="link"
              color="#111111"
              fontSize="13px"
            >
              Stock Ledger &rarr;
            </Button>
          </Flex>

          <VStack spacing="8px" align="stretch">
            <Flex justify="space-between" p="8px 10px" bg="#f0fdf4" border="1px solid #bbf7d0" borderRadius="6px">
              <HStack spacing="6px">
                <FaCheckCircle color="var(--hxp-green-ink)" fontSize="13px" />
                <Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">
                  Unique Items in Stock
                </Text>
              </HStack>
              <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                {summary.inventory_stock.total_unique_items} Items
              </Text>
            </Flex>

            <Flex justify="space-between" p="8px 10px" bg="#fffbeb" border="1px solid #fde68a" borderRadius="6px">
              <HStack spacing="6px">
                <FaExclamationTriangle color="var(--hx-warning-ink)" fontSize="13px" />
                <Text fontSize="13px" fontWeight="500" color="var(--hx-warning-ink)">
                  Low Stock Batches (&le; 20 units)
                </Text>
              </HStack>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-warning-ink)">
                {summary.inventory_stock.low_stock_batches} Batches
              </Text>
            </Flex>

            <Flex justify="space-between" p="8px 10px" bg="#fef2f2" border="1px solid #fecaca" borderRadius="6px">
              <HStack spacing="6px">
                <FaExclamationTriangle color="var(--hx-danger)" fontSize="13px" />
                <Text fontSize="13px" fontWeight="500" color="var(--hx-danger)">
                  Out of Stock Batches
                </Text>
              </HStack>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-danger)">
                {summary.inventory_stock.out_of_stock_batches} Batches
              </Text>
            </Flex>

            <Flex justify="space-between" p="8px 10px" bg="#faf5ff" border="1px solid #e9d5ff" borderRadius="6px">
              <HStack spacing="6px">
                <FaHistory color="var(--hx-accent-ink)" fontSize="13px" />
                <Text fontSize="13px" fontWeight="500" color="#6b21a8">
                  Expiring in Next 60 Days
                </Text>
              </HStack>
              <Text fontSize="13px" fontWeight="600" color="#6b21a8">
                {summary.inventory_stock.expiring_soon_batches} Batches
              </Text>
            </Flex>
          </VStack>

          <Flex justify="space-between" align="center" mt="12px" pt="8px" borderTop="1px solid var(--hx-surface-2)" fontSize="13px">
            <Text color="#6B6B75">Total Stock Value:</Text>
            <Text fontWeight="600" color="#15803d">
              {formatINR(summary.inventory_stock.estimated_stock_valuation)}
            </Text>
          </Flex>
        </Box>
      </SimpleGrid>

      {/* ── Mid Section: Category Distribution & Store-wise Allocation ── */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="16px" mb="20px">
        {/* Category Valuation Breakdown */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #EFEFEF">
            <Heading fontSize="13px" fontWeight="600" color="#161616">
              Category Distribution (Assets & Inventory)
            </Heading>
            <Text fontSize="13px" color="var(--hx-muted)">
              {categoryBreakdown.length} Categories
            </Text>
          </Flex>

          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th fontSize="13px" color="var(--hx-muted)">Category</Th>
                  <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">Assets</Th>
                  <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">Stock Units</Th>
                  <Th fontSize="13px" color="var(--hx-muted)" textAlign="right">Valuation</Th>
                </Tr>
              </Thead>
              <Tbody>
                {categoryBreakdown.length === 0 ? (
                  <Tr>
                    <Td colSpan={4} textAlign="center" py="16px" fontSize="13px" color="var(--hx-muted)">
                      No category data available.
                    </Td>
                  </Tr>
                ) : (
                  categoryBreakdown.map((c) => (
                    <Tr key={c.category_id || c.category_name} _hover={{ bg: "#F1F1F1" }}>
                      <Td fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                        {c.category_name}
                      </Td>
                      <Td fontSize="13px" color="var(--hx-ink)" fontWeight="600" textAlign="center">
                        {c.total_assets}
                      </Td>
                      <Td fontSize="13px" color="var(--hxp-green-ink)" fontWeight="600" textAlign="center">
                        {c.total_stock_units}
                      </Td>
                      <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)" textAlign="right">
                        {formatINR(c.combined_valuation)}
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </Box>
        </Box>

        {/* Store-wise Allocation */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #EFEFEF">
            <HStack spacing="6px">
              <FaWarehouse fontSize="13px" color="var(--hx-ink)" />
              <Heading fontSize="13px" fontWeight="600" color="#161616">
                Store & Warehouse Allocation
              </Heading>
            </HStack>
            <Text fontSize="13px" color="var(--hx-muted)">
              {storeAllocation.length} Stores
            </Text>
          </Flex>

          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th fontSize="13px" color="var(--hx-muted)">Store</Th>
                  <Th fontSize="13px" color="var(--hx-muted)">Type</Th>
                  <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">Assets</Th>
                  <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">Stock</Th>
                  <Th fontSize="13px" color="var(--hx-muted)" textAlign="right">Valuation</Th>
                </Tr>
              </Thead>
              <Tbody>
                {storeAllocation.length === 0 ? (
                  <Tr>
                    <Td colSpan={5} textAlign="center" py="16px" fontSize="13px" color="var(--hx-muted)">
                      No stores registered.
                    </Td>
                  </Tr>
                ) : (
                  storeAllocation.map((s) => (
                    <Tr key={s.store_id} _hover={{ bg: "#F1F1F1" }}>
                      <Td fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                        {s.store_name}
                        {s.store_code && (
                          <Text as="span" fontSize="13px" color="var(--hx-muted)" ml="4px">
                            ({s.store_code})
                          </Text>
                        )}
                      </Td>
                      <Td fontSize="13px" color="var(--hx-ink-2)">
                        {s.store_type}
                      </Td>
                      <Td fontSize="13px" color="var(--hx-ink)" fontWeight="600" textAlign="center">
                        {s.total_assets}
                      </Td>
                      <Td fontSize="13px" color="var(--hxp-green-ink)" fontWeight="600" textAlign="center">
                        {s.total_stock_units}
                      </Td>
                      <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)" textAlign="right">
                        {formatINR(s.asset_valuation + s.stock_valuation)}
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </Box>
        </Box>
      </SimpleGrid>

      {/* ── Bottom Section: Recent Feeds & Critical Alerts ── */}
      <SimpleGrid columns={{ base: 1, lg: 3 }} spacing="16px">
        {/* Recent Asset Movements Feed */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #EFEFEF">
            <HStack spacing="6px">
              <FaExchangeAlt fontSize="13px" color="var(--hx-ink)" />
              <Heading fontSize="13px" fontWeight="600" color="#161616">
                Recent Asset Movements
              </Heading>
            </HStack>
            <Button
              as={Link}
              to="/inventory/assets/movement"
              size="xs"
              variant="link"
              color="#111111"
              fontSize="13px"
            >
              All Movements &rarr;
            </Button>
          </Flex>

          <VStack spacing="8px" align="stretch">
            {recentMovements.length === 0 ? (
              <Box py="20px" textAlign="center" fontSize="13px" color="var(--hx-muted)">
                No recent movements logged.
              </Box>
            ) : (
              recentMovements.map((m) => (
                <Box
                  key={m.movement_id}
                  p="8px 10px"
                  bg="#fafbfc"
                  border="1px solid #EFEFEF"
                  borderRadius="6px"
                  _hover={{ bg: "#F0EEFE", borderColor: "#c2e0ff" }}
                  transition="all 0.1s"
                  cursor="pointer"
                  onClick={() => navigate(`/inventory/assets/movement?asset_id=${m.asset_id}&hospital_id=${hospital_id}`)}
                >
                  <Flex justify="space-between" align="center">
                    <HStack spacing="6px">
                      <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                        {m.asset_code}
                      </Text>
                      {m.is_bed && (
                        <Badge colorScheme="purple" fontSize="13px">
                          Bed
                        </Badge>
                      )}
                    </HStack>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      {formatDate(m.created_at)}
                    </Text>
                  </Flex>
                  <Text fontSize="13px" color="var(--hx-ink)" mt="2px" noOfLines={1}>
                    {m.item_name}
                  </Text>
                  <HStack spacing="4px" mt="3px" fontSize="13px" color="var(--hx-ink-2)">
                    <Text noOfLines={1}>
                      {m.from_room || m.from_building || "Stock"} &rarr;{" "}
                      <Text as="span" fontWeight="600" color="#161616">
                        {m.to_room || m.to_ward || m.to_building || "Unassigned"}
                      </Text>
                    </Text>
                  </HStack>
                </Box>
              ))
            )}
          </VStack>
        </Box>

        {/* Recent GRN Inward Register */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #EFEFEF">
            <HStack spacing="6px">
              <FaFileInvoice fontSize="13px" color="var(--hxp-green-ink)" />
              <Heading fontSize="13px" fontWeight="600" color="#161616">
                Recent Inward Receipts (GRN)
              </Heading>
            </HStack>
            <Text fontSize="13px" color="var(--hx-muted)">
              Last {recentGRNs.length} Inwards
            </Text>
          </Flex>

          <VStack spacing="8px" align="stretch">
            {recentGRNs.length === 0 ? (
              <Box py="20px" textAlign="center" fontSize="13px" color="var(--hx-muted)">
                No GRN receipts found.
              </Box>
            ) : (
              recentGRNs.map((g) => (
                <Box
                  key={g.grn_id}
                  p="8px 10px"
                  bg="#fafbfc"
                  border="1px solid #EFEFEF"
                  borderRadius="6px"
                >
                  <Flex justify="space-between" align="center">
                    <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                      {g.grn_id}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      {formatDate(g.grn_date || g.created_at)}
                    </Text>
                  </Flex>
                  <Text fontSize="13px" color="var(--hx-ink)" mt="2px">
                    Vendor: {g.vendor_name || "Direct Purchase"}
                  </Text>
                  <Flex justify="space-between" align="center" mt="3px" fontSize="13px">
                    <Text color="#6B6B75">
                      Inv #{g.invoice_number || "—"} ({g.line_items_count} items)
                    </Text>
                    <Text fontWeight="600" color="#161616">
                      {formatINR(g.total_inward_amount)}
                    </Text>
                  </Flex>
                </Box>
              ))
            )}
          </VStack>
        </Box>

        {/* Critical Alerts & Reorder Reminders */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Flex justify="space-between" align="center" mb="12px" pb="8px" borderBottom="1px solid #EFEFEF">
            <HStack spacing="6px">
              <FaExclamationTriangle fontSize="13px" color="var(--hx-danger)" />
              <Heading fontSize="13px" fontWeight="600" color="#161616">
                Critical Inventory Alerts
              </Heading>
            </HStack>
            <Badge
              colorScheme={alerts.total_alerts > 0 ? "red" : "green"}
              fontSize="13px"
              borderRadius="4px"
              px="6px"
            >
              {alerts.total_alerts} Alerts
            </Badge>
          </Flex>

          <Tabs variant="soft-rounded" colorScheme="blue" size="xs">
            <TabList mb="8px">
              <Tab fontSize="13px">Low Stock ({alerts.low_stock.length})</Tab>
              <Tab fontSize="13px">Expiring ({alerts.expiring_soon.length})</Tab>
              <Tab fontSize="13px">Repairs ({alerts.in_maintenance.length})</Tab>
            </TabList>

            <TabPanels>
              {/* Low Stock Tab */}
              <TabPanel p="0">
                <VStack spacing="6px" align="stretch">
                  {alerts.low_stock.length === 0 ? (
                    <Text fontSize="13px" color="var(--hxp-green-ink)" py="12px" textAlign="center">
                      ✓ All item stocks are above reorder threshold.
                    </Text>
                  ) : (
                    alerts.low_stock.slice(0, 5).map((item) => (
                      <Flex
                        key={item.stock_id}
                        justify="space-between"
                        align="center"
                        p="6px 8px"
                        bg="#fffbeb"
                        border="1px solid #fef3c7"
                        borderRadius="4px"
                      >
                        <Box>
                          <Text fontSize="13px" fontWeight="600" color="var(--hx-warning-ink)" noOfLines={1}>
                            {item.item_name}
                          </Text>
                          <Text fontSize="13px" color="#78350f">
                            Batch: {item.batch_no || "N/A"}
                          </Text>
                        </Box>
                        <Badge colorScheme="red" fontSize="13px">
                          {item.quantity} Left
                        </Badge>
                      </Flex>
                    ))
                  )}
                </VStack>
              </TabPanel>

              {/* Expiring Batches Tab */}
              <TabPanel p="0">
                <VStack spacing="6px" align="stretch">
                  {alerts.expiring_soon.length === 0 ? (
                    <Text fontSize="13px" color="var(--hxp-green-ink)" py="12px" textAlign="center">
                      ✓ No batches expiring within 60 days.
                    </Text>
                  ) : (
                    alerts.expiring_soon.slice(0, 5).map((item) => (
                      <Flex
                        key={item.stock_id}
                        justify="space-between"
                        align="center"
                        p="6px 8px"
                        bg="#fef2f2"
                        border="1px solid #fee2e2"
                        borderRadius="4px"
                      >
                        <Box>
                          <Text fontSize="13px" fontWeight="600" color="var(--hx-danger)" noOfLines={1}>
                            {item.item_name}
                          </Text>
                          <Text fontSize="13px" color="#7f1d1d">
                            Expires: {item.expiry_date} ({item.days_remaining}d)
                          </Text>
                        </Box>
                        <Badge colorScheme="orange" fontSize="13px">
                          Qty: {item.quantity}
                        </Badge>
                      </Flex>
                    ))
                  )}
                </VStack>
              </TabPanel>

              {/* Maintenance Assets Tab */}
              <TabPanel p="0">
                <VStack spacing="6px" align="stretch">
                  {alerts.in_maintenance.length === 0 ? (
                    <Text fontSize="13px" color="var(--hxp-green-ink)" py="12px" textAlign="center">
                      ✓ No assets currently under repair.
                    </Text>
                  ) : (
                    alerts.in_maintenance.slice(0, 5).map((a) => (
                      <Flex
                        key={a.asset_id}
                        justify="space-between"
                        align="center"
                        p="6px 8px"
                        bg="#fff7ed"
                        border="1px solid #ffedd5"
                        borderRadius="4px"
                      >
                        <Box>
                          <Text fontSize="13px" fontWeight="600" color="#9a3412">
                            {a.asset_code}
                          </Text>
                          <Text fontSize="13px" color="#7c2d12" noOfLines={1}>
                            {a.item_name}
                          </Text>
                        </Box>
                        <Badge colorScheme="orange" fontSize="13px">
                          In Repair
                        </Badge>
                      </Flex>
                    ))
                  )}
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Box>
      </SimpleGrid>
    </Box>
  );
};

export default InventoryAssetsDashboard;
