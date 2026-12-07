import React, { useEffect, useState } from "react";
import {
  Box,
  VStack,
  Spinner,
  Heading,
  Text,
  Flex,
  Card,
  CardHeader,
  CardBody,
  Collapse,
  Button,
  Badge,
  SimpleGrid,
  Wrap,
  Skeleton,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Input,
  useToast,
  HStack,
  Icon,
  Alert,
  AlertIcon,
  Tooltip,
} from "@chakra-ui/react";
import Select from "react-select";
import {
  employeeAPI,
  shiftsAPI,
  masterDataAPI,
  workLocationAPI,
} from "../../../utils/api";
import ShiftForm from "./ShiftForm";
import {
  FaCalendarAlt,
  FaMapMarkerAlt,
  FaClock,
  FaSync,
  FaCalendarDay,
  FaClipboardList,
  FaEdit,
  FaEye,
  FaEyeSlash,
  FaTrash,
  FaChevronLeft,
  FaChevronRight,
  FaSearch,
} from "react-icons/fa";
import EditScheduleModal from "../../../components/schduleDetailsEditModal/EditScheduleModal";
import { isPastDate, isTodayOrFuture } from "../../../utils/helpers/date";
import SpinnerComponent from "../../../components/ui/Spinner/Spinner";
import { useAuth } from "../../../context/AuthContext";

// Format date as dd-mm-yyyy
const formatDate = (dateStr) => {
  if (!dateStr) return "NA";
  const date = new Date(dateStr);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
};

/* Reusable Table Component */
const ShiftDetailsTable = ({ details, onEdit }) => {
  // console.log(details);
  const [page, setPage] = useState(1);
  const [rowsPerPage] = useState(10);
  const [search, setSearch] = useState("");

  const filtered = details.filter(
    (d) =>
      d.date.toLowerCase().includes(search.toLowerCase()) ||
      d.start_time?.toLowerCase().includes(search.toLowerCase()) ||
      d.end_time?.toLowerCase().includes(search.toLowerCase()) ||
      d.work_location_id?.toString().includes(search.toLowerCase()),
  );

  const startIndex = (page - 1) * rowsPerPage;
  const paginated = filtered.slice(startIndex, startIndex + rowsPerPage);
  const totalPages = Math.ceil(filtered.length / rowsPerPage);

  const isWeekend = (dateStr) => {
    const date = new Date(dateStr);
    const day = date.getDay();
    return day === 0 || day === 6;
  };

  const getDayName = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { weekday: "short" });
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
  };

  const handleSearchClear = () => {
    setSearch("");
    setPage(1);
  };

  return (
    <Box>
      {/* Enhanced Search & Pagination Controls */}
      <Flex
        justify="space-between"
        align="center"
        mb={4}
        flexWrap="wrap"
        gap={3}
      >
        <Flex align="center" gap={2} flex="1" minW="300px">
          <Input
            placeholder="Search by date, time, or location..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            maxW="350px"
            size="sm"
            bg="white"
            borderColor="gray.300"
            borderRadius="lg"
            focusBorderColor="teal.500"
          />
          {search && (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleSearchClear}
              color="gray.500"
              _hover={{ color: "red.500" }}
            >
              Clear
            </Button>
          )}
        </Flex>

        <Flex align="center" gap={4}>
          <Text fontSize="sm" color="gray.600" fontWeight="medium">
            {filtered.length} shift{filtered.length !== 1 ? "s" : ""} found
          </Text>

          <HStack spacing={2}>
            <Button
              size="sm"
              onClick={() => handlePageChange(page - 1)}
              isDisabled={page === 1}
              colorScheme="teal"
              variant="outline"
              leftIcon={<FaChevronLeft />}
            >
              Prev
            </Button>

            <HStack spacing={1}>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (page <= 3) {
                  pageNum = i + 1;
                } else if (page >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = page - 2 + i;
                }

                return (
                  <Button
                    key={pageNum}
                    size="sm"
                    onClick={() => handlePageChange(pageNum)}
                    colorScheme={page === pageNum ? "teal" : "gray"}
                    variant={page === pageNum ? "solid" : "outline"}
                    minW="40px"
                  >
                    {pageNum}
                  </Button>
                );
              })}
            </HStack>

            <Button
              size="sm"
              onClick={() => handlePageChange(page + 1)}
              isDisabled={page === totalPages}
              colorScheme="teal"
              variant="outline"
              rightIcon={<FaChevronRight />}
            >
              Next
            </Button>
          </HStack>
        </Flex>
      </Flex>

      {/* Enhanced Table */}
      <Box
        maxH="400px"
        overflowY="auto"
        borderRadius="xl"
        border="1px solid"
        borderColor="gray.200"
        boxShadow="sm"
        bg="white"
      >
        <Table variant="simple" size="md">
          <Thead
            bg="linear-gradient(135deg, teal.500 0%, teal.600 100%)"
            position="sticky"
            top={0}
            zIndex={1}
          >
            <Tr>
              <Th color="black" fontSize="sm" fontWeight="bold" py={3}>
                Date & Day
              </Th>
              <Th color="black" fontSize="sm" fontWeight="bold" py={3}>
                Shift Timing
              </Th>
              <Th color="black" fontSize="sm" fontWeight="bold" py={3}>
                Work Location
              </Th>
              <Th
                color="black"
                fontSize="sm"
                fontWeight="bold"
                py={3}
                textAlign="center"
              >
                Actions
              </Th>
            </Tr>
          </Thead>
          <Tbody>
            {paginated.length === 0 ? (
              <Tr>
                <Td colSpan={4} textAlign="center" py={8} color="gray.500">
                  <VStack spacing={2}>
                    <Icon as={FaSearch} boxSize={6} color="gray.300" />
                    <Text>No shifts found matching your search</Text>
                  </VStack>
                </Td>
              </Tr>
            ) : (
              paginated.map((d) => (
                <Tr
                  key={d.detail_id}
                  _hover={{
                    bg: "teal.50",
                    // transform: "translateX(4px)",
                    // transition: "all 0.2s ease",
                  }}
                  bg={isWeekend(d.date) ? "orange.50" : "transparent"}
                  borderLeft={
                    isWeekend(d.date) ? "4px solid" : "4px solid transparent"
                  }
                  borderLeftColor={
                    isWeekend(d.date) ? "orange.300" : "transparent"
                  }
                >
                  {/* Date Column */}
                  <Td>
                    <VStack align="start" spacing={1}>
                      <Text fontWeight="semibold" color="gray.800">
                        {formatDate(d.date)}
                      </Text>
                      <HStack spacing={1}>
                        <Badge
                          colorScheme={isWeekend(d.date) ? "orange" : "blue"}
                          variant="subtle"
                          size="sm"
                        >
                          {getDayName(d.date)}
                        </Badge>
                        {isWeekend(d.date) && (
                          <Badge colorScheme="orange" variant="solid" size="xs">
                            Weekend
                          </Badge>
                        )}
                      </HStack>
                    </VStack>
                  </Td>

                  {/* Timing Column */}
                  <Td>
                    <VStack align="start" spacing={1}>
                      <HStack spacing={2}>
                        <Icon as={FaClock} color="teal.500" boxSize={3} />
                        <Text fontWeight="medium" color="gray.700">
                          {d.start_time || "N/A"}
                        </Text>
                      </HStack>
                      <HStack spacing={2}>
                        <Icon as={FaClock} color="red.500" boxSize={3} />
                        <Text fontWeight="medium" color="gray.700">
                          {d.end_time || "N/A"}
                        </Text>
                      </HStack>
                      {d.start_time && d.end_time && (
                        <Badge
                          colorScheme="gray"
                          variant="subtle"
                          fontSize="xs"
                        >
                          {calculateDuration(d.start_time, d.end_time)}
                        </Badge>
                      )}
                    </VStack>
                  </Td>

                  {/* Work Location Column */}
                  <Td>
                    <HStack spacing={2} align="start">
                      <Icon
                        as={FaMapMarkerAlt}
                        color="blue.500"
                        boxSize={4}
                        mt={1}
                      />
                      <Box>
                        {d.full_location_text ? (
                          <Text
                            maxW="200px"
                            fontSize="sm"
                            color="gray.800"
                            fontWeight="medium"
                            noOfLines={3}
                            lineHeight="tight"
                          >
                            {d.full_location_text}
                          </Text>
                        ) : d.work_location_name ? (
                          <Text
                            fontSize="sm"
                            color="gray.800"
                            fontWeight="medium"
                          >
                            {d.work_location_name}
                          </Text>
                        ) : (
                          <Text
                            fontSize="sm"
                            color="gray.500"
                            fontStyle="italic"
                          >
                            Not assigned
                          </Text>
                        )}
                      </Box>
                    </HStack>
                  </Td>

                  {/* Actions Column */}
                  <Td textAlign="center">
                    <Tooltip
                      label="Past Shifts Schedule Not Editable!"
                      aria-label="A tooltip"
                      isDisabled={isTodayOrFuture(d.date)}
                      hasArrow={true}
                      openDelay={100}
                    >
                      <Button
                        size="sm"
                        colorScheme="blue"
                        variant="outline"
                        leftIcon={<FaEdit />}
                        onClick={() => onEdit && onEdit(d)}
                        _hover={{
                          bg: "blue.50",
                          transform: "scale(1.05)",
                        }}
                        transition="all 0.2s"
                        isDisabled={isPastDate(d.date)}
                      >
                        Edit
                      </Button>
                    </Tooltip>
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </Box>

      {/* Enhanced Pagination Info */}
      <Flex
        justify="space-between"
        align="center"
        mt={4}
        fontSize="sm"
        color="gray.600"
      >
        <Text>
          Showing {startIndex + 1}-
          {Math.min(startIndex + rowsPerPage, filtered.length)} of{" "}
          {filtered.length} shifts
        </Text>

        <HStack spacing={2}>
          <Text>Rows per page:</Text>
          <Badge colorScheme="teal" variant="subtle">
            {rowsPerPage}
          </Badge>
        </HStack>

        <Text fontWeight="medium">
          Page {page} of {totalPages || 1}
        </Text>
      </Flex>
    </Box>
  );
};

// Helper function to calculate duration (you can enhance this)
const calculateDuration = (startTime, endTime) => {
  if (!startTime || !endTime) return "N/A";

  try {
    const start = new Date(`2000-01-01 ${startTime}`);
    const end = new Date(`2000-01-01 ${endTime}`);
    const diff = (end - start) / (1000 * 60 * 60); // hours

    if (diff < 0) {
      return "24h+"; // Handle overnight shifts
    }

    return `${diff.toFixed(1)}h`;
  } catch {
    return "N/A";
  }
};

const ViewShiftPage = () => {
    const {user} = useAuth();
    const hospital_id = user?.hospital_id;
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [scheduleList, setScheduleList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [expandedScheduleId, setExpandedScheduleId] = useState(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);

  //states for updating worklocation
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedScheduleDetail, setSelectedScheduleDetail] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const toast = useToast();

  // Fetch roles
  useEffect(() => {
    const fetchRoles = async () => {
      setLoading(true);
      try {
        const res = await masterDataAPI.getAllRoles(hospital_id);
        const rolesOtherThanDoctor = (res.data.roles || []).filter(
          (role) => role.role.toLowerCase() !== "doctor",
        );
        const formattedRoles = rolesOtherThanDoctor.map((role) => ({
          value: role.rid,
          label: role.role,
        }));
        setRoles(formattedRoles);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchRoles();
  }, []);

  // Fetch employees
  useEffect(() => {
    const fetchEmployees = async () => {
      if (!selectedRole) return;
      try {
        const res = await employeeAPI.getEmployeeByRole(selectedRole.label, hospital_id);
        const formatted = (res.data.employee || []).map((emp) => ({
          value: emp.employee_id,
          label: `${emp.first_name || "NA"} ${emp.last_name || ""}`,
        }));
        setEmployees(formatted);
      } catch (err) {
        console.error(err);
      }
    };
    fetchEmployees();
    setSelectedEmployee(null);
    setScheduleList([]);
    setEditingSchedule(null);
  }, [selectedRole]);

  // Fetch schedule
  useEffect(() => {
    const fetchSchedule = async () => {
      if (!selectedEmployee || !selectedRole) return;
      setLoading(true);
      try {
        const res = await shiftsAPI.getScheduleby_id_role(
          selectedEmployee.value,
          selectedRole.label,
          hospital_id
        );
        setScheduleList(res.data.schedules || []);
        // console.log(res.data.schedules);
      } catch (err) {
        console.error(err);
        setScheduleList([]);
      } finally {
        setLoading(false);
      }
    };
    fetchSchedule();
    setEditingSchedule(null);
  }, [selectedEmployee, selectedRole]);

  const handleEdit = (schedule) => {
    const isShiftCompleted =
      new Date(schedule.end_date) < new Date(new Date().setHours(0, 0, 0, 0));
    if (isShiftCompleted) {
      toast({
        title: "Error.",
        description: "Cannot Edit completed shifts.",
        status: "error",
        duration: 9000,
        isClosable: true,
      });
      return;
    }
    setEditingSchedule(schedule);

    setExpandedScheduleId(null);

    setTimeout(() => {
    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: "smooth",
  });
}, 100);
  };

  //delete
  const handleDelete = async (id) => {
    setLoading(true);
    try {
      if (window.confirm("Are you sure you want to delete this schedule?")) {
        const response = await shiftsAPI.deleteSchedule(id);

        toast({
          title: "Schedule Deleted",
          description: `${response.data.message}`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });

        setScheduleList((prev) =>
          prev.filter((schedule) => schedule.schedule_id !== id),
        );
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = async (scheduleId) => {
    const idNum = Number(scheduleId);
    if (isNaN(idNum)) return;

    const newExpandedId = expandedScheduleId === idNum ? null : idNum;
    setExpandedScheduleId(newExpandedId);

    if (newExpandedId) {
      setFetchingDetails(true);
      try {
        const res = await shiftsAPI.getAllShiftDetailsById(idNum);
        // console.log(res.data.shift_details_all);

        const details = (res.data.shift_details_all || []).map((d) => ({
          detail_id: d.detail_id,
          schedule_id: d.schedule_id,
          employee_id: d.employee_id,
          shift_type_id: d.shift_type_id,
          date: new Date(d.date).toLocaleString("en-US", {
            year: "numeric",
            month: "numeric",
            day: "numeric",
          }),
          start_time: d.shift_start || "NA",
          end_time: d.shift_end || "NA",
          notes: d.override_notes || "NA",
          work_location_id: d.location_id,
          full_location_text: d.full_location_text,
        }));

        setScheduleList((prev) =>
          prev.map((s) => (s.schedule_id === idNum ? { ...s, details } : s)),
        );
      } catch (err) {
        console.error("Failed to fetch schedule details", err);
      } finally {
        setFetchingDetails(false);
      }
    }
  };

  //on shedule edit click
  const handleEditClick = (scheduleDetail) => {
    // console.log(scheduleDetail);
    setSelectedScheduleDetail(scheduleDetail);
    setIsEditModalOpen(true);
  };

  //function to save edited schedule_detail
  const handleSaveScheduleDetail = async (detailId, updatedData) => {
    setIsSaving(true);
    try {
      // console.log("Updating schedule detail:", detailId, updatedData);

      let workLocationId = updatedData.work_location_id;

      // Case 1: Existing location
      if (updatedData.existingLocation) {
        workLocationId = updatedData.existingLocation.location_id;
      }

      // 🟩 Case 2: New location
      else if (updatedData.newLocation) {
        const { newLocation } = updatedData;

        // Check if this location already exists in work_locations
        const checkRes = await workLocationAPI.checkWorkLocationExists(
          newLocation.location_type,
          newLocation.ward?.ward_code,
          newLocation.room?.room_code,
        );

        if (checkRes.data.exists) {
          // Existing location found
          workLocationId = checkRes.data.location_id;
        } else {
          // Insert new location
          const insertRes = await workLocationAPI.insertWorkLocation({
            location_type: newLocation.location_type,
            ward_code: newLocation.ward?.ward_code || null,
            room_code: newLocation.room?.room_code || null,
            location_text: newLocation.selectedLocationText,
          });
          // console.log(insertRes.data);

          workLocationId = insertRes.data.location_id;
        }
      }

      // 🟩 Now update schedule detail with final work_location_id
      const payload = {
        start_time: updatedData.start_time,
        end_time: updatedData.end_time,
        notes: updatedData.notes,
        work_location_id: workLocationId,
        date: selectedScheduleDetail.date,
      };

      // console.log("payload data:",payload);

      // eslint-disable-next-line no-unused-vars
      const response = await shiftsAPI.updateScheduleDetails(detailId, payload);
      // console.log(response.data);

      toast({
        title: "Success",
        description: `${response.data.message}`,
        status: "success",
        duration: 9000,
        isClosable: true,
      });

      setIsEditModalOpen(false);
      //close collapsable table body to refetch updated data
      setExpandedScheduleId(null);
    } catch (error) {
      console.error("Error updating schedule:", error);
      toast({
        title: "Error",
        description: `${error.response.data.message}`,
        status: "error",
        duration: 9000,
        isClosable: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return <SpinnerComponent />;
  }

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      <VStack spacing={6} align="stretch" maxW="1200px" mx="auto">
        <Heading size="xl" color="teal.600">
          Employee Shift Management
        </Heading>

        {/* Role & Employee Select */}
        <SimpleGrid columns={{ base: 1, md: 2 }} gap={6}>
          <Box>
            <Text fontWeight="bold" mb={2}>
              Select Role
            </Text>
            <Select
              options={roles}
              value={selectedRole}
              onChange={(v) => {
                setSelectedRole(v);
                setSelectedEmployee(null);
              }}
              placeholder="Search & select a role..."
              isClearable
              menuPortalTarget={document.body}
              styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
            />
          </Box>

          {selectedRole && (
            <Box>
              <Text fontWeight="bold" mb={2}>
                Select Employee
              </Text>
              <Select
                options={employees}
                value={selectedEmployee}
                onChange={(v) => {
                  setSelectedEmployee(v);
                  setExpandedScheduleId(null);
                }}
                placeholder="Search & select an employee..."
                isClearable
                menuPortalTarget={document.body}
                styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
              />
            </Box>
          )}
        </SimpleGrid>

        {/* Schedule List */}
        {selectedEmployee && (
          <VStack spacing={4} align="stretch">
            {loading ? (
              <Box textAlign="center" py={8}>
                <Spinner size="lg" color="teal.500" thickness="3px" />
                <Text mt={3} color="gray.600">
                  Loading schedules...
                </Text>
              </Box>
            ) : scheduleList.length === 0 ? (
              <Box textAlign="center" py={12} bg="gray.50" borderRadius="xl">
                <Icon as={FaCalendarAlt} boxSize={12} color="gray.300" mb={4} />
                <Text fontSize="lg" color="gray.500" fontWeight="medium">
                  No schedules found
                </Text>
                <Text fontSize="sm" color="gray.400" mt={2}>
                  Create a new schedule to get started
                </Text>
              </Box>
            ) : (
              scheduleList.map((s) => (
                <Card
                  key={s.schedule_id}
                  shadow="lg"
                  borderRadius="xl"
                  overflow="hidden"
                  border="1px solid"
                  borderColor="gray.100"
                  _hover={{
                    shadow: "2xl",
                    transform: "translateY(-2px)",
                    transition: "all 0.3s ease",
                    borderColor: "teal.200",
                  }}
                  transition="all 0.3s ease"
                >
                  {/* Header */}
                  <CardHeader
                    bg="linear-gradient(135deg, teal.50 0%, blue.50 100%)"
                    py={4}
                    px={6}
                    cursor="pointer"
                    onClick={() => toggleExpand(s.schedule_id)}
                    position="relative"
                    _before={{
                      content: '""',
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: "4px",
                      bg: s.is_rotational ? "orange.400" : "teal.400",
                    }}
                  >
                    <Flex
                      justify="space-between"
                      align="start"
                      flexWrap="wrap"
                      gap={4}
                    >
                      {/* Left Section - Basic Info */}
                      <Box flex="1" minW="300px">
                        <Flex align="center" gap={3} mb={3}>
                          <Badge
                            colorScheme="teal"
                            variant="solid"
                            fontSize="sm"
                            px={3}
                            py={1}
                            borderRadius="full"
                          >
                            ID: {s.schedule_id}
                          </Badge>

                          {s.default_work_location_id && (
                            <Badge
                              colorScheme="blue"
                              variant="subtle"
                              fontSize="sm"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              <HStack spacing={1}>
                                <Icon as={FaMapMarkerAlt} boxSize={3} />
                                <Text>
                                  Location ID: {s.default_work_location_id}
                                </Text>
                              </HStack>
                            </Badge>
                          )}

                          {s.is_rotational && (
                            <Badge
                              colorScheme="orange"
                              variant="solid"
                              fontSize="xs"
                            >
                              Rotational
                            </Badge>
                          )}
                        </Flex>

                        <SimpleGrid
                          columns={{ base: 1, md: 2 }}
                          spacing={4}
                          mb={3}
                        >
                          <Box>
                            <Text
                              fontSize="xs"
                              color="gray.600"
                              fontWeight="medium"
                              mb={1}
                            >
                              DURATION
                            </Text>
                            <Text
                              fontWeight="bold"
                              color="gray.800"
                              fontSize="sm"
                            >
                              {formatDate(s.start_date)} →{" "}
                              {formatDate(s.end_date)}
                            </Text>
                          </Box>

                          <Box>
                            <Text
                              fontSize="xs"
                              color="gray.600"
                              fontWeight="medium"
                              mb={1}
                            >
                              ROLE
                            </Text>
                            <Badge
                              colorScheme="purple"
                              variant="subtle"
                              fontSize="sm"
                            >
                              {s.role}
                            </Badge>
                          </Box>
                        </SimpleGrid>

                        {/* Work Location in Header */}
                        {s.default_work_location_id && (
                          <Box>
                            <Text
                              fontSize="xs"
                              color="gray.600"
                              fontWeight="medium"
                              mb={1}
                            >
                              WORK LOCATION
                            </Text>
                            <HStack spacing={2}>
                              <Icon
                                as={FaMapMarkerAlt}
                                color="blue.500"
                                boxSize={3}
                              />
                              <Text
                                fontSize="sm"
                                color="gray.700"
                                fontWeight="medium"
                              >
                                Location ID: {s.default_work_location_id}
                              </Text>
                            </HStack>
                          </Box>
                        )}
                      </Box>

                      {/* Middle Section - Schedule Details */}
                      <Box flex="1" minW="250px">
                        <Wrap spacing={2}>
                          {s.custom_start_time && s.custom_end_time && (
                            <Badge
                              colorScheme="teal"
                              variant="solid"
                              fontSize="xs"
                            >
                              <HStack spacing={1}>
                                <Icon as={FaClock} boxSize={3} />
                                <Text>
                                  {s.custom_start_time} - {s.custom_end_time}
                                </Text>
                              </HStack>
                            </Badge>
                          )}

                          {s.recurrence_pattern && (
                            <Badge
                              colorScheme="purple"
                              variant="solid"
                              fontSize="xs"
                            >
                              <HStack spacing={1}>
                                <Icon as={FaSync} boxSize={3} />
                                <Text>{s.recurrence_pattern}</Text>
                              </HStack>
                            </Badge>
                          )}

                          {s.days_of_week && (
                            <Badge
                              colorScheme="orange"
                              variant="solid"
                              fontSize="xs"
                            >
                              <HStack spacing={1}>
                                <Icon as={FaCalendarDay} boxSize={3} />
                                <Text>{s.days_of_week}</Text>
                              </HStack>
                            </Badge>
                          )}

                          {s.template_name && (
                            <Badge
                              colorScheme="green"
                              variant="solid"
                              fontSize="xs"
                            >
                              <HStack spacing={1}>
                                <Icon as={FaClipboardList} boxSize={3} />
                                <Text>Template: {s.template_name}</Text>
                              </HStack>
                            </Badge>
                          )}

                          {s.alternate_interval && (
                            <Badge
                              colorScheme="yellow"
                              variant="solid"
                              fontSize="xs"
                            >
                              Alternate: {s.alternate_interval}
                            </Badge>
                          )}
                        </Wrap>
                      </Box>

                      {/* Right Section - Actions */}
                      <Flex gap={2} mt={{ base: 2, md: 0 }} flexWrap="wrap">
                        <Tooltip
                          label="Past Shifts Not Editable!"
                          aria-label="A tooltip"
                          isDisabled={isTodayOrFuture(s.end_date)}
                          hasArrow={true}
                          openDelay={100}
                        >
                          <Button
                            size="sm"
                            colorScheme="teal"
                            leftIcon={<FaEdit />}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEdit(s)
                            }}
                            variant="solid"
                            isDisabled={isPastDate(s.end_date)}
                          >
                            Edit
                          </Button>
                        </Tooltip>

                        <Button
                          size="sm"
                          variant="outline"
                          colorScheme="teal"
                          leftIcon={
                            expandedScheduleId === s.schedule_id ? (
                              <FaEyeSlash />
                            ) : (
                              <FaEye />
                            )
                          }
                          onClick={async (e) => {
                            e.stopPropagation();
                            await toggleExpand(s.schedule_id);
                          }}
                        >
                          {expandedScheduleId === s.schedule_id
                            ? "Hide"
                            : "View"}
                        </Button>

                      <Tooltip
                      label="Started Schedule Not Deleteable!"
                      aria-label="A tooltip"
                      isDisabled={isTodayOrFuture(s.start_date)}
                      hasArrow={true}
                      openDelay={100}
                    >
                        <Button
                          size="sm"
                          colorScheme="red"
                          variant="outline"
                          leftIcon={<FaTrash />}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(s.schedule_id);
                          }}
                          isDisabled={isPastDate(s.start_date)}
                        >
                          Delete
                        </Button>
                        </Tooltip>
                      </Flex>
                    </Flex>
                  </CardHeader>

                  {/* Collapse Body */}
                  <Collapse
                    in={expandedScheduleId === s.schedule_id}
                    animateOpacity
                  >
                    <CardBody bg="gray.50" p={6}>
                      <VStack spacing={4} align="stretch">
                        {/* Section Header */}
                        <Flex justify="space-between" align="center" mb={2}>
                          <Text
                            fontWeight="bold"
                            fontSize="lg"
                            color="gray.800"
                          >
                            Schedule Details
                          </Text>
                          {s.default_work_location_id && (
                            <Badge
                              colorScheme="blue"
                              variant="subtle"
                              fontSize="sm"
                            >
                              <HStack spacing={1}>
                                <Icon as={FaMapMarkerAlt} />
                                <Text>
                                  Work Location ID: {s.default_work_location_id}
                                </Text>
                              </HStack>
                            </Badge>
                          )}
                        </Flex>

                        {/* Additional Schedule Information */}
                        <SimpleGrid
                          columns={{ base: 1, md: 2, lg: 3 }}
                          spacing={4}
                          mb={4}
                        >
                          {s.created_by && (
                            <Box
                              p={3}
                              bg="white"
                              borderRadius="md"
                              border="1px solid"
                              borderColor="gray.200"
                            >
                              <Text fontSize="xs" color="gray.600" mb={1}>
                                Created By
                              </Text>
                              <Text fontWeight="medium" color="gray.800">
                                {s.created_by}
                              </Text>
                            </Box>
                          )}

                          {s.created_at && (
                            <Box
                              p={3}
                              bg="white"
                              borderRadius="md"
                              border="1px solid"
                              borderColor="gray.200"
                            >
                              <Text fontSize="xs" color="gray.600" mb={1}>
                                Created At
                              </Text>
                              <Text fontWeight="medium" color="gray.800">
                                {new Date(s.created_at).toLocaleDateString()}
                              </Text>
                            </Box>
                          )}

                          {s.rotation_cycle && (
                            <Box
                              p={3}
                              bg="white"
                              borderRadius="md"
                              border="1px solid"
                              borderColor="gray.200"
                            >
                              <Text fontSize="xs" color="gray.600" mb={1}>
                                Rotation Cycle
                              </Text>
                              <Text fontWeight="medium" color="gray.800">
                                {s.rotation_cycle}
                              </Text>
                            </Box>
                          )}
                        </SimpleGrid>

                        {/* Shift Details */}
                        <Box>
                          <Text fontWeight="semibold" mb={3} color="gray.700">
                            Daily Shift Details
                          </Text>

                          {fetchingDetails &&
                          expandedScheduleId === s.schedule_id ? (
                            <Box textAlign="center" py={8}>
                              <Spinner size="md" color="teal.500" />
                              <Text mt={2} color="gray.600" fontSize="sm">
                                Loading shift details...
                              </Text>
                            </Box>
                          ) : s.details?.length ? (
                            <ShiftDetailsTable
                              details={s.details}
                              onEdit={handleEditClick}
                            />
                          ) : (
                            <Alert status="info" borderRadius="md">
                              <AlertIcon />
                              <Box>
                                <Text fontWeight="medium">
                                  No shift details available
                                </Text>
                                <Text fontSize="sm">
                                  This schedule doesn't have any detailed shift
                                  information.
                                </Text>
                              </Box>
                            </Alert>
                          )}
                        </Box>
                      </VStack>
                    </CardBody>
                  </Collapse>
                </Card>
              ))
            )}
          </VStack>
        )}

        {/* ShiftForm */}
        {editingSchedule && selectedEmployee && (
          <ShiftForm
            key={editingSchedule.schedule_id}
            employee={selectedEmployee}
            initialSchedule={editingSchedule}
            roleselected={selectedRole.label}
            onClose={() => setEditingSchedule(null)}
            setScheduleList={setScheduleList}
          />
        )}

        {/* Edit Modal */}
        <EditScheduleModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          scheduleDetail={selectedScheduleDetail}
          onSave={handleSaveScheduleDetail}
          isLoading={isSaving}
        />
      </VStack>
    </Box>
  );
};

export default ViewShiftPage;
