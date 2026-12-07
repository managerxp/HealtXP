import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  Box,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Text,
  Badge,
  Button,
  Spinner,
  Center,
  VStack,
  HStack,
  useToast,
  Card,
  CardBody,
  Flex,
  Grid,
  GridItem,
  InputGroup,
  InputLeftElement,
  Input,
  Select,
  IconButton,
  Tooltip,
  Alert,
  AlertIcon,
  Tag,
  TagLabel,
  TagLeftIcon,
  SimpleGrid,
  useColorModeValue,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Skeleton,
  SkeletonText,
} from "@chakra-ui/react";
import {
  FaPlay,
  FaSearch,
  FaFilter,
  FaCalendarAlt,
  FaClock,
  FaMapMarkerAlt,
  FaSyncAlt,
  FaExclamationTriangle,
  FaCheckCircle,
  FaTools,
  FaSort,
  FaSortUp,
  FaSortDown,
  FaEllipsisV,
  FaInfoCircle,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { pmexecutionAPI } from "../../../utils/api";

const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString("en-US", {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }) : "N/A";

const formatDateShort = (date) =>
  date ? new Date(date).toLocaleDateString("en-US", {
    month: 'short',
    day: 'numeric'
  }) : "N/A";

const getDaysUntilDue = (date) => {
  if (!date) return null;
  const today = new Date();
  const dueDate = new Date(date);
  const diffTime = dueDate - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

const getPriorityColor = (daysUntilDue) => {
  if (daysUntilDue === null) return "gray";
  if (daysUntilDue < 0) return "red";
  if (daysUntilDue <= 3) return "orange";
  if (daysUntilDue <= 7) return "yellow";
  return "green";
};

const getStatusBadge = (status) => {
  switch (status?.toLowerCase()) {
    case 'completed':
      return { color: 'green', icon: FaCheckCircle, label: 'Completed' };
    case 'in-progress':
    case 'inprogress':
      return { color: 'blue', icon: FaClock, label: 'In Progress' };
    case 'pending':
      return { color: 'orange', icon: FaClock, label: 'Pending' };
    case 'overdue':
      return { color: 'red', icon: FaExclamationTriangle, label: 'Overdue' };
    default:
      return { color: 'gray', icon: FaInfoCircle, label: 'Not Started' };
  }
};

const AssignedPMTasks = () => {
  const user = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Filter and Sort States
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "ascending" });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Stats
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
  });

  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const isMounted = useRef(true);

  /* ---------------- LOAD DATA ---------------- */
  const loadTasks = async () => {
    try {
      if (!isMounted.current) return;
      setLoading(true);
      const res = await pmexecutionAPI.getAssignedPMTasks(user.employeeId);
      if (!isMounted.current) return;
      const taskList = res.data || [];
      setTasks(taskList);

      const computed = {
        total: taskList.length,
        pending: taskList.filter(t => !t.maintenance_log_id).length,
        inProgress: taskList.filter(t => t.pm_status === "In-Progress").length,
        completed: taskList.filter(t => t.pm_status === "Completed").length,
        overdue: taskList.filter(t => {
          const days = getDaysUntilDue(t.next_pm_date);
          return days !== null && days < 0 && !t.maintenance_log_id;
        }).length,
      };
      setStats(computed);

    } catch (error) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load PM tasks",
        description: error.response?.data?.error || "Please try again",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    isMounted.current = true;
    if (user?.employeeId) {
      loadTasks();
    }
    return () => { isMounted.current = false; };
  }, [user?.employeeId]);

  /* ---------------- START PM ---------------- */
  const handleStartPM = async (task) => {
    try {
      const payload = {
        assignment_id: task.assignment_id,
        schedule_id: task.schedule_id,
        asset_id: task.asset_id,
      };

      await pmexecutionAPI.startPM(payload);

      toast({
        title: "PM Started Successfully",
        description: "You can resume PM anytime from this list",
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });

      loadTasks();
    } catch (error) {
      toast({
        title: error.response?.data?.error || "Unable to start PM",
        description: "Please try again or contact support",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    }
  };

  /* ---------------- FILTER & SORT ---------------- */
  const filteredTasks = useMemo(() => {
    let filtered = tasks.filter(task => {
      const matchesSearch = searchTerm === "" ||
        task.asset_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.asset_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.frequency_name?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === "all" ||
        (statusFilter === "pending" && !task.maintenance_log_id) ||
        (statusFilter === "in-progress" && task.pm_status === "In-Progress") ||
        (statusFilter === "completed" && task.pm_status === "Completed");

      const daysLeft = getDaysUntilDue(task.next_pm_date);
      const matchesPriority = priorityFilter === "all" ||
        (priorityFilter === "urgent" && daysLeft !== null && daysLeft < 0) ||
        (priorityFilter === "high" && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3) ||
        (priorityFilter === "medium" && daysLeft !== null && daysLeft > 3 && daysLeft <= 7) ||
        (priorityFilter === "low" && daysLeft !== null && daysLeft > 7);

      const matchesLocation = locationFilter === "all" ||
        task.building_name?.toLowerCase().includes(locationFilter.toLowerCase());

      return matchesSearch && matchesStatus && matchesPriority && matchesLocation;
    });

    // Sorting
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        if (sortConfig.key === 'next_pm_date') {
          const aDate = new Date(a.next_pm_date);
          const bDate = new Date(b.next_pm_date);
          return sortConfig.direction === 'ascending' ? aDate - bDate : bDate - aDate;
        }

        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === 'ascending' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === 'ascending' ? 1 : -1;
        }
        return 0;
      });
    }

    return filtered;
  }, [tasks, searchTerm, statusFilter, priorityFilter, locationFilter, sortConfig]);

  /* ---------------- PAGINATION ---------------- */
  const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
  const paginatedTasks = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredTasks.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredTasks, currentPage]);

  const handleSort = (key) => {
    let direction = "ascending";
    if (sortConfig.key === key && sortConfig.direction === "ascending") {
      direction = "descending";
    }
    setSortConfig({ key, direction });
  };

  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) return <FaSort style={{ opacity: 0.3 }} />;
    return sortConfig.direction === "ascending" ? <FaSortUp /> : <FaSortDown />;
  };

  /* ---------------- RENDER TASK CARD ---------------- */
  const renderTaskCard = (task) => {
    const daysUntilDue = getDaysUntilDue(task.next_pm_date);
    const priorityColor = getPriorityColor(daysUntilDue);
    const isOverdue = daysUntilDue !== null && daysUntilDue < 0;
    const statusBadge = getStatusBadge(task.pm_status);

    return (
      <Card
        key={task.assignment_id}
        bg={cardBg}
        boxShadow="sm"
        borderRadius="lg"
        border="1px solid"
        borderColor={isOverdue ? "red.200" : "gray.200"}
        _hover={{
          transform: "translateY(-4px)",
          boxShadow: "lg",
          borderColor: isOverdue ? "red.300" : "blue.300",
        }}
        transition="all 0.3s"
      >
        <CardBody>
          <VStack align="stretch" spacing={4}>
            {/* Header with Asset Info */}
            <Flex justify="space-between" align="start">
              <VStack align="start" spacing={1}>
                <HStack>
                  <Badge colorScheme="blue" fontSize="xs">
                    {task.asset_code}
                  </Badge>
                  {isOverdue && (
                    <Badge colorScheme="red" fontSize="xs">
                      OVERDUE
                    </Badge>
                  )}
                </HStack>
                <Text fontWeight="bold" fontSize="lg" noOfLines={1}>
                  {task.asset_name}
                </Text>
                <Text fontSize="sm" color="gray.500" noOfLines={1}>
                  {task.model} | SN: {task.serial_number}
                </Text>
              </VStack>

              <Menu>
                <MenuButton
                  as={IconButton}
                  icon={<FaEllipsisV />}
                  size="sm"
                  variant="ghost"
                  aria-label="Options"
                />
                <MenuList>
                  <MenuItem onClick={() => handleStartPM(task)}>Start PM</MenuItem>
                  <MenuItem onClick={() => navigate(`/biomedical/assets/${task.asset_id}`)}>
                    View Asset Details
                  </MenuItem>
                </MenuList>
              </Menu>
            </Flex>

            {/* PM Details */}
            <Box>
              <Tag size="md" colorScheme="purple" borderRadius="full" mb={2}>
                <TagLeftIcon as={FaCalendarAlt} />
                <TagLabel>{task.frequency_name}</TagLabel>
              </Tag>

              <HStack justify="space-between" mb={2}>
                <Text fontSize="sm" fontWeight="medium">Next PM:</Text>
                <Text fontSize="sm" color={isOverdue ? "red.600" : "gray.700"}>
                  {formatDateShort(task.next_pm_date)}
                </Text>
              </HStack>

              <HStack justify="space-between">
                <Text fontSize="sm" fontWeight="medium">Due In:</Text>
                <Badge
                  colorScheme={priorityColor}
                  fontSize="xs"
                  px={3}
                  py={1}
                  borderRadius="full"
                >
                  {daysUntilDue !== null ? (
                    isOverdue ? `${Math.abs(daysUntilDue)} days overdue` : `${daysUntilDue} days`
                  ) : "N/A"}
                </Badge>
              </HStack>
            </Box>

            {/* Location */}
            <Box>
              <HStack mb={1}>
                <FaMapMarkerAlt size={12} color="#718096" />
                <Text fontSize="sm" fontWeight="medium" color="gray.600">
                  Location
                </Text>
              </HStack>
              <Text fontSize="sm" color="gray.700">
                {task.building_name}
                {task.floor_name && ` / ${task.floor_name}`}
                {task.ward_name && ` / ${task.ward_name}`}
                {task.room_name && ` / ${task.room_name}`}
              </Text>
            </Box>

            {/* Status & Action */}
            <VStack spacing={2}>
              <Box width="full">
                {renderPMAction(task)}
              </Box>

              {task.maintenance_log_id && (
                <Text fontSize="xs" color="gray.500" textAlign="center">
                  Started: {formatDateShort(task.start_time)}
                </Text>
              )}
            </VStack>
          </VStack>
        </CardBody>
      </Card>
    );
  };

  /* ---------------- RENDER TABLE ROW ---------------- */
  const renderTableRow = (task) => {
    const daysUntilDue = getDaysUntilDue(task.next_pm_date);
    const isOverdue = daysUntilDue !== null && daysUntilDue < 0;

    return (
      <Tr
        key={task.assignment_id}
        _hover={{ bg: "gray.50" }}
        transition="background 0.2s"
      >
        <Td>
          <VStack align="start" spacing={1}>
            <HStack>
              <Text fontWeight="bold">{task.asset_code}</Text>
              {isOverdue && (
                <Badge colorScheme="red" size="sm">OVERDUE</Badge>
              )}
            </HStack>
            <Text fontSize="sm">{task.asset_name}</Text>
            <Text fontSize="xs" color="gray.500">
              {task.model} | SN: {task.serial_number}
            </Text>
          </VStack>
        </Td>

        <Td>
          <Tag size="md" colorScheme="purple">
            {task.frequency_name}
          </Tag>
        </Td>

        <Td>
          <VStack align="start" spacing={0}>
            <Text fontSize="sm">{formatDate(task.next_pm_date)}</Text>
            <Badge
              colorScheme={getPriorityColor(daysUntilDue)}
              fontSize="xs"
              mt={1}
            >
              {daysUntilDue !== null ? (
                isOverdue ? `${Math.abs(daysUntilDue)} days overdue` : `${daysUntilDue} days left`
              ) : "N/A"}
            </Badge>
          </VStack>
        </Td>

        <Td>
          <Text fontSize="sm">
            {task.building_name}
            {task.floor_name && ` / ${task.floor_name}`}
          </Text>
        </Td>

        <Td>
          {renderPMAction(task)}
        </Td>
      </Tr>
    );
  };
  const renderPMAction = (task) => {

    // NOT STARTED
    if (!task.maintenance_log_id) {
      return (
        <Button
          size="sm"
          colorScheme="green"
          leftIcon={<FaPlay />}
          onClick={() => handleStartPM(task)}
          width="full"
        >
          Start PM
        </Button>
      );
    }

    // IN PROGRESS
    if (task.pm_status === "In-Progress") {
      return (
        <Button
          size="sm"
          colorScheme="blue"
          onClick={() =>
            navigate(`/biomedical/pm/execute/${task.maintenance_log_id}`)
          }
          width="full"
        >
          Resume PM
        </Button>
      );
    }

    // COMPLETED
    if (task.pm_status === "Completed") {
      return (
        <Badge colorScheme="green" px={3} py={1}>
          Completed
        </Badge>
      );
    }

    return null;
  };

  /* ---------------- LOADING SKELETON ---------------- */
  const renderSkeleton = () => (
    <Box>
      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6} mb={6}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Card key={i}>
            <CardBody>
              <Skeleton height="24px" mb={4} />
              <SkeletonText mt="4" noOfLines={3} spacing="4" />
              <Skeleton height="36px" mt={6} />
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>
    </Box>
  );

  /* ---------------- MAIN UI ---------------- */
  return (
    <Box p={{ base: 4, md: 6 }} bg={bgColor} minH="100vh">
      {/* Header */}
      <Flex justify="space-between" align="center" mb={8} wrap="wrap" gap={4}>
        <Box>
          <Heading size="lg" color="gray.700" mb={2}>
            Assigned PM Tasks
          </Heading>
          <Text color="gray.500" fontSize="md">
            Manage your preventive maintenance assignments
          </Text>
        </Box>

        <HStack spacing={3}>
          <Tooltip label="Refresh tasks">
            <IconButton
              icon={<FaSyncAlt />}
              onClick={() => {
                setRefreshing(true);
                loadTasks();
              }}
              isLoading={refreshing}
              aria-label="Refresh"
              variant="outline"
              size="lg"
            />
          </Tooltip>
        </HStack>
      </Flex>

      {/* Stats Cards */}
      <SimpleGrid columns={{ base: 2, md: 5 }} spacing={4} mb={8}>
        <Card bg="blue.50" border="1px" borderColor="blue.100">
          <CardBody>
            <VStack spacing={2}>
              <Text fontSize="sm" color="gray.600">Total Tasks</Text>
              <Heading size="xl">{stats.total}</Heading>
            </VStack>
          </CardBody>
        </Card>

        <Card bg="orange.50" border="1px" borderColor="orange.100">
          <CardBody>
            <VStack spacing={2}>
              <Text fontSize="sm" color="gray.600">Pending</Text>
              <Heading size="xl" color="orange.600">{stats.pending}</Heading>
            </VStack>
          </CardBody>
        </Card>

        <Card bg="blue.50" border="1px" borderColor="blue.100">
          <CardBody>
            <VStack spacing={2}>
              <Text fontSize="sm" color="gray.600">In Progress</Text>
              <Heading size="xl" color="blue.600">{stats.inProgress}</Heading>
            </VStack>
          </CardBody>
        </Card>

        <Card bg="green.50" border="1px" borderColor="green.100">
          <CardBody>
            <VStack spacing={2}>
              <Text fontSize="sm" color="gray.600">Completed</Text>
              <Heading size="xl" color="green.600">{stats.completed}</Heading>
            </VStack>
          </CardBody>
        </Card>

        <Card bg="red.50" border="1px" borderColor="red.100">
          <CardBody>
            <VStack spacing={2}>
              <Text fontSize="sm" color="gray.600">Overdue</Text>
              <Heading size="xl" color="red.600">{stats.overdue}</Heading>
            </VStack>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Filters */}
      <Card mb={8} boxShadow="sm">
        <CardBody>
          <Grid templateColumns={{ base: "1fr", md: "2fr 1fr 1fr 1fr auto" }} gap={4}>
            <GridItem>
              <InputGroup size="lg">
                <InputLeftElement pointerEvents="none">
                  <FaSearch color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search assets, models, or serial numbers..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </InputGroup>
            </GridItem>

            <GridItem>
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                size="lg"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
              </Select>
            </GridItem>

            <GridItem>
              <Select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setCurrentPage(1);
                }}
                size="lg"
              >
                <option value="all">All Priority</option>
                <option value="urgent">Urgent (Overdue)</option>
                <option value="high">High (≤ 3 days)</option>
                <option value="medium">Medium (≤ 7 days)</option>
                <option value="low">Low ({'>'} 7 days)</option>
              </Select>
            </GridItem>

            <GridItem>
              <Select
                value={locationFilter}
                onChange={(e) => {
                  setLocationFilter(e.target.value);
                  setCurrentPage(1);
                }}
                size="lg"
              >
                <option value="all">All Locations</option>
                {Array.from(new Set(tasks.map(t => t.building_name).filter(Boolean))).map(building => (
                  <option key={building} value={building}>{building}</option>
                ))}
              </Select>
            </GridItem>

            <GridItem>
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                  setPriorityFilter("all");
                  setLocationFilter("all");
                  setSortConfig({ key: null, direction: "ascending" });
                  setCurrentPage(1);
                }}
                size="lg"
                width="full"
                leftIcon={<FaFilter />}
              >
                Reset
              </Button>
            </GridItem>
          </Grid>
        </CardBody>
      </Card>

      {/* Tasks Display */}
      {loading ? (
        renderSkeleton()
      ) : filteredTasks.length === 0 ? (
        <Center py={12}>
          <VStack spacing={4}>
            <Box color="gray.400" fontSize="6xl">
              <FaTools />
            </Box>
            <Text fontSize="xl" color="gray.500" fontWeight="medium">
              No PM tasks found
            </Text>
            <Text color="gray.400">
              {searchTerm || statusFilter !== "all" || priorityFilter !== "all"
                ? "Try adjusting your filters"
                : "You're all caught up! No tasks assigned."}
            </Text>
          </VStack>
        </Center>
      ) : (
        <>
          {/* Card View for Mobile/Tablet */}
          <Box display={{ base: "block", lg: "none" }} mb={6}>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              {paginatedTasks.map(renderTaskCard)}
            </SimpleGrid>
          </Box>

          {/* Table View for Desktop */}
          <Box display={{ base: "none", lg: "block" }}>
            <Card overflow="hidden">
              <CardBody p={0}>
                <Table variant="simple">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th py={4}>
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("asset_name")}>
                          Asset Details
                          <SortIcon columnKey="asset_name" />
                        </Flex>
                      </Th>
                      <Th py={4}>
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("frequency_name")}>
                          Frequency
                          <SortIcon columnKey="frequency_name" />
                        </Flex>
                      </Th>
                      <Th py={4}>
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("next_pm_date")}>
                          Next PM Date
                          <SortIcon columnKey="next_pm_date" />
                        </Flex>
                      </Th>
                      <Th py={4}>Location</Th>
                      <Th py={4} textAlign="center">Action</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {paginatedTasks.map(renderTableRow)}
                  </Tbody>
                </Table>
              </CardBody>
            </Card>
          </Box>

          {/* Pagination */}
          {totalPages > 1 && (
            <Flex justify="space-between" align="center" mt={8} wrap="wrap" gap={4}>
              <Text color="gray.600" fontSize="sm">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredTasks.length)} of {filteredTasks.length} tasks
              </Text>

              <HStack spacing={2}>
                <Button
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  isDisabled={currentPage === 1}
                  variant="outline"
                >
                  Previous
                </Button>

                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }

                  return (
                    <Button
                      key={pageNum}
                      size="sm"
                      onClick={() => setCurrentPage(pageNum)}
                      colorScheme={currentPage === pageNum ? "blue" : "gray"}
                      variant={currentPage === pageNum ? "solid" : "outline"}
                    >
                      {pageNum}
                    </Button>
                  );
                })}

                <Button
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  isDisabled={currentPage === totalPages}
                  variant="outline"
                >
                  Next
                </Button>
              </HStack>
            </Flex>
          )}
        </>
      )}
    </Box>
  );
};

export default AssignedPMTasks;