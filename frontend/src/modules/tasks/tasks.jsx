import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Button,
  VStack,
  HStack,
  Flex,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Badge,
  Spinner,
  useToast,
  Card,
  CardBody,
  CardHeader,
  SimpleGrid,
  Tooltip,
  IconButton,
  Center,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  CloseButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerFooter,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  useDisclosure,
  FormControl,
  FormLabel,
  Checkbox,
  CheckboxGroup,
  Stack,
  Radio,
  RadioGroup,
  InputGroup as ChakraInputGroup,
  InputLeftAddon,
  Divider,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  ModalFooter,
  TableContainer,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Progress,
  Textarea,
} from '@chakra-ui/react';
import {
  SearchIcon,
  ChevronDownIcon,
  AddIcon,
  RepeatIcon,
  DownloadIcon,
  ArrowUpDownIcon,
  SmallCloseIcon,
  CheckCircleIcon,
  TimeIcon,
  WarningIcon,
} from '@chakra-ui/icons';
import {
  FiFolder,
  FiRefreshCw,
  FiCheckCircle,
  FiFlag,
  FiFilter,
  FiUser,
  FiClock,
  FiBarChart2,
  FiCopy,
} from 'react-icons/fi';
import { CalendarIcon } from '@chakra-ui/icons';
import MetricCard from './MetricCard';

const BaseUrl = import.meta.env.VITE_API_URL;

const parseDateValue = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toLocalDateTime = (date) => {
  if (!date) return null;
  return new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().slice(0, 19);
};

const TasksList = () => {
  const toast = useToast();
  const { isOpen: isFilterOpen, onOpen: onFilterOpen, onClose: onFilterClose } = useDisclosure();
  const { isOpen: isTaskDetailOpen, onOpen: onTaskDetailOpen, onClose: onTaskDetailClose } = useDisclosure();
  const { isOpen: isCreateModalOpen, onOpen: onCreateModalOpen, onClose: onCreateModalClose } = useDisclosure();
  
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [expandedTasks, setExpandedTasks] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterRole, setFilterRole] = useState('all');
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });
  const [selectedTasks, setSelectedTasks] = useState([]);
  const [bulkMode, setBulkMode] = useState(false);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [activeTab, setActiveTab] = useState(0);
  const [stagesUpdate, setStagesUpdate] = useState({});

  // Statistics
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    completed: 0,
    highPriority: 0,
    overdue: 0,
  });

  useEffect(() => {
    fetchTasks();
  }, [pagination.page, sortConfig, filterStatus, filterPriority, filterRole]);

  useEffect(() => {
    calculateStats();
  }, [tasks]);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      
      const queryParams = new URLSearchParams({
        page: pagination.page,
        limit: pagination.limit,
        sort_by: sortConfig.key,
        sort_order: sortConfig.direction,
      });

      if (filterStatus !== 'all') queryParams.append('status', filterStatus);
      if (filterPriority !== 'all') queryParams.append('priority', filterPriority);
      if (filterRole !== 'all') queryParams.append('assigned_role', filterRole);

      const response = await fetch(`${BaseUrl}/tasks?${queryParams.toString()}`);
      const result = await response.json();

      if (result.success) {
        const normalizedTasks = (result.data || []).map((task) => {
          const sortedStages = Array.isArray(task.stages)
            ? [...task.stages].sort((a, b) => {
              const orderA = a?.logs?.order ?? a?.stage_id ?? 0;
              const orderB = b?.logs?.order ?? b?.stage_id ?? 0;
              return orderA - orderB;
            })
            : [];

          let previousStageTime = parseDateValue(task?.logs?.start_date) || null;

          const normalizedStages = sortedStages.map((stage) => {
            const explicitStageTime = parseDateValue(
              stage?.stage_time || stage?.logs?.stage_time || stage?.logs?.scheduled_time
            );

            let effectiveStageTime = explicitStageTime;
            let isAutoComputedStageTime = false;

            if (!effectiveStageTime && previousStageTime) {
              effectiveStageTime = new Date(previousStageTime.getTime() + (10 * 60 * 1000));
              isAutoComputedStageTime = true;
            }

            if (effectiveStageTime) {
              previousStageTime = effectiveStageTime;
            }

            return {
              ...stage,
              effective_stage_time: toLocalDateTime(effectiveStageTime),
              is_auto_computed_stage_time: isAutoComputedStageTime,
            };
          });

          return {
            ...task,
            title: task.title || `Ticket #${task.ticket_id}`,
            description: task.description || '',
            stages: normalizedStages,
          };
        });

        setTasks(normalizedTasks);
        setPagination(result.pagination);
      } else {
        throw new Error(result.message || 'Failed to fetch tasks');
      }
    } catch (err) {
      setError(err.message);
      showToast('Error', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = () => {
    const now = new Date();
    const stats = {
      total: tasks.length,
      open: tasks.filter(t => t.status === 'OPEN').length,
      inProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
      completed: tasks.filter(t => t.status === 'COMPLETED').length,
      highPriority: tasks.filter(t => t.priority === 'S1' || t.priority === 'S2').length,
      overdue: tasks.filter(t => {
        if (!t.due_date) return false;
        return new Date(t.due_date) < now && t.status !== 'COMPLETED';
      }).length,
    };
    setStats(stats);
  };

  const showToast = (title, description, status = 'info') => {
    toast({
      title,
      description,
      status,
      duration: 3000,
      isClosable: true,
      position: 'top-right',
    });
  };

  const handleStageComplete = async (ticketId, stageId) => {
    try {
      const response = await fetch(`${BaseUrl}/tasks/${stageId}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emp_id: 2, // Default user ID, can be replaced with auth context later
        }),
      });

      const result = await response.json();

      if (result.success) {
        // Update the main tasks list
        setTasks((prevTasks) =>
          prevTasks.map((task) => ({
            ...task,
            stages: task.stages.map((stage) =>
              stage.stage_id === stageId
                ? { ...stage, status: 'COMPLETED', changed_at: new Date().toISOString() }
                : stage
            ),
          }))
        );

        // Update the selected task if it's open in the modal
        if (selectedTask && selectedTask.ticket_id === ticketId) {
          setSelectedTask((prevTask) => ({
            ...prevTask,
            stages: prevTask.stages.map((stage) =>
              stage.stage_id === stageId
                ? { ...stage, status: 'COMPLETED', changed_at: new Date().toISOString() }
                : stage
            ),
          }));
        }

        showToast('Success', 'Stage marked as completed', 'success');
      } else {
        throw new Error(result.message || 'Failed to complete stage');
      }
    } catch (err) {
      showToast('Error', err.message, 'error');
    }
  };

  const handleStageCheck = (stageId) => {
    setStagesUpdate((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  };

  const handleStageSubmit = async (stageId) => {
    try {
      const response = await fetch(`${BaseUrl}/tasks/${stageId}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emp_id: 2 }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // Update the main tasks list
        setTasks((prevTasks) =>
          prevTasks.map((task) => ({
            ...task,
            stages: task.stages.map((stage) =>
              stage.stage_id === stageId
                ? { ...stage, status: 'COMPLETED', changed_at: new Date().toISOString() }
                : stage
            ),
          }))
        );

        // Update the selected task in the modal
        if (selectedTask && selectedTask.stages) {
          setSelectedTask((prevTask) => ({
            ...prevTask,
            stages: prevTask.stages.map((stage) =>
              stage.stage_id === stageId
                ? { ...stage, status: 'COMPLETED', changed_at: new Date().toISOString() }
                : stage
            ),
          }));
        }

        // Clear the checkbox after successful submission
        setStagesUpdate((prev) => ({
          ...prev,
          [stageId]: false,
        }));

        showToast('Success', 'Stage marked as completed', 'success');
      } else {
        throw new Error('Failed to update stage');
      }
    } catch (error) {
      showToast('Error', error.message, 'error');
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircleIcon color="green.500" />;
      case 'PENDING':
        return <TimeIcon color="yellow.500" />;
      case 'IN_PROGRESS':
        return <TimeIcon color="orange.500" />;
      default:
        return <WarningIcon color="gray.500" />;
    }
  };

  const handleCloseTicket = async () => {
    if (!selectedTask) return;
    
    try {
      const response = await fetch(`${BaseUrl}/tasks/${selectedTask.ticket_id}/close`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emp_id: 2 }),
      });

      const result = await response.json();

      if (result.success) {
        // Update the main tasks list
        setTasks((prevTasks) =>
          prevTasks.map((task) =>
            task.ticket_id === selectedTask.ticket_id
              ? { ...task, status: 'CLOSED', changed_at: new Date().toISOString() }
              : task
          )
        );

        // Update the selected task
        setSelectedTask((prevTask) => ({
          ...prevTask,
          status: 'CLOSED',
          changed_at: new Date().toISOString()
        }));

        showToast('Success', 'Ticket closed successfully', 'success');
        
        // Close modal after 1 second
        setTimeout(() => {
          onTaskDetailClose();
        }, 1000);
      } else {
        throw new Error(result.message || 'Failed to close ticket');
      }
    } catch (error) {
      showToast('Error', error.message, 'error');
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedTasks.length === 0) {
      showToast('Warning', 'Please select at least one task', 'warning');
      return;
    }

    try {
      const response = await fetch(`${BaseUrl}/tasks/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_ids: selectedTasks,
          action,
          updated_by: 1,
        }),
      });

      const result = await response.json();

      if (result.success) {
        fetchTasks();
        setSelectedTasks([]);
        setBulkMode(false);
        showToast('Success', `Bulk ${action} completed`, 'success');
      } else {
        throw new Error(result.message);
      }
    } catch (err) {
      showToast('Error', err.message, 'error');
    }
  };

  const toggleTaskExpand = (taskId) => {
    setExpandedTasks(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
      }
      return newSet;
    });
  };

  const handleTaskSelect = (taskId) => {
    if (bulkMode) {
      setSelectedTasks(prev =>
        prev.includes(taskId)
          ? prev.filter(id => id !== taskId)
          : [...prev, taskId]
      );
    } else {
      const task = tasks.find(t => t.ticket_id === taskId);
      setSelectedTask(task);
      onTaskDetailOpen();
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return 'Today';
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }
  };

  const filteredTasks = tasks.filter(task => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        (task.title || '').toLowerCase().includes(query) ||
        (task.description || '').toLowerCase().includes(query) ||
        task.ticket_id.toString().includes(query) ||
        task.assigned_role?.toLowerCase().includes(query) ||
        task.ticket_type?.toLowerCase().includes(query)
      );
    }
    return true;
  });

  if (loading && tasks.length === 0) {
    return (
      <Center h="100vh">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text color="gray.500">Loading tasks...</Text>
        </VStack>
      </Center>
    );
  }

  return (
    <Box minH="100vh" bg="#f5f7fa">
      {/* Premium Header */}
      <Box bg="white" borderBottom="1px solid" borderColor="gray.200" boxShadow="sm">
        <Container maxW="container.xl">
          <VStack spacing={4} align="stretch" py={5}>
            {/* Breadcrumb */}
            <Breadcrumb separator="/" fontSize="sm" color="gray.500">
              <BreadcrumbItem>
                <BreadcrumbLink href="#">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbItem isCurrentPage>
                <BreadcrumbLink href="#">Tasks</BreadcrumbLink>
              </BreadcrumbItem>
            </Breadcrumb>

            {/* Title Section */}
            <Flex justify="space-between" align="flex-start">
              <Box>
                <Heading size="xl" color="#0052cc" fontWeight="700" mb={1}>
                  Task Management
                </Heading>
                <Text color="gray.500" fontSize="sm">
                  Organize, track, and manage all tasks across the system
                </Text>
              </Box>
              <HStack spacing={3}>
                <Button
                  leftIcon={<RepeatIcon />}
                  onClick={fetchTasks}
                  bg="transparent"
                  color="#0052cc"
                  _hover={{ bg: "blue.50" }}
                  fontWeight="600"
                  size="sm"
                >
                  Refresh
                </Button>
                <Menu>
                  <MenuButton
                    as={Button}
                    rightIcon={<ChevronDownIcon />}
                    bg="white"
                    color="#0052cc"
                    border="1px solid"
                    borderColor="gray.300"
                    _hover={{ bg: "gray.50" }}
                    fontWeight="600"
                    size="sm"
                  >
                    Export
                  </MenuButton>
                  <MenuList boxShadow="lg">
                    <MenuItem icon={<DownloadIcon />}>Export as CSV</MenuItem>
                    <MenuItem icon={<FiBarChart2 />}>Export as PDF</MenuItem>
                    <MenuItem icon={<FiCopy />}>Copy to Clipboard</MenuItem>
                  </MenuList>
                </Menu>
              </HStack>
            </Flex>

            {/* Metrics Cards - Jira Style */}
            <SimpleGrid columns={{ base: 2, md: 6 }} spacing={3}>
              <MetricCard label="Total" value={stats.total} icon={FiFolder} color="blue" />
              <MetricCard label="Open" value={stats.open} icon={FiFolder} color="gray" />
              <MetricCard label="In Progress" value={stats.inProgress} icon={FiRefreshCw} color="orange" />
              <MetricCard label="Completed" value={stats.completed} icon={FiCheckCircle} color="green" />
              <MetricCard label="Critical" value={stats.highPriority} icon={FiFlag} color="red" />
              <MetricCard label="Overdue" value={stats.overdue} icon={WarningIcon} color="pink" />
            </SimpleGrid>

            {/* Search and Filters */}
            <VStack spacing={3} align="stretch">
              <InputGroup>
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by title, ID, or role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  bg="white"
                  border="1px solid"
                  borderColor="gray.300"
                  _focus={{
                    borderColor: "#0052cc",
                    boxShadow: "0 0 0 3px rgba(0, 82, 204, 0.1)"
                  }}
                  fontSize="sm"
                  py={2.5}
                />
              </InputGroup>

              <Flex gap={2} wrap="wrap" align="center">
                <Select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  placeholder="Filter by status"
                  bg="white"
                  border="1px solid"
                  borderColor="gray.300"
                  _focus={{ borderColor: "#0052cc" }}
                  w="auto"
                  minW="140px"
                  fontSize="sm"
                >
                  <option value="all">All Status</option>
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="BLOCKED">Blocked</option>
                </Select>

                <Select
                  value={filterPriority}
                  onChange={(e) => setFilterPriority(e.target.value)}
                  placeholder="Filter by priority"
                  bg="white"
                  border="1px solid"
                  borderColor="gray.300"
                  _focus={{ borderColor: "#0052cc" }}
                  w="auto"
                  minW="140px"
                  fontSize="sm"
                >
                  <option value="all">All Priority</option>
                  <option value="S1">Critical (S1)</option>
                  <option value="S2">High (S2)</option>
                  <option value="S3">Medium (S3)</option>
                  <option value="S4">Low (S4)</option>
                </Select>

                <Tooltip label="Advanced Filters" placement="top">
                  <IconButton
                    icon={<FiFilter />}
                    onClick={onFilterOpen}
                    bg="white"
                    border="1px solid"
                    borderColor="gray.300"
                    _hover={{
                      bg: "gray.50",
                      borderColor: "#0052cc"
                    }}
                    aria-label="Advanced filters"
                    fontSize="sm"
                  />
                </Tooltip>

                <Button
                  leftIcon={<ArrowUpDownIcon />}
                  onClick={() => setSortConfig({
                    key: 'created_at',
                    direction: sortConfig.direction === 'asc' ? 'desc' : 'asc',
                  })}
                  bg="white"
                  border="1px solid"
                  borderColor="gray.300"
                  _hover={{ bg: "gray.50", borderColor: "#0052cc" }}
                  fontWeight="600"
                  fontSize="sm"
                >
                  Date {sortConfig.direction === 'asc' ? '↑' : '↓'}
                </Button>

                {(searchQuery || filterStatus !== 'all' || filterPriority !== 'all') && (
                  <Button
                    size="sm"
                    bg="red.50"
                    color="red.600"
                    _hover={{ bg: "red.100" }}
                    onClick={() => {
                      setSearchQuery('');
                      setFilterStatus('all');
                      setFilterPriority('all');
                    }}
                  >
                    Clear
                  </Button>
                )}
              </Flex>
            </VStack>

            {/* Bulk Actions Bar */}
            {bulkMode && selectedTasks.length > 0 && (
              <Alert
                status="info"
                borderRadius="lg"
                bg="#0052cc"
                color="white"
                boxShadow="md"
              >
                <AlertIcon color="white" />
                <Flex justify="space-between" align="center" width="full">
                  <Text fontWeight="700">
                    {selectedTasks.length} task(s) selected
                  </Text>
                  <HStack spacing={2}>
                    <Button
                      size="sm"
                      bg="white"
                      color="#0052cc"
                      border="1px solid white"
                      _hover={{ bg: "gray.100" }}
                      leftIcon={<FiCheckCircle />}
                      onClick={() => handleBulkAction('complete')}
                      fontWeight="600"
                    >
                      Complete
                    </Button>
                    <Button
                      size="sm"
                      bg="white"
                      color="#0052cc"
                      border="1px solid white"
                      _hover={{ bg: "gray.100" }}
                      leftIcon={<FiUser />}
                      onClick={() => handleBulkAction('assign')}
                      fontWeight="600"
                    >
                      Assign
                    </Button>
                    <Button
                      size="sm"
                      bg="red.500"
                      _hover={{ bg: "red.600" }}
                      onClick={() => setSelectedTasks([])}
                    >
                      Clear
                    </Button>
                  </HStack>
                </Flex>
              </Alert>
            )}
          </VStack>
        </Container>
      </Box>

      {/* Main Content */}
      <Container maxW="container.xl" py={6}>
        {error ? (
          <Alert status="error" borderRadius="lg" bg="red.50" color="red.800">
            <AlertIcon />
            <VStack align="start" spacing={1}>
              <AlertTitle fontWeight="700">Error!</AlertTitle>
              <AlertDescription fontSize="sm">{error}</AlertDescription>
            </VStack>
            <CloseButton position="absolute" right="8px" top="8px" onClick={() => setError(null)} />
          </Alert>
        ) : filteredTasks.length === 0 ? (
          <Center py={16}>
            <VStack spacing={4}>
              <Box p={8} bg="gray.100" borderRadius="full">
                <Icon as={FiFolder} boxSize={12} color="gray.400" />
              </Box>
              <Heading size="lg" color="gray.600">No tasks found</Heading>
              <Text color="gray.500" textAlign="center" fontSize="sm">
                {searchQuery || filterStatus !== 'all' || filterPriority !== 'all'
                  ? 'Try adjusting your search or filters'
                  : 'No tasks have been created yet'}
              </Text>
              {(searchQuery || filterStatus !== 'all' || filterPriority !== 'all') && (
                <Button
                  leftIcon={<SmallCloseIcon />}
                  colorScheme="blue"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterStatus('all');
                    setFilterPriority('all');
                    setFilterRole('all');
                  }}
                  mt={2}
                >
                  Clear All Filters
                </Button>
              )}
            </VStack>
          </Center>
        ) : (
          <>
            {/* Tasks List - Accordion Style like Mar.jsx */}
            <Box>
              <Accordion allowToggle>
                {filteredTasks.map((task, index) => {
                  const completedStages = task.stages?.filter(s => s.status === 'COMPLETED').length || 0;
                  const totalStages = task.stages?.length || 0;
                  const progress = totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0;

                  const getPriorityColor = (priority) => {
                    const priorityMap = {
                      S1: 'red',
                      S2: 'orange',
                      S3: 'yellow',
                      S4: 'blue',
                    };
                    return priorityMap[priority] || 'gray';
                  };

                  const getStatusColor = (status) => {
                    const colors = {
                      PENDING: 'yellow',
                      COMPLETED: 'green',
                      OPEN: 'blue',
                      IN_PROGRESS: 'orange',
                      BLOCKED: 'red',
                    };
                    return colors[status] || 'gray';
                  };

                  return (
                    <AccordionItem
                      key={task.ticket_id}
                      border="1px"
                      borderColor="gray.200"
                      borderRadius="lg"
                      mb={3}
                      bg="white"
                      _hover={{ borderColor: 'blue.400', shadow: 'md' }}
                      transition="all 0.3s"
                    >
                      {({ isExpanded }) => (
                        <>
                          <AccordionButton
                            py={5}
                            px={6}
                            bg={isExpanded ? 'blue.50' : 'white'}
                            _hover={{ bg: 'blue.50' }}
                          >
                            <HStack flex="1" spacing={4} align="center">
                              {/* Serial Number */}
                              <Box
                                bg="blue.600"
                                color="white"
                                borderRadius="full"
                                w="8"
                                h="8"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                fontWeight="bold"
                                fontSize="sm"
                                flexShrink={0}
                              >
                                {index + 1}
                              </Box>

                              {/* Task Info */}
                              <VStack align="start" spacing={1} flex={1}>
                                <HStack spacing={3} align="center">
                                  <Heading size="sm" color="blue.700">
                                    {task.title}
                                  </Heading>
                                  <Badge colorScheme={getPriorityColor(task.priority)}>
                                    {task.priority}
                                  </Badge>
                                  <Badge colorScheme={getStatusColor(task.status)}>
                                    {task.status}
                                  </Badge>
                                </HStack>
                                <HStack spacing={4} fontSize="xs" color="gray.600">
                                  <Text>
                                    <span style={{ fontWeight: 'bold' }}>Task ID:</span> TASK-{task.ticket_id}
                                  </Text>
                                  <Text>
                                    <span style={{ fontWeight: 'bold' }}>Role:</span> {task.assigned_role || 'N/A'}
                                  </Text>
                                  <Text>
                                    <span style={{ fontWeight: 'bold' }}>Stages:</span> {totalStages}
                                  </Text>
                                </HStack>
                              </VStack>

                              {/* Progress Indicator */}
                              <Box minW="120px" textAlign="right">
                                <Text fontSize="xs" color="gray.600" mb={1}>
                                  Progress
                                </Text>
                                <Progress
                                  value={progress}
                                  size="sm"
                                  colorScheme="blue"
                                  borderRadius="full"
                                />
                                <Text fontSize="xs" fontWeight="bold" color="blue.700" mt={1}>
                                  {progress}%
                                </Text>
                              </Box>
                            </HStack>

                            <AccordionIcon ml={4} />
                          </AccordionButton>

                          <AccordionPanel pb={6} px={6}>
                            <VStack spacing={6} align="stretch">
                              {/* Task Details Summary Card */}
                              <Card bg="blue.50" border="1px" borderColor="blue.200">
                                <CardHeader pb={3}>
                                  <Heading size="sm" color="blue.700">
                                    Task Details
                                  </Heading>
                                </CardHeader>
                                <Divider />
                                <CardBody>
                                  <SimpleGrid columns={2} spacing={6}>
                                    <Box>
                                      <Text fontSize="xs" color="gray.600" fontWeight="bold">
                                        Task ID
                                      </Text>
                                      <Text fontSize="md" fontWeight="bold" color="blue.700">
                                        TASK-{task.ticket_id}
                                      </Text>
                                    </Box>
                                    <Box>
                                      <Text fontSize="xs" color="gray.600" fontWeight="bold">
                                        Status
                                      </Text>
                                      <Text fontSize="md" fontWeight="bold">
                                        {task.status}
                                      </Text>
                                    </Box>
                                    <Box>
                                      <Text fontSize="xs" color="gray.600" fontWeight="bold">
                                        Priority
                                      </Text>
                                      <Text fontSize="md" fontWeight="bold">
                                        {task.priority}
                                      </Text>
                                    </Box>
                                    <Box>
                                      <Text fontSize="xs" color="gray.600" fontWeight="bold">
                                        Assigned Role
                                      </Text>
                                      <Text fontSize="md" fontWeight="bold">
                                        {task.assigned_role || 'Unassigned'}
                                      </Text>
                                    </Box>
                                    <Box>
                                      <Text fontSize="xs" color="gray.600" fontWeight="bold">
                                        Created
                                      </Text>
                                      <Text fontSize="sm" fontWeight="bold">
                                        {new Date(task.created_at).toLocaleString()}
                                      </Text>
                                    </Box>
                                    <Box>
                                      <Text fontSize="xs" color="gray.600" fontWeight="bold">
                                        Due Date
                                      </Text>
                                      <Text fontSize="sm" fontWeight="bold">
                                        {task.due_date
                                          ? new Date(task.due_date).toLocaleString()
                                          : 'N/A'}
                                      </Text>
                                    </Box>
                                  </SimpleGrid>
                                  {task.description && (
                                    <Box mt={6}>
                                      <Text fontSize="xs" color="gray.600" fontWeight="bold" mb={1}>
                                        Description
                                      </Text>
                                      <Text fontSize="sm" color="gray.700">
                                        {task.description}
                                      </Text>
                                    </Box>
                                  )}
                                </CardBody>
                              </Card>

                              {/* View Detailed Modal Button */}
                              <Button
                                colorScheme="blue"
                                size="lg"
                                w="100%"
                                onClick={() => {
                                  setSelectedTask(task);
                                  onTaskDetailOpen();
                                }}
                              >
                                View Full Details
                              </Button>
                            </VStack>
                          </AccordionPanel>
                        </>
                      )}
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </Box>

            {/* Pagination */}
            {pagination.pages > 1 && (
              <Flex justify="space-between" align="center" mt={8} pt={4} borderTop="1px solid" borderColor="gray.200">
                <Text color="gray.600" fontSize="sm" fontWeight="500">
                  Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                  {pagination.total} tasks
                </Text>
                <HStack spacing={2}>
                  <Button
                    size="sm"
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                    isDisabled={pagination.page === 1}
                    bg="white"
                    border="1px solid"
                    borderColor="gray.300"
                    _disabled={{ opacity: 0.5 }}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    bg="#0052cc"
                    color="white"
                    _hover={{ bg: "#0052cc" }}
                  >
                    {pagination.page}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                    isDisabled={pagination.page === pagination.pages}
                    bg="white"
                    border="1px solid"
                    borderColor="gray.300"
                    _disabled={{ opacity: 0.5 }}
                  >
                    Next
                  </Button>
                </HStack>
              </Flex>
            )}
          </>
        )}
      </Container>

      {/* Advanced Filters Drawer */}
      <Drawer isOpen={isFilterOpen} placement="right" onClose={onFilterClose} size="md">
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader borderBottomWidth="1px" fontWeight="700" color="#0052cc">
            <HStack>
              <Icon as={FiFilter} />
              <Text>Filters</Text>
            </HStack>
          </DrawerHeader>

          <DrawerBody>
            <VStack spacing={6} align="stretch" py={4}>
              <FormControl>
                <FormLabel fontWeight="700">Date Range</FormLabel>
                <HStack>
                  <Input
                    type="date"
                    placeholder="Start Date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                    border="1px solid"
                    borderColor="gray.300"
                    _focus={{ borderColor: "#0052cc" }}
                    fontSize="sm"
                  />
                  <Text>to</Text>
                  <Input
                    type="date"
                    placeholder="End Date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                    border="1px solid"
                    borderColor="gray.300"
                    _focus={{ borderColor: "#0052cc" }}
                    fontSize="sm"
                  />
                </HStack>
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="700">Status</FormLabel>
                <CheckboxGroup colorScheme="blue">
                  <Stack spacing={2} fontSize="sm">
                    <Checkbox value="OPEN">Open</Checkbox>
                    <Checkbox value="IN_PROGRESS">In Progress</Checkbox>
                    <Checkbox value="COMPLETED">Completed</Checkbox>
                    <Checkbox value="BLOCKED">Blocked</Checkbox>
                  </Stack>
                </CheckboxGroup>
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="700">Priority</FormLabel>
                <CheckboxGroup colorScheme="blue">
                  <Stack spacing={2} fontSize="sm">
                    <Checkbox value="S1">Critical (S1)</Checkbox>
                    <Checkbox value="S2">High (S2)</Checkbox>
                    <Checkbox value="S3">Medium (S3)</Checkbox>
                    <Checkbox value="S4">Low (S4)</Checkbox>
                  </Stack>
                </CheckboxGroup>
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="700">Assignment</FormLabel>
                <RadioGroup defaultValue="all">
                  <Stack spacing={2} fontSize="sm">
                    <Radio value="all">All Tasks</Radio>
                    <Radio value="assigned">Assigned to me</Radio>
                    <Radio value="unassigned">Unassigned</Radio>
                  </Stack>
                </RadioGroup>
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="700">Tags</FormLabel>
                <Input 
                  placeholder="Enter tags (comma separated)"
                  border="1px solid"
                  borderColor="gray.300"
                  _focus={{ borderColor: "#0052cc" }}
                  fontSize="sm"
                />
              </FormControl>

              <Divider />

              <Box>
                <Text fontWeight="700" mb={3} fontSize="sm">Quick Filters</Text>
                <SimpleGrid columns={2} spacing={2}>
                  <Button size="sm" variant="outline" fontSize="xs" _hover={{ bg: "blue.50" }}>Today</Button>
                  <Button size="sm" variant="outline" fontSize="xs" _hover={{ bg: "blue.50" }}>This Week</Button>
                  <Button size="sm" variant="outline" fontSize="xs" _hover={{ bg: "blue.50" }}>This Month</Button>
                  <Button size="sm" variant="outline" fontSize="xs" _hover={{ bg: "blue.50" }}>Overdue</Button>
                  <Button size="sm" variant="outline" fontSize="xs" _hover={{ bg: "blue.50" }}>Critical</Button>
                  <Button size="sm" variant="outline" fontSize="xs" _hover={{ bg: "blue.50" }}>Unassigned</Button>
                </SimpleGrid>
              </Box>

              <Box>
                <Text fontWeight="700" mb={3} fontSize="sm">Saved Filters</Text>
                <VStack spacing={1} align="stretch">
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    justifyContent="flex-start"
                    fontSize="sm"
                    color="#0052cc"
                    _hover={{ bg: "blue.50" }}
                  >
                    My Open Tasks
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    justifyContent="flex-start"
                    fontSize="sm"
                    color="#0052cc"
                    _hover={{ bg: "blue.50" }}
                  >
                    High Priority Tasks
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    justifyContent="flex-start"
                    fontSize="sm"
                    color="#0052cc"
                    _hover={{ bg: "blue.50" }}
                  >
                    Completed This Week
                  </Button>
                </VStack>
              </Box>
            </VStack>
          </DrawerBody>

          <DrawerFooter borderTopWidth="1px">
            <Button 
              variant="outline" 
              mr={3} 
              onClick={onFilterClose}
              fontSize="sm"
            >
              Cancel
            </Button>
            <Button 
              bg="#0052cc"
              color="white"
              _hover={{ bg: "#0040c1" }}
              onClick={onFilterClose}
              fontSize="sm"
            >
              Apply Filters
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Task Detail Modal - Same as Mar.jsx */}
      <Modal isOpen={isTaskDetailOpen} onClose={onTaskDetailClose} size="4xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader bg="blue.700" color="white">
            <VStack align="start" spacing={2}>
              <Text>{selectedTask?.title}</Text>
              <HStack spacing={2}>
                <Badge colorScheme={selectedTask?.status === 'COMPLETED' ? 'green' : selectedTask?.status === 'IN_PROGRESS' ? 'orange' : 'blue'}>
                  {selectedTask?.status}
                </Badge>
                <Badge colorScheme={selectedTask?.priority === 'S1' ? 'red' : selectedTask?.priority === 'S2' ? 'orange' : selectedTask?.priority === 'S3' ? 'yellow' : 'blue'}>
                  {selectedTask?.priority}
                </Badge>
              </HStack>
            </VStack>
          </ModalHeader>
          <ModalCloseButton color="white" />

          <ModalBody py={6}>
            {selectedTask && (
              <VStack spacing={6} align="stretch">
                {/* Task Details Summary */}
                <Box>
                  <Heading size="md" mb={4} color="blue.700">
                    Task Information
                  </Heading>
                  <SimpleGrid columns={2} spacing={4} fontSize="sm">
                    <Box>
                      <Text color="gray.600" fontWeight="bold" mb={1}>
                        Task ID
                      </Text>
                      <Text fontWeight="bold">TASK-{selectedTask.ticket_id}</Text>
                    </Box>
                    <Box>
                      <Text color="gray.600" fontWeight="bold" mb={1}>
                        Status
                      </Text>
                      <Text fontWeight="bold">{selectedTask.status}</Text>
                    </Box>
                    <Box>
                      <Text color="gray.600" fontWeight="bold" mb={1}>
                        Priority
                      </Text>
                      <Text fontWeight="bold">{selectedTask.priority}</Text>
                    </Box>
                    <Box>
                      <Text color="gray.600" fontWeight="bold" mb={1}>
                        Assigned Role
                      </Text>
                      <Text fontWeight="bold">{selectedTask.assigned_role || 'Unassigned'}</Text>
                    </Box>
                    <Box>
                      <Text color="gray.600" fontWeight="bold" mb={1}>
                        Created
                      </Text>
                      <Text fontWeight="bold">{new Date(selectedTask.created_at).toLocaleString()}</Text>
                    </Box>
                    <Box>
                      <Text color="gray.600" fontWeight="bold" mb={1}>
                        Due Date
                      </Text>
                      <Text fontWeight="bold">{selectedTask.due_date ? new Date(selectedTask.due_date).toLocaleString() : 'N/A'}</Text>
                    </Box>
                  </SimpleGrid>
                  {selectedTask.description && (
                    <Box mt={6}>
                      <Text color="gray.600" fontWeight="bold" mb={2}>
                        Description
                      </Text>
                      <Text color="gray.700">{selectedTask.description}</Text>
                    </Box>
                  )}
                </Box>

                <Divider />

                {/* Stages Timeline */}
                <Box>
                  <Heading size="md" mb={4} color="blue.700">
                    Task Stages
                  </Heading>

                  <VStack spacing={4} align="stretch">
                    {selectedTask.stages && selectedTask.stages.length > 0 ? (
                      selectedTask.stages.map((stage, idx) => (
                        <Box
                          key={stage.stage_id}
                          border="1px"
                          borderColor="gray.200"
                          borderRadius="lg"
                          p={4}
                          bg={
                            stage.status === 'COMPLETED'
                              ? 'green.50'
                              : stage.status === 'IN_PROGRESS'
                              ? 'blue.50'
                              : 'gray.50'
                          }
                          _hover={{ shadow: 'sm', borderColor: 'blue.300' }}
                        >
                          <VStack spacing={3} align="stretch">
                            {/* Stage Header */}
                            <HStack justify="space-between" align="start">
                              <HStack spacing={3} flex={1}>
                                <Box
                                  bg={
                                    stage.status === 'COMPLETED'
                                      ? 'green.500'
                                      : 'yellow.400'
                                  }
                                  color="white"
                                  w="8"
                                  h="8"
                                  borderRadius="full"
                                  display="flex"
                                  alignItems="center"
                                  justifyContent="center"
                                  fontWeight="bold"
                                  fontSize="sm"
                                >
                                  {idx + 1}
                                </Box>

                                <VStack spacing={1} align="start" flex={1}>
                                  <HStack>
                                    <Heading size="sm" color="blue.700">
                                      {stage.stage_name}
                                    </Heading>
                                    {getStatusIcon(stage.status)}
                                  </HStack>
                                  <Badge
                                    colorScheme={
                                      stage.status === 'COMPLETED'
                                        ? 'green'
                                        : stage.status === 'IN_PROGRESS'
                                        ? 'blue'
                                        : 'gray'
                                    }
                                    fontSize="xs"
                                  >
                                    {stage.status}
                                  </Badge>
                                </VStack>
                              </HStack>
                            </HStack>

                            {/* Stage Details */}
                            <Box pl={11}>
                              <SimpleGrid columns={2} spacing={4} fontSize="sm">
                                {stage.effective_stage_time && (
                                  <Box bg="orange.50" p={3} borderRadius="md" borderLeft="4px" borderColor="orange.400">
                                    <Text color="gray.600" fontWeight="bold" mb={1}>
                                      Scheduled Time
                                    </Text>
                                    <Text fontWeight="bold" color="orange.700">
                                      {new Date(stage.effective_stage_time).toLocaleString()}
                                    </Text>
                                  </Box>
                                )}
                                {stage.logs?.estimated_duration && (
                                  <Box>
                                    <Text color="gray.600" fontWeight="bold">
                                      Est. Duration
                                    </Text>
                                    <Text>{stage.logs.estimated_duration} min</Text>
                                  </Box>
                                )}
                                <Box gridColumn="1 / -1">
                                  <Text color="gray.600" fontWeight="bold">
                                    Remarks
                                  </Text>
                                  <Text color="gray.700">{stage.remarks || 'N/A'}</Text>
                                </Box>
                              </SimpleGrid>
                            </Box>

                            {/* Stage Action */}
                            {stage.status !== 'COMPLETED' && (
                              <Box pl={11}>
                                <VStack spacing={2} align="stretch">
                                  <HStack>
                                    <Checkbox
                                      isChecked={stagesUpdate[stage.stage_id] || false}
                                      onChange={() =>
                                        handleStageCheck(stage.stage_id)
                                      }
                                    >
                                      <Text fontSize="sm">
                                        Mark as completed
                                      </Text>
                                    </Checkbox>
                                  </HStack>

                                  {stagesUpdate[stage.stage_id] && (
                                    <FormControl>
                                      <FormLabel fontSize="sm">
                                        Additional Notes (Optional)
                                      </FormLabel>
                                      <Textarea
                                        placeholder="Enter any additional notes..."
                                        size="sm"
                                        rows={2}
                                      />
                                    </FormControl>
                                  )}

                                  <HStack spacing={2} pt={2}>
                                    <Button
                                      size="sm"
                                      flex={1}
                                      colorScheme={
                                        stagesUpdate[stage.stage_id]
                                          ? 'green'
                                          : 'gray'
                                      }
                                      isDisabled={!stagesUpdate[stage.stage_id]}
                                      onClick={() =>
                                        handleStageSubmit(stage.stage_id)
                                      }
                                    >
                                      {stagesUpdate[stage.stage_id]
                                        ? 'Confirm Completion'
                                        : 'Mark Complete'}
                                    </Button>
                                  </HStack>
                                </VStack>
                              </Box>
                            )}

                            {/* Completed Status */}
                            {stage.status === 'COMPLETED' && (
                              <Box pl={11}>
                                <HStack color="green.600" spacing={2}>
                                  <CheckCircleIcon />
                                  <Text fontSize="sm" fontWeight="bold">
                                    Completed at{' '}
                                    {new Date(stage.changed_at).toLocaleString()}
                                  </Text>
                                </HStack>
                              </Box>
                            )}
                          </VStack>
                        </Box>
                      ))
                    ) : (
                      <Text color="gray.500" textAlign="center" py={8}>
                        No stages available
                      </Text>
                    )}
                  </VStack>
                </Box>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter>
            <HStack spacing={2} width="full" justify="space-between">
              <Button variant="ghost" onClick={onTaskDetailClose}>
                Cancel
              </Button>
              <HStack spacing={2}>
                {selectedTask?.status !== 'CLOSED' && (
                  <Button
                    colorScheme="red"
                    variant="outline"
                    onClick={handleCloseTicket}
                  >
                    Close Ticket
                  </Button>
                )}
                <Button colorScheme="blue" onClick={onTaskDetailClose}>
                  Done
                </Button>
              </HStack>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default TasksList;