import { useState, useEffect } from "react";
import {
  Box,
  Container,
  Heading,
  Text,
  Grid,
  Flex,
  Badge,
  useColorModeValue,
  Card,
  CardBody,
  VStack,
  HStack,
  Divider,
  Alert,
  AlertIcon,
  Spinner,
  Center,
  Button,
} from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext"; // Adjust path as needed
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL;

const ProfessionalShiftCalendar = () => {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [error, setError] = useState(null);

  const { employeeId, isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (isAuthenticated && employeeId) {
      fetchShifts();
    }
  }, [isAuthenticated, employeeId]);

  const fetchShifts = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!employeeId) {
        setError("Employee ID not found. Please log in again.");
        return;
      }
      let response;

      if (user?.role.toLowerCase() === "doctor") {
        // console.log("hi");

        response = await axios.get(`${API_URL}/doctor-shifts/${employeeId}`);
      } else {
        // console.log("hello");
        response = await axios.get(
          `${API_URL}/shifts/details/employee/${employeeId}`,
        );
      }
      // console.log(response.data);

      setShifts(response.data.shift_details || []);
    } catch (error) {
      console.error("Error fetching shifts:", error.response);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Date utility functions
  const formatDate = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  const isSameDay = (date1, date2) => {
    return formatDate(date1) === formatDate(date2);
  };

  const isToday = (date) => {
    return isSameDay(date, new Date());
  };

  const formatDisplayDate = (date) => {
    const d = new Date(date);
    return d.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatMonthYear = (date) => {
    const d = new Date(date);
    return d.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  };

  // Get shifts for a specific date
  const getShiftsForDate = (date) => {
    return shifts.filter((shift) => isSameDay(shift.date, date));
  };

  // Format time from "09:00:00" to "9:00 AM"
  const formatTime = (timeString) => {
    if (!timeString) return "N/A";
    const [hours, minutes] = timeString.split(":");
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const formattedHour = hour % 12 || 12;
    return `${formattedHour}:${minutes} ${ampm}`;
  };

  // Get status color
  const getStatusColor = (status) => {
    switch (status) {
      case "Scheduled":
        return "blue";
      case "Completed":
        return "green";
      case "Cancelled":
        return "red";
      case "In Progress":
        return "orange";
      default:
        return "gray";
    }
  };

  // Generate calendar days for current month
  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();

    const days = [];

    // Add empty cells for days before the first day of month
    for (let i = 0; i < firstDay.getDay(); i++) {
      days.push(null);
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }

    return days;
  };

  const calendarDays = generateCalendarDays();
  const selectedDateShifts = getShiftsForDate(selectedDate);

  const bgColor = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.600");
  const todayBg = useColorModeValue("blue.50", "blue.900");
  const selectedBg = useColorModeValue("blue.100", "blue.800");

  // Navigation functions
  const goToPreviousMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1),
    );
  };

  const goToNextMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1),
    );
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentMonth(today);
    setSelectedDate(today);
  };

  if (!isAuthenticated) {
    return (
      <Center minH="400px">
        <Alert status="warning" maxW="md">
          <AlertIcon />
          Please log in to view your shifts
        </Alert>
      </Center>
    );
  }

  if (loading) {
    return (
      <Center minH="400px">
        <VStack>
          <Spinner size="xl" color="blue.500" />
          <Text>Loading your shifts...</Text>
          <Text fontSize="sm" color="gray.500">
            Employee ID: {employeeId}
          </Text>
        </VStack>
      </Center>
    );
  }

  if (error) {
    return (
      <Center minH="400px">
        <VStack>
          <Alert status="error" maxW="md">
            <AlertIcon />
            {error}
          </Alert>
          <Button onClick={fetchShifts} colorScheme="blue">
            Retry
          </Button>
        </VStack>
      </Center>
    );
  }

  return (
    <Container maxW="7xl" py={8}>
      <VStack spacing={8} align="stretch">
        {/* Header */}
        <Box>
          <Heading size="lg" mb={2}>
            My Shift Schedule
            {user?.name && (
              <Text as="span" color="blue.600">
                {" "}
                for {user.name}
              </Text>
            )}
          </Heading>
          <Text color="gray.600">Employee ID: {employeeId}</Text>
          <Text color="gray.600">View and manage your scheduled shifts</Text>
        </Box>

        {/* Main Calendar Grid */}
        <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={6}>
          {/* Calendar */}
          <Card shadow="lg">
            <CardBody>
              <VStack spacing={4}>
                {/* Month Navigation */}
                <Flex justify="space-between" align="center" w="100%">
                  <Heading size="md">{formatMonthYear(currentMonth)}</Heading>
                  <HStack>
                    <Button
                      size="sm"
                      onClick={goToPreviousMonth}
                      variant="outline"
                    >
                      Previous
                    </Button>
                    <Button size="sm" onClick={goToToday} colorScheme="blue">
                      Today
                    </Button>
                    <Button size="sm" onClick={goToNextMonth} variant="outline">
                      Next
                    </Button>
                  </HStack>
                </Flex>

                {/* Week Days Header */}
                <Grid templateColumns="repeat(7, 1fr)" gap={1} w="100%">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                    (day) => (
                      <Center
                        key={day}
                        py={2}
                        fontWeight="bold"
                        color="gray.500"
                        fontSize="sm"
                      >
                        {day}
                      </Center>
                    ),
                  )}
                </Grid>

                {/* Calendar Days */}
                <Grid templateColumns="repeat(7, 1fr)" gap={1} w="100%">
                  {calendarDays.map((date, index) => {
                    if (!date) {
                      return <Box key={`empty-${index}`} h="80px" />;
                    }

                    const dayShifts = getShiftsForDate(date);
                    const isSelected = isSameDay(date, selectedDate);
                    const isCurrentDay = isToday(date);

                    return (
                      <Box
                        key={date.toISOString()}
                        h="80px"
                        p={2}
                        border="1px solid"
                        borderColor={borderColor}
                        borderRadius="md"
                        cursor="pointer"
                        bg={
                          isCurrentDay
                            ? todayBg
                            : isSelected
                              ? selectedBg
                              : bgColor
                        }
                        onClick={() => setSelectedDate(date)}
                        _hover={{
                          bg: useColorModeValue("gray.50", "gray.700"),
                        }}
                        position="relative"
                      >
                        <Text
                          fontSize="sm"
                          fontWeight={isCurrentDay ? "bold" : "normal"}
                          color={isCurrentDay ? "blue.600" : "inherit"}
                        >
                          {date.getDate()}
                        </Text>

                        {/* Shift indicators */}
                        {dayShifts.length > 0 && (
                          <VStack spacing={0.5} mt={1} align="start">
                            {dayShifts.slice(0, 2).map((shift, idx) => (
                              <Badge
                                key={shift.detail_id || idx}
                                size="sm"
                                colorScheme={getStatusColor(shift.status)}
                                variant="subtle"
                                fontSize="2xs"
                                px={1}
                              >
                                {formatTime(shift.shift_start)}
                              </Badge>
                            ))}
                            {dayShifts.length > 2 && (
                              <Text fontSize="2xs" color="gray.500">
                                +{dayShifts.length - 2} more
                              </Text>
                            )}
                          </VStack>
                        )}
                      </Box>
                    );
                  })}
                </Grid>
              </VStack>
            </CardBody>
          </Card>

          {/* Shift Details Panel */}
          <Card shadow="lg" height="fit-content">
            <CardBody>
              <VStack spacing={4} align="stretch">
                <Heading size="md">
                  Shifts for {formatDisplayDate(selectedDate)}
                </Heading>

                <Divider />

                {selectedDateShifts.length === 0 ? (
                  <Alert status="info" borderRadius="md">
                    <AlertIcon />
                    No shifts scheduled for this day
                  </Alert>
                ) : (
                  <VStack spacing={3} align="stretch">
                    {selectedDateShifts.map((shift) => (
                      <Box
                        key={shift.detail_id}
                        p={3}
                        border="1px solid"
                        borderColor={borderColor}
                        borderRadius="md"
                        bg={useColorModeValue("gray.50", "gray.700")}
                      >
                        <VStack align="start" spacing={2}>
                          <HStack justify="space-between" w="100%">
                            <Badge colorScheme={getStatusColor(shift.status)}>
                              {shift.status}
                            </Badge>
                            {shift.detail_id && (
                              <Text fontSize="sm" color="gray.500">
                                Shift #{shift.detail_id}
                              </Text>
                            )}
                          </HStack>

                          <HStack spacing={4} align="center">
                            <VStack align="start" spacing={0}>
                              <Text
                                fontSize="xs"
                                color="gray.500"
                                fontWeight="medium"
                              >
                                Start Time
                              </Text>
                              <Text fontWeight="semibold" color="gray.700">
                                {formatTime(shift.shift_start)}
                              </Text>
                            </VStack>
                            <Text color="gray.400" fontSize="lg">
                              →
                            </Text>
                            <VStack align="start" spacing={0}>
                              <Text
                                fontSize="xs"
                                color="gray.500"
                                fontWeight="medium"
                              >
                                End Time
                              </Text>
                              <Text fontWeight="semibold" color="gray.700">
                                {formatTime(shift.shift_end)}
                              </Text>
                            </VStack>
                          </HStack>

                          {shift.is_holiday && (
                            <Badge
                              colorScheme="orange"
                              variant="solid"
                              size="sm"
                            >
                              Holiday Shift
                            </Badge>
                          )}

                          {shift.override_notes && (
                            <Box>
                              <Text
                                fontSize="xs"
                                color="gray.500"
                                fontWeight="medium"
                              >
                                Notes
                              </Text>
                              <Text fontSize="sm" color="gray.700">
                                {shift.override_notes}
                              </Text>
                            </Box>
                          )}
                        </VStack>
                      </Box>
                    ))}
                  </VStack>
                )}

                {/* Summary */}
                <Box pt={4} borderTop="1px solid" borderColor={borderColor}>
                  <Text fontSize="sm" color="gray.600" mb={1}>
                    Total shifts this month:{" "}
                    {
                      shifts.filter((shift) => {
                        const shiftDate = new Date(shift.date);
                        return (
                          shiftDate.getMonth() === currentMonth.getMonth() &&
                          shiftDate.getFullYear() === currentMonth.getFullYear()
                        );
                      }).length
                    }
                  </Text>
                  <Text fontSize="sm" color="gray.600">
                    Shifts today: {getShiftsForDate(new Date()).length}
                  </Text>
                </Box>
              </VStack>
            </CardBody>
          </Card>
        </Grid>
      </VStack>
    </Container>
  );
};

export default ProfessionalShiftCalendar;
