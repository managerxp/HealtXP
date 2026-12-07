import React, { useEffect, useState } from "react";
import {
  Box,
  VStack,
  HStack,
  Button,
  Input,
  FormControl,
  FormLabel,
  Text,
  useToast,
  Badge,
  IconButton,
  Flex,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Tooltip,
  Alert,
  AlertIcon,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Spinner,
  Card,
  CardBody,
  Heading,
  SimpleGrid,
  InputGroup,
  InputLeftElement,
  Tag,
  TagLabel,
  Center,
  Progress,
  Avatar,
  Grid,
  GridItem,
  Divider,
  Portal,
} from "@chakra-ui/react";
import {
  EditIcon,
  DeleteIcon,
  AddIcon,
  CalendarIcon,
  TimeIcon,
  CheckCircleIcon,
  WarningIcon,
  SearchIcon,
} from "@chakra-ui/icons";
import { FiMonitor, FiClock, FiCheckCircle } from "react-icons/fi";
import Select from "react-select";
import { format, isToday, parseISO } from "date-fns";

import { useAuth } from "../../context/AuthContext";
import { ProcedureMastersAPI, ProcedureAPI } from "../../utils/api";

// Helper functions
const toLocalDatetimeInputValue = (dateString) => {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

const fmtDate = (dateString) => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return format(date, "MMM dd, yyyy • h:mm a");
};

// Status Badge Component
const StatusBadge = ({ status, size = "sm" }) => {
  const statusConfig = {
    Scheduled: { color: "blue", bg: "#EBF8FF", icon: TimeIcon, label: "Scheduled" },
    "In Progress": { color: "orange", bg: "#FFFAF0", icon: TimeIcon, label: "In Progress" },
    Completed: { color: "green", bg: "#F0FFF4", icon: CheckCircleIcon, label: "Completed" },
    Cancelled: { color: "red", bg: "#FFF5F5", icon: WarningIcon, label: "Cancelled" },
    "No Show": { color: "gray", bg: "#F7FAFC", icon: WarningIcon, label: "No Show" },
  };
  const config = statusConfig[status] || statusConfig.Scheduled;
  const Icon = config.icon;

  return (
    <Badge
      bg={config.bg}
      color={`${config.color}.600`}
      px={size === "sm" ? 2 : 3}
      py={size === "sm" ? 1 : 1.5}
      borderRadius="full"
      fontSize={size === "sm" ? "xs" : "sm"}
      fontWeight="medium"
      display="inline-flex"
      alignItems="center"
      gap={1.5}
    >
      <Icon w={3} h={3} />
      {config.label}
    </Badge>
  );
};

// Loading Component
const LoadingSpinner = () => (
  <Center minH="400px" flexDirection="column" gap={4}>
    <Spinner size="xl" color="#667eea" thickness="3px" />
    <Text color="gray.400" fontSize="sm">Loading schedule data...</Text>
  </Center>
);

// Data Table Component
const DataTable = ({ columns, rows, emptyMsg }) => {
  if (!rows || rows.length === 0) {
    return (
      <Center py={16} flexDirection="column" bg="gray.50" borderRadius="2xl">
        <Box bg="white" p={4} borderRadius="full" mb={4}>
          <CalendarIcon w={8} h={8} color="gray.300" />
        </Box>
        <Text color="gray.400" fontSize="sm">{emptyMsg || "No data available"}</Text>
      </Center>
    );
  }

  return (
    <Box overflowX="auto">
      <Box as="table" w="100%" style={{ borderCollapse: "collapse" }}>
        <Box as="thead">
          <Box as="tr" borderBottom="1px solid" borderColor="gray.100">
            {columns.map((col) => (
              <Box
                as="th"
                key={col.key}
                textAlign="left"
                fontSize="xs"
                fontWeight="600"
                color="gray.400"
                textTransform="uppercase"
                letterSpacing="wider"
                pb={4}
                px={3}
              >
                {col.label}
              </Box>
            ))}
          </Box>
        </Box>
        <Box as="tbody">
          {rows.map((row, idx) => (
            <Box
              as="tr"
              key={idx}
              _hover={{ bg: "gray.50" }}
              transition="all 0.2s"
              borderBottom="1px solid"
              borderColor="gray.50"
            >
              {columns.map((col) => (
                <Box as="td" key={col.key} py={4} px={3} fontSize="sm">
                  {col.render ? col.render(row) : row[col.key] || "—"}
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
};

// Stat Card Component
const StatCard = ({ label, value, icon: Icon, color, trend }) => (
  <Card variant="outline" border="none" shadow="sm" borderRadius="2xl">
    <CardBody p={4}>
      <Flex justify="space-between" align="start">
        <Box>
          <Text fontSize="xs" color="gray.400" fontWeight="500" letterSpacing="wider">
            {label}
          </Text>
          <Heading size="xl" color={color} mt={2} fontWeight="bold">
            {value}
          </Heading>
          {trend && (
            <HStack spacing={1} mt={2}>
              <CheckCircleIcon w={3} h={3} color="green.500" />
              <Text fontSize="xs" color="gray.400">{trend}</Text>
            </HStack>
          )}
        </Box>
        <Box bg={`${color}.50`} p={3} borderRadius="xl">
          <Icon w={5} h={5} color={color} />
        </Box>
      </Flex>
    </CardBody>
  </Card>
);

const emptySession = (orderSessions, nextNo, user) => ({
  session_number: nextNo,
  scheduled_time: "",
  staff_id: user?.id || "",
  equipment_id: "",
});

export default function ScheduleProcedure() {
  const toast = useToast();
  const { user } = useAuth();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [orders, setOrders] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editSession, setEditSession] = useState(null);
  const [editForm, setEditForm] = useState({});

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [newSessions, setNewSessions] = useState([]);

  const [statusFilter, setStatusFilter] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Computed values
  const existingOrderSessions = selectedOrder
    ? sessions.filter((s) => String(s.order_id) === String(selectedOrder.id)).length
    : 0;
  const maxSessionsAllowed = selectedOrder?.total_sessions || 0;
  const remainingSessions = Math.max(
    maxSessionsAllowed - existingOrderSessions - newSessions.length, 0
  );

  const filteredSessions = sessions.filter((session) => {
    if (!session) return false;
    const matchesStatus = !statusFilter || session.status === statusFilter.value;
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      session.order_no?.toString().toLowerCase().includes(searchLower) ||
      session.patient_id?.toString().toLowerCase().includes(searchLower) ||
      session.procedure_name?.toLowerCase().includes(searchLower);
    return matchesStatus && matchesSearch;
  });

  const todaySessions = sessions.filter((s) => {
    if (!s?.scheduled_time) return false;
    try {
      return isToday(new Date(s.scheduled_time));
    } catch (err) {
      return false;
    }
  });

  const completedSessions = sessions.filter(s => s.status === "Completed").length;
  const completionRate = sessions.length > 0 ? Math.round((completedSessions / sessions.length) * 100) : 0;

  // Load data
  const loadData = () => {
    Promise.all([
      ProcedureAPI.getOrders({ status: "Active" }),
      ProcedureMastersAPI.getProcedureEquipments(),
      ProcedureAPI.getSessions(),
    ])
      .then(([o, eq, s]) => {
        setOrders(o.data.data);
        setEquipment(eq.data.data);
        setSessions(s.data.data);
      })
      .catch((e) => toast({ title: e.message, status: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleSelectOrder = (orderId) => {
    const order = orders.find((o) => String(o.id) === String(orderId));
    setSelectedOrder(order || null);
    if (order) {
      const existing = sessions.filter((s) => String(s.order_id) === String(orderId));
      if (order.total_sessions && existing.length >= order.total_sessions) {
        toast({ title: `Order already has ${order.total_sessions} sessions scheduled`, status: "warning" });
        setNewSessions([]);
        return;
      }
      const nextNo = existing.length + 1;
      setNewSessions([emptySession(existing, nextNo, user)]);
    } else {
      setNewSessions([]);
    }
  };

  const addSessionRow = () => {
    if (!selectedOrder) return;
    const existing = sessions.filter((s) => String(s.order_id) === String(selectedOrder.id));
    if (existing.length + newSessions.length >= selectedOrder.total_sessions) {
      toast({ title: `Maximum ${selectedOrder.total_sessions} sessions allowed`, status: "warning" });
      return;
    }
    const nextNo = existing.length + newSessions.length + 1;
    setNewSessions((prev) => [...prev, emptySession([], nextNo, user)]);
  };

  const removeSessionRow = (idx) =>
    setNewSessions((prev) => prev.filter((_, i) => i !== idx));

  const updateSessionRow = (idx, key, val) =>
    setNewSessions((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [key]: val } : s))
    );

  const submitSchedule = async () => {
    if (!selectedOrder) return toast({ title: "Select an order first", status: "warning" });
    if (newSessions.some((s) => !s.scheduled_time))
      return toast({ title: "Set scheduled time for all sessions", status: "warning" });

    setSaving(true);
    try {
      await ProcedureAPI.scheduleSessions({
        order_id: selectedOrder.id,
        sessions: newSessions,
      });
      toast({ title: `${newSessions.length} session(s) scheduled successfully!`, status: "success" });
      setSelectedOrder(null);
      setNewSessions([]);
      loadData();
    } catch (e) {
      toast({ title: e.message, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (session) => {
    setEditSession(session);
    setEditForm({
      scheduled_time: toLocalDatetimeInputValue(session.scheduled_time),
      equipment_id: session.equipment_id || "",
      status: session.status,
      notes: session.notes || "",
    });
    onOpen();
  };

  const submitEdit = async () => {
    if (!editForm.scheduled_time)
      return toast({ title: "Scheduled time is required", status: "warning" });

    setSaving(true);
    try {
      await ProcedureAPI.updateSession(editSession.id, {
        scheduled_time: editForm.scheduled_time,
        equipment_id: editForm.equipment_id || null,
        staff_id: editSession.staff_id || null,
        status: editForm.status,
        notes: editForm.notes || null,
      });
      toast({ title: "Session updated successfully!", status: "success" });
      onClose();
      loadData();
    } catch (e) {
      toast({ title: e.message, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setEditSession(null);
    setEditForm({});
    onClose();
  };

  const statusOptions = [
    { value: "Scheduled", label: "Scheduled" },
    { value: "In Progress", label: "In Progress" },
    { value: "Completed", label: "Completed" },
    { value: "Cancelled", label: "Cancelled" },
    { value: "No Show", label: "No Show" },
  ];

  const orderOptions = orders.map((o) => ({
    value: o.id,
    label: `${o.order_no} - ${o.patient_name}`,
    subtext: `${o.procedure_name}`,
    sessions: `${o.completed_sessions || 0}/${o.total_sessions}`,
    order: o,
  }));

  const equipmentOptions = equipment
    .filter((eq) => eq.asset_status === "Active")
    .map((eq) => ({
      value: eq.asset_id,
      label: eq.asset_name,
      code: eq.asset_code,
      location: `${eq.building_name} • ${eq.floor_name} • ${eq.ward_name}`,
    }));

  const selectedEquipmentForEdit = equipmentOptions.find(eq => eq.value === editForm.equipment_id);

  const todaySessionColumns = [
    { key: "time", label: "Time", render: (row) => (
      <Text fontSize="sm" fontWeight="500">{row?.scheduled_time ? format(parseISO(row.scheduled_time), "h:mm a") : "—"}</Text>
    )},
    { key: "order", label: "Order No", render: (row) => <Text fontWeight="500">{row?.order_no}</Text> },
    { key: "session", label: "Session", render: (row) => <Tag size="sm" colorScheme="purple" borderRadius="full">#{row?.session_number}</Tag> },
    { key: "patient", label: "Patient", render: (row) => row?.patient_name || row?.patient_id },
    { key: "procedure", label: "Procedure", render: (row) => <Text fontSize="sm">{row?.procedure_name}</Text> },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row?.status} /> },
    { key: "actions", label: "", render: (row) => {
      const isDisabled = row?.status === "Completed";
      return (
        <Tooltip label={isDisabled ? "Cannot edit completed sessions" : "Edit session"}>
          <IconButton
            icon={<EditIcon />}
            size="sm"
            variant="ghost"
            colorScheme={isDisabled ? "gray" : "blue"}
            onClick={() => !isDisabled && openEdit(row)}
            isDisabled={isDisabled}
            aria-label="Edit"
          />
        </Tooltip>
      );
    }},
  ];

  const sessionColumns = [
    { key: "session", label: "#", render: (row) => <Tag size="sm" variant="subtle" colorScheme="purple" borderRadius="full">#{row?.session_number}</Tag> },
    { key: "order_no", label: "Order No", render: (row) => <Text fontWeight="500">{row?.order_no}</Text> },
    { key: "patient", label: "Patient", render: (row) => row?.patient_name || row?.patient_id },
    { key: "procedure", label: "Procedure", render: (row) => <Text fontSize="sm" noOfLines={1}>{row?.procedure_name}</Text> },
    { key: "date", label: "Date", render: (row) => row?.scheduled_time ? format(parseISO(row.scheduled_time), "MMM dd, yyyy") : "—" },
    { key: "time", label: "Time", render: (row) => row?.scheduled_time ? format(parseISO(row.scheduled_time), "h:mm a") : "—" },
    { key: "equipment", label: "Equipment", render: (row) => row?.equipment_name || "—" },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row?.status} size="sm" /> },
    { key: "actions", label: "", render: (row) => {
      const isDisabled = row?.status === "Completed";
      return (
        <Tooltip label={isDisabled ? "Cannot edit completed sessions" : "Edit session"}>
          <IconButton
            icon={<EditIcon />}
            size="sm"
            variant="ghost"
            colorScheme={isDisabled ? "gray" : "blue"}
            onClick={() => !isDisabled && openEdit(row)}
            isDisabled={isDisabled}
            aria-label="Edit"
          />
        </Tooltip>
      );
    }},
  ];

  if (loading) return <LoadingSpinner />;

  return (
    <Box minH="100vh" bg="#F8FAFC">
      {/* Header */}
      <Box bg="white" borderBottom="1px solid" borderColor="gray.100" position="sticky" top={0} zIndex={10}>
        <Box maxW="1400px" mx="auto" px={6} py={6}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
            <HStack spacing={4}>
              <Box
                bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                w={12}
                h={12}
                borderRadius="2xl"
                display="flex"
                alignItems="center"
                justifyContent="center"
                shadow="lg"
              >
                <CalendarIcon color="white" w={5} h={5} />
              </Box>
              <Box>
                <Heading size="lg" color="gray.800" letterSpacing="tight">
                  Schedule Management
                </Heading>
                <Text color="gray.500" fontSize="sm">
                  Step 2 & 3: Schedule sessions & allocate resources
                </Text>
              </Box>
            </HStack>

            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} w={{ base: "100%", md: "auto" }}>
              <StatCard label="Active Orders" value={orders.length} icon={FiMonitor} color="#667eea" />
              <StatCard label="Total Sessions" value={sessions.length} icon={FiClock} color="#48BB78" />
              <StatCard label="Today's Sessions" value={todaySessions.length} icon={CalendarIcon} color="#ED8936" />
              <StatCard label="Completion Rate" value={`${completionRate}%`} icon={FiCheckCircle} color="#9F7AEA" trend={`${completedSessions} completed`} />
            </SimpleGrid>
          </Flex>
        </Box>
      </Box>

      <Box maxW="1400px" mx="auto" px={6} py={8}>
        <Tabs variant="unstyled" colorScheme="blue" size="lg">
          <TabList mb={8} borderBottom="2px solid" borderColor="gray.100" gap={8}>
            <Tab _selected={{ color: "#667eea", borderBottom: "2px solid #667eea" }} fontWeight="600" color="gray.500" pb={3} fontSize="md">
              📅 Schedule New
            </Tab>
            <Tab _selected={{ color: "#667eea", borderBottom: "2px solid #667eea" }} fontWeight="600" color="gray.500" pb={3} fontSize="md">
              🗓️ Today's Schedule
              {todaySessions.length > 0 && (
                <Badge ml={2} bg="#667eea" color="white" borderRadius="full" fontSize="xs">
                  {todaySessions.length}
                </Badge>
              )}
            </Tab>
            <Tab _selected={{ color: "#667eea", borderBottom: "2px solid #667eea" }} fontWeight="600" color="gray.500" pb={3} fontSize="md">
              📋 All Sessions
            </Tab>
          </TabList>

          <TabPanels>
            {/* Schedule New Sessions Tab */}
            <TabPanel px={0}>
              <Grid templateColumns={{ base: "1fr", lg: "400px 1fr" }} gap={6}>
                {/* Order Selection - Left Column */}
                <Box position="sticky" top="100px" alignSelf="start">
                  <Card border="none" shadow="sm" borderRadius="2xl" h="100%">
                    <CardBody p={5}>
                      <VStack spacing={5} align="stretch">
                        <Box>
                          <Text fontWeight="600" mb={3} color="gray.700" fontSize="md">
                            Select Order
                          </Text>
                          <Select
                            options={orderOptions}
                            onChange={(option) => handleSelectOrder(option?.value)}
                            placeholder="Search or select an order..."
                            isClearable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              control: (base) => ({
                                ...base,
                                borderRadius: "12px",
                                borderColor: "#E2E8F0",
                                "&:hover": { borderColor: "#667eea" },
                              }),
                              menu: (base) => ({
                                ...base,
                                zIndex: 9999,
                              }),
                              menuPortal: (base) => ({
                                ...base,
                                zIndex: 9999,
                              }),
                            }}
                            formatOptionLabel={(option) => (
                              <Flex justify="space-between" align="center">
                                <Box>
                                  <Text fontWeight="500">{option.label}</Text>
                                  <Text fontSize="xs" color="gray.500">{option.subtext}</Text>
                                </Box>
                                <Tag bg="#667eea" color="white" borderRadius="full" size="sm">
                                  {option.sessions}
                                </Tag>
                              </Flex>
                            )}
                          />
                        </Box>

                        {selectedOrder && (
                          <Box bg="linear-gradient(135deg, #667eea08 0%, #764ba208 100%)" p={4} borderRadius="xl">
                            <Text fontWeight="600" color="#667eea" mb={3} fontSize="sm">
                              Order Details
                            </Text>
                            <VStack spacing={3} align="stretch">
                              <Flex justify="space-between">
                                <Text fontSize="xs" color="gray.500">Patient</Text>
                                <Text fontWeight="600" fontSize="sm">{selectedOrder.patient_name}</Text>
                              </Flex>
                              <Flex justify="space-between">
                                <Text fontSize="xs" color="gray.500">Patient ID</Text>
                                <Text fontSize="sm">{selectedOrder.patient_id}</Text>
                              </Flex>
                              <Flex justify="space-between">
                                <Text fontSize="xs" color="gray.500">Procedure</Text>
                                <Text fontWeight="600" fontSize="sm">{selectedOrder.procedure_name}</Text>
                              </Flex>
                              <Flex justify="space-between">
                                <Text fontSize="xs" color="gray.500">Progress</Text>
                                <Text fontWeight="600" fontSize="sm">{selectedOrder.completed_sessions || 0}/{selectedOrder.total_sessions}</Text>
                              </Flex>
                              <Progress
                                value={(selectedOrder.completed_sessions || 0) / selectedOrder.total_sessions * 100}
                                size="sm"
                                borderRadius="full"
                                bg="gray.100"
                                _filled={{ bg: "#667eea" }}
                              />
                              <Flex justify="space-between" mt={1}>
                                <Text fontSize="xs" color="gray.500">Remaining</Text>
                                <Text fontWeight="600" fontSize="md" color="#48BB78">{remainingSessions}</Text>
                              </Flex>
                            </VStack>
                          </Box>
                        )}
                      </VStack>
                    </CardBody>
                  </Card>
                </Box>

                {/* Session Scheduling - Right Column */}
                <Box>
                  <Card border="none" shadow="sm" borderRadius="2xl">
                    <CardBody p={5}>
                      <VStack spacing={5} align="stretch">
                        <Flex justify="space-between" align="center">
                          <Box>
                            <Text fontWeight="600" color="gray.700" fontSize="md">
                              Sessions to Schedule
                            </Text>
                            <Text fontSize="xs" color="gray.500" mt={1}>
                              {selectedOrder ? `Configure session details` : "Select an order to begin"}
                            </Text>
                          </Box>
                          <Button
                            leftIcon={<AddIcon />}
                            size="sm"
                            bg="#667eea"
                            color="white"
                            _hover={{ bg: "#5a67d8" }}
                            isDisabled={!selectedOrder || remainingSessions <= 0}
                            onClick={addSessionRow}
                            borderRadius="full"
                            px={5}
                          >
                            Add Session
                          </Button>
                        </Flex>

                        <Divider />

                        {newSessions.length === 0 ? (
                          <Center py={12} flexDirection="column" bg="gray.50" borderRadius="xl">
                            <Box bg="white" p={3} borderRadius="full" shadow="sm" mb={3}>
                              <CalendarIcon w={6} h={6} color="#CBD5E0" />
                            </Box>
                            <Text color="gray.400" fontWeight="500" fontSize="sm">No sessions added</Text>
                            <Text fontSize="xs" color="gray.300" mt={1}>Click "Add Session" to begin</Text>
                          </Center>
                        ) : (
                          <>
                            <VStack spacing={4} align="stretch">
                              {newSessions.map((sess, idx) => (
                                <Box
                                  key={idx}
                                  p={4}
                                  bg="white"
                                  borderRadius="xl"
                                  border="1px solid"
                                  borderColor="gray.200"
                                  _hover={{ borderColor: "#667eea" }}
                                  transition="all 0.2s"
                                >
                                  <Flex justify="space-between" align="center" mb={3}>
                                    <HStack spacing={2}>
                                      <Box bg="#667eea" w={6} h={6} borderRadius="lg" display="flex" alignItems="center" justifyContent="center">
                                        <Text color="white" fontWeight="bold" fontSize="xs">#{sess.session_number}</Text>
                                      </Box>
                                      {sess.equipment_id && (
                                        <Badge bg="#E8F5E9" color="#2E7D32" borderRadius="full" fontSize="xs" py={0.5} px={2}>
                                          Equipment Assigned
                                        </Badge>
                                      )}
                                    </HStack>
                                    {newSessions.length > 1 && (
                                      <IconButton
                                        icon={<DeleteIcon />}
                                        size="xs"
                                        variant="ghost"
                                        colorScheme="red"
                                        onClick={() => removeSessionRow(idx)}
                                        aria-label="Remove"
                                      />
                                    )}
                                  </Flex>

                                  <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
                                    <FormControl isRequired>
                                      <FormLabel fontSize="xs" fontWeight="600" color="gray.500" mb={1}>
                                        Date & Time
                                      </FormLabel>
                                      <Input
                                        type="datetime-local"
                                        size="sm"
                                        value={sess.scheduled_time}
                                        onChange={(e) => updateSessionRow(idx, "scheduled_time", e.target.value)}
                                        borderRadius="lg"
                                        borderColor="gray.200"
                                        _focus={{ borderColor: "#667eea" }}
                                      />
                                    </FormControl>

                                    <FormControl>
                                      <FormLabel fontSize="xs" fontWeight="600" color="gray.500" mb={1}>
                                        Equipment
                                      </FormLabel>
                                      <Select
                                        options={equipmentOptions}
                                        value={equipmentOptions.find(eq => eq.value === sess.equipment_id)}
                                        onChange={(option) => updateSessionRow(idx, "equipment_id", option?.value || "")}
                                        placeholder="Select equipment"
                                        isClearable
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                        styles={{
                                          control: (base) => ({
                                            ...base,
                                            borderRadius: "8px",
                                            borderColor: "#E2E8F0",
                                            minHeight: "32px",
                                            "&:hover": { borderColor: "#667eea" },
                                          }),
                                          menu: (base) => ({
                                            ...base,
                                            zIndex: 9999,
                                          }),
                                          menuPortal: (base) => ({
                                            ...base,
                                            zIndex: 9999,
                                          }),
                                        }}
                                      />
                                      {equipmentOptions.find(eq => eq.value === sess.equipment_id)?.location && (
                                        <Text fontSize="xs" color="gray.400" mt={1}>
                                          📍 {equipmentOptions.find(eq => eq.value === sess.equipment_id)?.location}
                                        </Text>
                                      )}
                                    </FormControl>
                                  </Grid>

                                  <Box mt={2} p={2} bg="gray.50" borderRadius="lg">
                                    <HStack spacing={2}>
                                      <Avatar size="xs" name={user?.name} bg="#667eea" />
                                      <Box>
                                        <Text fontSize="xs" fontWeight="500">{user?.name}</Text>
                                        <Text fontSize="xs" color="gray.400">Staff ID: {user?.id}</Text>
                                      </Box>
                                    </HStack>
                                  </Box>
                                </Box>
                              ))}
                            </VStack>

                            <Divider />

                            <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
                              <Box>
                                <Text fontSize="xs" color="gray.500">
                                  Total: <strong>{newSessions.length}</strong> session(s)
                                </Text>
                                <Text fontSize="xs" color="gray.400">
                                  Remaining: {remainingSessions} of {maxSessionsAllowed}
                                </Text>
                              </Box>
                              <Button
                                bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                                color="white"
                                size="md"
                                isLoading={saving}
                                isDisabled={!selectedOrder || newSessions.length === 0}
                                onClick={submitSchedule}
                                borderRadius="full"
                                px={6}
                                _hover={{ opacity: 0.9 }}
                              >
                                Schedule {newSessions.length} Session{newSessions.length > 1 ? "s" : ""}
                              </Button>
                            </Flex>
                          </>
                        )}
                      </VStack>
                    </CardBody>
                  </Card>
                </Box>
              </Grid>
            </TabPanel>

            {/* Today's Sessions Tab */}
            <TabPanel px={0}>
              <Card border="none" shadow="sm" borderRadius="2xl">
                <CardBody p={5}>
                  <Flex justify="space-between" align="center" mb={4}>
                    <Box>
                      <Text fontWeight="600" color="gray.700" fontSize="md">
                        Today's Schedule
                      </Text>
                      <Text fontSize="xs" color="gray.500">
                        {format(new Date(), "EEEE, MMMM dd, yyyy")}
                      </Text>
                    </Box>
                    <Badge bg="#667eea" color="white" px={3} py={1.5} borderRadius="full">
                      {todaySessions.length} Sessions
                    </Badge>
                  </Flex>
                  <DataTable columns={todaySessionColumns} rows={todaySessions} emptyMsg="No sessions scheduled for today" />
                </CardBody>
              </Card>
            </TabPanel>

            {/* All Sessions Tab */}
            <TabPanel px={0}>
              <Card border="none" shadow="sm" borderRadius="2xl">
                <CardBody p={5}>
                  <VStack spacing={4} align="stretch">
                    <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
                      <Text fontWeight="600" color="gray.700" fontSize="md">
                        All Sessions • {sessions.length} Total
                      </Text>
                      <HStack spacing={2}>
                        <Box w="180px">
                          <Select
                            options={statusOptions}
                            onChange={setStatusFilter}
                            placeholder="Filter status"
                            isClearable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              control: (base) => ({
                                ...base,
                                borderRadius: "8px",
                                borderColor: "#E2E8F0",
                                minHeight: "36px",
                              }),
                              menu: (base) => ({
                                ...base,
                                zIndex: 9999,
                              }),
                              menuPortal: (base) => ({
                                ...base,
                                zIndex: 9999,
                              }),
                            }}
                          />
                        </Box>
                        <InputGroup w="200px">
                          <InputLeftElement>
                            <SearchIcon color="gray.400" />
                          </InputLeftElement>
                          <Input
                            placeholder="Search..."
                            size="sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            borderRadius="full"
                            bg="white"
                            _focus={{ borderColor: "#667eea" }}
                          />
                        </InputGroup>
                      </HStack>
                    </Flex>

                    <DataTable
                      columns={sessionColumns}
                      rows={filteredSessions}
                      emptyMsg="No sessions match your filters"
                    />
                  </VStack>
                </CardBody>
              </Card>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>

      {/* Edit Modal */}
      <Modal isOpen={isOpen} onClose={handleClose} size="lg" motionPreset="slideInBottom">
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader borderBottom="1px solid" borderColor="gray.100" py={4}>
            <HStack spacing={3}>
              <Box bg="#667eea" p={2} borderRadius="full">
                <EditIcon color="white" w={4} h={4} />
              </Box>
              <Box>
                <Text fontWeight="600" fontSize="md">Edit Session</Text>
                {editSession && (
                  <Text fontSize="xs" color="gray.500">
                    {editSession.procedure_name} • Session #{editSession.session_number}
                  </Text>
                )}
              </Box>
            </HStack>
          </ModalHeader>

          <ModalBody py={4}>
            <VStack spacing={4} align="stretch">
              <Box bg="#F8FAFC" p={4} borderRadius="xl">
                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={3} letterSpacing="wider">
                  SESSION INFORMATION
                </Text>
                <SimpleGrid columns={2} spacing={3}>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Order No.</Text>
                    <Text fontWeight="500" fontSize="sm">{editSession?.order_no}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Patient ID</Text>
                    <Text fontWeight="500" fontSize="sm">{editSession?.patient_id}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Procedure</Text>
                    <Text fontWeight="500" fontSize="sm">{editSession?.procedure_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Session</Text>
                    <Text fontWeight="500" fontSize="sm">#{editSession?.session_number} of {editSession?.total_sessions}</Text>
                  </Box>
                </SimpleGrid>
              </Box>

              <Text fontSize="xs" fontWeight="600" color="gray.500" letterSpacing="wider">
                EDITABLE FIELDS
              </Text>

              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="500">Scheduled Time</FormLabel>
                <Input
                  type="datetime-local"
                  value={editForm.scheduled_time}
                  onChange={(e) => setEditForm((f) => ({ ...f, scheduled_time: e.target.value }))}
                  borderRadius="lg"
                  size="md"
                  _focus={{ borderColor: "#667eea" }}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="500">Equipment</FormLabel>
                <Select
                  options={equipmentOptions}
                  value={selectedEquipmentForEdit}
                  onChange={(option) => setEditForm((f) => ({ ...f, equipment_id: option?.value || "" }))}
                  placeholder="Select equipment"
                  isClearable
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                  styles={{
                    control: (base) => ({
                      ...base,
                      borderRadius: "8px",
                      borderColor: "#E2E8F0",
                    }),
                    menu: (base) => ({
                      ...base,
                      zIndex: 9999,
                    }),
                    menuPortal: (base) => ({
                      ...base,
                      zIndex: 9999,
                    }),
                  }}
                />
                {selectedEquipmentForEdit?.location && (
                  <Text fontSize="xs" color="gray.400" mt={1}>
                    📍 {selectedEquipmentForEdit.location}
                  </Text>
                )}
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="500">Status</FormLabel>
                <Select
                  options={[
                    { value: "Scheduled", label: "Scheduled" },
                    { value: "Cancelled", label: "Cancelled" },
                    { value: "No Show", label: "No Show" },
                  ]}
                  value={{ value: editForm.status, label: editForm.status }}
                  onChange={(option) => setEditForm((f) => ({ ...f, status: option?.value }))}
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                  styles={{
                    control: (base) => ({
                      ...base,
                      borderRadius: "8px",
                    }),
                    menu: (base) => ({
                      ...base,
                      zIndex: 9999,
                    }),
                    menuPortal: (base) => ({
                      ...base,
                      zIndex: 9999,
                    }),
                  }}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="500">Notes</FormLabel>
                <Input
                  placeholder="Add notes..."
                  value={editForm.notes}
                  onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                  borderRadius="lg"
                  _focus={{ borderColor: "#667eea" }}
                />
              </FormControl>

              {editForm.status === "Cancelled" && editSession?.status !== "Cancelled" && (
                <Alert status="warning" borderRadius="lg" py={2}>
                  <AlertIcon />
                  <Text fontSize="xs">Cancelling this session won't affect the order's session count.</Text>
                </Alert>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid" borderColor="gray.100" gap={2} py={4}>
            <Button variant="ghost" onClick={handleClose} borderRadius="full" size="sm">
              Cancel
            </Button>
            <Button bg="#667eea" color="white" _hover={{ bg: "#5a67d8" }} isLoading={saving} onClick={submitEdit} borderRadius="full" px={5} size="sm">
              Save Changes
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}