import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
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
  IconButton,
  Tooltip,
  Select,
  Progress,
  Icon,
  SimpleGrid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
} from "@chakra-ui/react";
import {
  FaXRay,
  FaMicroscope,
  FaHeartbeat,
  FaFlask,
  FaFileMedical,
  FaCheckDouble,
  FaUserInjured,
  FaEye,
  FaUserMd,
} from "react-icons/fa";
import {
  FiDatabase,
  FiRefreshCw,
  FiCheckCircle,
  FiClock,
  FiTrendingUp,
  FiActivity,
  FiLayers,
} from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const BaseUrl = import.meta.env.VITE_API_URL;

const modalityBadgeMap = {
  ct: { bg: "#eff6ff", color: "#1d4ed8", dot: "#3b82f6" },
  mri: { bg: "#f5f3ff", color: "#6d28d9", dot: "#8b5cf6" },
  mr: { bg: "#f5f3ff", color: "#6d28d9", dot: "#8b5cf6" },
  xray: { bg: "#fff7ed", color: "#c2410c", dot: "#ea580c" },
  "x-ray": { bg: "#fff7ed", color: "#c2410c", dot: "#ea580c" },
  cr: { bg: "#ecfdf5", color: "#047857", dot: "#10b981" },
  dx: { bg: "#eff6ff", color: "#1d4ed8", dot: "#3b82f6" },
  us: { bg: "#fdf2f8", color: "#be185d", dot: "#ec4899" },
  ultrasound: { bg: "#fdf2f8", color: "#be185d", dot: "#ec4899" },
  mg: { bg: "#fffbeb", color: "#b45309", dot: "#f59e0b" },
  mammography: { bg: "#fffbeb", color: "#b45309", dot: "#f59e0b" },
  pt: { bg: "#fef2f2", color: "#b91c1c", dot: "#ef4444" },
  "pet scan": { bg: "#fef2f2", color: "#b91c1c", dot: "#ef4444" },
};

const getModalityStyle = (modality) => {
  const key = (modality || "").toLowerCase().trim();
  for (const [k, v] of Object.entries(modalityBadgeMap)) {
    if (key.includes(k)) return v;
  }
  return { bg: "#f1f5f9", color: "#475569", dot: "#94a3b8" };
};

const getModalityIcon = (modality) => {
  const m = (modality || "").toLowerCase();
  if (m.includes("ct")) return FaMicroscope;
  if (m.includes("mr")) return FaHeartbeat;
  if (m.includes("ultra") || m.includes("us")) return FaHeartbeat;
  if (m.includes("pet") || m.includes("pt")) return FaFlask;
  return FaXRay;
};

const getStatusBadge = (status) => {
  const s = (status || "").toUpperCase();
  if (s === "COMPLETED") {
    return { bg: "#ecfdf5", color: "#047857", dot: "#10b981", label: "Completed" };
  }
  if (s === "IN PROGRESS") {
    return { bg: "#fffbeb", color: "#b45309", dot: "#f59e0b", label: "In Progress" };
  }
  if (s === "CANCELLED") {
    return { bg: "#fef2f2", color: "#b91c1c", dot: "#ef4444", label: "Cancelled" };
  }
  return { bg: "#eff6ff", color: "#1d4ed8", dot: "#3b82f6", label: "Ordered" };
};

const RadiologyDashboard = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ordersStats, setOrdersStats] = useState(null);
  const [filesStats, setFilesStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [timeRange, setTimeRange] = useState("monthly");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  const {
    isOpen: isDetailOpen,
    onOpen: onDetailOpen,
    onClose: onDetailClose,
  } = useDisclosure();

  const fetchDashboardData = useCallback(async (isRefresh = false) => {
    if (!hospitalId) return;
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };

      const [ordersRes, filesRes, recentRes] = await Promise.allSettled([
        fetch(`${BaseUrl}/radiology-orders/statistics?hospital_id=${hospitalId}`, { headers }),
        fetch(`${BaseUrl}/radiology-files/statistics?hospital_id=${hospitalId}`, { headers }),
        fetch(`${BaseUrl}/radiology-orders/ordered?hospital_id=${hospitalId}`, { headers }),
      ]);

      if (ordersRes.status === "fulfilled" && ordersRes.value.ok) {
        const ordersData = await ordersRes.value.json();
        setOrdersStats(ordersData.data || null);
      }

      if (filesRes.status === "fulfilled" && filesRes.value.ok) {
        const filesData = await filesRes.value.json();
        setFilesStats(filesData.data || null);
      }

      if (recentRes.status === "fulfilled" && recentRes.value.ok) {
        const recentData = await recentRes.value.json();
        const ordersList = Array.isArray(recentData.data) ? recentData.data : [];
        setRecentOrders(ordersList);
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      toast({
        title: "Error",
        description: "Failed to load radiology dashboard analytics",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [hospitalId, toast]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData, timeRange]);

  const handleRefresh = () => {
    fetchDashboardData(true);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getPatientAvatar = (name, id) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#dc2626"];
    const color = colors[(id || 0) % colors.length];
    return (
      <Avatar
        size="sm"
        name={name || "Patient"}
        bg={color}
        color="white"
        fontSize="11px"
        w="28px"
        h="28px"
      />
    );
  };

  // Metrics computation
  const totalOrders = parseInt(ordersStats?.daily_stats?.total_orders || 0);
  const orderedCount = parseInt(ordersStats?.daily_stats?.ordered_count || 0);
  const inProgressCount = parseInt(ordersStats?.daily_stats?.in_progress_count || 0);
  const completedCount = parseInt(ordersStats?.daily_stats?.completed_count || 0);
  const cancelledCount = parseInt(ordersStats?.daily_stats?.cancelled_count || 0);

  const totalFiles = parseInt(filesStats?.statistics?.total_files || 0);
  const storedInPACS = parseInt(filesStats?.statistics?.stored_in_pacs || 0);
  const uniqueModalities = parseInt(filesStats?.statistics?.unique_modalities || 0);
  const totalStudies = parseInt(filesStats?.statistics?.total_studies || 0);

  const completionRate =
    totalOrders > 0 ? (completedCount / totalOrders) * 100 : 0;
  const pacsStorageRate =
    totalFiles > 0 ? (storedInPACS / totalFiles) * 100 : 0;

  // Chart data
  const monthlyChartData = (ordersStats?.monthly_stats || []).map((item) => ({
    month: new Date(item.month).toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    }),
    orders: parseInt(item.total_orders || 0),
    completed: parseInt(item.completed_orders || 0),
  }));

  const statusChartData = [
    { name: "Ordered", value: orderedCount, color: "#1a73e8" },
    { name: "In Progress", value: inProgressCount, color: "#d97706" },
    { name: "Completed", value: completedCount, color: "#059669" },
    { name: "Cancelled", value: cancelledCount, color: "#dc2626" },
  ].filter((item) => item.value > 0);

  const modalityChartData = (filesStats?.modality_distribution || []).map((item) => {
    const style = getModalityStyle(item.modality);
    return {
      name: item.modality || "Other",
      value: parseInt(item.count || 0),
      color: style.dot,
    };
  });

  const totalModalityCount = modalityChartData.reduce((acc, curr) => acc + curr.value, 0);

  // Filtered recent orders
  const filteredOrders = recentOrders.filter((order) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const pName = (order.patient_name || `${order.first_name || ""} ${order.last_name || ""}`).toLowerCase();
    const umr = (order.umr_no || "").toLowerCase();
    const radName = (order.radiology_name || "").toLowerCase();
    const mod = (order.modality || "").toLowerCase();
    const status = (order.order_status || "").toLowerCase();
    const id = (order.order_id || "").toString();

    return (
      pName.includes(term) ||
      umr.includes(term) ||
      radName.includes(term) ||
      mod.includes(term) ||
      status.includes(term) ||
      id.includes(term)
    );
  });

  const handleOpenDetail = (order) => {
    setSelectedOrder(order);
    onDetailOpen();
  };

  if (loading) {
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
            Loading radiology dashboard…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Radiology Dashboard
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
                {totalOrders} Orders
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Department operations, PACS diagnostics, modality statistics & order registry
          </Text>
        </Box>

        <HStack spacing="8px">
          <Button
            as={Link}
            to="/radiology-master"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            bg="white"
            _hover={{ bg: "#f5f7fa" }}
            leftIcon={<FaFlask fontSize="11px" />}
          >
            Procedures
          </Button>

          <Button
            as={Link}
            to="/radiology-files-verify"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            bg="white"
            _hover={{ bg: "#f5f7fa" }}
            leftIcon={<FiCheckCircle fontSize="12px" />}
          >
            Verify Files
          </Button>

          <Button
            as={Link}
            to="/radiology-ordered"
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaXRay fontSize="11px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
          >
            Radiology Orders
          </Button>
        </HStack>
      </Flex>

      {/* ── Search + Filter Toolbar (matching Patients.jsx) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
        flexWrap="wrap"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Filter orders by patient, UMR, procedure, modality, status…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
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

        {/* Time Range Select */}
        <HStack spacing="6px" flexShrink={0}>
          <Text fontSize="11px" color="#7f8c9b" fontWeight="500">
            Period:
          </Text>
          <Select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            size="sm"
            h="28px"
            w="115px"
            borderRadius="6px"
            fontSize="11.5px"
            borderColor="#e8ecf1"
            color="#2c3e50"
            bg="#fafbfc"
            _hover={{ borderColor: "#d0d5dd" }}
            _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </Select>
        </HStack>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Refresh button */}
        <Tooltip label="Refresh Analytics" hasArrow placement="top">
          <IconButton
            icon={
              <Box
                animation={refreshing ? "spin 0.6s linear infinite" : "none"}
                sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }}
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <FiRefreshCw fontSize="12px" />
              </Box>
            }
            size="sm"
            w="28px"
            h="28px"
            minW="28px"
            variant="ghost"
            color="#7f8c9b"
            borderRadius="6px"
            _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
            onClick={handleRefresh}
            aria-label="Refresh Data"
          />
        </Tooltip>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          PACS Synced: <Text as="span" fontWeight="600" color="#2c3e50">{storedInPACS}</Text> / {totalFiles}
        </Text>
      </Flex>

      {/* ── KPI Metric Cards ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing="14px" mb="16px">
        {/* Card 1: Total Orders */}
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="14px 16px"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#b0b8c4" }}
        >
          <Flex justify="space-between" align="start">
            <Box>
              <Text
                fontSize="10.5px"
                fontWeight="600"
                color="#7f8c9b"
                textTransform="uppercase"
                letterSpacing="0.06em"
              >
                Total Orders
              </Text>
              <Text
                fontSize="24px"
                fontWeight="700"
                color="#2c3e50"
                lineHeight="1.2"
                mt="4px"
              >
                {totalOrders}
              </Text>
            </Box>
            <Box
              w="32px"
              h="32px"
              borderRadius="6px"
              bg="#e8f0fe"
              color="#1a73e8"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <FaFileMedical fontSize="14px" />
            </Box>
          </Flex>
          <Flex align="center" gap="6px" mt="10px" wrap="wrap">
            <Flex
              bg="#e8f0fe"
              borderRadius="4px"
              px="6px"
              py="2px"
              align="center"
              gap="4px"
            >
              <Box w="3px" h="3px" borderRadius="50%" bg="#1a73e8" />
              <Text fontSize="10.5px" fontWeight="500" color="#1a73e8">
                {orderedCount} Ordered
              </Text>
            </Flex>
            <Flex
              bg="#ecfdf5"
              borderRadius="4px"
              px="6px"
              py="2px"
              align="center"
              gap="4px"
            >
              <Box w="3px" h="3px" borderRadius="50%" bg="#10b981" />
              <Text fontSize="10.5px" fontWeight="500" color="#059669">
                {completedCount} Done
              </Text>
            </Flex>
          </Flex>
        </Box>

        {/* Card 2: PACS Archive */}
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="14px 16px"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#b0b8c4" }}
        >
          <Flex justify="space-between" align="start">
            <Box>
              <Text
                fontSize="10.5px"
                fontWeight="600"
                color="#7f8c9b"
                textTransform="uppercase"
                letterSpacing="0.06em"
              >
                PACS Files Stored
              </Text>
              <Text
                fontSize="24px"
                fontWeight="700"
                color="#2c3e50"
                lineHeight="1.2"
                mt="4px"
              >
                {storedInPACS}
              </Text>
            </Box>
            <Box
              w="32px"
              h="32px"
              borderRadius="6px"
              bg="#ecfdf5"
              color="#059669"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <FiDatabase fontSize="14px" />
            </Box>
          </Flex>
          <Flex align="center" gap="5px" mt="10px">
            <Text fontSize="11px" color="#7f8c9b">
              {totalFiles} total files ({pacsStorageRate.toFixed(0)}% archived)
            </Text>
          </Flex>
        </Box>

        {/* Card 3: Completion Rate */}
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="14px 16px"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#b0b8c4" }}
        >
          <Flex justify="space-between" align="start">
            <Box>
              <Text
                fontSize="10.5px"
                fontWeight="600"
                color="#7f8c9b"
                textTransform="uppercase"
                letterSpacing="0.06em"
              >
                Completion Rate
              </Text>
              <Text
                fontSize="24px"
                fontWeight="700"
                color="#2c3e50"
                lineHeight="1.2"
                mt="4px"
              >
                {completionRate.toFixed(1)}%
              </Text>
            </Box>
            <Box
              w="32px"
              h="32px"
              borderRadius="6px"
              bg="#f3e8ff"
              color="#7c3aed"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <FaCheckDouble fontSize="13px" />
            </Box>
          </Flex>
          <Box mt="12px">
            <Progress
              value={completionRate}
              size="xs"
              borderRadius="full"
              colorScheme={
                completionRate >= 80 ? "green" : completionRate >= 50 ? "blue" : "orange"
              }
              bg="#f0f2f5"
            />
          </Box>
        </Box>

        {/* Card 4: Active Modalities */}
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="14px 16px"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#b0b8c4" }}
        >
          <Flex justify="space-between" align="start">
            <Box>
              <Text
                fontSize="10.5px"
                fontWeight="600"
                color="#7f8c9b"
                textTransform="uppercase"
                letterSpacing="0.06em"
              >
                Active Modalities
              </Text>
              <Text
                fontSize="24px"
                fontWeight="700"
                color="#2c3e50"
                lineHeight="1.2"
                mt="4px"
              >
                {uniqueModalities}
              </Text>
            </Box>
            <Box
              w="32px"
              h="32px"
              borderRadius="6px"
              bg="#fff7ed"
              color="#ea580c"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <FaMicroscope fontSize="14px" />
            </Box>
          </Flex>
          <Flex align="center" gap="5px" mt="10px">
            <Text fontSize="11px" color="#7f8c9b">
              Across {totalStudies} recorded patient studies
            </Text>
          </Flex>
        </Box>
      </SimpleGrid>

      {/* ── Sub-metrics bar ── */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing="12px" mb="20px">
        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="6px"
          p="8px 12px"
          align="center"
          justify="space-between"
        >
          <Text fontSize="11px" color="#7f8c9b">
            Unique Patients
          </Text>
          <Text fontSize="12px" fontWeight="600" color="#2c3e50">
            {ordersStats?.daily_stats?.unique_patients || 0}
          </Text>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="6px"
          p="8px 12px"
          align="center"
          justify="space-between"
        >
          <Text fontSize="11px" color="#7f8c9b">
            Orders in Progress
          </Text>
          <Text fontSize="12px" fontWeight="600" color="#d97706">
            {inProgressCount}
          </Text>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="6px"
          p="8px 12px"
          align="center"
          justify="space-between"
        >
          <Text fontSize="11px" color="#7f8c9b">
            Cancelled Orders
          </Text>
          <Text fontSize="12px" fontWeight="600" color="#dc2626">
            {cancelledCount}
          </Text>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="6px"
          p="8px 12px"
          align="center"
          justify="space-between"
        >
          <Text fontSize="11px" color="#7f8c9b">
            Procedures Configured
          </Text>
          <Text fontSize="12px" fontWeight="600" color="#2c3e50">
            {ordersStats?.daily_stats?.unique_radiology_procedures || 0}
          </Text>
        </Flex>
      </SimpleGrid>

      {/* ── Tabs Navigation (Matching Patients.jsx minimal clean style) ── */}
      <Tabs variant="line" colorScheme="blue">
        <TabList borderBottom="1px solid #e8ecf1" mb="16px">
          <Tab
            fontSize="12.5px"
            fontWeight="500"
            color="#7f8c9b"
            py="10px"
            px="16px"
            _selected={{
              color: "#1a73e8",
              borderColor: "#1a73e8",
              borderBottomWidth: "2px",
              fontWeight: "600",
            }}
            _hover={{ color: "#2c3e50" }}
          >
            Analytics & Operations
          </Tab>
          <Tab
            fontSize="12.5px"
            fontWeight="500"
            color="#7f8c9b"
            py="10px"
            px="16px"
            _selected={{
              color: "#1a73e8",
              borderColor: "#1a73e8",
              borderBottomWidth: "2px",
              fontWeight: "600",
            }}
            _hover={{ color: "#2c3e50" }}
          >
            Recent Orders ({recentOrders.length})
          </Tab>
          <Tab
            fontSize="12.5px"
            fontWeight="500"
            color="#7f8c9b"
            py="10px"
            px="16px"
            _selected={{
              color: "#1a73e8",
              borderColor: "#1a73e8",
              borderBottomWidth: "2px",
              fontWeight: "600",
            }}
            _hover={{ color: "#2c3e50" }}
          >
            Modality Breakdown
          </Tab>
        </TabList>

        <TabPanels>
          {/* TAB 1: Analytics & Operations */}
          <TabPanel p="0">
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="16px" mb="16px">
              {/* Monthly Trend Area Chart */}
              <Box
                bg="white"
                border="1px solid #e8ecf1"
                borderRadius="8px"
                overflow="hidden"
              >
                <Flex
                  justify="space-between"
                  align="center"
                  px="16px"
                  py="12px"
                  bg="#fafbfc"
                  borderBottom="1px solid #e8ecf1"
                >
                  <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                    Order Volume & Completion Trend
                  </Text>
                  <Flex
                    bg="#e8f0fe"
                    borderRadius="4px"
                    px="6px"
                    py="2px"
                    align="center"
                  >
                    <Text fontSize="10px" fontWeight="600" color="#1a73e8">
                      {timeRange.toUpperCase()}
                    </Text>
                  </Flex>
                </Flex>
                <Box p="16px" h="280px">
                  {monthlyChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyChartData}>
                        <defs>
                          <linearGradient id="orderGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1a73e8" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#1a73e8" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="compGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f2f5" vertical={false} />
                        <XAxis
                          dataKey="month"
                          stroke="#94a3b8"
                          fontSize="11px"
                          tickLine={false}
                          axisLine={{ stroke: "#e8ecf1" }}
                        />
                        <YAxis
                          stroke="#94a3b8"
                          fontSize="11px"
                          tickLine={false}
                          axisLine={{ stroke: "#e8ecf1" }}
                        />
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: "#ffffff",
                            borderRadius: "6px",
                            border: "1px solid #e8ecf1",
                            boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
                            fontSize: "12px",
                            color: "#2c3e50",
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                        />
                        <Area
                          type="monotone"
                          dataKey="orders"
                          stroke="#1a73e8"
                          strokeWidth={2}
                          fill="url(#orderGrad)"
                          name="Total Orders"
                        />
                        <Area
                          type="monotone"
                          dataKey="completed"
                          stroke="#10b981"
                          strokeWidth={2}
                          fill="url(#compGrad)"
                          name="Completed Orders"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <Flex justify="center" align="center" h="100%">
                      <Text fontSize="12px" color="#b0b8c4">
                        No monthly trend data available
                      </Text>
                    </Flex>
                  )}
                </Box>
              </Box>

              {/* Status Distribution Donut */}
              <Box
                bg="white"
                border="1px solid #e8ecf1"
                borderRadius="8px"
                overflow="hidden"
              >
                <Flex
                  justify="space-between"
                  align="center"
                  px="16px"
                  py="12px"
                  bg="#fafbfc"
                  borderBottom="1px solid #e8ecf1"
                >
                  <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                    Order Status Breakdown
                  </Text>
                  <Text fontSize="11px" color="#7f8c9b">
                    {totalOrders} Orders Evaluated
                  </Text>
                </Flex>
                <Box p="16px" h="280px">
                  {statusChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={65}
                          outerRadius={95}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {statusChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: "#ffffff",
                            borderRadius: "6px",
                            border: "1px solid #e8ecf1",
                            boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
                            fontSize: "12px",
                            color: "#2c3e50",
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <Flex justify="center" align="center" h="100%">
                      <Text fontSize="12px" color="#b0b8c4">
                        No status distribution data available
                      </Text>
                    </Flex>
                  )}
                </Box>
              </Box>
            </SimpleGrid>

            {/* Status Statistics Summary Table */}
            <Box
              bg="white"
              border="1px solid #e8ecf1"
              borderRadius="8px"
              overflow="hidden"
              mb="16px"
            >
              <Flex
                justify="space-between"
                align="center"
                px="16px"
                py="12px"
                bg="#fafbfc"
                borderBottom="1px solid #e8ecf1"
              >
                <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                  Status Performance Summary
                </Text>
                <Text fontSize="11px" color="#7f8c9b">
                  Daily Pipeline
                </Text>
              </Flex>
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
                      Status
                    </Th>
                    <Th
                      fontSize="10px"
                      fontWeight="600"
                      color="#7f8c9b"
                      textTransform="uppercase"
                      letterSpacing="0.06em"
                      borderBottom="1px solid #e8ecf1"
                    >
                      Orders Count
                    </Th>
                    <Th
                      fontSize="10px"
                      fontWeight="600"
                      color="#7f8c9b"
                      textTransform="uppercase"
                      letterSpacing="0.06em"
                      borderBottom="1px solid #e8ecf1"
                    >
                      Percentage Share
                    </Th>
                    <Th
                      fontSize="10px"
                      fontWeight="600"
                      color="#7f8c9b"
                      textTransform="uppercase"
                      letterSpacing="0.06em"
                      borderBottom="1px solid #e8ecf1"
                      pr="16px"
                    >
                      Distribution
                    </Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {[
                    { label: "Ordered", count: orderedCount, style: getStatusBadge("ORDERED"), scheme: "blue" },
                    { label: "In Progress", count: inProgressCount, style: getStatusBadge("IN PROGRESS"), scheme: "orange" },
                    { label: "Completed", count: completedCount, style: getStatusBadge("COMPLETED"), scheme: "green" },
                    { label: "Cancelled", count: cancelledCount, style: getStatusBadge("CANCELLED"), scheme: "red" },
                  ].map((row, idx) => {
                    const pct = totalOrders > 0 ? (row.count / totalOrders) * 100 : 0;
                    return (
                      <Tr
                        key={idx}
                        _hover={{ bg: "#f8f9fb" }}
                        transition="background 0.1s"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Td py="10px" pl="16px">
                          <Flex
                            bg={row.style.bg}
                            borderRadius="4px"
                            px="6px"
                            py="2px"
                            display="inline-flex"
                            align="center"
                            gap="4px"
                          >
                            <Box w="3px" h="3px" borderRadius="50%" bg={row.style.dot} />
                            <Text fontSize="11px" fontWeight="500" color={row.style.color}>
                              {row.label}
                            </Text>
                          </Flex>
                        </Td>
                        <Td py="10px">
                          <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                            {row.count}
                          </Text>
                        </Td>
                        <Td py="10px">
                          <Text fontSize="11.5px" color="#5f6b7a">
                            {pct.toFixed(1)}%
                          </Text>
                        </Td>
                        <Td py="10px" pr="16px">
                          <Box w="140px">
                            <Progress
                              value={pct}
                              size="xs"
                              borderRadius="full"
                              colorScheme={row.scheme}
                              bg="#f0f2f5"
                            />
                          </Box>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>
          </TabPanel>

          {/* TAB 2: Recent Orders Registry (Matching Patients.jsx table style) */}
          <TabPanel p="0">
            {filteredOrders.length > 0 ? (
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
                        Patient
                      </Th>
                      <Th
                        fontSize="10px"
                        fontWeight="600"
                        color="#7f8c9b"
                        textTransform="uppercase"
                        letterSpacing="0.06em"
                        borderBottom="1px solid #e8ecf1"
                      >
                        Modality & Procedure
                      </Th>
                      <Th
                        fontSize="10px"
                        fontWeight="600"
                        color="#7f8c9b"
                        textTransform="uppercase"
                        letterSpacing="0.06em"
                        borderBottom="1px solid #e8ecf1"
                      >
                        Doctor
                      </Th>
                      <Th
                        fontSize="10px"
                        fontWeight="600"
                        color="#7f8c9b"
                        textTransform="uppercase"
                        letterSpacing="0.06em"
                        borderBottom="1px solid #e8ecf1"
                      >
                        Ordered Date
                      </Th>
                      <Th
                        fontSize="10px"
                        fontWeight="600"
                        color="#7f8c9b"
                        textTransform="uppercase"
                        letterSpacing="0.06em"
                        borderBottom="1px solid #e8ecf1"
                      >
                        Status
                      </Th>
                      <Th
                        fontSize="10px"
                        fontWeight="600"
                        color="#7f8c9b"
                        textTransform="uppercase"
                        letterSpacing="0.06em"
                        borderBottom="1px solid #e8ecf1"
                        w="80px"
                        textAlign="center"
                      >
                        Action
                      </Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredOrders.map((order) => {
                      const patientName =
                        order.patient_name ||
                        `${order.first_name || ""} ${order.last_name || ""}`.trim() ||
                        "Unknown Patient";
                      const statusStyle = getStatusBadge(order.order_status);
                      const modStyle = getModalityStyle(order.modality);
                      const ModIcon = getModalityIcon(order.modality);

                      return (
                        <Tr
                          key={order.order_id}
                          _hover={{ bg: "#f8f9fb" }}
                          transition="background 0.1s"
                          borderBottom="1px solid #f0f2f5"
                          cursor="pointer"
                          onClick={() => handleOpenDetail(order)}
                        >
                          {/* Patient */}
                          <Td py="10px" pl="16px">
                            <HStack spacing="10px">
                              {getPatientAvatar(patientName, order.patient_id || order.order_id)}
                              <Box>
                                <Text
                                  fontSize="12.5px"
                                  fontWeight="500"
                                  color="#2c3e50"
                                  lineHeight="1.3"
                                >
                                  {patientName}
                                </Text>
                                <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                                  UMR {order.umr_no || order.patient_id || "—"} • #{order.order_id}
                                </Text>
                              </Box>
                            </HStack>
                          </Td>

                          {/* Modality & Procedure */}
                          <Td py="10px">
                            <VStack align="start" spacing="3px">
                              <Text
                                fontSize="12px"
                                fontWeight="500"
                                color="#2c3e50"
                                lineHeight="1.3"
                                noOfLines={1}
                              >
                                {order.radiology_name || "Radiology Scan"}
                              </Text>
                              <Flex
                                bg={modStyle.bg}
                                borderRadius="4px"
                                px="6px"
                                py="1px"
                                align="center"
                                gap="4px"
                              >
                                <ModIcon fontSize="10px" color={modStyle.color} />
                                <Text fontSize="10.5px" fontWeight="600" color={modStyle.color}>
                                  {order.modality || "General"}
                                </Text>
                              </Flex>
                            </VStack>
                          </Td>

                          {/* Doctor */}
                          <Td py="10px">
                            <HStack spacing="6px">
                              <Icon as={FaUserMd} boxSize="11px" color="#94a3b8" />
                              <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>
                                {order.doctor_name || "Consultant"}
                              </Text>
                            </HStack>
                          </Td>

                          {/* Ordered Date */}
                          <Td py="10px">
                            <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                              {formatDate(order.ordered_date)}
                            </Text>
                            <Text fontSize="10px" color="#7f8c9b" lineHeight="1.2">
                              {formatTime(order.ordered_date)}
                            </Text>
                          </Td>

                          {/* Status */}
                          <Td py="10px">
                            <Flex
                              bg={statusStyle.bg}
                              borderRadius="4px"
                              px="6px"
                              py="2px"
                              display="inline-flex"
                              align="center"
                              gap="4px"
                            >
                              <Box w="3px" h="3px" borderRadius="50%" bg={statusStyle.dot} />
                              <Text fontSize="11px" fontWeight="500" color={statusStyle.color}>
                                {statusStyle.label}
                              </Text>
                            </Flex>
                          </Td>

                          {/* Action */}
                          <Td py="10px" onClick={(e) => e.stopPropagation()}>
                            <HStack spacing="4px" justify="center">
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
                                  onClick={() => handleOpenDetail(order)}
                                  aria-label="View Order"
                                />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>
            ) : (
              /* Empty State (Matching Patients.jsx) */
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
                    w="44px"
                    h="44px"
                    borderRadius="10px"
                    bg="#f5f7fa"
                    border="1px solid #e8ecf1"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                  >
                    <Icon as={FaXRay} boxSize={5} color="#b0b8c4" />
                  </Box>
                  <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
                    {searchTerm ? "No orders match your search" : "No radiology orders found"}
                  </Text>
                  <Text fontSize="11px" color="#b0b8c4">
                    {searchTerm
                      ? "Try searching with different terms or check status"
                      : "New radiology orders created in casesheets will appear here"}
                  </Text>
                  <Button
                    as={Link}
                    to="/radiology-ordered"
                    bg="#1a73e8"
                    color="white"
                    size="sm"
                    h="30px"
                    px="12px"
                    borderRadius="6px"
                    fontSize="12px"
                    fontWeight="500"
                    _hover={{ bg: "#1557b0" }}
                    mt="4px"
                  >
                    View All Orders
                  </Button>
                </VStack>
              </Flex>
            )}
          </TabPanel>

          {/* TAB 3: Modality Breakdown */}
          <TabPanel p="0">
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="16px">
              {/* Modality Donut Chart */}
              <Box
                bg="white"
                border="1px solid #e8ecf1"
                borderRadius="8px"
                overflow="hidden"
              >
                <Flex
                  justify="space-between"
                  align="center"
                  px="16px"
                  py="12px"
                  bg="#fafbfc"
                  borderBottom="1px solid #e8ecf1"
                >
                  <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                    Modality Distribution
                  </Text>
                  <Text fontSize="11px" color="#7f8c9b">
                    {modalityChartData.length} Modalities
                  </Text>
                </Flex>
                <Box p="16px" h="300px">
                  {modalityChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={modalityChartData}
                          cx="50%"
                          cy="50%"
                          outerRadius={95}
                          innerRadius={55}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {modalityChartData.map((entry, index) => (
                            <Cell key={`mod-cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <RechartsTooltip
                          contentStyle={{
                            backgroundColor: "#ffffff",
                            borderRadius: "6px",
                            border: "1px solid #e8ecf1",
                            boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
                            fontSize: "12px",
                            color: "#2c3e50",
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <Flex justify="center" align="center" h="100%">
                      <Text fontSize="12px" color="#b0b8c4">
                        No modality distribution data available
                      </Text>
                    </Flex>
                  )}
                </Box>
              </Box>

              {/* Modality Details Table */}
              <Box
                bg="white"
                border="1px solid #e8ecf1"
                borderRadius="8px"
                overflow="hidden"
              >
                <Flex
                  justify="space-between"
                  align="center"
                  px="16px"
                  py="12px"
                  bg="#fafbfc"
                  borderBottom="1px solid #e8ecf1"
                >
                  <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                    Modality Studies Register
                  </Text>
                  <Text fontSize="11px" color="#7f8c9b">
                    Total: {totalModalityCount} studies
                  </Text>
                </Flex>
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
                        Modality
                      </Th>
                      <Th
                        fontSize="10px"
                        fontWeight="600"
                        color="#7f8c9b"
                        textTransform="uppercase"
                        letterSpacing="0.06em"
                        borderBottom="1px solid #e8ecf1"
                      >
                        Studies
                      </Th>
                      <Th
                        fontSize="10px"
                        fontWeight="600"
                        color="#7f8c9b"
                        textTransform="uppercase"
                        letterSpacing="0.06em"
                        borderBottom="1px solid #e8ecf1"
                        pr="16px"
                      >
                        Share
                      </Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {modalityChartData.map((item, index) => {
                      const share =
                        totalModalityCount > 0
                          ? (item.value / totalModalityCount) * 100
                          : 0;
                      const style = getModalityStyle(item.name);
                      const IconComp = getModalityIcon(item.name);

                      return (
                        <Tr
                          key={index}
                          _hover={{ bg: "#f8f9fb" }}
                          transition="background 0.1s"
                          borderBottom="1px solid #f0f2f5"
                        >
                          <Td py="10px" pl="16px">
                            <Flex
                              bg={style.bg}
                              borderRadius="4px"
                              px="6px"
                              py="2px"
                              display="inline-flex"
                              align="center"
                              gap="5px"
                            >
                              <IconComp fontSize="10px" color={style.color} />
                              <Text fontSize="11px" fontWeight="600" color={style.color}>
                                {item.name}
                              </Text>
                            </Flex>
                          </Td>
                          <Td py="10px">
                            <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                              {item.value}
                            </Text>
                          </Td>
                          <Td py="10px" pr="16px">
                            <HStack spacing="8px">
                              <Box w="80px">
                                <Progress
                                  value={share}
                                  size="xs"
                                  borderRadius="full"
                                  colorScheme="blue"
                                  bg="#f0f2f5"
                                />
                              </Box>
                              <Text fontSize="11px" color="#7f8c9b" w="35px">
                                {share.toFixed(0)}%
                              </Text>
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>
            </SimpleGrid>
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* ── Order Detail Modal (Matching Patients.jsx DialogModal style) ── */}
      <Modal isOpen={isDetailOpen} onClose={onDetailClose} isCentered size="md">
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent
          borderRadius="10px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #e8ecf1"
        >
          <ModalHeader
            fontSize="14px"
            fontWeight="600"
            color="#2c3e50"
            pb="8px"
            borderBottom="1px solid #e8ecf1"
          >
            Radiology Order Details #{selectedOrder?.order_id}
          </ModalHeader>
          <ModalCloseButton top="10px" right="10px" fontSize="10px" />

          <ModalBody py="14px" fontSize="12px" color="#5f6b7a">
            {selectedOrder && (
              <VStack align="stretch" spacing="10px">
                <Flex justify="space-between" align="center" pb="6px" borderBottom="1px dashed #f0f2f5">
                  <Text color="#7f8c9b" fontSize="11.5px">Patient Name</Text>
                  <Text fontWeight="600" color="#2c3e50">
                    {selectedOrder.patient_name || `${selectedOrder.first_name || ""} ${selectedOrder.last_name || ""}`.trim() || "—"}
                  </Text>
                </Flex>

                <Flex justify="space-between" align="center" pb="6px" borderBottom="1px dashed #f0f2f5">
                  <Text color="#7f8c9b" fontSize="11.5px">UMR Number</Text>
                  <Text fontWeight="600" color="#2c3e50">
                    {selectedOrder.umr_no || selectedOrder.patient_id || "—"}
                  </Text>
                </Flex>

                <Flex justify="space-between" align="center" pb="6px" borderBottom="1px dashed #f0f2f5">
                  <Text color="#7f8c9b" fontSize="11.5px">Procedure Name</Text>
                  <Text fontWeight="600" color="#2c3e50">
                    {selectedOrder.radiology_name || "—"}
                  </Text>
                </Flex>

                <Flex justify="space-between" align="center" pb="6px" borderBottom="1px dashed #f0f2f5">
                  <Text color="#7f8c9b" fontSize="11.5px">Modality</Text>
                  <Flex
                    bg={getModalityStyle(selectedOrder.modality).bg}
                    borderRadius="4px"
                    px="6px"
                    py="2px"
                    align="center"
                    gap="4px"
                  >
                    <Box w="3px" h="3px" borderRadius="50%" bg={getModalityStyle(selectedOrder.modality).dot} />
                    <Text fontSize="11px" fontWeight="600" color={getModalityStyle(selectedOrder.modality).color}>
                      {selectedOrder.modality || "—"}
                    </Text>
                  </Flex>
                </Flex>

                <Flex justify="space-between" align="center" pb="6px" borderBottom="1px dashed #f0f2f5">
                  <Text color="#7f8c9b" fontSize="11.5px">Status</Text>
                  <Flex
                    bg={getStatusBadge(selectedOrder.order_status).bg}
                    borderRadius="4px"
                    px="6px"
                    py="2px"
                    align="center"
                    gap="4px"
                  >
                    <Box w="3px" h="3px" borderRadius="50%" bg={getStatusBadge(selectedOrder.order_status).dot} />
                    <Text fontSize="11px" fontWeight="500" color={getStatusBadge(selectedOrder.order_status).color}>
                      {getStatusBadge(selectedOrder.order_status).label}
                    </Text>
                  </Flex>
                </Flex>

                <Flex justify="space-between" align="center" pb="6px" borderBottom="1px dashed #f0f2f5">
                  <Text color="#7f8c9b" fontSize="11.5px">Ordered Date</Text>
                  <Text color="#2c3e50">
                    {formatDate(selectedOrder.ordered_date)} {formatTime(selectedOrder.ordered_date)}
                  </Text>
                </Flex>

                <Flex justify="space-between" align="center" pb="6px" borderBottom="1px dashed #f0f2f5">
                  <Text color="#7f8c9b" fontSize="11.5px">Doctor / Consultant</Text>
                  <Text color="#2c3e50">{selectedOrder.doctor_name || "—"}</Text>
                </Flex>

                {selectedOrder.notes && (
                  <Box pt="4px">
                    <Text color="#7f8c9b" fontSize="11px" mb="2px">Clinical Notes</Text>
                    <Box p="8px" bg="#fafbfc" borderRadius="6px" border="1px solid #f0f2f5">
                      <Text fontSize="11.5px" color="#2c3e50">
                        {selectedOrder.notes}
                      </Text>
                    </Box>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>

          <ModalFooter pt="8px" borderTop="1px solid #e8ecf1">
            <Button
              onClick={onDetailClose}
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
              Close
            </Button>
            <Button
              as={Link}
              to="/radiology-ordered"
              bg="#1a73e8"
              color="white"
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              ml="8px"
            >
              Open in Orders
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default RadiologyDashboard;