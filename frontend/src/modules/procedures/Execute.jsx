// src/pages/Step4Execute.jsx
import React, { useEffect, useState, useRef } from 'react';
import {
  Box, VStack, HStack, Button, Input, Textarea, FormControl,
  FormLabel, Text, useToast, Badge, Flex, Switch, Alert, AlertIcon,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, useDisclosure, Tabs, TabList, TabPanels, Tab, TabPanel,
  Card, CardBody, Heading, SimpleGrid, IconButton, Tooltip,
  Progress, Avatar, Center, Spinner, Divider, InputGroup, InputLeftElement,
  Tag, TagLabel, AvatarBadge, Stat, StatLabel, StatNumber, StatHelpText,
  Wrap, WrapItem, Icon, Table, Thead, Tbody, Tr, Th, Td, Menu, MenuButton,
  MenuList, MenuItem, MenuDivider, useColorModeValue, Select as ChakraSelect
} from '@chakra-ui/react';
import {
  CheckCircleIcon,
  ViewIcon,
  TimeIcon,
  CalendarIcon,
  InfoIcon,
  DownloadIcon,
  RepeatIcon,
  ArrowRightIcon,
  AddIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon
} from '@chakra-ui/icons';
import {
  FiActivity,
  FiHeart,
  FiThermometer,
  FiWind,
  FiFileText,
  FiMonitor,
  FiClock,
  FiCheckCircle,
  FiPlay,
  FiFilter
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { ProcedureAPI } from "../../utils/api";

// Helper functions
const fmtDate = (dateString) => {
  if (!dateString) return "N/A";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "N/A";
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (error) {
    return "N/A";
  }
};

const formatDuration = (startTime, endTime) => {
  if (!startTime) return "—";
  try {
    const start = new Date(startTime);
    if (isNaN(start.getTime())) return "—";
    const end = endTime ? new Date(endTime) : new Date();
    const diffMs = end - start;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 60) return `${diffMins} min`;
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hours}h ${mins}m`;
  } catch (error) {
    return "—";
  }
};

// Status Badge Component
const StatusBadge = ({ status }) => {
  const statusConfig = {
    Scheduled: { color: "blue", bg: "#EBF8FF", icon: TimeIcon, label: "Scheduled" },
    "In Progress": { color: "orange", bg: "#FFFAF0", icon: ArrowRightIcon, label: "In Progress" },
    Completed: { color: "green", bg: "#F0FFF4", icon: CheckCircleIcon, label: "Completed" },
  };
  const config = statusConfig[status] || statusConfig.Scheduled;
  const Icon = config.icon;

  return (
    <Badge
      bg={config.bg}
      color={`${config.color}.600`}
      px={3}
      py={1.5}
      borderRadius="full"
      fontSize="xs"
      fontWeight="semibold"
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
    <Text color="gray.400" fontSize="sm">Loading session data...</Text>
  </Center>
);

// Stat Card Component
const StatCard = ({ label, value, icon: Icon, color, subtitle }) => (
  <Card border="none" shadow="sm" borderRadius="2xl" variant="outline">
    <CardBody p={4}>
      <Flex justify="space-between" align="start">
        <Box>
          <Text fontSize="xs" color="gray.400" fontWeight="500" letterSpacing="wider">
            {label}
          </Text>
          <Heading size="xl" color={color} mt={2} fontWeight="bold">
            {value || 0}
          </Heading>
          {subtitle && (
            <Text fontSize="xs" color="gray.400" mt={1}>
              {subtitle}
            </Text>
          )}
        </Box>
        <Box bg={`${color}.50`} p={3} borderRadius="xl">
          <Icon w={5} h={5} color={color} />
        </Box>
      </Flex>
    </CardBody>
  </Card>
);

// Pagination Component
const Pagination = ({ currentPage, totalPages, onPageChange, totalItems, itemsPerPage }) => {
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

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <Flex justify="space-between" align="center" mt={6} wrap="wrap" gap={4}>
      <Text fontSize="sm" color="gray.500">
        Showing {startItem} to {endItem} of {totalItems} results
      </Text>
      
      <HStack spacing={2}>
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
        
        <HStack spacing={1}>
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
      </HStack>
    </Flex>
  );
};

// Responsive Data Table Component - FIXED VERSION
const ResponsiveTable = ({ data, type, onStartSession, onViewResults, onRecordVitals, onComplete }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  // Safe data check
  const safeData = Array.isArray(data) ? data : [];

  // Helper function to safely convert any value to string for searching
  const safeToString = (value) => {
    if (value === null || value === undefined) return "";
    if (typeof value === 'number') return value.toString();
    if (typeof value === 'string') return value;
    if (typeof value === 'boolean') return value.toString();
    if (value instanceof Date) return value.toISOString();
    return String(value);
  };

  // Helper function to check if a field matches the search term
  const matchesSearch = (item, field, searchLower) => {
    const value = item[field];
    if (value === null || value === undefined) return false;
    try {
      return safeToString(value).toLowerCase().includes(searchLower);
    } catch (error) {
      console.error(`Error searching field ${field}:`, error);
      return false;
    }
  };

  // Filter data based on search and status with safe type handling
  const filteredData = safeData.filter(item => {
    if (!item) return false;
    
    const searchLower = searchTerm.toLowerCase();
    
    const searchMatch = searchTerm === "" || 
      matchesSearch(item, 'patient_name', searchLower) ||
      matchesSearch(item, 'patient_id', searchLower) ||
      matchesSearch(item, 'procedure_name', searchLower) ||
      matchesSearch(item, 'order_no', searchLower) ||
      matchesSearch(item, 'session_no', searchLower);
    
    const statusMatch = statusFilter === "" || (item.status && item.status === statusFilter);
    
    return searchMatch && statusMatch;
  });

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, startIndex + itemsPerPage);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  const getActionButtons = (item) => {
    if (!item) return null;
    
    if (type === 'scheduled') {
      return (
        <Button
          leftIcon={<FiPlay />}
          size="sm"
          bg="#667eea"
          color="white"
          _hover={{ bg: "#5a67d8" }}
          onClick={() => onStartSession && onStartSession(item)}
          borderRadius="full"
        >
          Start
        </Button>
      );
    } else if (type === 'inprogress') {
      return (
        <HStack spacing={2}>
          <Button
            leftIcon={<FiActivity />}
            size="sm"
            variant="outline"
            colorScheme="blue"
            onClick={() => onRecordVitals && onRecordVitals(item)}
            borderRadius="full"
          >
            Vitals
          </Button>
          <Button
            leftIcon={<CheckCircleIcon />}
            size="sm"
            colorScheme="green"
            onClick={() => onComplete && onComplete(item)}
            borderRadius="full"
          >
            Complete
          </Button>
        </HStack>
      );
    } else {
      return (
        <Button
          leftIcon={<ViewIcon />}
          size="sm"
          variant="outline"
          colorScheme="blue"
          onClick={() => onViewResults && onViewResults(item)}
          borderRadius="full"
        >
          View
        </Button>
      );
    }
  };

  // Mobile Card View
  const MobileCardView = () => (
    <VStack spacing={4} align="stretch">
      {paginatedData.map((item) => (
        <Card key={item.id || Math.random()} variant="outline" borderRadius="2xl">
          <CardBody p={4}>
            <VStack align="start" spacing={3}>
              <Flex justify="space-between" w="100%">
                <StatusBadge status={item.status} />
                <Text fontFamily="mono" fontSize="xs" color="gray.500">
                  {safeToString(item.session_no) || '—'}
                </Text>
              </Flex>
              
              <Box>
                <Text fontWeight="600" fontSize="md">{safeToString(item.procedure_name) || '—'}</Text>
                <Text fontSize="sm" color="gray.600">{safeToString(item.patient_name) || '—'}</Text>
                <Text fontSize="xs" color="gray.400">ID: {safeToString(item.patient_id) || '—'}</Text>
              </Box>
              
              <Flex justify="space-between" w="100%" fontSize="xs" color="gray.500">
                <HStack spacing={1}>
                  <CalendarIcon w={3} h={3} />
                  <Text>{fmtDate(item.scheduled_time)}</Text>
                </HStack>
                {item.room_name && (
                  <Text>{item.room_name}</Text>
                )}
              </Flex>
              
              <Divider />
              
              <Box w="100%">
                {getActionButtons(item)}
              </Box>
            </VStack>
          </CardBody>
        </Card>
      ))}
    </VStack>
  );

  // Desktop Table View
  const DesktopTableView = () => (
    <Box overflowX="auto">
      <Table variant="simple">
        <Thead bg="gray.50">
          <Tr>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Session</Th>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Order No</Th>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Patient</Th>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Procedure</Th>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Date & Time</Th>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Room</Th>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Status</Th>
            <Th fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase">Actions</Th>
          </Tr>
        </Thead>
        <Tbody>
          {paginatedData.map((item) => (
            <Tr key={item.id || Math.random()} _hover={{ bg: hoverBg }} transition="all 0.2s">
              <Td py={3}>
                <Text fontFamily="mono" fontSize="sm">{safeToString(item.session_no) || '—'}</Text>
              </Td>
              <Td py={3}>
                <Text fontSize="sm">{safeToString(item.order_no) || '—'}</Text>
              </Td>
              <Td py={3}>
                <VStack align="start" spacing={0}>
                  <Text fontWeight="500" fontSize="sm">{safeToString(item.patient_name) || '—'}</Text>
                  <Text fontSize="xs" color="gray.400">{safeToString(item.patient_id) || '—'}</Text>
                </VStack>
              </Td>
              <Td py={3}>
                <Text fontSize="sm">{safeToString(item.procedure_name) || '—'}</Text>
              </Td>
              <Td py={3}>
                <Text fontSize="sm">{fmtDate(item.scheduled_time)}</Text>
              </Td>
              <Td py={3}>
                <Text fontSize="sm">{item.room_name || "—"}</Text>
              </Td>
              <Td py={3}>
                <StatusBadge status={item.status} />
              </Td>
              <Td py={3}>
                {getActionButtons(item)}
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Box>
  );

  return (
    <Box>
      {/* Search and Filter Bar */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={4} mb={6}>
        <HStack spacing={3} flex={1} maxW={{ base: "100%", md: "400px" }}>
          <InputGroup>
            <InputLeftElement>
              <SearchIcon color="gray.400" />
            </InputLeftElement>
            <Input
              placeholder="Search by patient, procedure, order..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              borderRadius="full"
              bg="white"
              _focus={{ borderColor: "#667eea" }}
            />
          </InputGroup>
        </HStack>
        
        <HStack spacing={3}>
          <ChakraSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            borderRadius="full"
            w="150px"
            bg="white"
            size="sm"
            _focus={{ borderColor: "#667eea" }}
          >
            <option value="">All Status</option>
            <option value="Scheduled">Scheduled</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </ChakraSelect>
          
          <ChakraSelect
            value={itemsPerPage}
            onChange={(e) => setItemsPerPage(Number(e.target.value))}
            borderRadius="full"
            w="120px"
            bg="white"
            size="sm"
            _focus={{ borderColor: "#667eea" }}
          >
            <option value={5}>5 / page</option>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </ChakraSelect>
        </HStack>
      </Flex>

      {/* Results Count */}
      <Text fontSize="sm" color="gray.500" mb={4}>
        Found {filteredData.length} session(s)
      </Text>

      {/* Conditional Rendering based on screen size */}
      {filteredData.length > 0 ? (
        <>
          <Box display={{ base: "block", md: "none" }}>
            <MobileCardView />
          </Box>
          
          <Box display={{ base: "none", md: "block" }}>
            <DesktopTableView />
          </Box>

          {/* Pagination */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            totalItems={filteredData.length}
            itemsPerPage={itemsPerPage}
          />
        </>
      ) : (
        <Center py={16} flexDirection="column" bg="gray.50" borderRadius="2xl">
          <Box bg="white" p={4} borderRadius="full" mb={4}>
            <SearchIcon w={8} h={8} color="gray.300" />
          </Box>
          <Text color="gray.400" fontWeight="500">No sessions found</Text>
          <Text fontSize="sm" color="gray.300" mt={1}>Try adjusting your search or filter</Text>
        </Center>
      )}
    </Box>
  );
};

// Session Card Component for In Progress
const InProgressSessionCard = ({ session, onRecordVitals, onComplete }) => {
  if (!session) return null;
  
  const safeToString = (value) => {
    if (value === null || value === undefined) return '—';
    return String(value);
  };
  
  return (
    <Card border="none" shadow="md" borderRadius="2xl" overflow="hidden">
      <Box bg="linear-gradient(135deg, #ED8936 0%, #DD6B20 100%)" h={1} />
      <CardBody p={6}>
        <Flex justify="space-between" align="start" wrap="wrap" gap={4}>
          <VStack align="start" spacing={3} flex={1}>
            <HStack spacing={3}>
              <StatusBadge status="In Progress" />
              <Text fontFamily="mono" fontSize="xs" color="gray.500" bg="gray.100" px={2} py={1} borderRadius="md">
                {safeToString(session.session_no)}
              </Text>
            </HStack>

            <Box>
              <Heading size="md" mb={1}>{safeToString(session.procedure_name)}</Heading>
              <HStack spacing={3} mt={2}>
                <HStack spacing={1}>
                  <Avatar size="xs" name={session.patient_name} bg="#667eea" />
                  <Text fontSize="sm" color="gray.600">Patient: {safeToString(session.patient_id)}</Text>
                </HStack>
                <Text fontSize="sm" color="gray.500">•</Text>
                <Text fontSize="sm" color="gray.600">
                  Session {safeToString(session.session_number)}/{safeToString(session.total_sessions)}
                </Text>
                <Text fontSize="sm" color="gray.500">•</Text>
                <Text fontSize="sm" color="gray.600">{session.room_name || 'Room TBD'}</Text>
              </HStack>
            </Box>

            <HStack spacing={4}>
              <HStack spacing={1}>
                <TimeIcon w={3} h={3} color="gray.400" />
                <Text fontSize="xs" color="gray.500">
                  Started: {fmtDate(session.start_time)}
                </Text>
              </HStack>
              <HStack spacing={1}>
                <CalendarIcon w={3} h={3} color="gray.400" />
                <Text fontSize="xs" color="gray.500">
                  Duration: {formatDuration(session.start_time)}
                </Text>
              </HStack>
            </HStack>
          </VStack>

          <HStack spacing={3}>
            <Button
              leftIcon={<FiActivity />}
              size="md"
              variant="outline"
              colorScheme="blue"
              onClick={() => onRecordVitals && onRecordVitals(session)}
              borderRadius="full"
            >
              Record Vitals
            </Button>
            <Button
              leftIcon={<CheckCircleIcon />}
              size="md"
              colorScheme="green"
              onClick={() => onComplete && onComplete(session)}
              borderRadius="full"
            >
              Complete Session
            </Button>
          </HStack>
        </Flex>
      </CardBody>
    </Card>
  );
};

export default function Execute() {
  const toast = useToast();
  const { user } = useAuth();
  const { isOpen: isResultOpen, onOpen: onResultOpen, onClose: onResultClose } = useDisclosure();
  const { isOpen: isCompleteOpen, onOpen: onCompleteOpen, onClose: onCompleteClose } = useDisclosure();

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const [completeForm, setCompleteForm] = useState({ notes: '' });
  const [isReadOnly, setIsReadOnly] = useState(false);
  const fileRef = useRef();
  const [resultForm, setResultForm] = useState({
    session_id: '', blood_pressure: '', pulse_rate: '', temperature: '',
    spo2: '', weight: '', observations: '', complications: '',
    follow_up_needed: false, recorded_by: '',
  });

  const loadData = () => {
    ProcedureAPI.getSessions()
      .then(r => {
        const sessionData = r.data?.data || [];
        setSessions(sessionData);
      })
      .catch(e => toast({ title: e.message, status: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const scheduledSessions = safeSessions.filter(s => s && s.status === 'Scheduled');
  const inProgressSessions = safeSessions.filter(s => s && s.status === 'In Progress');
  const completedSessions = safeSessions.filter(s => s && s.status === 'Completed');

  const startSession = async (session) => {
    if (!session || !session.id) return;
    try {
      await ProcedureAPI.startSession(session.id);
      toast({ title: `Session started successfully!`, status: 'success' });
      loadData();
    } catch (e) { toast({ title: e.message, status: 'error' }); }
  };

  const openComplete = (session) => {
    if (!session) return;
    setActiveSession(session);
    setCompleteForm({ notes: '' });
    if (fileRef.current) fileRef.current.value = '';
    onCompleteOpen();
  };

  const submitComplete = async () => {
    if (!activeSession || !activeSession.id) return;
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('notes', completeForm.notes || '');
      const file = fileRef.current?.files[0];
      if (file) {
        formData.append('report_file', file);
      }
      await ProcedureAPI.completeSession(activeSession.id, formData);
      toast({ title: 'Session completed successfully!', status: 'success' });
      onCompleteClose();
      loadData();
    } catch (e) {
      const errorMessage = e.response?.data?.error || e.message || 'Failed to complete session';
      toast({ title: errorMessage, status: 'error' });
    }
    finally { setSaving(false); }
  };

  const openResult = async (session) => {
    if (!session || !session.id) return;
    setActiveSession(session);
    setIsReadOnly(session.status === 'Completed');
    try {
      const res = await ProcedureAPI.getResult(session.id);
      const existing = res.data?.data;
      setResultForm(existing ? {
        session_id: session.id,
        blood_pressure: existing.blood_pressure || '',
        pulse_rate: existing.pulse_rate || '',
        temperature: existing.temperature || '',
        spo2: existing.spo2 || '',
        weight: existing.weight || '',
        observations: existing.observations || '',
        complications: existing.complications || '',
        follow_up_needed: existing.follow_up_needed || false,
        recorded_by: user?.id || '',
      } : {
        session_id: session.id, blood_pressure: '', pulse_rate: '', temperature: '',
        spo2: '', weight: '', observations: '', complications: '',
        follow_up_needed: false, recorded_by: user?.id || '',
      });
    } catch {
      setResultForm({
        session_id: session.id, blood_pressure: '', pulse_rate: '', temperature: '',
        spo2: '', weight: '', observations: '', complications: '',
        follow_up_needed: false, recorded_by: user?.id || '',
      });
    }
    onResultOpen();
  };

  const submitResult = async () => {
    if (!resultForm.session_id) return;
    setSaving(true);
    try {
      await ProcedureAPI.addResult(resultForm);
      toast({ title: 'Vitals & results saved successfully!', status: 'success' });
      onResultClose();
    } catch (e) { toast({ title: e.message, status: 'error' }); }
    finally { setSaving(false); }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <Box minH="100vh" bg="#F1F1F1">
      {/* Header Section */}
      <Box bg="white" borderBottom="1px solid" borderColor="gray.100" position="sticky" top={0} zIndex={10}>
        <Box maxW="1400px" mx="auto" px={6} py={6}>
          <Flex align="center" justify="space-between" wrap="wrap" gap={4}>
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
                <FiPlay color="white" size={20} />
              </Box>
              <Box>
                <Heading size="lg" color="gray.800" letterSpacing="tight">
                  Execute Sessions
                </Heading>
                <Text color="gray.500" fontSize="sm">
                  Start sessions, record vitals, and complete procedures
                </Text>
              </Box>
            </HStack>

            <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4} w={{ base: "100%", md: "auto" }}>
              <StatCard
                label="Scheduled"
                value={scheduledSessions.length}
                icon={FiClock}
                color="#3182CE"
                subtitle="Ready to start"
              />
              <StatCard
                label="In Progress"
                value={inProgressSessions.length}
                icon={ArrowRightIcon}
                color="#ED8936"
                subtitle="Active sessions"
              />
              <StatCard
                label="Completed"
                value={completedSessions.length}
                icon={FiCheckCircle}
                color="#48BB78"
                subtitle="Finished sessions"
              />
            </SimpleGrid>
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
              Scheduled
              {scheduledSessions.length > 0 && (
                <Badge ml={2} bg="#667eea" color="white" borderRadius="full" fontSize="xs">
                  {scheduledSessions.length}
                </Badge>
              )}
            </Tab>
            <Tab
              _selected={{ color: "#667eea", borderBottom: "2px solid #667eea" }}
              fontWeight="600"
              color="gray.500"
              pb={3}
              fontSize="md"
            >
              In Progress
              {inProgressSessions.length > 0 && (
                <Badge ml={2} bg="#ED8936" color="white" borderRadius="full" fontSize="xs">
                  {inProgressSessions.length}
                </Badge>
              )}
            </Tab>
            <Tab
              _selected={{ color: "#667eea", borderBottom: "2px solid #667eea" }}
              fontWeight="600"
              color="gray.500"
              pb={3}
              fontSize="md"
            >
              Completed
              {completedSessions.length > 0 && (
                <Badge ml={2} bg="#48BB78" color="white" borderRadius="full" fontSize="xs">
                  {completedSessions.length}
                </Badge>
              )}
            </Tab>
          </TabList>

          <TabPanels>
            {/* Scheduled Sessions Tab */}
            <TabPanel px={0}>
              <Card border="none" shadow="sm" borderRadius="2xl">
                <CardBody p={5}>
                  <ResponsiveTable
                    data={scheduledSessions}
                    type="scheduled"
                    onStartSession={startSession}
                    onViewResults={openResult}
                    onRecordVitals={openResult}
                    onComplete={openComplete}
                  />
                </CardBody>
              </Card>
            </TabPanel>

            {/* In Progress Sessions Tab */}
            <TabPanel px={0}>
              {inProgressSessions.length === 0 ? (
                <Center py={16} flexDirection="column" bg="gray.50" borderRadius="2xl">
                  <Box bg="white" p={4} borderRadius="full" mb={4}>
                    <ArrowRightIcon w={8} h={8} color="#CBD5E0" />
                  </Box>
                  <Text color="gray.400" fontWeight="500">No sessions in progress</Text>
                  <Text fontSize="sm" color="gray.300" mt={1}>Start a session from the Scheduled tab</Text>
                </Center>
              ) : (
                <VStack spacing={4} align="stretch">
                  {inProgressSessions.map(session => (
                    <InProgressSessionCard
                      key={session.id}
                      session={session}
                      onRecordVitals={openResult}
                      onComplete={openComplete}
                    />
                  ))}
                </VStack>
              )}
            </TabPanel>

            {/* Completed Sessions Tab */}
            <TabPanel px={0}>
              <Card border="none" shadow="sm" borderRadius="2xl">
                <CardBody p={5}>
                  <ResponsiveTable
                    data={completedSessions}
                    type="completed"
                    onStartSession={startSession}
                    onViewResults={openResult}
                    onRecordVitals={openResult}
                    onComplete={openComplete}
                  />
                </CardBody>
              </Card>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>

      {/* Complete Session Modal */}
      <Modal isOpen={isCompleteOpen} onClose={onCompleteClose} size="lg" motionPreset="slideInBottom">
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader borderBottom="1px solid" borderColor="gray.100" py={5}>
            <HStack spacing={3}>
              <Box bg="#48BB78" p={2} borderRadius="full">
                <CheckCircleIcon color="white" w={5} h={5} />
              </Box>
              <Box>
                <Text fontWeight="600" fontSize="lg">Complete Session</Text>
                {activeSession && (
                  <Text fontSize="sm" color="gray.500">
                    {activeSession.session_no || '—'} • {activeSession.procedure_name || '—'}
                  </Text>
                )}
              </Box>
            </HStack>
          </ModalHeader>

          <ModalBody py={6}>
            <VStack spacing={5} align="stretch">
              <Alert status="info" borderRadius="xl">
                <AlertIcon />
                <Box>
                  <Text fontWeight="500">Completing this session will:</Text>
                  <Text fontSize="sm">• Update the order's progress counter</Text>
                  <Text fontSize="sm">• Mark this session as completed</Text>
                </Box>
              </Alert>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="500">Session Notes</FormLabel>
                <Textarea
                  rows={4}
                  placeholder="Document observations, complications, follow-up needs..."
                  value={completeForm.notes}
                  onChange={e => setCompleteForm(f => ({ ...f, notes: e.target.value }))}
                  borderRadius="xl"
                  _focus={{ borderColor: "#667eea" }}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="500">Procedure Report (PDF)</FormLabel>
                <Input
                  type="file"
                  accept=".pdf"
                  ref={fileRef}
                  p={1}
                  borderRadius="xl"
                  _focus={{ borderColor: "#667eea" }}
                />
                <Text fontSize="xs" color="gray.400" mt={1}>
                  Optional: Upload the completed procedure report
                </Text>
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid" borderColor="gray.100" gap={3} py={5}>
            <Button variant="ghost" onClick={onCompleteClose} borderRadius="full">
              Cancel
            </Button>
            <Button
              bg="#48BB78"
              color="white"
              _hover={{ bg: "#38A169" }}
              isLoading={saving}
              onClick={submitComplete}
              borderRadius="full"
              px={6}
            >
              Complete Session
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Record Vitals / Results Modal */}
      <Modal isOpen={isResultOpen} onClose={onResultClose} size="4xl" motionPreset="slideInBottom">
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader borderBottom="1px solid" borderColor="gray.100" py={5}>
            <HStack spacing={3}>
              <Box bg="#667eea" p={2} borderRadius="full">
                {isReadOnly ? <ViewIcon color="white" w={5} h={5} /> : <FiActivity color="white" size={20} />}
              </Box>
              <Box>
                <Text fontWeight="600" fontSize="lg">
                  {isReadOnly ? 'Session Results' : 'Record Vitals & Results'}
                </Text>
                {activeSession && (
                  <Text fontSize="sm" color="gray.500">
                    {activeSession.session_no || '—'} • {activeSession.procedure_name || '—'} • {activeSession.patient_name || '—'}({activeSession.patient_id || '—'})
                  </Text>
                )}
              </Box>
            </HStack>
          </ModalHeader>

          <ModalBody py={6}>
            <VStack spacing={6} align="stretch">
              {/* Vitals Section */}
              <Box>
                <Text fontSize="sm" fontWeight="600" color="#667eea" mb={4} letterSpacing="wider">
                  PATIENT VITALS
                </Text>
                {isReadOnly ? (
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                    <Box bg="gray.50" p={4} borderRadius="xl">
                      <HStack spacing={2} mb={2}>
                        <FiHeart color="#667eea" size={16} />
                        <Text fontSize="xs" color="gray.500" fontWeight="500">Blood Pressure</Text>
                      </HStack>
                      <Text fontSize="lg" fontWeight="600">{resultForm.blood_pressure || '—'}</Text>
                    </Box>
                    <Box bg="gray.50" p={4} borderRadius="xl">
                      <HStack spacing={2} mb={2}>
                        <FiActivity color="#667eea" size={16} />
                        <Text fontSize="xs" color="gray.500" fontWeight="500">Pulse Rate</Text>
                      </HStack>
                      <Text fontSize="lg" fontWeight="600">{resultForm.pulse_rate || '—'} <Text as="span" fontSize="sm" color="gray.400">bpm</Text></Text>
                    </Box>
                    <Box bg="gray.50" p={4} borderRadius="xl">
                      <HStack spacing={2} mb={2}>
                        <FiThermometer color="#667eea" size={16} />
                        <Text fontSize="xs" color="gray.500" fontWeight="500">Temperature</Text>
                      </HStack>
                      <Text fontSize="lg" fontWeight="600">{resultForm.temperature || '—'} <Text as="span" fontSize="sm" color="gray.400">°C</Text></Text>
                    </Box>
                    <Box bg="gray.50" p={4} borderRadius="xl">
                      <HStack spacing={2} mb={2}>
                        <FiWind color="#667eea" size={16} />
                        <Text fontSize="xs" color="gray.500" fontWeight="500">SpO₂</Text>
                      </HStack>
                      <Text fontSize="lg" fontWeight="600">{resultForm.spo2 || '—'} <Text as="span" fontSize="sm" color="gray.400">%</Text></Text>
                    </Box>
                    <Box bg="gray.50" p={4} borderRadius="xl">
                      <HStack spacing={2} mb={2}>
                        <FiMonitor color="#667eea" size={16} />
                        <Text fontSize="xs" color="gray.500" fontWeight="500">Weight</Text>
                      </HStack>
                      <Text fontSize="lg" fontWeight="600">{resultForm.weight || '—'} <Text as="span" fontSize="sm" color="gray.400">kg</Text></Text>
                    </Box>
                  </SimpleGrid>
                ) : (
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="500" color="gray.500">Blood Pressure</FormLabel>
                      <InputGroup>
                        <InputLeftElement>
                          <FiHeart color="#CBD5E0" />
                        </InputLeftElement>
                        <Input
                          placeholder="120/80"
                          value={resultForm.blood_pressure}
                          onChange={e => setResultForm(f => ({ ...f, blood_pressure: e.target.value }))}
                          borderRadius="xl"
                        />
                      </InputGroup>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="500" color="gray.500">Pulse Rate (bpm)</FormLabel>
                      <InputGroup>
                        <InputLeftElement>
                          <FiActivity color="#CBD5E0" />
                        </InputLeftElement>
                        <Input
                          type="number"
                          placeholder="72"
                          value={resultForm.pulse_rate}
                          onChange={e => setResultForm(f => ({ ...f, pulse_rate: e.target.value }))}
                          borderRadius="xl"
                        />
                      </InputGroup>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="500" color="gray.500">Temperature (°C)</FormLabel>
                      <InputGroup>
                        <InputLeftElement>
                          <FiThermometer color="#CBD5E0" />
                        </InputLeftElement>
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="36.8"
                          value={resultForm.temperature}
                          onChange={e => setResultForm(f => ({ ...f, temperature: e.target.value }))}
                          borderRadius="xl"
                        />
                      </InputGroup>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="500" color="gray.500">SpO₂ (%)</FormLabel>
                      <InputGroup>
                        <InputLeftElement>
                          <FiWind color="#CBD5E0" />
                        </InputLeftElement>
                        <Input
                          type="number"
                          placeholder="98"
                          value={resultForm.spo2}
                          onChange={e => setResultForm(f => ({ ...f, spo2: e.target.value }))}
                          borderRadius="xl"
                        />
                      </InputGroup>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="500" color="gray.500">Weight (kg)</FormLabel>
                      <InputGroup>
                        <InputLeftElement>
                          <FiMonitor color="#CBD5E0" />
                        </InputLeftElement>
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="65.0"
                          value={resultForm.weight}
                          onChange={e => setResultForm(f => ({ ...f, weight: e.target.value }))}
                          borderRadius="xl"
                        />
                      </InputGroup>
                    </FormControl>
                  </SimpleGrid>
                )}
              </Box>

              <Divider />

              {/* PDF Report Viewer */}
              {isReadOnly && activeSession?.report_url && (
                <Box>
                  <Text fontSize="sm" fontWeight="600" color="#667eea" mb={4} letterSpacing="wider">
                    PROCEDURE REPORT
                  </Text>
                  <Box border="1px solid" borderColor="gray.200" borderRadius="xl" overflow="hidden">
                    <iframe
                      src={`http://localhost:6100/${activeSession.report_url}#toolbar=0&navpanes=0&scrollbar=0&status=0&view=FitH`}
                      width="100%"
                      height="500px"
                      style={{ border: 'none' }}
                      title="Procedure Report"
                    />
                  </Box>
                </Box>
              )}

              {/* Observations */}
              <Box>
                <Text fontSize="sm" fontWeight="600" color="#667eea" mb={4} letterSpacing="wider">
                  CLINICAL OBSERVATIONS
                </Text>
                {isReadOnly ? (
                  <Box bg="gray.50" p={4} borderRadius="xl">
                    <Text fontSize="sm" fontWeight="500" color="gray.600" mb={2}>Observations</Text>
                    <Text fontSize="md" color="gray.700" whiteSpace="pre-wrap">
                      {resultForm.observations || 'No observations recorded'}
                    </Text>
                    {resultForm.complications && (
                      <>
                        <Text fontSize="sm" fontWeight="500" color="gray.600" mt={4} mb={2}>Complications</Text>
                        <Text fontSize="md" color="red.600" whiteSpace="pre-wrap">
                          {resultForm.complications}
                        </Text>
                      </>
                    )}
                  </Box>
                ) : (
                  <>
                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="500">Observations</FormLabel>
                      <Textarea
                        rows={3}
                        placeholder="Describe how the session went, patient response, notable findings..."
                        value={resultForm.observations}
                        onChange={e => setResultForm(f => ({ ...f, observations: e.target.value }))}
                        borderRadius="xl"
                        _focus={{ borderColor: "#667eea" }}
                      />
                    </FormControl>

                    <FormControl mt={4}>
                      <FormLabel fontSize="sm" fontWeight="500">Complications</FormLabel>
                      <Textarea
                        rows={2}
                        placeholder="Any adverse events, complications, or incidents..."
                        value={resultForm.complications}
                        onChange={e => setResultForm(f => ({ ...f, complications: e.target.value }))}
                        borderRadius="xl"
                        _focus={{ borderColor: "#667eea" }}
                      />
                    </FormControl>
                  </>
                )}
              </Box>

              {/* Follow-up Switch/Display */}
              {isReadOnly ? (
                resultForm.follow_up_needed && (
                  <Alert status="warning" borderRadius="2xl">
                    <AlertIcon />
                    <Box>
                      <Text fontWeight="600">Follow-up Required</Text>
                      <Text fontSize="sm">This patient needs further review</Text>
                    </Box>
                  </Alert>
                )
              ) : (
                <Flex justify="space-between" align="center" p={4} bg="gray.50" borderRadius="2xl">
                  <Box>
                    <Text fontWeight="500" fontSize="sm">Follow-up Required?</Text>
                    <Text fontSize="xs" color="gray.500">Mark if patient needs further review</Text>
                  </Box>
                  <Switch
                    colorScheme="orange"
                    isChecked={resultForm.follow_up_needed}
                    onChange={e => setResultForm(f => ({ ...f, follow_up_needed: e.target.checked }))}
                    size="lg"
                  />
                </Flex>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid" borderColor="gray.100" gap={3} py={5}>
            <Button variant="ghost" onClick={onResultClose} borderRadius="full">
              Close
            </Button>
            {!isReadOnly && (
              <Button
                bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                color="white"
                _hover={{ opacity: 0.9 }}
                isLoading={saving}
                onClick={submitResult}
                borderRadius="full"
                px={6}
              >
                Save Vitals & Results
              </Button>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}