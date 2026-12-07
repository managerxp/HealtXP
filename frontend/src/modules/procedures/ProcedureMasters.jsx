// src/pages/ProcedureMasters.jsx
import React, { useEffect, useState } from "react";
import {
  Box,
  VStack,
  HStack,
  Button,
  Input,
  Select,
  FormControl,
  FormLabel,
  Text,
  useToast,
  Badge,
  IconButton,
  Flex,
  Switch,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Textarea,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Icon,
  Card,
  CardBody,
  Heading,
  SimpleGrid,
  Center,
  Spinner,
  Avatar,
  Tooltip,
  Divider,
  InputGroup,
  InputLeftElement,
  Tag,
  TagLabel,
  TagLeftIcon,
  Wrap,
  WrapItem,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
} from "@chakra-ui/react";
import {
  EditIcon,
  AddIcon,
  CheckCircleIcon,
  TimeIcon,
  ViewIcon,
  DeleteIcon,
  SettingsIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon
} from "@chakra-ui/icons";
import {
  FiHome,
  FiLayers,
  FiMapPin,
  FiUsers,
  FiActivity,
  FiClock,
  FiTag,
  FiTool,
  FiMonitor,
  FiCheck,
  FiX,
  FiFilter
} from "react-icons/fi";
import { masterDataAPI, ProcedureMastersAPI } from "../../utils/api";

// Helper functions
const fmtCurrency = (amount) => {
  if (!amount) return "N/A";
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
};

// Loading Component
const LoadingSpinner = () => (
  <Center minH="400px" flexDirection="column" gap={4}>
    <Spinner size="xl" color="#667eea" thickness="3px" />
    <Text color="gray.400" fontSize="sm">Loading master data...</Text>
  </Center>
);

// Status Badge Component
const StatusBadge = ({ isActive }) => (
  <Badge
    bg={isActive ? "#F0FFF4" : "#F7FAFC"}
    color={isActive ? "#48BB78" : "#A0AEC0"}
    px={3}
    py={1.5}
    borderRadius="full"
    fontSize="xs"
    fontWeight="semibold"
    display="inline-flex"
    alignItems="center"
    gap={1.5}
  >
    {isActive ? <FiCheck size={12} /> : <FiX size={12} />}
    {isActive ? "Active" : "Inactive"}
  </Badge>
);

// Equipment Status Badge
const EquipmentStatusBadge = ({ status }) => {
  const statusConfig = {
    Available: { color: "#48BB78", bg: "#F0FFF4", icon: FiCheck },
    "In Use": { color: "#ED8936", bg: "#FFFAF0", icon: FiActivity },
    Maintenance: { color: "#E53E3E", bg: "#FFF5F5", icon: SettingsIcon },
    Retired: { color: "#A0AEC0", bg: "#F7FAFC", icon: FiX },
  };
  const config = statusConfig[status] || statusConfig.Available;
  const Icon = config.icon;

  return (
    <Badge
      bg={config.bg}
      color={config.color}
      px={3}
      py={1.5}
      borderRadius="full"
      fontSize="xs"
      fontWeight="semibold"
      display="inline-flex"
      alignItems="center"
      gap={1.5}
    >
      <Icon size={12} />
      {status}
    </Badge>
  );
};

// Stat Card Component
const StatCard = ({ label, value, icon: Icon, color }) => (
  <Card border="none" shadow="sm" borderRadius="2xl" variant="outline">
    <CardBody p={4}>
      <Flex justify="space-between" align="start">
        <Box>
          <Text fontSize="xs" color="gray.400" fontWeight="500" letterSpacing="wider">
            {label}
          </Text>
          <Heading size="xl" color={color} mt={2} fontWeight="bold">
            {value}
          </Heading>
        </Box>
        <Box bg={`${color}.50`} p={3} borderRadius="xl">
          <Icon size={20} color={color} />
        </Box>
      </Flex>
    </CardBody>
  </Card>
);

// Pagination Component
const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      }
    }
    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <Flex justify="space-between" align="center" mt={6}>
      <Button
        size="sm"
        variant="outline"
        leftIcon={<ChevronLeftIcon />}
        onClick={() => onPageChange(currentPage - 1)}
        isDisabled={currentPage === 1}
        borderRadius="full"
      >
        Previous
      </Button>

      <HStack spacing={2}>
        {getPageNumbers().map((page, index) => (
          page === '...' ? (
            <Text key={`dots-${index}`} px={2} color="gray.400">...</Text>
          ) : (
            <Button
              key={page}
              size="sm"
              variant={currentPage === page ? "solid" : "outline"}
              bg={currentPage === page ? "#667eea" : "transparent"}
              color={currentPage === page ? "white" : "gray.600"}
              _hover={currentPage === page ? { bg: "#5a67d8" } : { bg: "gray.100" }}
              onClick={() => onPageChange(page)}
              borderRadius="full"
              minW="36px"
            >
              {page}
            </Button>
          )
        ))}
      </HStack>

      <Button
        size="sm"
        variant="outline"
        rightIcon={<ChevronRightIcon />}
        onClick={() => onPageChange(currentPage + 1)}
        isDisabled={currentPage === totalPages}
        borderRadius="full"
      >
        Next
      </Button>
    </Flex>
  );
};

// Responsive Data Table Component
const ResponsiveTable = ({ columns, data, onEdit, type }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Filter data
  const filteredData = data.filter(item => {
    const matchesSearch = searchTerm === "" ||
      Object.values(item).some(value =>
        value?.toString().toLowerCase().includes(searchTerm.toLowerCase())
      );

    if (type === 'procedure') {
      const matchesStatus = statusFilter === "" ||
        (statusFilter === "active" && item.is_active) ||
        (statusFilter === "inactive" && !item.is_active);
      return matchesSearch && matchesStatus;
    } else if (type === 'equipment') {
      const matchesStatus = statusFilter === "" || item.current_status === statusFilter;
      return matchesSearch && matchesStatus;
    }
    return matchesSearch;
  });

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, startIndex + itemsPerPage);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  const statusOptions = type === 'procedure'
    ? [
      { value: "", label: "All Status" },
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" }
    ]
    : [
      { value: "", label: "All Status" },
      { value: "Available", label: "Available" },
      { value: "In Use", label: "In Use" },
      { value: "Maintenance", label: "Maintenance" },
      { value: "Retired", label: "Retired" }
    ];

  return (
    <Box>
      {/* Search and Filter Bar */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={4} mb={6}>
        <InputGroup maxW="300px">
          <InputLeftElement>
            <SearchIcon color="gray.400" />
          </InputLeftElement>
          <Input
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            borderRadius="full"
            bg="white"
            _focus={{ borderColor: "#667eea" }}
          />
        </InputGroup>

        <HStack spacing={3}>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            borderRadius="full"
            w="150px"
            bg="white"
            _focus={{ borderColor: "#667eea" }}
          >
            {statusOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>

          <Select
            value={itemsPerPage}
            onChange={(e) => setItemsPerPage(Number(e.target.value))}
            borderRadius="full"
            w="120px"
            bg="white"
            _focus={{ borderColor: "#667eea" }}
          >
            <option value={5}>5 / page</option>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </Select>
        </HStack>
      </Flex>

      {/* Results Count */}
      <Flex justify="space-between" align="center" mb={4}>
        <Text fontSize="sm" color="gray.500">
          Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredData.length)} of {filteredData.length} results
        </Text>
      </Flex>

      {/* Table - Desktop View */}
      <Box overflowX="auto" display={{ base: "none", md: "block" }}>
        <Table variant="simple">
          <Thead bg="gray.50">
            <Tr>
              {columns.map((col) => (
                <Th
                  key={col.key}
                  border="none"
                  fontSize="xs"
                  fontWeight="600"
                  color="gray.500"
                  textTransform="uppercase"
                  letterSpacing="wider"
                >
                  {col.label}
                </Th>
              ))}
              <Th border="none">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {paginatedData.length === 0 ? (
              <Tr>
                <Td colSpan={columns.length + 1} textAlign="center" py={8}>
                  <Text color="gray.400">No data found</Text>
                </Td>
              </Tr>
            ) : (
              paginatedData.map((item, idx) => (
                <Tr key={idx} _hover={{ bg: "gray.50" }} transition="all 0.2s">
                  {columns.map((col) => (
                    <Td key={col.key} borderColor="gray.100" py={3}>
                      {col.render ? col.render(item) : item[col.key] || "—"}
                    </Td>
                  ))}
                  <Td borderColor="gray.100">
                    {onEdit && (
                      <IconButton
                        icon={<EditIcon />}
                        size="sm"
                        variant="ghost"
                        colorScheme="blue"
                        onClick={() => onEdit(item)}
                        aria-label="Edit"
                      />
                    )}
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </Box>

      {/* Card View - Mobile */}
      <Box display={{ base: "block", md: "none" }}>
        <VStack spacing={4} align="stretch">
          {paginatedData.length === 0 ? (
            <Center py={8}>
              <Text color="gray.400">No data found</Text>
            </Center>
          ) : (
            paginatedData.map((item, idx) => (
              <Card key={idx} variant="outline" borderRadius="2xl">
                <CardBody>
                  <VStack align="start" spacing={3}>
                    {columns.map((col) => (
                      <Flex key={col.key} justify="space-between" align="center" w="100%">
                        <Text fontSize="xs" fontWeight="600" color="gray.500">
                          {col.label}:
                        </Text>
                        <Box>
                          {col.render ? col.render(item) : item[col.key] || "—"}
                        </Box>
                      </Flex>
                    ))}
                    {onEdit && (
                      <Button
                        leftIcon={<EditIcon />}
                        size="sm"
                        variant="outline"
                        colorScheme="blue"
                        onClick={() => onEdit(item)}
                        w="100%"
                        borderRadius="full"
                      >
                        Edit
                      </Button>
                    )}
                  </VStack>
                </CardBody>
              </Card>
            ))
          )}
        </VStack>
      </Box>

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />
    </Box>
  );
};

// ─── Procedure Types Tab ─────────────────────────────────────────────────────
function ProcedureTypesTab() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [procedures, setProcedures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({
    name: "",
    duration: 60,
    department_id: "",
    description: "",
    is_active: true,
  });

  const load = () =>
    Promise.all([
      ProcedureMastersAPI.getProcedures(),
      masterDataAPI.getAllDepartments(),
    ])
      .then(([p, d]) => {
        setProcedures(p.data.data);
        setDepartments(d.data.departments);
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: "",
      duration: 60,
      department_id: "",
      description: "",
      is_active: true,
    });
    onOpen();
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name,
      duration: p.duration,
      department_id: p.department_id || "",
      description: p.description || "",
      is_active: p.is_active,
    });
    onOpen();
  };

  const submit = async () => {
    if (!form.name) return toast({ title: "Name is required", status: "warning" });
    setSaving(true);
    try {
      if (editing) await ProcedureMastersAPI.updateProcedure(editing.id, form);
      else await ProcedureMastersAPI.createProcedure(form);
      toast({ title: editing ? "Updated successfully!" : "Added successfully!", status: "success" });
      load();
      onClose();
    } catch (e) {
      toast({ title: e.message, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const procedureColumns = [
    {
      key: "name",
      label: "Procedure Name",
      render: (row) => (
        <Text fontWeight="500">{row.name}</Text>
      )
    },
    {
      key: "department",
      label: "Department",
      render: (row) => row.department || "—"
    },
    {
      key: "duration",
      label: "Duration",
      render: (row) => `${row.duration} min`
    },
    {
      key: "cost",
      label: "Cost/Session",
      render: (row) => fmtCurrency(row.cost)
    },
    {
      key: "is_active",
      label: "Status",
      render: (row) => <StatusBadge isActive={row.is_active} />
    }
  ];

  const activeProcedures = procedures.filter(p => p.is_active).length;
  const totalDuration = procedures.reduce((sum, p) => sum + (p.duration || 0), 0);
  const avgDuration = procedures.length > 0 ? Math.round(totalDuration / procedures.length) : 0;

  if (loading) return <LoadingSpinner />;

  return (
    <Box>
      <Flex justify="space-between" align="center" mb={6}>
        <Box>
          <Heading size="md" color="gray.800" mb={1}>
            Procedure Types
          </Heading>
          <Text fontSize="sm" color="gray.500">
            Manage medical procedures and their configurations
          </Text>
        </Box>
        <Button
          leftIcon={<AddIcon />}
          bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
          color="white"
          _hover={{ opacity: 0.9 }}
          size="md"
          onClick={openAdd}
          borderRadius="full"
        >
          Add Procedure
        </Button>
      </Flex>

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={6}>
        <StatCard label="Total Procedures" value={procedures.length} icon={FiActivity} color="#667eea" />
        <StatCard label="Active Procedures" value={activeProcedures} icon={FiCheck} color="#48BB78" />
        <StatCard label="Avg. Duration" value={`${avgDuration} min`} icon={FiClock} color="#ED8936" />
      </SimpleGrid>

      <ResponsiveTable
        columns={procedureColumns}
        data={procedures}
        onEdit={openEdit}
        type="procedure"
      />

      {/* Add/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" motionPreset="slideInBottom">
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader borderBottom="1px solid" borderColor="gray.100" py={5}>
            <HStack spacing={3}>
              <Box bg="#667eea" p={2} borderRadius="full">
                <FiActivity color="white" size={18} />
              </Box>
              <Box>
                <Text fontWeight="600" fontSize="lg">
                  {editing ? "Edit Procedure" : "Add New Procedure"}
                </Text>
                <Text fontSize="sm" color="gray.500">
                  {editing ? "Update procedure details" : "Configure a new medical procedure"}
                </Text>
              </Box>
            </HStack>
          </ModalHeader>

          <ModalBody py={6}>
            <VStack spacing={5} align="stretch">
              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="500">Procedure Name</FormLabel>
                <Input
                  placeholder="e.g., Haemodialysis, Endoscopy, Chemotherapy"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  borderRadius="xl"
                  size="lg"
                  _focus={{ borderColor: "#667eea" }}
                />
              </FormControl>

              <SimpleGrid columns={2} spacing={4}>
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="500">Department</FormLabel>
                  <Select
                    placeholder="Select department"
                    value={form.department_id}
                    onChange={(e) => set("department_id", e.target.value)}
                    borderRadius="xl"
                    size="lg"
                    _focus={{ borderColor: "#667eea" }}
                  >
                    {departments.map((d) => (
                      <option key={d.dept_id} value={d.dept_id}>
                        {d.department}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="500">Duration (minutes)</FormLabel>
                  <NumberInput
                    min={5}
                    value={form.duration}
                    onChange={(_, v) => set("duration", v || 60)}
                  >
                    <NumberInputField borderRadius="xl" size="lg" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </FormControl>
              </SimpleGrid>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="500">Description</FormLabel>
                <Textarea
                  rows={3}
                  placeholder="Describe the procedure, preparation required, notes..."
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  borderRadius="xl"
                  _focus={{ borderColor: "#667eea" }}
                />
              </FormControl>

              <Flex justify="space-between" align="center" p={4} bg="gray.50" borderRadius="2xl">
                <Box>
                  <Text fontWeight="500" fontSize="sm">Active Status</Text>
                  <Text fontSize="xs" color="gray.500">Enable/disable this procedure</Text>
                </Box>
                <Switch
                  colorScheme="green"
                  isChecked={form.is_active}
                  onChange={(e) => set("is_active", e.target.checked)}
                  size="lg"
                />
              </Flex>
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid" borderColor="gray.100" gap={3} py={5}>
            <Button variant="ghost" onClick={onClose} borderRadius="full">
              Cancel
            </Button>
            <Button
              bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
              color="white"
              _hover={{ opacity: 0.9 }}
              isLoading={saving}
              onClick={submit}
              borderRadius="full"
              px={6}
            >
              {editing ? "Update Procedure" : "Add Procedure"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}

// ─── Equipment Tab ───────────────────────────────────────────────────────────
function EquipmentTab() {
  const toast = useToast();
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () =>
    ProcedureMastersAPI.getProcedureEquipments()
      .then((eq) => {
        setEquipment(eq.data.data);
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const equipmentColumns = [
    {
      key: "asset_name",
      label: "Equipment Name",
      render: (row) => (
        <Text fontWeight="500">{row.asset_name}</Text>
      )
    },
    {
      key: "asset_code",
      label: "Equipment Code",
      render: (row) => (
        <Text fontFamily="mono" fontSize="sm">{row.asset_code}</Text>
      )
    },
    {
      key: "location",
      label: "Location",
      render: (row) => (
        <VStack align="start" spacing={1}>
          {row.building_name && (
            <HStack spacing={1}>
              <Icon as={FiHome} size={12} color="#667eea" />
              <Text fontSize="sm">{row.building_name}</Text>
            </HStack>
          )}
          {row.floor_name && (
            <HStack spacing={1}>
              <Icon as={FiLayers} size={12} color="#667eea" />
              <Text fontSize="sm">{row.floor_name}</Text>
            </HStack>
          )}
          {row.ward_name && (
            <HStack spacing={1}>
              <Icon as={FiUsers} size={12} color="#667eea" />
              <Text fontSize="sm">{row.ward_name}</Text>
            </HStack>
          )}
          {row.room_name && (
            <HStack spacing={1}>
              <Icon as={FiMapPin} size={12} color="#667eea" />
              <Text fontSize="sm">{row.room_name}</Text>
            </HStack>
          )}
          {!(row.building_name || row.floor_name || row.ward_name || row.room_name) && (
            <Text fontSize="sm" color="gray.400">No location</Text>
          )}
        </VStack>
      )
    },
    {
      key: "current_status",
      label: "Status",
      render: (row) => <EquipmentStatusBadge status={row.current_status} />
    }
  ];

  const activeEquipment = equipment.filter(e => e.current_status === "Available").length;
  const inUseEquipment = equipment.filter(e => e.current_status === "In Use").length;
  const maintenanceEquipment = equipment.filter(e => e.current_status === "Maintenance").length;

  if (loading) return <LoadingSpinner />;

  return (
    <Box>
      <Box mb={6}>
        <Heading size="md" color="gray.800" mb={1}>
          Equipment Inventory
        </Heading>
        <Text fontSize="sm" color="gray.500">
          Manage medical equipment and their locations
        </Text>
      </Box>

      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} mb={6}>
        <StatCard label="Total Equipment" value={equipment.length} icon={FiTool} color="#667eea" />
        <StatCard label="Available" value={activeEquipment} icon={FiCheck} color="#48BB78" />
        <StatCard label="In Use" value={inUseEquipment} icon={FiActivity} color="#ED8936" />
        <StatCard label="Maintenance" value={maintenanceEquipment} icon={SettingsIcon} color="#E53E3E" />
      </SimpleGrid>

      <ResponsiveTable
        columns={equipmentColumns}
        data={equipment}
        type="equipment"
      />
    </Box>
  );
}

// ─── Main Export ─────────────────────────────────────────────────────────────
export default function ProcedureMasters() {
  return (
    <Box minH="100vh" bg="#F8FAFC">
      {/* Header Section */}
      <Box bg="white" borderBottom="1px solid" borderColor="gray.100" position="sticky" top={0} zIndex={10}>
        <Box maxW="1400px" mx="auto" px={6} py={6}>
          <Flex align="center" gap={4}>
            <Box>
              <Heading size="lg" color="gray.800" letterSpacing="tight">
                Master Data Management
              </Heading>
              <Text color="gray.500" fontSize="sm">
                Configure procedure types, equipment, and resources
              </Text>
            </Box>
          </Flex>
        </Box>
      </Box>

      <Box maxW="1400px" mx="auto" px={6} py={8}>
        <Tabs variant="unstyled" colorScheme="blue" size="lg">
          <TabList mb={8} borderBottom="2px solid" borderColor="gray.100" gap={8}>
            <Tab
              _selected={{ color: "#667eea", borderBottom: "2px solid #667eea" }}
              fontWeight="600"
              color="gray.500"
              pb={3}
              fontSize="md"
            >
              Procedure Types
            </Tab>
            <Tab
              _selected={{ color: "#667eea", borderBottom: "2px solid #667eea" }}
              fontWeight="600"
              color="gray.500"
              pb={3}
              fontSize="md"
            >
              Equipment
            </Tab>
          </TabList>

          <TabPanels>
            <TabPanel px={0}>
              <ProcedureTypesTab />
            </TabPanel>
            <TabPanel px={0}>
              <EquipmentTab />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>
    </Box>
  );
}