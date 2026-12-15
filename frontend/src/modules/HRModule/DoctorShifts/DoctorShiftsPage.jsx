// DoctorShiftsPage.jsx
import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  VStack,
  HStack,
  Heading,
  Text,
  Badge,
  Button,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  SimpleGrid,
  Flex,
  Spinner,
  useToast,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Avatar,
  Card,
  CardBody,
  CardHeader,
  Stat,
  StatLabel,
  StatNumber,
  StatGroup,
  Divider,
  Grid,
  GridItem,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
} from "@chakra-ui/react";
import {
  SearchIcon,
  CalendarIcon,
  TimeIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  RepeatIcon,
  DownloadIcon,
  ViewIcon,
  ViewOffIcon,
  CloseIcon,
} from "@chakra-ui/icons";

import ShiftCalendar from "./shiftViewComponents/ShiftCalendar";
import ShiftFilters from "./shiftViewComponents/ShiftFilters";
import { format, parseISO } from "date-fns";
import SlotsGrid from "./shiftViewComponents/SlotsGrid";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";

const DoctorShiftsPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const [shifts, setShifts] = useState([]);
  const [filteredShifts, setFilteredShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("grid"); // grid, calendar, list
  const [filters, setFilters] = useState({
    search: "",
    specialization: "",
    date: "",
    status: "all",
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);
  const toast = useToast();
  // Add this state near other useState declarations
  const [expandedDoctors, setExpandedDoctors] = useState({});

  useEffect(() => {
    fetchShifts();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [shifts, filters]);

  //fetching shifts of all doctors with their slots
  const fetchShifts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/doctor-shifts`,{
          params: {hospital_id}
        }
      );
      // console.log(response.data);

      setShifts(response.data.data);
      setFilteredShifts(response.data.data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch doctor shifts",
        status: "error",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  //group shifts by doctor
  const groupShiftsByDoctor = (shifts) => {
    const grouped = {};

    shifts.forEach((shift) => {
      const doctorId = shift.employee_id;
      const doctorKey = `${doctorId}-${shift.first_name}-${shift.last_name}`;

      if (!grouped[doctorKey]) {
        grouped[doctorKey] = {
          doctor_id: doctorId,
          first_name: shift.first_name,
          last_name: shift.last_name,
          specialization: shift.specialization,
          shifts: [],
        };
      }
      grouped[doctorKey].shifts.push(shift);
    });

    return Object.values(grouped);
  };

  const applyFilters = () => {
    let filtered = [...shifts];

    // Search by doctor name
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      filtered = filtered.filter(
        (shift) =>
          `${shift.first_name} ${shift.last_name}`
            .toLowerCase()
            .includes(searchTerm) ||
          shift.specialization?.toLowerCase().includes(searchTerm),
      );
    }

    // Filter by specialization
    if (filters.specialization) {
      filtered = filtered.filter(
        (shift) => shift.specialization === filters.specialization,
      );
    }

    // Filter by date
    if (filters.date) {
      filtered = filtered.filter((shift) => shift.shift_date === filters.date);
    }

    // Filter by slot status
    if (filters.status !== "all") {
      filtered = filtered.filter((shift) =>
        shift.slots?.some((slot) =>
          filters.status === "available"
            ? slot.status === "Available"
            : slot.status === "Booked",
        ),
      );
    }

    setFilteredShifts(filtered);
  };

  const getUniqueSpecializations = () => {
    return [
      ...new Set(shifts.map((shift) => shift.specialization).filter(Boolean)),
    ];
  };

  const getUniqueDates = () => {
    return [...new Set(shifts.map((shift) => shift.shift_date))].sort();
  };

  const getStats = () => {
    const totalShifts = filteredShifts.length;
    const totalSlots = filteredShifts.reduce(
      (acc, shift) => acc + (shift.slots?.length || 0),
      0,
    );
    const availableSlots = filteredShifts.reduce(
      (acc, shift) =>
        acc +
        (shift.slots?.filter((slot) => slot.status === "Available").length ||
          0),
      0,
    );
    const bookedSlots = totalSlots - availableSlots;

    return { totalShifts, totalSlots, availableSlots, bookedSlots };
  };

  // shift selection handler
  const handleShiftSelect = (shift) => {
    setSelectedShift(shift);
    setIsModalOpen(true);
  };

  const stats = getStats();

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="400px">
        <VStack spacing={4}>
          <Spinner size="xl" thickness="4px" color="blue.500" />
          <Text color="gray.600">Loading doctor shifts...</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Container maxW="1400px" py={2}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <VStack align="start" spacing={1}>
            <Heading size="lg">Doctor Shifts & Slots</Heading>
            <Text color="gray.600">
              View and manage all doctor appointments and available slots
            </Text>
          </VStack>
          <HStack>
            {/* <IconButton
              icon={<RepeatIcon />}
              onClick={fetchShifts}
              aria-label="Refresh"
              variant="ghost"
            /> */}
            {/* <IconButton
              icon={<DownloadIcon />}
              aria-label="Export"
              variant="ghost"
            /> */}
            {/* <Menu>
              <MenuButton
                as={Button}
                rightIcon={<ChevronDownIcon />}
                variant="outline"
              >
                {viewMode === "grid" && "Grid View"}
                {viewMode === "calendar" && "Calendar View"}
                {viewMode === "list" && "List View"}
              </MenuButton>
              <MenuList>
                <MenuItem onClick={() => setViewMode("grid")}>
                  <ViewIcon mr={2} /> Grid View
                </MenuItem>
                <MenuItem onClick={() => setViewMode("calendar")}>
                  <CalendarIcon mr={2} /> Calendar View
                </MenuItem>
                <MenuItem onClick={() => setViewMode("list")}>
                  <ViewOffIcon mr={2} /> List View
                </MenuItem>
              </MenuList>
            </Menu> */}
          </HStack>
        </Flex>

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
          <Card>
            <CardBody>
              <Stat>
                <StatLabel color="gray.600">Total Shifts</StatLabel>
                <StatNumber fontSize="3xl" color="blue.600">
                  {stats.totalShifts}
                </StatNumber>
              </Stat>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <Stat>
                <StatLabel color="gray.600">Total Slots</StatLabel>
                <StatNumber fontSize="3xl" color="purple.600">
                  {stats.totalSlots}
                </StatNumber>
              </Stat>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <Stat>
                <StatLabel color="gray.600">Available</StatLabel>
                <StatNumber fontSize="3xl" color="green.600">
                  {stats.availableSlots}
                </StatNumber>
              </Stat>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <Stat>
                <StatLabel color="gray.600">Booked</StatLabel>
                <StatNumber fontSize="3xl" color="orange.600">
                  {stats.bookedSlots}
                </StatNumber>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Filters */}
        <ShiftFilters
          filters={filters}
          onFilterChange={setFilters}
          specializations={getUniqueSpecializations()}
          dates={getUniqueDates()}
        />

        {/* Results Count */}
        <Flex justify="space-between" align="center">
          <Text color="gray.600">
            Showing {filteredShifts.length} of {shifts.length} shifts
          </Text>
          {/* {selectedShift && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSelectedShift(null)}
            >
              Clear Selection
            </Button>
          )} */}
        </Flex>

        {/* View Content */}
        {filteredShifts.length === 0 ? (
          <Alert
            status="info"
            variant="subtle"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            textAlign="center"
            py={8}
            borderRadius="lg"
          >
            <AlertIcon boxSize="40px" mr={0} />
            <AlertTitle mt={4} mb={1} fontSize="lg">
              No Shifts Found
            </AlertTitle>
            <AlertDescription maxWidth="sm">
              No doctor shifts match your current filters. Try adjusting your
              search criteria.
            </AlertDescription>
            <Button
              mt={4}
              colorScheme="blue"
              onClick={() =>
                setFilters({
                  search: "",
                  specialization: "",
                  date: "",
                  status: "all",
                })
              }
            >
              Clear Filters
            </Button>
          </Alert>
        ) : (
          <>
            {viewMode === "grid" && (
              <VStack spacing={4} align="stretch">
                {groupShiftsByDoctor(filteredShifts).map((doctorGroup) => (
                  <DoctorAccordion
                    key={`${doctorGroup.doctor_id}-${doctorGroup.first_name}`}
                    doctorGroup={doctorGroup}
                    isExpanded={expandedDoctors[doctorGroup.doctor_id]}
                    onToggle={() =>
                      setExpandedDoctors((prev) => ({
                        ...prev,
                        [doctorGroup.doctor_id]: !prev[doctorGroup.doctor_id],
                      }))
                    }
                    selectedShift={selectedShift}
                    onShiftSelect={handleShiftSelect}
                  />
                ))}
              </VStack>
            )}

            {viewMode === "calendar" && (
              <ShiftCalendar
                shifts={filteredShifts}
                onShiftSelect={handleShiftSelect}
              />
            )}

            {viewMode === "list" && (
              <ShiftListView
                shifts={filteredShifts}
                onShiftSelect={handleShiftSelect}
              />
            )}
          </>
        )}

        {/* Selected Shift Details
        {selectedShift && (
          <Box>
            <Divider my={6} />
            <ShiftDetails shift={selectedShift} />
          </Box>
        )} */}

        {/* Shift Details Modal */}
        <ShiftDetailsModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedShift(null);
          }}
          shift={selectedShift}
        />
      </VStack>
    </Container>
  );
};

// Doctor Shift Card Component
const DoctorShiftCard = ({ shift, isSelected, onSelect }) => {
  const availableSlots =
    shift.slots?.filter((slot) => slot.status === "Available").length || 0;
  const bookedSlots =
    shift.slots?.filter((slot) => slot.status === "Booked").length || 0;
  const totalSlots = shift.slots?.length || 0;
  const occupancyRate =
    totalSlots > 0 ? Math.round((bookedSlots / totalSlots) * 100) : 0;

  return (
    <Card
      variant="outline"
      cursor="pointer"
      onClick={() => onSelect(shift)}
      borderWidth={isSelected ? 2 : 1}
      borderColor={isSelected ? "blue.500" : "gray.200"}
      bg={isSelected ? "blue.50" : "white"}
      _hover={{ shadow: "md", borderColor: "blue.300" }}
      transition="all 0.2s"
    >
      <CardHeader pb={2}>
        <Flex justify="space-between" align="start">
          <VStack align="start" spacing={1}>
            <HStack>
              <Avatar
                size="sm"
                name={`${shift.first_name} ${shift.last_name}`}
                bg="blue.500"
              />
              <Box>
                <Text fontWeight="bold">
                  Dr. {shift.first_name} {shift.last_name}
                </Text>
                <Badge colorScheme="blue">
                  {shift.specialization || "General"}
                </Badge>
              </Box>
            </HStack>
          </VStack>
          <Badge
            colorScheme={occupancyRate > 80 ? "orange" : "green"}
            fontSize="sm"
          >
            {occupancyRate}% Occupied
          </Badge>
        </Flex>
      </CardHeader>

      <CardBody pt={0}>
        <VStack spacing={3} align="stretch">
          <HStack justify="space-between">
            <HStack>
              <CalendarIcon color="gray.500" />
              <Text fontSize="sm">
                {format(parseISO(shift.shift_date), "MMM dd, yyyy")}
              </Text>
            </HStack>
            <HStack>
              <TimeIcon color="gray.500" />
              <Text fontSize="sm">
                {shift.from_time} - {shift.to_time}
              </Text>
            </HStack>
          </HStack>

          <HStack justify="space-between">
            <Text fontSize="sm" color="gray.600">
              Slot Duration: {shift.slot_duration} min
            </Text>
            <HStack spacing={3}>
              <Badge colorScheme="green">{availableSlots} Available</Badge>
              <Badge colorScheme="orange">{bookedSlots} Booked</Badge>
            </HStack>
          </HStack>

          <Text colorScheme={"orange"} fontSize="sm" fontWeight={"bold"}>
            {shift.work_location || "No Location"}
          </Text>

          {/* Mini slot preview */}
          <Box bg="gray.50" p={2} borderRadius="md">
            <Text fontSize="sm" fontWeight="medium" mb={1}>
              Next Available Slots:
            </Text>
            <Flex gap={2} flexWrap="wrap">
              {shift.slots
                ?.filter((slot) => slot.status === "Available")
                .slice(0, 3)
                .map((slot) => (
                  <Badge
                    key={slot.slot_id}
                    colorScheme="green"
                    variant="subtle"
                  >
                    {slot.slot_start_time}
                  </Badge>
                ))}
              {availableSlots > 3 && (
                <Badge colorScheme="gray">+{availableSlots - 3} more</Badge>
              )}
            </Flex>
          </Box>
        </VStack>
      </CardBody>
    </Card>
  );
};

// Doctor Accordion Component
const DoctorAccordion = ({
  doctorGroup,
  isExpanded,
  onToggle,
  selectedShift,
  onShiftSelect,
}) => {
  const totalShifts = doctorGroup.shifts.length;
  const totalSlots = doctorGroup.shifts.reduce(
    (acc, shift) => acc + (shift.slots?.length || 0),
    0,
  );
  const availableSlots = doctorGroup.shifts.reduce(
    (acc, shift) =>
      acc + (shift.slots?.filter((s) => s.status === "Available").length || 0),
    0,
  );

  return (
    <Box borderWidth={1} borderRadius="lg" overflow="hidden" bg="white">
      {/* Doctor Header - Always Visible */}
      <Flex
        p={4}
        bg={isExpanded ? "blue.50" : "white"}
        cursor="pointer"
        onClick={onToggle}
        _hover={{ bg: "gray.50" }}
        justify="space-between"
        align="center"
      >
        <HStack spacing={4} flex={1}>
          <Avatar
            size="md"
            name={`${doctorGroup.first_name} ${doctorGroup.last_name}`}
            bg="blue.500"
          />
          <VStack align="start" spacing={1} flex={1}>
            <HStack justify="space-between" width="full">
              <Text fontWeight="bold" fontSize="lg">
                Dr. {doctorGroup.first_name} {doctorGroup.last_name}
              </Text>
              <Badge colorScheme="blue" fontSize="sm">
                {doctorGroup.specialization || "General"}
              </Badge>
            </HStack>

            <HStack spacing={4}>
              <Badge colorScheme="purple" variant="subtle">
                {totalShifts} Shift{totalShifts > 1 ? "s" : ""}
              </Badge>
              <Badge colorScheme="green" variant="subtle">
                {availableSlots} Available
              </Badge>
              <Badge colorScheme="orange" variant="subtle">
                {totalSlots - availableSlots} Booked
              </Badge>
            </HStack>
          </VStack>
        </HStack>

        <IconButton
          icon={isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
          aria-label="Toggle shifts"
          variant="ghost"
          size="sm"
        />
      </Flex>

      {/* Doctor Shifts - Only visible when expanded */}
      {isExpanded && (
        <Box p={4} bg="gray.50" borderTopWidth={1}>
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
            {doctorGroup.shifts.map((shift) => (
              <DoctorShiftCard
                key={shift.shift_id}
                shift={shift}
                isSelected={selectedShift?.shift_id === shift.shift_id}
                onSelect={() => onShiftSelect(shift)}
              />
            ))}
          </SimpleGrid>
        </Box>
      )}
    </Box>
  );
};

// Shift Details Component
const ShiftDetails = ({ shift }) => {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <VStack align="stretch" spacing={4}>
      <Flex justify="space-between" align="center">
        <Heading size="md">
          Shift Details - Dr. {shift.first_name} {shift.last_name}
        </Heading>
        <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
          {format(parseISO(shift.shift_date), "MMMM dd, yyyy")}
        </Badge>
      </Flex>

      <Badge
        display={{ base: "none", sm: "inline-block" }}
        colorScheme="blue"
        // Small font on mobile, medium on desktop
        fontSize={{ base: "xs", md: "sm" }}
        // Increase padding on larger screens
        px={{ base: 2, md: 3 }}
        py={{ base: 0.5, md: 1 }}
        w="fit-content"
      >
        {shift.work_location || "No Location"}
      </Badge>

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
        <Card>
          <CardBody>
            <Stat>
              <StatLabel>Shift Time</StatLabel>
              <StatNumber fontSize="lg">
                {shift.from_time} - {shift.to_time}
              </StatNumber>
              <Text color="gray.600" fontSize="sm" mt={1}>
                Duration: {shift.slot_duration} min slots
              </Text>
            </Stat>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <Stat>
              <StatLabel>Total Slots</StatLabel>
              <StatNumber fontSize="lg">{shift.slots?.length || 0}</StatNumber>
              <HStack mt={1} spacing={2}>
                <Badge colorScheme="green">
                  {shift.slots?.filter((s) => s.status === "Available").length}{" "}
                  Available
                </Badge>
                <Badge colorScheme="orange">
                  {shift.slots?.filter((s) => s.status === "Booked").length}{" "}
                  Booked
                </Badge>
              </HStack>
            </Stat>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <Stat>
              <StatLabel>Doctor Info</StatLabel>
              <StatNumber fontSize="lg">
                {shift.specialization || "General"}
              </StatNumber>
              <Text color="gray.600" fontSize="sm" mt={1}>
                Employee ID: {shift.employee_id}
              </Text>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      <Tabs isLazy onChange={setActiveTab}>
        <TabList>
          <Tab>All Slots</Tab>
          <Tab>Available Slots</Tab>
          <Tab>Booked Slots</Tab>
        </TabList>

        <TabPanels>
          <TabPanel px={0}>
            <SlotsGrid slots={shift.slots} />
          </TabPanel>
          <TabPanel px={0}>
            <SlotsGrid
              slots={shift.slots?.filter((slot) => slot.status === "Available")}
              emptyMessage="No available slots for this shift"
            />
          </TabPanel>
          <TabPanel px={0}>
            <SlotsGrid
              slots={shift.slots?.filter((slot) => slot.status === "Booked")}
              emptyMessage="No booked slots for this shift"
            />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </VStack>
  );
};

// Shift Details Modal Component
const ShiftDetailsModal = ({ isOpen, onClose, shift }) => {
  if (!shift) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="4xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader borderBottomWidth="1px">
          <HStack justify="space-between">
            <VStack align="start" spacing={1}>
              <HStack>
                <Avatar
                  size="sm"
                  name={`${shift.first_name} ${shift.last_name}`}
                  bg="blue.500"
                />
                <Text>
                  Dr. {shift.first_name} {shift.last_name}
                </Text>
              </HStack>
              <HStack spacing={2}>
                <Badge colorScheme="blue">
                  {shift.specialization || "General"}
                </Badge>
                <Badge colorScheme="purple">
                  {format(parseISO(shift.shift_date), "MMMM dd, yyyy")}
                </Badge>
              </HStack>
            </VStack>
            <IconButton
              aria-label="Close modal"
              icon={<CloseIcon />}
              onClick={onClose}
              variant="ghost"
              size="sm"
            />
          </HStack>
        </ModalHeader>

        <ModalBody py={4}>
          <ShiftDetails shift={shift} />
        </ModalBody>

        {/* <ModalFooter borderTopWidth="1px">
          <Button variant="ghost" onClick={onClose} mr={3}>
            Close
          </Button>
          <Button colorScheme="blue">Edit Shift</Button>
        </ModalFooter> */}
      </ModalContent>
    </Modal>
  );
};

// Shift List View Component
const ShiftListView = ({ shifts, onShiftSelect }) => {
  return (
    <VStack spacing={3} align="stretch">
      {shifts.map((shift) => (
        <Card
          key={shift.shift_id}
          variant="outline"
          cursor="pointer"
          onClick={() => onShiftSelect(shift)}
          _hover={{ bg: "gray.50" }}
          direction="row"
          overflow="hidden"
        >
          <Box bg="blue.500" w="8px" />
          <CardBody>
            <Flex justify="space-between" align="center">
              <HStack spacing={4}>
                <Avatar
                  size="md"
                  name={`${shift.first_name} ${shift.last_name}`}
                  bg="blue.500"
                />
                <VStack align="start" spacing={0}>
                  <Text fontWeight="bold">
                    Dr. {shift.first_name} {shift.last_name}
                  </Text>
                  <HStack spacing={2}>
                    <Badge colorScheme="blue">
                      {shift.specialization || "General"}
                    </Badge>
                    <Badge colorScheme="purple">
                      {format(parseISO(shift.shift_date), "MMM dd")}
                    </Badge>
                  </HStack>
                </VStack>
              </HStack>

              <HStack spacing={6}>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">
                    Shift Time
                  </Text>
                  <Text fontWeight="medium">
                    {shift.from_time} - {shift.to_time}
                  </Text>
                </VStack>

                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">
                    Slots
                  </Text>
                  <HStack>
                    <Badge colorScheme="green">
                      {
                        shift.slots?.filter((s) => s.status === "Available")
                          .length
                      }
                    </Badge>
                    <Text fontSize="sm">/</Text>
                    <Badge colorScheme="orange">
                      {shift.slots?.filter((s) => s.status === "Booked").length}
                    </Badge>
                  </HStack>
                </VStack>
              </HStack>
            </Flex>
          </CardBody>
        </Card>
      ))}
    </VStack>
  );
};

export default DoctorShiftsPage;
