import { API_ORIGIN } from '../utils/apiOrigin';
import {
  Box,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  StatGroup,
  Flex,
  Text,
  Heading,
  Icon,
  Progress,
  Badge,
  Card,
  CardBody,
  CardHeader,
  Avatar,
  Tooltip,
  Spinner,
  Center,
  useColorModeValue,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  HStack,
  VStack,
  Select,
  CircularProgress,
  CircularProgressLabel,
  Grid,
  GridItem,
  useDisclosure,
  Button,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Image,
  Input,
} from "@chakra-ui/react";
import {
  ViewIcon,
  TimeIcon,
  CheckCircleIcon,
  WarningIcon,
  CalendarIcon,
} from "@chakra-ui/icons";
import { useEffect } from "react";
import { useState } from "react";
import axios from "axios";
import { GiVacuumCleaner } from "react-icons/gi";
import { FiHome, FiUserCheck } from "react-icons/fi";
import { RiProgress1Line } from "react-icons/ri";
import { BarChart } from "@mui/x-charts/BarChart";
import { ThemeProvider } from "@mui/material/styles";
import { myTheme } from "../utils/MuiTheme.js";
import { format, formatDistance } from "date-fns";
import { FaClock, FaMapMarkerAlt, FaImage, FaUser } from "react-icons/fa";

const BaseURL = import.meta.env.VITE_API_URL;

function TasksDashboard() {
  const cardBg = useColorModeValue("white", "gray.700");
  const textColor = useColorModeValue("gray.600", "gray.300");
  const bgColor = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  const [data, setData] = useState({
    cardsData: {},
    //task's completed by role
    roleTaskData: {},
    //table data
    tasks: [],
  });
  const [loading, setLoading] = useState(true);

  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [dateFilter, setDateFilter] = useState(
    new Date().toLocaleDateString("en-CA"),
  );
  const {
    isOpen: isImageOpen,
    onOpen: onImageOpen,
    onClose: onImageClose,
  } = useDisclosure();

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async (date) => {
    try {
      if (date) {
        let res = await axios.get(`${BaseURL}/qr-scan/today-tasks`, {
          params: { date },
        });
        setData((prev) => ({ ...prev, tasks: res.data.tasks }));
        return;
      }

      const [cardsDataRes, roleTaskRes, todayTasks] = await Promise.all([
        await axios.get(`${BaseURL}/qr-scan/dashboard-kpi`),
        await axios.get(`${BaseURL}/qr-scan/role-task-completion`),
        await axios.get(`${BaseURL}/qr-scan/today-tasks`),
      ]);

      setData({
        cardsData: cardsDataRes.data,
        roleTaskData: roleTaskRes.data,
        tasks: todayTasks.data.tasks,
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    const date = new Date(dateString);

    return format(date, "MMM dd, yyyy hh:mm a");
  };

  const getDuration = (startedAt, completedAt) => {
    if (!startedAt) return "—";
    const start = new Date(startedAt);
    const end = completedAt ? new Date(completedAt) : new Date();
    return formatDistance(start, end);
  };

  if (loading) {
    return (
      <Center h="100vh">
        <VStack spacing={4}>
          <Spinner size="xl" thickness="4px" color="blue.500" />
          <Text color="gray.500">Loading dashboard data...</Text>
        </VStack>
      </Center>
    );
  }

  const {
    locations_cleaned_today,
    tasks_completed_today,
    tasks_in_progress_today,
  } = data.cardsData;
  const { completed_tasks, roles } = data.roleTaskData;
  const { tasks = [] } = data;

  //data for bar chart
  const seriesData = roles.map((role, index) => ({
    label: role,
    data: [completed_tasks[index]],
  }));

  const inProgressTasks = tasks.filter((task) => task.status === "In Progress");
  const completedTasks = tasks.filter((task) => task.status === "Completed");

  const handleViewDetails = (task) => {
    // console.log(task);

    setSelectedTask(task);
    onOpen();
  };

  const handleViewImage = (imageUrl) => {
    // console.log(imageUrl);

    setSelectedImage(imageUrl);
    onImageOpen();
  };

  const getStatusBadge = (status) => {
    const colors = {
      "In Progress": "yellow",
      Completed: "green",
      Pending: "orange",
      Cancelled: "red",
    };
    return (
      <Badge
        colorScheme={colors[status] || "gray"}
        px={2}
        py={1}
        borderRadius="full"
      >
        <HStack spacing={1}>
          {status === "In Progress" ? (
            <WarningIcon w={3} h={3} />
          ) : (
            <CheckCircleIcon w={3} h={3} />
          )}
          <Text>{status}</Text>
        </HStack>
      </Badge>
    );
  };

  //tasks table
  const TaskTable = ({ tasks, type }) => (
    <Box
      bg={bgColor}
      borderRadius="lg"
      borderWidth="1px"
      borderColor={borderColor}
      overflowX="auto"
      boxShadow="sm"
    >
      <Table variant="simple">
        <Thead bg={hoverBg}>
          <Tr>
            <Th>Task</Th>
            <Th>Employee</Th>
            <Th>Location</Th>
            <Th>Started</Th>
            {type === "completed" && <Th>Completed</Th>}
            <Th>Duration</Th>
            <Th>Images</Th>
            <Th>Actions</Th>
          </Tr>
        </Thead>
        <Tbody>
          {tasks.length === 0 ? (
            <Tr>
              <Td
                colSpan={type === "completed" ? 8 : 7}
                textAlign="center"
                py={10}
              >
                <VStack spacing={2}>
                  <Icon as={FaClock} boxSize={10} color="gray.400" />
                  <Text color="gray.500">No {type} tasks found</Text>
                </VStack>
              </Td>
            </Tr>
          ) : (
            tasks.map((task) => (
              <Tr
                key={task.activity_id}
                _hover={{ bg: hoverBg, cursor: "pointer" }}
                onClick={() => handleViewDetails(task)}
              >
                <Td>
                  <VStack align="start" spacing={1}>
                    <Text fontWeight="medium" textTransform="capitalize">
                      {task.task_name}
                    </Text>
                    <Badge colorScheme="blue" fontSize="sm">
                      {task.role}
                    </Badge>
                  </VStack>
                </Td>
                <Td>
                  <HStack spacing={2}>
                    <Avatar size="xs" name={task.employee_name} />
                    <Text>{task.employee_name}</Text>
                  </HStack>
                </Td>
                <Td>
                  <Tooltip label={task.location_text}>
                    <Text noOfLines={1} maxW="200px">
                      <Icon as={FaMapMarkerAlt} mr={1} color="red.500" />
                      {task.location_text}
                    </Text>
                  </Tooltip>
                </Td>
                <Td>
                  <VStack align="start" spacing={0}>
                    <Text fontSize="sm">{formatDateTime(task.started_at)}</Text>
                  </VStack>
                </Td>
                {type === "completed" && (
                  <Td>
                    <Text fontSize="sm">
                      {formatDateTime(task.completed_at)}
                    </Text>
                  </Td>
                )}
                <Td>
                  <Badge colorScheme="purple">
                    {getDuration(task.started_at, task.completed_at)}
                  </Badge>
                </Td>
                <Td>
                  {task.images.length > 0 ? (
                    <HStack spacing={1}>
                      <IconButton
                        icon={<FaImage />}
                        size="sm"
                        variant="ghost"
                        colorScheme="blue"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleViewImage(task.images[0].image_url);
                        }}
                      />
                    </HStack>
                  ) : (
                    <Badge colorScheme="gray">No images</Badge>
                  )}
                </Td>
                <Td>
                  <IconButton
                    icon={<ViewIcon />}
                    size="sm"
                    variant="ghost"
                    colorScheme="blue"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleViewDetails(task);
                    }}
                  />
                </Td>
              </Tr>
            ))
          )}
        </Tbody>
      </Table>
    </Box>
  );

  return (
    <Box p={2} bg="gray.50" minH="100vh">
      {/* Header */}
      <Flex justify="space-between" align="center" mb={8}>
        <Box>
          <Heading size="lg" color="gray.800">
            Task Management Dashboard
          </Heading>
          <Text color={textColor} mt={1}>
            Welcome back, Admin, Real-time Task overview of your hospital
          </Text>
        </Box>
      </Flex>

      {/* KPI Cards */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6} mb={8}>
        {/* Locations cleaned today */}
        <Card bg={cardBg} borderRadius="xl" boxShadow="sm">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color={textColor} fontSize="sm">
                  Locations cleaned today
                </StatLabel>
                <StatNumber fontSize="3xl" fontWeight="bold">
                  {locations_cleaned_today || 0}
                </StatNumber>
                <StatHelpText>
                  <Text fontSize="sm" color="blue.500">
                    {locations_cleaned_today}{" "}
                    {locations_cleaned_today > 1 ? "Locations" : "Location"}{" "}
                    Cleaned Today
                  </Text>
                </StatHelpText>
              </Stat>
              <Box p={3} bg="blue.50" borderRadius="lg" color="blue.500">
                <Icon as={GiVacuumCleaner} boxSize={6} />
              </Box>
            </Flex>
          </CardBody>
        </Card>

        {/*Tasks Completed Today */}
        <Card bg={cardBg} borderRadius="xl" boxShadow="sm">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color={textColor} fontSize="sm">
                  Tasks Completed Today
                </StatLabel>
                <StatNumber fontSize="3xl" fontWeight="bold">
                  {tasks_completed_today || 0}
                </StatNumber>
                <StatHelpText>
                  <Text fontSize="sm" color="green.500">
                    {tasks_completed_today}{" "}
                    {tasks_completed_today > 1 ? "Tasks" : "Task"} Completed
                    Today
                  </Text>
                </StatHelpText>
              </Stat>
              <Box p={3} bg="green.50" borderRadius="lg" color="green.500">
                <Icon as={FiUserCheck} boxSize={6} />
              </Box>
            </Flex>
          </CardBody>
        </Card>

        {/* Tasks In Progress Today */}
        <Card bg={cardBg} borderRadius="xl" boxShadow="sm">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color={textColor} fontSize="sm">
                  Tasks In Progress Today
                </StatLabel>
                <StatNumber fontSize="3xl" fontWeight="bold">
                  {tasks_in_progress_today || 0}
                </StatNumber>
                <StatHelpText>
                  <Text fontSize="sm" color="purple.500">
                    {tasks_in_progress_today}{" "}
                    {tasks_in_progress_today > 1 ? "Tasks" : "Task"} In Progress
                    Today
                  </Text>
                </StatHelpText>
              </Stat>
              <Box p={3} bg="purple.50" borderRadius="lg" color="purple.500">
                <Icon as={RiProgress1Line} boxSize={6} />
              </Box>
            </Flex>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* chart */}
      <SimpleGrid columns={{ base: 1, lg: 1 }} spacing={6} mb={8}>
        {/* Bar chart graph */}
        <Card w={"100%"}>
          <CardHeader>
            <Heading as="h1" size="md" mb={2}>
              Tasks Statistics
            </Heading>
            <Text fontSize="sm" color={textColor}>
              Daily task Completions Overview
            </Text>
          </CardHeader>
          <CardBody>
            <ThemeProvider theme={myTheme}>
              <BarChart
                xAxis={[
                  {
                    data: ["Completed Tasks By Roles"],
                    categoryGapRatio: 0.6,
                  },
                ]}
                series={seriesData}
                colors={[
                  "#1976d2",
                  "#ed6c02",
                  "#2e7d32",
                  "#d32f2f",
                  "#9c27b0",
                  "#f51818",
                  "#00f870",
                  "#e6ff02",
                  "#ed6c02",
                  "#2e7d32",
                  "#d32f2f",
                  "#9c27b0",
                ]}
                height={300}
                loading={loading}
              />
            </ThemeProvider>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Filters and Stats */}
      <Box
        bg={bgColor}
        p={4}
        borderRadius="lg"
        borderWidth="1px"
        borderColor={borderColor}
        mb={4}
      >
        <VStack spacing={4} align="stretch">
          {/* Filter Controls */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box>
              <Text fontWeight="medium" mb={2} fontSize="sm" color="gray.500">
                Filter by Date
              </Text>
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  fetchDashboardData(e.target.value);
                }}
                bg={bgColor}
                size="md"
              />
            </Box>

            {/* Clear Filters Button */}
            {dateFilter && (
              <Button
                size="md"
                colorScheme="red"
                variant="ghost"
                onClick={() => {
                  setDateFilter(new Date().toLocaleDateString("en-CA"));
                  fetchDashboardData();
                }}
                alignSelf="flex-end"
              >
                Clear Filters
              </Button>
            )}

            {/* <Box>
              <Text fontWeight="medium" mb={2} fontSize="sm" color="gray.500">
                Filter by Role
              </Text>
              <Select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                bg={bgColor}
                size="md"
                placeholder="All Roles"
              >
                {roles.map((r) => (
                  <option value={r}>{r}</option>
                ))}
              </Select>
            </Box> */}
          </SimpleGrid>
        </VStack>
      </Box>

      {/* tabs for In Progress and Completed tasks */}
      <Tabs
        isFitted
        variant="enclosed"
        bg={bgColor}
        borderRadius="lg"
        borderWidth="1px"
        borderColor={borderColor}
      >
        <TabList mb="1em">
          <Tab _selected={{ color: "white", bg: "yellow.500" }}>
            <HStack spacing={2}>
              <WarningIcon />
              <Text>In Progress ({inProgressTasks.length})</Text>
            </HStack>
          </Tab>
          <Tab _selected={{ color: "white", bg: "green.500" }}>
            <HStack spacing={2}>
              <CheckCircleIcon />
              <Text>Completed ({completedTasks.length})</Text>
            </HStack>
          </Tab>
        </TabList>

        <TabPanels p={4}>
          <TabPanel p={0}>
            <TaskTable tasks={inProgressTasks} type="progress" />
          </TabPanel>
          <TabPanel p={0}>
            <TaskTable tasks={completedTasks} type="completed" />
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Task Details Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            Task Details
            {selectedTask && getStatusBadge(selectedTask.status)}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {selectedTask && (
              <VStack spacing={4} align="stretch">
                {/* Task Info */}
                <Box p={4} bg={hoverBg} borderRadius="md">
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontWeight="bold" fontSize="sm" color="gray.500">
                        Task Name
                      </Text>
                      <Text textTransform="capitalize">
                        {selectedTask.task_name}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold" fontSize="sm" color="gray.500">
                        Role
                      </Text>
                      <Badge colorScheme="blue">{selectedTask.role}</Badge>
                    </Box>
                    <Box>
                      <Text fontWeight="bold" fontSize="sm" color="gray.500">
                        Employee
                      </Text>
                      <HStack>
                        <Avatar size="xs" name={selectedTask.employee_name} />
                        <Text>{selectedTask.employee_name}</Text>
                      </HStack>
                    </Box>
                    <Box>
                      <Text fontWeight="bold" fontSize="sm" color="gray.500">
                        Employee ID
                      </Text>
                      <Text>#{selectedTask.employee_id}</Text>
                    </Box>
                  </SimpleGrid>
                </Box>

                {/* Location Info */}
                <Box p={4} bg={hoverBg} borderRadius="md">
                  <Text fontWeight="bold" fontSize="sm" color="gray.500" mb={2}>
                    Location
                  </Text>
                  <Text>{selectedTask.location_text}</Text>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    Location ID: #{selectedTask.location_id}
                  </Text>
                </Box>

                {/* Timeline */}
                <Box p={4} bg={hoverBg} borderRadius="md">
                  <Text fontWeight="bold" fontSize="sm" color="gray.500" mb={3}>
                    Timeline
                  </Text>
                  <VStack align="stretch" spacing={3}>
                    <Flex justify="space-between">
                      <HStack>
                        <Icon as={FaClock} color="blue.500" />
                        <Text>Started:</Text>
                      </HStack>
                      <Text fontWeight="medium">
                        {formatDateTime(selectedTask.started_at)}
                      </Text>
                    </Flex>
                    {selectedTask.completed_at && (
                      <Flex justify="space-between">
                        <HStack>
                          <CheckCircleIcon color="green.500" />
                          <Text>Completed:</Text>
                        </HStack>
                        <Text fontWeight="medium">
                          {formatDateTime(selectedTask.completed_at)}
                        </Text>
                      </Flex>
                    )}
                    <Flex justify="space-between">
                      <HStack>
                        <CalendarIcon color="purple.500" />
                        <Text>Duration:</Text>
                      </HStack>
                      <Badge colorScheme="purple">
                        {getDuration(
                          selectedTask.started_at,
                          selectedTask.completed_at,
                        )}
                      </Badge>
                    </Flex>
                  </VStack>
                </Box>

                {/* Images */}
                {selectedTask.images.length > 0 && (
                  <Box p={4} bg={hoverBg} borderRadius="md">
                    <Text
                      fontWeight="bold"
                      fontSize="sm"
                      color="gray.500"
                      mb={3}
                    >
                      Task Images ({selectedTask.images.length})
                    </Text>
                    <SimpleGrid columns={2} spacing={4}>
                      {selectedTask.images.map((image) => (
                        <Box
                          key={image.image_id}
                          borderWidth="1px"
                          borderRadius="md"
                          overflow="hidden"
                          cursor="pointer"
                          onClick={() => handleViewImage(image.image_url)}
                        >
                          <Image
                            src={`${API_ORIGIN}/${image.image_url}`}
                            alt="Task"
                            objectFit="cover"
                            h="100px"
                            w="100%"
                            fallback={
                              <Box
                                h="100px"
                                bg="gray.200"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                              >
                                <Text fontSize="sm">Image not found</Text>
                              </Box>
                            }
                          />
                        </Box>
                      ))}
                    </SimpleGrid>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>

      {/* Image Preview Modal */}
      <Modal isOpen={isImageOpen} onClose={onImageClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Task Image</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {selectedImage && (
              <Image
                src={`${API_ORIGIN}/${selectedImage}`}
                alt="Task preview"
                objectFit="contain"
                w="100%"
                maxH="500px"
                fallback={
                  <Box
                    h="300px"
                    bg="gray.200"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                  >
                    <Text>Image not found</Text>
                  </Box>
                }
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
}

export default TasksDashboard;
