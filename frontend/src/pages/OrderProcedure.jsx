import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Card,
  CardHeader,
  CardBody,
  Grid,
  GridItem,
  Textarea,
  Input,
  Button,
  Select,
  FormControl,
  FormLabel,
  IconButton,
  Badge,
  Container,
  useToast,
  SimpleGrid,
  Divider,
  Spinner,
  useColorModeValue,
  Checkbox,
  Tab,
  Tabs,
  TabList,
  TabPanel,
  TabPanels,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Alert,
  AlertIcon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Portal,
  InputGroup,
  InputLeftElement,
  Flex,
  Stack,
  Tooltip,
} from "@chakra-ui/react";
import {
  ChevronLeftIcon,
  DeleteIcon,
  AddIcon,
  ViewIcon,
  CalendarIcon,
  TimeIcon,
  EditIcon,
  ChevronDownIcon,
  SearchIcon,
  InfoIcon,
  WarningIcon,
} from "@chakra-ui/icons";
import { useAuth } from "../context/AuthContext";
import { useState } from "react";
import { ProcedureAPI, ProcedureMastersAPI } from "../utils/api";
import { useEffect } from "react";
import {
  DataTable,
  fmtCurrency,
  fmtDate,
  FormCard,
  LoadingSpinner,
  StatusBadge,
  StepHeader,
} from "../modules/procedures/components/ProcedureShared";
import { IoDocumentText } from "react-icons/io5";
import OrderAndReportsDetailsModal from "../modules/procedures/components/OrderAndReportsDetailsModal";

//procedure order page
function ProcedureOrder({ patientData, setActiveTab, loadOrders }) {
  const toast = useToast();
  const { user } = useAuth();

  const [procedures, setProcedures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    patient_id: patientData?.patient_id || "",
    doctor_id: user?.id || "",
    procedure_id: "",
    total_sessions: 1,
    priority: "Routine",
    notes: "",
    casesheet_id: patientData?.casesheet_id || null,
    from: "IP",
  });

  const loadData = () => {
    Promise.all([ProcedureMastersAPI.getProcedures()])
      .then(([p]) => {
        setProcedures(p.data.data);
      })
      .catch((e) => toast({ title: e.message, status: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Get selected procedure details for cost preview
  const selectedProc = procedures.find(
    (p) => String(p.id) === String(form.procedure_id),
  );
  const totalCost = selectedProc ? selectedProc.cost * form.total_sessions : 0;

  const submit = async () => {
    if (!form.patient_id || !form.procedure_id)
      return toast({
        title: "Patient ID and Procedure are required",
        status: "warning",
      });

    if (form.total_sessions < 1)
      return toast({
        title: "Total sessions must be at least 1",
        status: "warning",
      });

    setSaving(true);
    try {
      await ProcedureAPI.createOrder(form);
      toast({ title: "Procedure order created!", status: "success" });
      resetForm();
      loadData();
      loadOrders();
      setActiveTab(1);
    } catch (e) {
      toast({ title: e.response.error, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setForm({
      patient_id: patientData?.patient_id || "",
      doctor_id: user?.id || "",
      procedure_id: "",
      total_sessions: 1,
      priority: "Routine",
      notes: "",
      casesheet_id: patientData?.casesheet_id || null,
      from: "IP",
    });
  };

  if (loading) return <LoadingSpinner />;

  return (
    <Box>
      <Grid templateColumns={{ base: "1fr", xl: "1fr" }} gap={6}>
        {/* ── New Order Form ── */}
        <FormCard title="New Procedure Order">
          <VStack spacing={4} align="stretch">
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Procedure Type
                </FormLabel>
                <Select
                  variant="filled"
                  placeholder="Select procedure..."
                  value={form.procedure_id}
                  onChange={(e) => set("procedure_id", e.target.value)}
                >
                  {procedures.map((p) => (
                    <option key={p.id} value={p.id} disabled={!p.cost}>
                      {p.name} — {p.department} —
                      {p.cost
                        ? `${fmtCurrency(p.cost)}/session`
                        : " ⚠ Add price to enable"}
                    </option>
                  ))}
                </Select>
                {procedures.some((p) => !p.cost) && (
                  <Text fontSize="sm" color="orange.500" mt={1}>
                    Add price for procedure to select it.
                  </Text>
                )}
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">
                  Doctor (Prescribing)
                </FormLabel>
                <Input
                  variant="filled"
                  value={`${user?.name || ""} (${form.doctor_id})`}
                  readOnly
                  bg="gray.100"
                  cursor="not-allowed"
                />
              </FormControl>
            </Grid>

            {/* Procedure details preview */}
            {selectedProc && (
              <Box
                p={3}
                bg="medical.50"
                borderRadius="lg"
                border="1px solid"
                borderColor="medical.200"
              >
                <Grid templateColumns="repeat(3,1fr)" gap={3}>
                  <Box>
                    <Text fontSize="sm" color="gray.500">
                      Department
                    </Text>
                    <Text fontSize="sm" fontWeight="bold">
                      {selectedProc.department}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500">
                      Duration
                    </Text>
                    <Text fontSize="sm" fontWeight="bold">
                      {selectedProc.duration} min
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500">
                      Cost/Session
                    </Text>
                    <Text fontSize="sm" fontWeight="bold" color="medical.700">
                      {fmtCurrency(selectedProc.cost)}
                    </Text>
                  </Box>
                </Grid>
                {selectedProc.description && (
                  <Text fontSize="sm" color="gray.500" mt={2}>
                    {selectedProc.description}
                  </Text>
                )}
              </Box>
            )}

            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Number of Sessions
                </FormLabel>
                <Input
                  variant="filled"
                  type="number"
                  min={1}
                  bg="gray.100"
                  value={form.total_sessions}
                  onChange={(e) =>
                    set("total_sessions", Number(e.target.value))
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">
                  Priority
                </FormLabel>
                <Select
                  variant="filled"
                  value={form.priority}
                  onChange={(e) => set("priority", e.target.value)}
                >
                  <option>Routine</option>
                  <option>Urgent</option>
                  <option>Emergency</option>
                </Select>
              </FormControl>
            </Grid>

            {totalCost > 0 && (
              <Box
                p={3}
                bg="green.50"
                borderRadius="lg"
                border="1px solid"
                borderColor="green.200"
              >
                <Flex justify="space-between">
                  <Text fontSize="sm" color="gray.600">
                    {fmtCurrency(selectedProc?.cost)} × {form.total_sessions}{" "}
                    sessions
                  </Text>
                  <Text fontSize="lg" fontWeight="bold" color="green.700">
                    Total: {fmtCurrency(totalCost)}
                  </Text>
                </Flex>
              </Box>
            )}

            <FormControl>
              <FormLabel fontSize="sm" color="gray.600">
                Clinical Notes
              </FormLabel>
              <Textarea
                variant="filled"
                rows={3}
                placeholder="Doctor's notes, special instructions..."
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
              />
            </FormControl>

            <HStack alignSelf="flex-end">
              <Button
                colorScheme="medical"
                size="md"
                isLoading={saving}
                onClick={submit}
              >
                Create Order
              </Button>
              <Button colorScheme="medical" size="md" onClick={resetForm}>
                Cancel
              </Button>
            </HStack>
          </VStack>
        </FormCard>
      </Grid>
    </Box>
  );
}

function OrderProcedure() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(0);
  const [reportsLoading, setReportsLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const borderColor = useColorModeValue("gray.200", "gray.600");

  const patientData = location.state?.patientData || {};

  const loadData = () => {
    Promise.all([
      ProcedureAPI.getOrders({ patient_id: patientData.patient_id }),
    ])
      .then(([o]) => {
        setOrders(o.data.data);
      })
      .catch((e) => toast({ title: e.message, status: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const viewReport = async (r) => {
    setReportsLoading(true);
    try {
      const response = await ProcedureAPI.getResultsByOrderId(r.id);
      console.log(response.data);
      setSelectedOrder(response.data);
      setIsModalOpen(true);
    } catch (error) {
      console.error(error);
    } finally {
      setReportsLoading(false);
    }
  };

  if (loading || reportsLoading) return <LoadingSpinner />;

  const columns = [
    {
      key: "order_no",
      label: "Order No.",
      render: (r) => (
        <Text fontFamily="mono" fontSize="sm">
          {r.order_no}
        </Text>
      ),
    },
    { key: "patient_id", label: "Patient ID" },
    { key: "procedure_name", label: "Procedure" },
    {
      key: "total_sessions",
      label: "Sessions",
      render: (r) => (
        <Text>
          <strong>{r.completed_sessions || 0}</strong> / {r.total_sessions}
        </Text>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      render: (r) => <StatusBadge status={r.priority} />,
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    { key: "department", label: "Dept" },
    {
      key: "prescribed_at",
      label: "Ordered",
      render: (r) => fmtDate(r.prescribed_at),
    },
    //need to add reports
    {
      key: "reports",
      label: "Reports",
      render: (r) => (
        <HStack>
          <Tooltip label="View Reports">
            <IconButton
              icon={<IoDocumentText />}
              size="md"
              variant="ghost"
              colorScheme="medical"
              onClick={() => viewReport(r)}
            />
          </Tooltip>
        </HStack>
      ),
    },
  ];

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box
        bg="white"
        borderBottom="1px"
        borderColor={borderColor}
        py={6}
        shadow="sm"
      >
        <Container maxW="container.xl">
          <HStack justify="space-between" align="center">
            <HStack spacing={4}>
              <IconButton
                icon={<ChevronLeftIcon />}
                onClick={() => navigate(-1)}
                variant="ghost"
                aria-label="Go back"
                size="lg"
                borderRadius="full"
              />
              <VStack align="start" spacing={1}>
                <Heading size="lg" color="gray.800" fontWeight="bold">
                  Order Investigations
                </Heading>
                <HStack spacing={4} color="gray.600">
                  <Text fontSize="md">
                    <strong>Case #{patientData.casesheet_id}</strong> •{" "}
                    {patientData.patient_name}
                  </Text>
                  <Text>•</Text>
                  <Text>Patient ID: {patientData.patient_id}</Text>
                </HStack>
              </VStack>
            </HStack>

            {/* <HStack spacing={3}>
              <Button variant="outline" onClick={() => navigate(-1)} size="lg">
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                onClick={handleSave}
                isLoading={saving}
                loadingText="Ordering..."
                size="lg"
                leftIcon={<AddIcon />}
                isDisabled={selectedTests.length === 0}
              >
                Order Tests ({selectedTests.length})
              </Button>
            </HStack> */}
          </HStack>
        </Container>
      </Box>

      <Container maxW="container.xl" py={8}>
        <Tabs
          colorScheme="blue"
          index={activeTab}
          onChange={setActiveTab}
          variant="enclosed"
        >
          <TabList mb={6} bg="white" borderRadius="lg" p={1} shadow="sm">
            <Tab
              fontWeight="semibold"
              _selected={{ color: "white", bg: "blue.500" }}
            >
              <HStack spacing={2}>
                <AddIcon />
                <Text>New Orders</Text>
              </HStack>
            </Tab>
            <Tab
              fontWeight="semibold"
              _selected={{ color: "white", bg: "blue.500" }}
            >
              <HStack spacing={2}>
                <ViewIcon />
                <Text>Existing Orders</Text>
                {orders.length > 0 && (
                  <Badge colorScheme="blue" borderRadius="full">
                    {orders.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
          </TabList>

          <TabPanels>
            {/* New Orders Tab */}
            <TabPanel px={0}>
              <ProcedureOrder
                patientData={patientData}
                setActiveTab={setActiveTab}
                loadOrders={loadData}
              />
            </TabPanel>

            {/* Existing Orders Tab */}
            <TabPanel px={0}>
              <Box>
                <Flex justify="space-between" align="center" mb={4}>
                  <Text fontSize="lg" fontWeight="bold" color="medical.700">
                    Procedure Orders
                  </Text>
                  <Badge colorScheme="gray" borderRadius="full" px={3}>
                    {orders.length} orders
                  </Badge>
                </Flex>
                <DataTable
                  columns={columns}
                  rows={orders}
                  emptyMsg="No orders yet"
                />
              </Box>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Container>

      <OrderAndReportsDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        orderData={selectedOrder}
      />
    </Box>
  );
}

export default OrderProcedure;
