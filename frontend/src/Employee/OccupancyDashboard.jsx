import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardBody,
  Heading,
  Text,
  Badge,
  useColorModeValue,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Flex,
  Spinner,
  Alert,
  AlertIcon,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Select,
  HStack,
  VStack,
  Icon,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Avatar,
  Stack,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon
} from '@chakra-ui/react';
import { FaBed, FaUserInjured, FaProcedures, FaInfoCircle, FaClock } from 'react-icons/fa';

const BaseUrl = import .meta.env.VITE_API_URL;
const BedOccupationDashboard = () => {
  const [beds, setBeds] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedBed, setSelectedBed] = useState(null);
  const [filter, setFilter] = useState({
    ward: '',
    status: '',
    room: ''
  });
  const { isOpen, onOpen, onClose } = useDisclosure();

  useEffect(() => {
    fetchBedData();
  }, []);

  const fetchBedData = async () => {
    try {
      setLoading(true);
      const [bedsResponse, allocationsResponse] = await Promise.all([
        fetch(`${BaseUrl}/beds-master`),
        fetch(`${BaseUrl}/bed-allocations`)
      ]);

      if (!bedsResponse.ok || !allocationsResponse.ok) {
        throw new Error('Failed to fetch data');
      }

      const bedsData = await bedsResponse.json();
      const allocationsData = await allocationsResponse.json();

      setBeds(bedsData);
      setAllocations(allocationsData.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getWardStats = () => {
    const totalBeds = beds.length;
    const occupiedBeds = beds.filter(bed => bed.status === 'Occupied').length;
    const availableBeds = beds.filter(bed => bed.status === 'Available').length;
    const occupancyRate = totalBeds > 0 ? (occupiedBeds / totalBeds * 100).toFixed(1) : 0;

    return { totalBeds, occupiedBeds, availableBeds, occupancyRate };
  };

  const getWards = () => {
    return [...new Set(beds.map(bed => bed.ward_code))];
  };

  const getRooms = () => {
    return [...new Set(beds.map(bed => bed.room_code).filter(room => room))];
  };

  const filteredBeds = beds.filter(bed => {
    return (
      (filter.ward === '' || bed.ward_code === filter.ward) &&
      (filter.status === '' || bed.status === filter.status) &&
      (filter.room === '' || bed.room_code === filter.room)
    );
  });

  const groupBedsByWardAndRoom = () => {
    const grouped = {};
    
    filteredBeds.forEach(bed => {
      if (!grouped[bed.ward_code]) {
        grouped[bed.ward_code] = {};
      }
      if (!grouped[bed.ward_code][bed.room_code || 'No Room']) {
        grouped[bed.ward_code][bed.room_code || 'No Room'] = [];
      }
      grouped[bed.ward_code][bed.room_code || 'No Room'].push(bed);
    });

    return grouped;
  };

  const handleBedClick = (bed) => {
    if (bed.status === 'Occupied') {
      const allocation = allocations.find(allocation => allocation.bed_id === bed.bed_id);
      setSelectedBed({ ...bed, allocation });
      onOpen();
    }
  };

  const stats = getWardStats();
  const groupedBeds = groupBedsByWardAndRoom();

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="400px">
        <Spinner size="xl" color="blue.500" />
      </Flex>
    );
  }

  if (error) {
    return (
      <Alert status="error">
        <AlertIcon />
        Error loading bed data: {error}
      </Alert>
    );
  }

  return (
    <Box p={6}>
      {/* Header */}
      <VStack spacing={4} align="stretch" mb={8}>
        <Flex justify="space-between" align="center">
          <Box>
            <Heading size="xl" color="gray.700" mb={2}>
              Bed Occupation Dashboard
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Real-time monitoring of bed availability and patient occupancy
            </Text>
          </Box>
          <Badge colorScheme="blue" variant="subtle" fontSize="lg" px={3} py={1}>
            Live
          </Badge>
        </Flex>
      </VStack>

      {/* Statistics */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={8}>
        <StatCard
          title="Total Beds"
          value={stats.totalBeds}
          icon={FaBed}
          color="blue"
          description="All available beds"
        />
        <StatCard
          title="Occupied Beds"
          value={stats.occupiedBeds}
          icon={FaUserInjured}
          color="red"
          description="Currently in use"
        />
        <StatCard
          title="Available Beds"
          value={stats.availableBeds}
          icon={FaBed}
          color="green"
          description="Ready for admission"
        />
        <StatCard
          title="Occupancy Rate"
          value={`${stats.occupancyRate}%`}
          icon={FaProcedures}
          color="orange"
          description="Hospital capacity"
        />
      </SimpleGrid>

      {/* Filters */}
      <Card bg={useColorModeValue('white', 'gray.700')} shadow="sm" mb={6}>
        <CardBody>
          <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
            <Heading size="md" color="gray.700">Bed Layout</Heading>
            <HStack spacing={4}>
              <Select
                placeholder="All Wards"
                value={filter.ward}
                onChange={(e) => setFilter({ ...filter, ward: e.target.value })}
                size="md"
                width="180px"
                variant="filled"
              >
                {getWards().map(ward => (
                  <option key={ward} value={ward}>{ward}</option>
                ))}
              </Select>
              <Select
                placeholder="All Status"
                value={filter.status}
                onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                size="md"
                width="180px"
                variant="filled"
              >
                <option value="Available">Available</option>
                <option value="Occupied">Occupied</option>
              </Select>
              <Select
                placeholder="All Rooms"
                value={filter.room}
                onChange={(e) => setFilter({ ...filter, room: e.target.value })}
                size="md"
                width="180px"
                variant="filled"
              >
                {getRooms().map(room => (
                  <option key={room} value={room}>{room}</option>
                ))}
              </Select>
            </HStack>
          </Flex>
        </CardBody>
      </Card>

      {/* Bed Layout */}
      <Card bg={useColorModeValue('white', 'gray.700')} shadow="md">
        <CardBody p={0}>
          <Tabs variant="enclosed" colorScheme="blue">
            <TabList px={6} pt={4}>
              {Object.keys(groupedBeds).map(ward => (
                <Tab key={ward} fontWeight="semibold">
                  {ward} Ward
                </Tab>
              ))}
            </TabList>
            <TabPanels>
              {Object.entries(groupedBeds).map(([ward, rooms]) => (
                <TabPanel key={ward}>
                  <Accordion allowMultiple defaultIndex={[]}>
                    {Object.entries(rooms).map(([room, roomBeds]) => (
                      <AccordionItem key={room} border="1px" borderColor={useColorModeValue('gray.200', 'gray.600')} borderRadius="lg" mb={4}>
                        <AccordionButton 
                          bg={useColorModeValue('gray.50', 'gray.800')}
                          borderRadius="lg"
                          p={4}
                          _hover={{ bg: useColorModeValue('gray.100', 'gray.700') }}
                          _expanded={{ bg: useColorModeValue('blue.50', 'blue.900'), borderBottomRadius: "0" }}
                        >
                          <Box flex="1" textAlign="left">
                            <Flex justify="space-between" align="center">
                              <Heading size="md" color="gray.700">
                                {room === 'No Room' ? 'General Area' : `Room: ${room}`}
                              </Heading>
                              <Flex align="center" gap={2}>
                                <Box w="3" h="3" bg="green.400" borderRadius="full" />
                                <Text fontSize="sm" color="gray.600">
                                  {roomBeds.filter(bed => bed.status === 'Available').length} Available
                                </Text>
                                <Box w="3" h="3" bg="red.400" borderRadius="full" ml={2} />
                                <Text fontSize="sm" color="gray.600">
                                  {roomBeds.filter(bed => bed.status === 'Occupied').length} Occupied
                                </Text>
                                <Badge colorScheme="gray" variant="subtle" fontSize="md" px={3} py={1} ml={2}>
                                  {roomBeds.length} Total
                                </Badge>
                              </Flex>
                            </Flex>
                          </Box>
                          <AccordionIcon />
                        </AccordionButton>
                        <AccordionPanel pb={4} bg={useColorModeValue('white', 'gray.700')} borderBottomRadius="lg">
                          <SimpleGrid 
                            columns={{ base: 4, sm: 6, md: 8, lg: 10, xl: 12 }} 
                            spacing={3}
                            p={4}
                          >
                            {roomBeds.map(bed => (
                              <BedCard
                                key={bed.bed_id}
                                bed={bed}
                                onClick={handleBedClick}
                              />
                            ))}
                          </SimpleGrid>
                        </AccordionPanel>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </TabPanel>
              ))}
            </TabPanels>
          </Tabs>
        </CardBody>
      </Card>

      {/* Bed Details Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(4px)" />
        <ModalContent>
          <ModalHeader borderBottom="1px" borderColor="gray.200">
            <Flex align="center" gap={3}>
              <Icon as={FaBed} color="blue.500" />
              <Box>
                <Text fontSize="xl" fontWeight="bold">Bed {selectedBed?.bed_number}</Text>
                <Text fontSize="sm" color="gray.600">Patient Details</Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py={6}>
            {selectedBed && <BedDetails bed={selectedBed} />}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
};

const StatCard = ({ title, value, icon, color, description }) => (
  <Card 
    bg="white" 
    border="1px" 
    borderColor="gray.100" 
    shadow="sm"
    transition="all 0.3s"
    _hover={{ shadow: 'md', transform: 'translateY(-2px)' }}
  >
    <CardBody>
      <Flex justify="space-between" align="flex-start">
        <Box flex="1">
          <Stat>
            <StatLabel fontSize="sm" color="gray.600" fontWeight="medium" mb={2}>
              {title}
            </StatLabel>
            <StatNumber fontSize="2xl" fontWeight="bold" color={`${color}.600`} mb={1}>
              {value}
            </StatNumber>
            <StatHelpText fontSize="xs" color="gray.500" m={0}>
              {description}
            </StatHelpText>
          </Stat>
        </Box>
        <Flex
          align="center"
          justify="center"
          w="48px"
          h="48px"
          bg={`${color}.50`}
          borderRadius="lg"
        >
          <Icon as={icon} w={5} h={5} color={`${color}.500`} />
        </Flex>
      </Flex>
    </CardBody>
  </Card>
);

const BedCard = ({ bed, onClick }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  const statusConfig = {
    Occupied: {
      borderColor: 'red.400',
      color: 'red.600',
      bg: 'white',
      hoverBg: 'red.50',
      hoverBorder: 'red.500',
    },
    Available: {
      borderColor: 'green.400',
      color: 'green.600',
      bg: 'white',
      hoverBg: 'green.50',
      hoverBorder: 'green.500',
    }
  };

  const config = statusConfig[bed.status] || statusConfig.Available;

  return (
    <Tooltip 
      label={
        <Box textAlign="center">
          <Text fontWeight="bold">Bed {bed.bed_number}</Text>
          <Text>Status: {bed.status}</Text>
          <Text>Ward: {bed.ward_code}</Text>
          {bed.status === 'Occupied' && (
            <Text fontSize="sm" color="orange.300" mt={1}>
              Click for patient details
            </Text>
          )}
        </Box>
      } 
      placement="top"
      hasArrow
      bg="gray.700"
      color="white"
    >
      <Box
        bg={isHovered ? config.hoverBg : config.bg}
        border="2px"
        borderColor={isHovered ? config.hoverBorder : config.borderColor}
        borderRadius="lg"
        height="60px"
        cursor={bed.status === 'Occupied' ? 'pointer' : 'default'}
        onClick={() => bed.status === 'Occupied' && onClick(bed)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        transition="all 0.2s"
        position="relative"
        display="flex"
        alignItems="center"
        justifyContent="center"
        p={2}
        shadow={isHovered ? 'md' : 'sm'}
      >
        {/* Bed Number - Proper single line display */}
        <Text 
          fontWeight="bold" 
          fontSize="12px"
          color={config.color}
          textAlign="center"
          lineHeight="1"
        >
          {bed.bed_number}
        </Text>
        
        {/* Status Indicator Dot */}
        <Box
          position="absolute"
          top="6px"
          right="6px"
          w="8px"
          h="8px"
          bg={bed.status === 'Occupied' ? 'red.500' : 'green.500'}
          borderRadius="full"
          shadow="sm"
        />

        {/* Hover Indicator */}
        {isHovered && bed.status === 'Occupied' && (
          <Box
            position="absolute"
            top="2px"
            right="2px"
            w="6px"
            h="6px"
            bg="red.400"
            borderRadius="full"
            animation="pulse 1.5s infinite"
          />
        )}
      </Box>
    </Tooltip>
  );
};

const BedDetails = ({ bed }) => {
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDuration = (startDate) => {
    const start = new Date(startDate);
    const now = new Date();
    const diffTime = Math.abs(now - start);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffTime % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    return `${diffDays}d ${diffHours}h`;
  };

  return (
    <Stack spacing={6}>
      {/* Bed Information */}
      <Card variant="outline">
        <CardBody>
          <VStack spacing={4} align="stretch">
            <Flex justify="space-between" align="center">
              <Text fontWeight="semibold" color="gray.600">Bed Information</Text>
              <Flex align="center" gap={2}>
                <Box w="3" h="3" bg={bed.status === 'Available' ? 'green.400' : 'red.400'} borderRadius="full" />
                <Badge
                  colorScheme={bed.status === 'Available' ? 'green' : 'red'}
                  variant="subtle"
                  fontSize="sm"
                >
                  {bed.status}
                </Badge>
              </Flex>
            </Flex>
            
            <SimpleGrid columns={2} spacing={4}>
              <Box>
                <Text fontSize="sm" color="gray.500">Bed Number</Text>
                <Text fontWeight="bold">{bed.bed_number}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Bed Type</Text>
                <Text>{bed.bed_type || 'Standard'}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Ward</Text>
                <Text>{bed.ward_code}</Text>
              </Box>
              {bed.room_code && (
                <Box>
                  <Text fontSize="sm" color="gray.500">Room</Text>
                  <Text>{bed.room_code}</Text>
                </Box>
              )}
            </SimpleGrid>
          </VStack>
        </CardBody>
      </Card>

      {/* Patient Information */}
      {bed.status === 'Occupied' && bed.allocation && (
        <Card variant="outline" borderColor="red.100">
          <CardBody>
            <VStack spacing={4} align="stretch">
              <Flex align="center" gap={2}>
                <Icon as={FaUserInjured} color="red.500" />
                <Text fontWeight="semibold" color="gray.600">Patient Information</Text>
              </Flex>
              
              <Stack spacing={4}>
                <Flex justify="space-between" align="center">
                  <Box>
                    <Text fontSize="sm" color="gray.500">Patient Name</Text>
                    <Text fontWeight="bold" fontSize="lg" color="red.600">
                      {bed.allocation.patient_name}
                    </Text>
                  </Box>
                  <Avatar size="sm" bg="red.500" />
                </Flex>

                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontSize="sm" color="gray.500">Patient ID</Text>
                    <Text fontWeight="medium">{bed.allocation.patient_id}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500">Admission Type</Text>
                    <Text>{bed.allocation.check_in_type}</Text>
                  </Box>
                </SimpleGrid>

                <Flex align="center" gap={3} p={3} bg="red.50" borderRadius="md">
                  <Icon as={FaClock} color="red.500" />
                  <Box>
                    <Text fontSize="sm" color="gray.600">Duration Stay</Text>
                    <Text fontWeight="bold" color="red.700">
                      {getDuration(bed.allocation.allocation_start)}
                    </Text>
                  </Box>
                </Flex>

                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontSize="sm" color="gray.500">Admitted Since</Text>
                    <Text fontSize="sm">{formatDate(bed.allocation.check_in_time)}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500">Bed Allocated</Text>
                    <Text fontSize="sm">{formatDate(bed.allocation.allocation_start)}</Text>
                  </Box>
                </SimpleGrid>

                {bed.allocation.notes && (
                  <Box>
                    <Text fontSize="sm" color="gray.500" mb={1}>Clinical Notes</Text>
                    <Text fontSize="sm" bg="gray.50" p={3} borderRadius="md">
                      {bed.allocation.notes}
                    </Text>
                  </Box>
                )}
              </Stack>
            </VStack>
          </CardBody>
        </Card>
      )}

      {/* Last Updated */}
      <Flex align="center" justify="center" gap={2} pt={2}>
        <Icon as={FaInfoCircle} color="gray.400" w={3} h={3} />
        <Text fontSize="xs" color="gray.500">
          Last updated: {formatDate(bed.updated_on)}
        </Text>
      </Flex>
    </Stack>
  );
};

export default BedOccupationDashboard;