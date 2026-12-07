// components/DoctorDashboard.jsx
import {
  Box,
  Grid,
  GridItem,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Text,
  Flex,
  VStack,
  HStack,
  Icon,
  Button,
  Badge,
  Avatar,
  Divider,
  Heading,
  SimpleGrid,
  Progress,
  Tag,
  TagLabel,
  TagLeftIcon,
  Input,
  InputGroup,
  InputLeftElement,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Checkbox,
  Stack,
  useDisclosure,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  useBreakpointValue,
  Portal,
} from "@chakra-ui/react";
import {
  FaUserInjured,
  FaCalendarCheck,
  FaClipboardList,
  FaTasks,
  FaVideo,
  FaPhone,
  FaClock,
  FaExclamationTriangle,
  FaCheckCircle,
  FaStethoscope,
  FaSearch,
  FaFilter,
  FaChevronDown,
  FaCalendar,
} from "react-icons/fa";
import { IoCalendarOutline } from "react-icons/io5";
import { useState } from "react";

const DoctorDashboard = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [appointmentStatus, setAppointmentStatus] = useState("upcoming");
  const [filters, setFilters] = useState({
    appointmentType: {
      "Video Call": true,
      "Audio Call": true,
      Chat: true,
      "Direct Visit": true,
    },
    visitType: {
      General: true,
      Consultation: true,
      "Follow-up": true,
    },
  });

  // Local filters used in the dropdown only
  const [tempFilters, setTempFilters] = useState(filters);

  const isMobile = useBreakpointValue({ base: true, md: false });

  const handleTempFilterChange = (filterType, value) => {
    setTempFilters((prev) => ({
      ...prev,
      [filterType]: {
        ...prev[filterType],
        [value]: !prev[filterType][value],
      },
    }));
  };

  // Apply button click
  const applyFilters = () => {
    setFilters(tempFilters);
  };

  // Static data for dashboard cards
  const dashboardStats = [
    {
      title: "Appointments",
      count: "3",
      subtitle: "urgent",
      additional: "2 ready",
      icon: FaCalendarCheck,
      color: "blue",
      action: "View Schedule",
    },
    {
      title: "Lab Results",
      count: "7",
      subtitle: "awaiting review",
      additional: "Pending Reports",
      icon: FaClipboardList,
      color: "orange",
      action: "Review Reports",
    },
    {
      title: "Active Patients",
      count: "8",
      subtitle: "new",
      additional: "Total patient count this week",
      icon: FaUserInjured,
      color: "green",
      action: "Patient Records",
    },
    {
      title: "Pending Tasks",
      count: "5",
      subtitle: "Views Tasks",
      additional: "2 high priority",
      icon: FaTasks,
      color: "red",
      action: "View Tasks",
    },
  ];

  // Static data for appointments
  const appointments = [
    {
      id: "AP10001",
      patientName: "Adrian",
      date: "11 Nov 2024 10.45 AM",
      type: "General Visit",
      consultationType: "Video Call",
      email: "adrian@example.com",
      phone: "+1 504 368 6874",
      status: "upcoming",
      avatar: "A",
    },
    {
      id: "AP10002",
      patientName: "Kelly",
      date: "05 Nov 2024 11.50 AM",
      type: "General Visit",
      consultationType: "Audio Call",
      email: "kelly@example.com",
      phone: "+1 832 891 8403",
      status: "completed",
      avatar: "K",
    },
    {
      id: "AP10003",
      patientName: "Samuel",
      date: "27 Oct 2024 09.30 AM",
      type: "Consultation",
      consultationType: "Video Call",
      email: "samuel@example.com",
      phone: "+1 749 104 6291",
      status: "completed",
      avatar: "S",
    },
    {
      id: "AP10004",
      patientName: "Jennifer",
      date: "12 Nov 2024 02.15 PM",
      type: "Follow-up",
      consultationType: "Video Call",
      email: "jennifer@example.com",
      phone: "+1 615 892 4567",
      status: "upcoming",
      avatar: "J",
    },
    {
      id: "AP10005",
      patientName: "Michael",
      date: "12 Nov 2024 03.30 PM",
      type: "Consultation",
      consultationType: "Audio Call",
      email: "michael@example.com",
      phone: "+1 713 456 7890",
      status: "cancelled",
      avatar: "M",
    },
  ];

  // Filter appointments based on search and filters
  const filteredAppointments = appointments.filter((appointment) => {
    // Search filter
    const matchesSearch =
      appointment.patientName
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      appointment.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      appointment.email.toLowerCase().includes(searchTerm.toLowerCase());

    // Status filter
    const matchesStatus = appointment.status === appointmentStatus;

    // Appointment type filter
    const matchesAppointmentType =
      filters.appointmentType[appointment.consultationType];

    // Visit type filter
    const matchesVisitType = filters.visitType[appointment.type.split(" ")[0]]; // Get first word of type

    return (
      matchesSearch &&
      matchesStatus &&
      matchesAppointmentType &&
      matchesVisitType
    );
  });

  const getStatusColor = (status) => {
    const colors = {
      upcoming: "green",
      completed: "blue",
      cancelled: "red",
    };
    return colors[status] || "gray";
  };

  const getConsultationIcon = (type) => {
    return type === "Video Call" ? FaVideo : FaPhone;
  };

  const handleFilterChange = (filterType, value) => {
    setFilters((prev) => ({
      ...prev,
      [filterType]: {
        ...prev[filterType],
        [value]: !prev[filterType][value],
      },
    }));
  };

  // Reset button click
const resetTempFilters = () => {
  setTempFilters({
    appointmentType: { "Video Call": true, "Audio Call": true, Chat: true, "Direct Visit": true },
    visitType: { General: true, Consultation: true, "Follow-up": true },
  });
};
  const FilterDropdown = () => (
    <Menu closeOnSelect={false}>
      <MenuButton
        as={Button}
        leftIcon={<FaFilter />}
        variant="outline"
        rightIcon={<FaChevronDown />}
      >
        Filter By
      </MenuButton>
      <Portal>
        <MenuList p={4} minWidth="240px">
          <VStack spacing={4} align="stretch">
            {/* Appointment Type */}
            <Box>
              <Text fontWeight="semibold" mb={2} fontSize="sm">
                Appointment Type
              </Text>
              <Stack spacing={2} onClick={(e) => e.stopPropagation()}>
                {Object.keys(filters.appointmentType).map((type) => (
                  <Checkbox
                    key={type}
                   isChecked={tempFilters.appointmentType[type]}
                    onChange={() => handleTempFilterChange("appointmentType", type)}
                    size="sm"
                  >
                    {type}
                  </Checkbox>
                ))}
              </Stack>
            </Box>

            <Divider />

            {/* Visit Type */}
            <Box>
              <Text fontWeight="semibold" mb={2} fontSize="sm">
                Visit Type
              </Text>
              <Stack spacing={2} onClick={(e) => e.stopPropagation()}>
                {Object.keys(filters.visitType).map((type) => (
                  <Checkbox
                    key={type}
                    isChecked={tempFilters.visitType[type]}
                    onChange={() => handleTempFilterChange("visitType", type)}
                    size="sm"
                  >
                    {type}
                  </Checkbox>
                ))}
              </Stack>
            </Box>

            <Divider />

            {/* Action Buttons */}
            <HStack spacing={2}>
              <Button
                size="sm"
                variant="outline"
              onClick={resetTempFilters}
                flex={1}
              >
                Reset
              </Button>
              <Button
                size="sm"
                colorScheme="blue"
                // onClick={() => document.activeElement?.blur()} // Close menu
                onClick={applyFilters}
                flex={1}
              >
                Apply
              </Button>
            </HStack>
          </VStack>
        </MenuList>
      </Portal>
    </Menu>
  );

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      {/* Header */}
      <VStack spacing={4} align="stretch" mb={8}>
        <Box>
          <Heading size="xl" color="gray.800" mb={2}>
            Welcome back, Dr. Sarah
          </Heading>
          <Text fontSize="lg" color="gray.600">
            Here's what's happening with your patients today.
          </Text>
        </Box>
        <Divider />
      </VStack>

      {/* Stats Cards */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={8}>
        {dashboardStats.map((stat, index) => (
          <Card
            key={index}
            bg="white"
            shadow="lg"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.100"
            _hover={{ shadow: "xl", transform: "translateY(-2px)" }}
            transition="all 0.3s ease"
          >
            <CardBody>
              <Flex justify="space-between" align="start" mb={4}>
                <Box>
                  <Text fontSize="sm" color="gray.600" mb={1}>
                    {stat.title}
                  </Text>
                  <Heading size="lg" color="gray.800" mb={1}>
                    {stat.count}
                  </Heading>
                  <Text fontSize="sm" color="gray.600" fontWeight="medium">
                    {stat.subtitle}
                  </Text>
                </Box>
                <Icon as={stat.icon} color={`${stat.color}.500`} boxSize={6} />
              </Flex>

              <Text fontSize="xs" color="gray.500" mb={3}>
                {stat.additional}
              </Text>

              <Button
                size="sm"
                colorScheme={stat.color}
                variant="outline"
                width="full"
                fontSize="xs"
                fontWeight="normal"
              >
                {stat.action}
              </Button>
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>

      {/* Appointments Section with Search and Filters */}
      <Card bg="white" shadow="lg" borderRadius="xl">
        <CardHeader pb={4}>
          <Flex justify="space-between" align="center" flexWrap="wrap" gap={4}>
            <VStack spacing={4} flex="1" maxW="100%">
              <Flex justify="space-between" align="center" minW="100%">
                <Heading size="md">Appointments</Heading>
                {/* Search Input */}
                <InputGroup maxW="400px">
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FaSearch} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search appointments..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    bg="gray.100"
                    variant="flushed"
                  />
                </InputGroup>
              </Flex>

              <Flex justify="space-between" align="center" minW="100%">
                {/* Status Filter */}
                <HStack>
                  <Button
                    onClick={() => setAppointmentStatus("upcoming")}
                    leftIcon={<FaFilter />}
                    variant="outline"
                    size={"xs"}
                  >
                    Upcoming
                  </Button>
                  <Button
                    onClick={() => setAppointmentStatus("cancelled")}
                    leftIcon={<FaFilter />}
                    variant="outline"
                    size={"xs"}
                  >
                    Cancelled
                  </Button>
                  <Button
                    onClick={() => setAppointmentStatus("completed")}
                    leftIcon={<FaFilter />}
                    variant="outline"
                    size={"xs"}
                  >
                    Completed
                  </Button>
                </HStack>

                <HStack>
                  {/* Results Count */}
                  <Flex justify="space-between" align="center" mr={2}>
                    <Text color="gray.600" fontSize="sm" mr={4}>
                      <Badge
                        colorScheme={
                          appointmentStatus === "completed"
                            ? "green"
                            : appointmentStatus === "upcoming"
                            ? "blue"
                            : "red"
                        }
                      >
                        {appointmentStatus === "completed"
                          ? "Completed"
                          : appointmentStatus === "upcoming"
                          ? "Upcoming"
                          : "Cancelled"}{" "}
                        {filteredAppointments.length}
                      </Badge>
                    </Text>
                    <HStack justify={"center"} align={"center"}>
                      <IoCalendarOutline color="black" />
                      <Text color="gray.500" fontSize="sm">
                        10/17/2025 - 10/23/2025
                      </Text>
                    </HStack>
                  </Flex>

                  {/* Filter Drawer */}
                  <Box>
                    <FilterDropdown />
                  </Box>
                </HStack>
              </Flex>
            </VStack>
          </Flex>
        </CardHeader>

        <CardBody p={0}>
          <VStack spacing={0} align="stretch">
            {filteredAppointments.length === 0 ? (
              <Box p={8} textAlign="center">
                <Icon as={FaSearch} boxSize={8} color="gray.300" mb={3} />
                <Text color="gray.500">
                  No appointments found matching your criteria
                </Text>
              </Box>
            ) : (
              filteredAppointments.map((appointment, index) => (
                <Box key={appointment.id}>
                  <Flex
                    p={6}
                    _hover={{ bg: "gray.50" }}
                    transition="background 0.2s"
                  >
                    {/* Left Section - Patient Info */}
                    <Flex flex="1" gap={4}>
                      <Box flex="1">
                        <HStack justify={"space-around"} align={"center"}>
                          {/* avatar name and id */}
                          <Flex align="center" gap={3} mb={2}>
                            <Avatar
                              size="md"
                              name={appointment.patientName}
                              bg={`${getStatusColor(appointment.status)}.500`}
                            />
                            <VStack>
                              <Text
                                fontWeight="bold"
                                fontSize="lg"
                                color="gray.800"
                              >
                                {appointment.patientName}
                              </Text>
                              <Badge
                                colorScheme={getStatusColor(appointment.status)}
                                variant="subtle"
                                fontSize="xs"
                              >
                                {appointment.id}
                              </Badge>
                            </VStack>
                          </Flex>

                          <HStack justify={"center"} align={"center"} mb={2}>
                            <FaClock />
                            <Text fontSize="sm" color="gray.600">
                              {appointment.date}
                            </Text>
                          </HStack>

                          <HStack spacing={4} mb={3}>
                            <Text fontSize="sm" color="gray.600">
                              {appointment.type}
                            </Text>
                            {/* <Text fontSize="sm" color="gray.600">
                            {appointment.consultationType}
                          </Text> */}
                          </HStack>

                          <VStack spacing={4} fontSize="sm" color="gray.600">
                            <Text>{appointment.email}</Text>
                            <Text>{appointment.phone}</Text>
                          </VStack>
                        </HStack>
                      </Box>
                    </Flex>

                    {/* Right Section - Action Button */}
                    <Flex align="center" ml={6}>
                      {appointment.status === "upcoming" ? (
                        <Button
                          colorScheme="green"
                          //   leftIcon={<FaVideo />}
                          size="md"
                          px={6}
                        >
                          Start Now
                        </Button>
                      ) : appointment.status === "completed" ? (
                        <Button
                          variant="outline"
                          colorScheme="blue"
                          size="md"
                          px={6}
                          isDisabled
                        >
                          Completed
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          colorScheme="red"
                          size="md"
                          px={6}
                          isDisabled
                        >
                          Cancelled
                        </Button>
                      )}
                    </Flex>
                  </Flex>

                  {/* Divider between appointments */}
                  {index < filteredAppointments.length - 1 && <Divider />}
                </Box>
              ))
            )}
          </VStack>
        </CardBody>

        <CardFooter>
          <Button variant="ghost" colorScheme="blue" size="sm" width="full">
            View All Appointments
          </Button>
        </CardFooter>
      </Card>
    </Box>
  );
};

export default DoctorDashboard;
