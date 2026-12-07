import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Heading,
  Text,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Avatar,
  Badge,
  Button,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  VStack,
  HStack,
  Flex,
  Icon,
  Divider,
  FormControl,
  FormLabel,
  Select,
  SimpleGrid,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  IconButton,
  Tag,
  TagLabel,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Image,
  Tooltip,
  Grid,
  GridItem,
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverBody,
  PopoverFooter,
  PopoverArrow,
  PopoverCloseButton,
  ButtonGroup,
  useToast,
  Portal,
  Wrap,
  WrapItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
} from "@chakra-ui/react";
import {
  Search,
  Filter,
  Calendar,
  Clock,
  Phone,
  Mail,
  MapPin,
  RefreshCw,
  Eye,
  CheckCircle,
  XCircle,
  Clock as ClockIcon,
  AlertCircle,
  ChevronDown,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CalendarX,
  User,
  Stethoscope,
  FileText,
  Tag as TagIcon,
  Hash,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const AppointmentsPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [tabIndex, setTabIndex] = useState(0);

  const {
    isOpen: isModalOpen,
    onOpen: onModalOpen,
    onClose: onModalClose,
  } = useDisclosure();
  const {
    isOpen: isCalendarOpen,
    onOpen: onCalendarOpen,
    onClose: onCalendarClose,
  } = useDisclosure();
  const toast = useToast();

  // Format date from "Friday, September 26, 2025 at 2:00 PM" to simpler format
  const formatAppointmentDate = (notes) => {
    try {
      // Format 1: "Wednesday, March 11, 2026 at 9:30 AM"
      const match1 = notes.match(/(\w+), (\w+ \d+, \d+) at (.*)/);
      if (match1) {
        return {
          date: match1[2],
          time: match1[3],
          day: match1[1],
          fullDate: new Date(match1[2]),
        };
      }

      // Format 2: "on 2026-03-11 at 11:00:00" or "on 2026-03-11 at 09:00:00"
      const match2 = notes.match(
        /on (\d{4}-\d{2}-\d{2}) at (\d{2}:\d{2}:\d{2})/,
      );
      if (match2) {
        const dateStr = match2[1]; // "2026-03-11"
        const timeStr = match2[2]; // "11:00:00"

        // Convert date to readable format
        const date = new Date(dateStr);
        const options = {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        };
        const formattedDate = date.toLocaleDateString("en-US", options);
        const dayName = date.toLocaleDateString("en-US", { weekday: "long" });

        // Convert 24-hour time to 12-hour format
        const [hours, minutes] = timeStr.split(":").map(Number);
        const period = hours >= 12 ? "PM" : "AM";
        const hour12 = hours % 12 || 12;
        const formattedTime = `${hour12}:${minutes.toString().padStart(2, "0")} ${period}`;

        return {
          date: formattedDate.replace(dayName + ", ", ""), // "March 11, 2026"
          time: formattedTime,
          day: dayName,
          fullDate: date,
        };
      }

      return {
        date: "Unknown Date",
        time: "Unknown Time",
        day: "Unknown",
        fullDate: new Date(),
      };
    } catch (error) {
      console.error("Error formatting appointment date:", error);
      return {
        date: "Unknown Date",
        time: "Unknown Time",
        day: "Unknown",
        fullDate: new Date(),
      };
    }
  };

  // Parse date string to Date object
  const parseDateString = (dateString) => {
    try {
      return new Date(dateString);
    } catch {
      return new Date();
    }
  };

  // Check if date matches selected date
  const isDateSelected = (appointmentDate) => {
    if (!selectedDate) return true;

    const appDate = parseDateString(appointmentDate);
    return appDate.toDateString() === selectedDate.toDateString();
  };

  // Get days in month
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDay = firstDay.getDay(); // 0 = Sunday, 1 = Monday, etc.

    return { daysInMonth, startingDay };
  };

  // Get month name
  const getMonthName = (date) => {
    return date.toLocaleString("default", { month: "long" });
  };

  // Navigate months
  const prevMonth = () => {
    setSelectedMonth(
      new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1),
    );
  };

  const nextMonth = () => {
    setSelectedMonth(
      new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1),
    );
  };

  // Get appointments for a specific date
  const getAppointmentsForDate = (date) => {
    const dateStr = date.toDateString();
    return appointments.filter(apt => {
      const aptDate = parseDateString(apt.date);
      return aptDate.toDateString() === dateStr;
    });
  };

  // Get status color for calendar day
  const getDayStatusColor = (date) => {
    const dayAppointments = getAppointmentsForDate(date);
    if (dayAppointments.length === 0) return "gray";

    const hasConfirmed = dayAppointments.some((a) => a.status === "confirmed");
    const hasCompleted = dayAppointments.some((a) => a.status === "completed");
    const hasCancelled = dayAppointments.some((a) => a.status === "cancelled");

    if (hasConfirmed) return "green";
    if (hasCompleted) return "blue";
    if (hasCancelled) return "red";

    return "gray";
  };

  // Map backend status to frontend status
  const mapStatus = (backendStatus) => {
    const statusMap = {
      scheduled: "confirmed",
      confirmed: "confirmed",
      pending: "pending",
      completed: "completed",
      cancelled: "cancelled",
    };
    return statusMap[backendStatus];
  };

  // Get full photo URL
  const getPhotoUrl = (photoUrl) => {
    if (!photoUrl) return null;
    if (photoUrl.startsWith("http")) return photoUrl;
    return `http://localhost:6100${photoUrl}`;
  };

  // Fetch appointments from backend
  const fetchAppointments = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(
        `${BaseUrl}/appointments?hospital_id=${hospital_id}`,
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      // console.log(result);

      if (result.success) {
        const transformedAppointments = result.data.map((appointment) => {
          const dateInfo = formatAppointmentDate(appointment.notes);

          return {
            id: appointment.appointment_id,
            appointmentId: appointment.appointment_id,
            bookingNumber:
              appointment.booking_number || `#${appointment.appointment_id}`,
            empId: appointment.emp_id,
            patientId: appointment.patient_id,
            slotId: appointment.slot_id,
            slotNo: appointment.slot_no,

            patientName: appointment.patient?.full_name || "Unknown Patient",
            patientEmail: appointment.patient?.email || "N/A",
            patientPhone: appointment.patient?.phone || "N/A",
            patientPhoto: getPhotoUrl(appointment.patient?.photo_url),

            doctorName: `Dr. ${appointment.doctor?.full_name || "Unknown Doctor"}`,
            doctorSpecialty:
              appointment.doctor?.specialization || "General Medicine",
            doctorPhoto: getPhotoUrl(appointment.doctor?.photo_url),
            doctorDesignation: appointment.doctor?.designation || "N/A",
            doctorDepartment: appointment.doctor?.department || "N/A",

            ...dateInfo,

            status: mapStatus(appointment.status),
            type: getAppointmentType(appointment.slot_no, appointment.notes),

            notes: appointment.notes,
            address: "Medical Center",
            createdAt: appointment.created_at,
            updatedAt: appointment.updated_at,

            backendData: appointment,
          };
        });
        console.log("Transformed Appointments:", transformedAppointments);
        setAppointments(transformedAppointments);
      } else {
        throw new Error(result.message || "Failed to fetch appointments");
      }
    } catch (err) {
      console.error("Error fetching appointments:", err);
      setError(err.message || "Failed to load appointments");
      toast({
        title: "Error",
        description: "Failed to load appointments",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Determine appointment type based on slot or notes
  const getAppointmentType = (slotNo, notes) => {
    const typeMap = {
      1: "Consultation",
      2: "Follow-up",
      3: "Checkup",
      4: "Procedure",
      5: "Surgery",
      6: "Vaccination",
      7: "Emergency",
    };

    if (slotNo && typeMap[slotNo]) {
      return typeMap[slotNo];
    }

    const notesLower = notes?.toLowerCase() || "";
    if (notesLower.includes("follow")) return "Follow-up";
    if (notesLower.includes("check")) return "Checkup";
    if (notesLower.includes("vaccine") || notesLower.includes("shot"))
      return "Vaccination";
    if (notesLower.includes("emergency")) return "Emergency";
    if (notesLower.includes("surgery")) return "Surgery";

    return "Consultation";
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  // Filter appointments based on search, status, and selected date
  const filterAppointments = (appointmentsList) => {
    return appointmentsList.filter((appointment) => {
      const matchesSearch =
        searchTerm === "" ||
        appointment.patientName
          .toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        appointment.doctorName
          .toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        appointment.doctorSpecialty
          .toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        (appointment.patientEmail &&
          appointment.patientEmail
            .toLowerCase()
            .includes(searchTerm.toLowerCase()));

      const matchesStatus =
        statusFilter === "all" || appointment.status === statusFilter;

      const matchesDate = isDateSelected(appointment.date);

      return matchesSearch && matchesStatus && matchesDate;
    });
  };

  // Clear all filters
  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setSelectedDate(null);
  };

  // Get appointments by status for tabs (removed pending)
  const confirmedAppointments = filterAppointments(
    appointments.filter((a) => a.status === "confirmed"),
  );
  const completedAppointments = filterAppointments(
    appointments.filter((a) => a.status === "completed"),
  );
  const cancelledAppointments = filterAppointments(
    appointments.filter((a) => a.status === "cancelled"),
  );

  const getStatusColor = (status) => {
    switch (status) {
      case "confirmed":
        return "green";
      case "completed":
        return "blue";
      case "cancelled":
        return "red";
      default:
        return "gray";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "confirmed":
        return CheckCircle;
      case "completed":
        return CheckCircle;
      case "cancelled":
        return XCircle;
      default:
        return AlertCircle;
    }
  };

  const handleViewDetails = (appointment) => {
    setSelectedAppointment(appointment);
    onModalOpen();
  };

  const handleRefresh = () => {
    fetchAppointments();
  };

  const handleDateSelect = (date) => {
    setSelectedDate(date);
    onCalendarClose();
  };

  const stats = {
    total: appointments.length,
    confirmed: appointments.filter((a) => a.status === "confirmed").length,
    completed: appointments.filter((a) => a.status === "completed").length,
    cancelled: appointments.filter((a) => a.status === "cancelled").length,
  };

  // Calendar Component
  const CalendarPopover = () => {
    const { daysInMonth, startingDay } = getDaysInMonth(selectedMonth);
    const days = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

    return (
      <Box width="320px">
        {/* Calendar Header */}
        <Flex justify="space-between" align="center" mb={4}>
          <HStack spacing={1}>
            <IconButton
              aria-label="Previous month"
              icon={<ChevronLeft size={18} />}
              size="sm"
              variant="ghost"
              onClick={prevMonth}
            />
            <IconButton
              aria-label="Next month"
              icon={<ChevronRight size={18} />}
              size="sm"
              variant="ghost"
              onClick={nextMonth}
            />
          </HStack>
          <Heading size="sm" color="gray.700">
            {getMonthName(selectedMonth)} {selectedMonth.getFullYear()}
          </Heading>
          <Button
            size="xs"
            variant="ghost"
            colorScheme="blue"
            onClick={() => setSelectedMonth(new Date())}
            height="28px"
          >
            Today
          </Button>
        </Flex>

        {/* Day headers */}
        <SimpleGrid columns={7} spacing={1} mb={2}>
          {days.map((day) => (
            <Text
              key={day}
              fontSize="xs"
              fontWeight="600"
              color="gray.500"
              textAlign="center"
              width="36px"
            >
              {day}
            </Text>
          ))}
        </SimpleGrid>

        {/* Calendar days */}
        <SimpleGrid columns={7} spacing={1}>
          {/* Empty cells for days before month starts */}
          {Array.from({ length: startingDay }).map((_, index) => (
            <Box key={`empty-${index}`} width="36px" height="36px" />
          ))}

          {/* Actual days */}
          {Array.from({ length: daysInMonth }).map((_, index) => {
            const day = index + 1;
            const date = new Date(
              selectedMonth.getFullYear(),
              selectedMonth.getMonth(),
              day,
            );
            const dayAppointments = getAppointmentsForDate(date);
            const statusColor = getDayStatusColor(date);
            const isSelected =
              selectedDate &&
              date.toDateString() === selectedDate.toDateString();
            const isToday = date.toDateString() === new Date().toDateString();

            return (
              <Box
                key={day}
                width="36px"
                height="36px"
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <Button
                  width="32px"
                  height="32px"
                  minW="32px"
                  p={0}
                  variant="ghost"
                  onClick={() => handleDateSelect(date)}
                  position="relative"
                  bg={isSelected ? `${statusColor}.100` : "transparent"}
                  color={
                    isSelected
                      ? `${statusColor}.700`
                      : isToday
                        ? "blue.600"
                        : "gray.700"
                  }
                  fontWeight={isToday ? "700" : "500"}
                  fontSize="sm"
                  borderRadius="full"
                  _hover={{
                    bg: `${statusColor}.50`,
                    transform: "scale(1.1)",
                  }}
                  transition="all 0.2s"
                >
                  {day}
                  {dayAppointments.length > 0 && (
                    <Box
                      position="absolute"
                      bottom="2px"
                      left="50%"
                      transform="translateX(-50%)"
                      width="4px"
                      height="4px"
                      borderRadius="full"
                      bg={`${statusColor}.500`}
                    />
                  )}
                </Button>
              </Box>
            );
          })}
        </SimpleGrid>

        {/* Legend */}
        <Flex
          mt={4}
          pt={3}
          borderTopWidth="1px"
          borderTopColor="gray.100"
          direction="column"
          gap={2}
        >
          <HStack justify="space-between">
            <HStack spacing={3}>
              <HStack spacing={1}>
                <Box w="8px" h="8px" borderRadius="full" bg="green.500" />
                <Text fontSize="xs" color="gray.600">
                  Confirmed
                </Text>
              </HStack>
            </HStack>
            <HStack spacing={3}>
              <HStack spacing={1}>
                <Box w="8px" h="8px" borderRadius="full" bg="blue.500" />
                <Text fontSize="xs" color="gray.600">
                  Completed
                </Text>
              </HStack>
              <HStack spacing={1}>
                <Box w="8px" h="8px" borderRadius="full" bg="red.500" />
                <Text fontSize="xs" color="gray.600">
                  Cancelled
                </Text>
              </HStack>
            </HStack>
          </HStack>
        </Flex>
      </Box>
    );
  };

  // Table component to reuse across tabs
  const AppointmentsTable = ({ appointments: data }) => (
    <Box overflowX="auto">
      <Table variant="simple" size="md">
        <Thead bg="gray.50">
          <Tr>
            <Th
              color="gray.600"
              fontWeight="600"
              fontSize="xs"
              py={4}
              pl={6}
              width="25%"
            >
              PATIENT
            </Th>
            <Th
              color="gray.600"
              fontWeight="600"
              fontSize="xs"
              py={4}
              width="25%"
            >
              DOCTOR
            </Th>
            <Th
              color="gray.600"
              fontWeight="600"
              fontSize="xs"
              py={4}
              width="20%"
            >
              DATE & TIME
            </Th>
            <Th
              color="gray.600"
              fontWeight="600"
              fontSize="xs"
              py={4}
              width="12%"
            >
              TYPE
            </Th>
            <Th
              color="gray.600"
              fontWeight="600"
              fontSize="xs"
              py={4}
              width="12%"
            >
              STATUS
            </Th>
            <Th
              color="gray.600"
              fontWeight="600"
              fontSize="xs"
              py={4}
              pr={6}
              width="6%"
            >
              ACTION
            </Th>
          </Tr>
        </Thead>
        <Tbody>
          {data.map((appointment) => (
            <Tr
              key={appointment.id}
              _hover={{ bg: "gray.50" }}
              transition="background 0.2s"
              borderBottomWidth="1px"
              borderBottomColor="gray.100"
            >
              <Td py={4} pl={6}>
                <HStack spacing={3}>
                  {appointment.patientPhoto ? (
                    <Image
                      src={appointment.patientPhoto}
                      alt={appointment.patientName}
                      boxSize="40px"
                      borderRadius="full"
                      objectFit="cover"
                      fallback={
                        <Avatar size="sm" name={appointment.patientName} />
                      }
                    />
                  ) : (
                    <Avatar
                      size="sm"
                      name={appointment.patientName}
                      bg="blue.500"
                    />
                  )}
                  <Box>
                    <Text
                      fontWeight="500"
                      color="gray.800"
                      fontSize="sm"
                      noOfLines={1}
                    >
                      {appointment.patientName}
                    </Text>
                    <Text fontSize="xs" color="gray.500">
                      ID: {appointment.patientId}
                    </Text>
                  </Box>
                </HStack>
              </Td>
              <Td py={4}>
                <HStack spacing={3}>
                  {appointment.doctorPhoto ? (
                    <Image
                      src={appointment.doctorPhoto}
                      alt={appointment.doctorName}
                      boxSize="40px"
                      borderRadius="full"
                      objectFit="cover"
                      fallback={
                        <Avatar
                          size="sm"
                          name={appointment.doctorName}
                          bg="green.500"
                        />
                      }
                    />
                  ) : (
                    <Avatar
                      size="sm"
                      name={appointment.doctorName}
                      bg="green.500"
                    />
                  )}
                  <Box>
                    <Text
                      fontWeight="500"
                      color="gray.800"
                      fontSize="sm"
                      noOfLines={1}
                    >
                      {appointment.doctorName}
                    </Text>
                    <Text fontSize="xs" color="gray.500" noOfLines={1}>
                      {appointment.doctorSpecialty}
                    </Text>
                  </Box>
                </HStack>
              </Td>
              <Td py={4}>
                <VStack align="start" spacing={0}>
                  <Text
                    fontWeight="500"
                    color="gray.800"
                    fontSize="sm"
                    noOfLines={1}
                  >
                    {appointment.date}
                  </Text>
                  <HStack spacing={1}>
                    <Icon as={Clock} size={12} color="gray.400" />
                    <Text fontSize="xs" color="gray.600">
                      {appointment.time}
                    </Text>
                  </HStack>
                </VStack>
              </Td>
              <Td py={4}>
                <Tag
                  size="sm"
                  variant="subtle"
                  colorScheme="blue"
                  borderRadius="full"
                  px={3}
                  py={1}
                >
                  <TagLabel fontSize="xs">{appointment.type}</TagLabel>
                </Tag>
              </Td>
              <Td py={4}>
                <HStack spacing={2}>
                  <Icon
                    as={getStatusIcon(appointment.status)}
                    color={`${getStatusColor(appointment.status)}.500`}
                    size={14}
                  />
                  <Badge
                    colorScheme={getStatusColor(appointment.status)}
                    variant="subtle"
                    textTransform="capitalize"
                    fontSize="xs"
                    px={2}
                    py={1}
                    borderRadius="full"
                  >
                    {appointment.status}
                  </Badge>
                </HStack>
              </Td>
              <Td py={4} pr={6}>
                <Tooltip label="View Details" hasArrow placement="top">
                  <Button
                    aria-label="View details"
                    size="sm"
                    variant="ghost"
                    colorScheme="blue"
                    leftIcon={<Eye size={16} />}
                    onClick={() => handleViewDetails(appointment)}
                    fontSize="xs"
                    fontWeight="500"
                  >
                    View
                  </Button>
                </Tooltip>
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>

      {data.length === 0 && (
        <Box py={16} textAlign="center">
          <Box
            bg="gray.50"
            borderRadius="full"
            width="80px"
            height="80px"
            display="flex"
            alignItems="center"
            justifyContent="center"
            mx="auto"
            mb={4}
          >
            <Icon as={Calendar} size={32} color="gray.400" />
          </Box>
          <Text color="gray.500" fontSize="lg" fontWeight="500" mb={2}>
            No appointments found
          </Text>
          <Text color="gray.400" fontSize="sm" mb={4}>
            {selectedDate
              ? `No appointments scheduled for ${selectedDate.toLocaleDateString(
                  "en-US",
                  {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  },
                )}`
              : "Try adjusting your search or filters"}
          </Text>
          {(searchTerm || statusFilter !== "all" || selectedDate) && (
            <Button
              size="sm"
              variant="outline"
              colorScheme="blue"
              onClick={clearFilters}
              leftIcon={<Filter size={14} />}
            >
              Clear Filters
            </Button>
          )}
        </Box>
      )}
    </Box>
  );

  if (loading) {
    return (
      <Box
        minH="100vh"
        bg="gray.50"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text color="gray.600" fontSize="lg">
            Loading appointments...
          </Text>
        </VStack>
      </Box>
    );
  }

  if (error) {
    return (
      <Box
        minH="100vh"
        bg="gray.50"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <Alert
          status="error"
          borderRadius="xl"
          maxW="md"
          variant="subtle"
          flexDirection="column"
          alignItems="center"
          p={8}
        >
          <AlertIcon boxSize="40px" mr={0} />
          <AlertTitle mt={4} mb={1} fontSize="lg">
            Error Loading Appointments
          </AlertTitle>
          <AlertDescription textAlign="center" fontSize="sm">
            {error}
          </AlertDescription>
          <Button
            mt={6}
            onClick={handleRefresh}
            colorScheme="blue"
            size="md"
            leftIcon={<RefreshCw size={16} />}
          >
            Try Again
          </Button>
        </Alert>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header Section */}
      <Box
        bg="white"
        borderBottomWidth="1px"
        borderBottomColor="gray.200"
        py={6}
        position="sticky"
        top={0}
        zIndex={10}
        boxShadow="sm"
      >
        <Container maxW="1400px" px={6}>
          <Flex justify="space-between" align="center" mb={6}>
            <VStack align="start" spacing={1}>
              <Heading size="lg" color="gray.800" letterSpacing="tight">
                Appointments Management
              </Heading>
              <Text color="gray.500" fontSize="sm">
                Manage and track all patient appointments
              </Text>
            </VStack>
            <Button
              leftIcon={<RefreshCw size={16} />}
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              isLoading={loading}
              borderColor="gray.200"
              _hover={{ bg: "gray.50" }}
            >
              Refresh
            </Button>
          </Flex>

          {/* Stats Grid */}
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
            <StatCard
              label="Total"
              value={stats.total}
              color="blue"
              icon={Calendar}
            />
            <StatCard
              label="Confirmed"
              value={stats.confirmed}
              color="green"
              icon={CheckCircle}
            />
            <StatCard
              label="Completed"
              value={stats.completed}
              color="blue"
              icon={CheckCircle}
            />
            <StatCard
              label="Cancelled"
              value={stats.cancelled}
              color="red"
              icon={XCircle}
            />
          </SimpleGrid>
        </Container>
      </Box>

      <Container maxW="1400px" px={6} py={8}>
        {/* Filters Section */}
        <Card
          bg="white"
          shadow="sm"
          borderWidth="1px"
          borderColor="gray.200"
          mb={6}
          borderRadius="xl"
        >
          <CardBody p={5}>
            <Flex
              direction={{ base: "column", md: "row" }}
              gap={4}
              align="flex-end"
            >
              {/* Search Field */}
              <FormControl flex={2}>
                <FormLabel
                  fontSize="xs"
                  fontWeight="600"
                  color="gray.600"
                  mb={1.5}
                >
                  SEARCH
                </FormLabel>
                <InputGroup size="md">
                  <InputLeftElement pointerEvents="none">
                    <Icon as={Search} color="gray.400" size={18} />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by patient, doctor, specialty..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    bg="white"
                    borderColor="gray.200"
                    _hover={{ borderColor: "gray.300" }}
                    _focus={{ borderColor: "blue.400", boxShadow: "none" }}
                    borderRadius="lg"
                  />
                  {searchTerm && (
                    <InputRightElement>
                      <IconButton
                        aria-label="Clear search"
                        icon={<XCircle size={16} />}
                        size="xs"
                        variant="ghost"
                        onClick={() => setSearchTerm("")}
                        color="gray.400"
                      />
                    </InputRightElement>
                  )}
                </InputGroup>
              </FormControl>

              {/* Status Filter */}
              <FormControl width={{ base: "100%", md: "180px" }}>
                <FormLabel
                  fontSize="xs"
                  fontWeight="600"
                  color="gray.600"
                  mb={1.5}
                >
                  STATUS
                </FormLabel>
                <Select
                  size="md"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  borderColor="gray.200"
                  _hover={{ borderColor: "gray.300" }}
                  borderRadius="lg"
                  icon={<ChevronDown size={16} />}
                >
                  <option value="all">All Status</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </Select>
              </FormControl>

              {/* Date Filter with Popover */}
              <FormControl width={{ base: "100%", md: "200px" }}>
                <FormLabel
                  fontSize="xs"
                  fontWeight="600"
                  color="gray.600"
                  mb={1.5}
                >
                  DATE
                </FormLabel>
                <Popover
                  isOpen={isCalendarOpen}
                  onOpen={onCalendarOpen}
                  onClose={onCalendarClose}
                  placement="bottom-start"
                  flip={false}
                  gutter={8}
                >
                  <PopoverTrigger>
                    <Button
                      width="100%"
                      variant="outline"
                      rightIcon={<CalendarIcon size={16} />}
                      borderColor={selectedDate ? "blue.400" : "gray.200"}
                      bg={selectedDate ? "blue.50" : "white"}
                      color={selectedDate ? "blue.700" : "gray.700"}
                      justifyContent="space-between"
                      fontWeight="normal"
                      height="40px"
                      _hover={{ bg: selectedDate ? "blue.100" : "gray.50" }}
                    >
                      {selectedDate
                        ? selectedDate.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })
                        : "Select Date"}
                    </Button>
                  </PopoverTrigger>
                  <Portal>
                    <PopoverContent
                      width="360px"
                      p={4}
                      borderRadius="xl"
                      boxShadow="xl"
                      bg="white"
                      borderWidth="1px"
                      borderColor="gray.200"
                      zIndex={9999}
                    >
                      <PopoverArrow />
                      <PopoverCloseButton />
                      <PopoverBody p={0}>
                        <CalendarPopover />
                      </PopoverBody>
                      {selectedDate && (
                        <PopoverFooter
                          borderTopWidth="1px"
                          borderTopColor="gray.100"
                          p={3}
                          mt={2}
                        >
                          <Button
                            size="sm"
                            variant="ghost"
                            colorScheme="red"
                            leftIcon={<CalendarX size={14} />}
                            onClick={() => {
                              setSelectedDate(null);
                              onCalendarClose();
                            }}
                            width="100%"
                          >
                            Clear Date Filter
                          </Button>
                        </PopoverFooter>
                      )}
                    </PopoverContent>
                  </Portal>
                </Popover>
              </FormControl>

              {/* Clear Filters Button */}
              {(searchTerm || statusFilter !== "all" || selectedDate) && (
                <Button
                  leftIcon={<Filter size={16} />}
                  variant="ghost"
                  size="md"
                  onClick={clearFilters}
                  colorScheme="blue"
                  mb="2px"
                >
                  Clear All
                </Button>
              )}
            </Flex>
          </CardBody>
        </Card>

        {/* Tabs Section */}
        <Card
          bg="white"
          shadow="sm"
          borderWidth="1px"
          borderColor="gray.200"
          borderRadius="xl"
          overflow="hidden"
        >
          <Tabs
            variant="soft-rounded"
            colorScheme="blue"
            onChange={setTabIndex}
            index={tabIndex}
          >
            <Box
              borderBottomWidth="1px"
              borderBottomColor="gray.100"
              bg="white"
              px={6}
            >
              <TabList
                pt={4}
                pb={0}
                borderBottom="none"
                overflowX="auto"
                className="hide-scrollbar"
              >
                <Tab
                  fontSize="sm"
                  fontWeight="500"
                  px={5}
                  py={2.5}
                  mr={2}
                  borderRadius="full"
                  _selected={{ color: "blue.600", bg: "blue.50" }}
                >
                  ALL ({filterAppointments(appointments).length})
                </Tab>
                <Tab
                  fontSize="sm"
                  fontWeight="500"
                  px={5}
                  py={2.5}
                  mr={2}
                  borderRadius="full"
                  _selected={{ color: "green.600", bg: "green.50" }}
                >
                  CONFIRMED ({confirmedAppointments.length})
                </Tab>
                <Tab
                  fontSize="sm"
                  fontWeight="500"
                  px={5}
                  py={2.5}
                  mr={2}
                  borderRadius="full"
                  _selected={{ color: "blue.600", bg: "blue.50" }}
                >
                  COMPLETED ({completedAppointments.length})
                </Tab>
                <Tab
                  fontSize="sm"
                  fontWeight="500"
                  px={5}
                  py={2.5}
                  borderRadius="full"
                  _selected={{ color: "red.600", bg: "red.50" }}
                >
                  CANCELLED ({cancelledAppointments.length})
                </Tab>
              </TabList>
            </Box>

            <TabPanels>
              {/* All Appointments Tab */}
              <TabPanel p={0}>
                <AppointmentsTable
                  appointments={filterAppointments(appointments)}
                />
              </TabPanel>

              {/* Confirmed Appointments Tab */}
              <TabPanel p={0}>
                <AppointmentsTable appointments={confirmedAppointments} />
              </TabPanel>

              {/* Completed Appointments Tab */}
              <TabPanel p={0}>
                <AppointmentsTable appointments={completedAppointments} />
              </TabPanel>

              {/* Cancelled Appointments Tab */}
              <TabPanel p={0}>
                <AppointmentsTable appointments={cancelledAppointments} />
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Card>

        {/* Appointment Details Modal - Redesigned with consolidated view */}
        <Modal
          isOpen={isModalOpen}
          onClose={onModalClose}
          size="3xl"
          scrollBehavior="inside"
        >
          <ModalOverlay />
          <ModalContent borderRadius="xl">
            <ModalHeader
              borderBottomWidth="1px"
              borderBottomColor="gray.100"
              py={4}
            >
              <Flex justify="space-between" align="center" width="100%">
                <Box>
                  <Heading size="md" color="gray.800" mb={1}>
                    Appointment Details
                  </Heading>
                  <Text fontSize="sm" color="gray.500" fontWeight="normal">
                    Booking No:{" "}
                    <Text as="span" fontWeight="700" color="blue.600">
                      {selectedAppointment?.bookingNumber}
                    </Text>
                  </Text>
                </Box>
                <Badge
                  colorScheme={
                    selectedAppointment
                      ? getStatusColor(selectedAppointment.status)
                      : "gray"
                  }
                  fontSize="sm"
                  px={3}
                  py={1.5}
                  borderRadius="full"
                  textTransform="capitalize"
                  fontWeight="500"
                >
                  {selectedAppointment?.status}
                </Badge>
              </Flex>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py={6}>
              {selectedAppointment && (
                <VStack spacing={5} align="stretch">
                  {/* Main Consolidated Card - Patient, Doctor, and Appointment Details */}
                  <Card
                    variant="outline"
                    borderRadius="lg"
                    overflow="hidden"
                    boxShadow="sm"
                  >
                    {/* Patient & Doctor Header */}
                    <Flex
                      direction={{ base: "column", md: "row" }}
                      bg="gray.50"
                      borderBottomWidth="1px"
                      borderBottomColor="gray.200"
                    >
                      {/* Patient Section */}
                      <Box flex={1} p={4}>
                        <HStack spacing={4}>
                          {selectedAppointment.patientPhoto ? (
                            <Image
                              src={selectedAppointment.patientPhoto}
                              alt={selectedAppointment.patientName}
                              boxSize="60px"
                              borderRadius="full"
                              objectFit="cover"
                              border="2px solid"
                              borderColor="blue.200"
                            />
                          ) : (
                            <Avatar
                              name={selectedAppointment.patientName}
                              size="lg"
                              bg="blue.500"
                              width="60px"
                              height="60px"
                            />
                          )}
                          <Box>
                            <Text
                              fontSize="xs"
                              color="blue.600"
                              fontWeight="600"
                              mb={1}
                            >
                              PATIENT
                            </Text>
                            <Heading size="sm" color="gray.800" mb={1}>
                              {selectedAppointment.patientName}
                            </Heading>
                            <HStack spacing={3} mt={1} flexWrap="wrap">
                              <HStack spacing={1}>
                                <Icon as={Mail} size={14} color="gray.500" />
                                <Text fontSize="sm" color="gray.700">
                                  {selectedAppointment.patientEmail}
                                </Text>
                              </HStack>
                              <HStack spacing={1}>
                                <Icon as={Phone} size={14} color="gray.500" />
                                <Text fontSize="sm" color="gray.700">
                                  {selectedAppointment.patientPhone}
                                </Text>
                              </HStack>
                            </HStack>
                          </Box>
                        </HStack>
                      </Box>

                      {/* Doctor Section */}
                      <Box
                        flex={1}
                        p={4}
                        borderLeft={{ md: "1px solid" }}
                        borderLeftColor={{ md: "gray.200" }}
                      >
                        <HStack spacing={4}>
                          {selectedAppointment.doctorPhoto ? (
                            <Image
                              src={selectedAppointment.doctorPhoto}
                              alt={selectedAppointment.doctorName}
                              boxSize="60px"
                              borderRadius="full"
                              objectFit="cover"
                              border="2px solid"
                              borderColor="green.200"
                            />
                          ) : (
                            <Avatar
                              name={selectedAppointment.doctorName}
                              size="lg"
                              bg="green.500"
                              width="60px"
                              height="60px"
                            />
                          )}
                          <Box>
                            <Text
                              fontSize="xs"
                              color="green.600"
                              fontWeight="600"
                              mb={1}
                            >
                              DOCTOR
                            </Text>
                            <Heading size="sm" color="gray.800" mb={1}>
                              {selectedAppointment.doctorName}
                            </Heading>
                            <Text fontSize="sm" color="gray.600">
                              {selectedAppointment.doctorDepartment} |{" "}
                              {selectedAppointment.doctorSpecialty}
                            </Text>
                          </Box>
                        </HStack>
                      </Box>
                    </Flex>

                    {/* Appointment Details Section */}
                    <Box p={4}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        {/* Date & Time */}
                        <HStack spacing={3}>
                          <Box
                            p={2}
                            bg="blue.50"
                            borderRadius="lg"
                            color="blue.500"
                          >
                            <Icon as={Calendar} size={20} />
                          </Box>
                          <Box>
                            <Text
                              fontSize="xs"
                              color="gray.500"
                              fontWeight="600"
                            >
                              DATE & TIME
                            </Text>
                            <Text
                              fontSize="md"
                              fontWeight="600"
                              color="gray.800"
                            >
                              {selectedAppointment.date}
                            </Text>
                            <HStack mt={1}>
                              <Icon as={Clock} size={14} color="gray.500" />
                              <Text fontSize="sm" color="gray.700">
                                {selectedAppointment.time}
                              </Text>
                            </HStack>
                            <Text fontSize="xs" color="gray.500">
                              {selectedAppointment.day}
                            </Text>
                          </Box>
                        </HStack>

                        {/* Type & Slot */}
                        <HStack spacing={3}>
                          <Box
                            p={2}
                            bg="purple.50"
                            borderRadius="lg"
                            color="purple.500"
                          >
                            <Icon as={TagIcon} size={20} />
                          </Box>
                          <Box>
                            <Text
                              fontSize="xs"
                              color="gray.500"
                              fontWeight="600"
                            >
                              TYPE & SLOT
                            </Text>
                            <Tag
                              size="md"
                              colorScheme="blue"
                              variant="subtle"
                              borderRadius="full"
                              px={3}
                              py={1}
                              mt={1}
                            >
                              <TagLabel>{selectedAppointment.type}</TagLabel>
                            </Tag>
                            <HStack mt={2}>
                              <Icon as={Hash} size={14} color="gray.500" />
                              <Text fontSize="sm" color="gray.700">
                                Slot: {selectedAppointment.slotId || "N/A"}
                              </Text>
                            </HStack>
                          </Box>
                        </HStack>
                      </SimpleGrid>
                    </Box>
                  </Card>

                  {/* Notes Section (if exists) */}
                  {selectedAppointment.notes &&
                    selectedAppointment.notes !== "Unknown Date" && (
                      <Card variant="outline" borderRadius="lg" boxShadow="sm">
                        <CardBody p={4}>
                          <HStack spacing={3} align="flex-start">
                            <Box
                              p={2}
                              bg="gray.100"
                              borderRadius="lg"
                              color="gray.600"
                            >
                              <Icon as={FileText} size={18} />
                            </Box>
                            <Box flex={1}>
                              <Text
                                fontSize="xs"
                                color="gray.500"
                                fontWeight="600"
                                mb={2}
                              >
                                NOTES
                              </Text>
                              <Box
                                p={3}
                                bg="gray.50"
                                borderRadius="lg"
                                borderLeft="4px solid"
                                borderLeftColor="blue.400"
                              >
                                <Text
                                  fontSize="sm"
                                  color="gray.700"
                                  whiteSpace="pre-wrap"
                                >
                                  {selectedAppointment.notes}
                                </Text>
                              </Box>
                            </Box>
                          </HStack>
                        </CardBody>
                      </Card>
                    )}

                  {/* Timestamps */}
                  <Flex justify="space-between" px={2} py={1}>
                    <HStack spacing={1}>
                      <Text fontSize="xs" color="gray.400">
                        Created:
                      </Text>
                      <Text fontSize="xs" color="gray.500" fontWeight="500">
                        {new Date(
                          selectedAppointment.createdAt,
                        ).toLocaleString()}
                      </Text>
                    </HStack>
                    <HStack spacing={1}>
                      <Text fontSize="xs" color="gray.400">
                        Updated:
                      </Text>
                      <Text fontSize="xs" color="gray.500" fontWeight="500">
                        {new Date(
                          selectedAppointment.updatedAt,
                        ).toLocaleString()}
                      </Text>
                    </HStack>
                  </Flex>
                </VStack>
              )}
            </ModalBody>
            <ModalFooter borderTopWidth="1px" borderTopColor="gray.100" py={4}>
              <Button variant="outline" onClick={onModalClose} size="md" px={6}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

// Enhanced Stat Card Component
const StatCard = ({ label, value, color, icon }) => (
  <Card
    bg="white"
    borderWidth="1px"
    borderColor="gray.200"
    shadow="sm"
    borderRadius="xl"
    transition="all 0.2s"
    _hover={{
      shadow: "md",
      borderColor: `${color}.200`,
      transform: "translateY(-2px)",
    }}
    position="relative"
    overflow="hidden"
  >
    <Box
      position="absolute"
      top={0}
      left={0}
      right={0}
      height="3px"
      bg={`${color}.400`}
    />
    <CardBody p={4}>
      <Flex justify="space-between" align="center">
        <Box>
          <Text
            fontSize="xs"
            color="gray.500"
            fontWeight="500"
            mb={1}
            letterSpacing="wide"
          >
            {label}
          </Text>
          <Heading size="lg" color="gray.800" fontWeight="600">
            {value}
          </Heading>
        </Box>
        <Box
          p={2.5}
          bg={`${color}.50`}
          borderRadius="xl"
          color={`${color}.500`}
          boxShadow="inner"
        >
          <Icon as={icon} size={20} />
        </Box>
      </Flex>
    </CardBody>
  </Card>
);

export default AppointmentsPage;
