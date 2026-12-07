import React, { useState } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  FormControl,
  FormLabel,
  Select,
  Input,
  Button,
  Grid,
  GridItem,
  Card,
  CardHeader,
  CardBody,
  Stack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useToast,
  Badge,
  InputGroup,
  InputLeftElement,
  IconButton,
  HStack,
  Flex,
  Icon,
  useBreakpointValue,
  Avatar,
  Divider,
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
  Progress,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow
} from '@chakra-ui/react';
import { 
  FiPlus, 
  FiSearch, 
  FiEdit, 
  FiTrash2, 
  FiHome, 
  FiMapPin,
  FiActivity,
  FiBox,
  FiCheckCircle,
  FiXCircle,
  FiArrowRight,
  FiInfo,
  FiRefreshCw,
  FiAlertTriangle,
  FiClock,
  FiFilter,
  FiBarChart2
} from 'react-icons/fi';

const EquipmentStatusTracker = () => {
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const isMobile = useBreakpointValue({ base: true, md: false });

  // Sample equipment data with status
  const [equipment, setEquipment] = useState([
    {
      id: 1,
      equipmentId: 'VENT-001',
      name: 'ICU Ventilator',
      category: 'Ventilators',
      manufacturer: 'Philips Healthcare',
      model: 'V60',
      status: 'In Use',
      department: 'ICU',
      location: 'ICU Room 101',
      lastMaintenance: '2023-08-10',
      nextMaintenance: '2023-11-10',
      usageHours: 2450,
      statusHistory: [
        { status: 'In Use', date: '2023-09-20', notes: 'Patient connected' },
        { status: 'Available', date: '2023-09-15', notes: 'Cleaned and serviced' },
        { status: 'Maintenance', date: '2023-09-10', notes: 'Routine maintenance' }
      ]
    },
    {
      id: 2,
      equipmentId: 'MON-002',
      name: 'Patient Monitor',
      category: 'Monitors',
      manufacturer: 'GE Healthcare',
      model: 'B450',
      status: 'Available',
      department: 'Emergency',
      location: 'Emergency Room 2',
      lastMaintenance: '2023-09-05',
      nextMaintenance: '2023-10-05',
      usageHours: 1870,
      statusHistory: [
        { status: 'Available', date: '2023-09-18', notes: 'Ready for use' },
        { status: 'In Use', date: '2023-09-12', notes: 'Monitoring patient' }
      ]
    },
    {
      id: 3,
      equipmentId: 'DIAL-003',
      name: 'Dialysis Machine',
      category: 'Dialysis',
      manufacturer: 'Fresenius Medical Care',
      model: '4008S',
      status: 'Maintenance',
      department: 'Nephrology',
      location: 'Nephrology Unit',
      lastMaintenance: '2023-08-25',
      nextMaintenance: '2023-10-25',
      usageHours: 3120,
      statusHistory: [
        { status: 'Maintenance', date: '2023-09-19', notes: 'Scheduled service' },
        { status: 'In Use', date: '2023-09-15', notes: 'Patient treatment' }
      ]
    },
    {
      id: 4,
      equipmentId: 'ANES-004',
      name: 'Anesthesia Machine',
      category: 'Anesthesia',
      manufacturer: 'Draeger',
      model: 'Perseus A500',
      status: 'Available',
      department: 'Operating Room',
      location: 'Operating Room 3',
      lastMaintenance: '2023-07-20',
      nextMaintenance: '2023-10-20',
      usageHours: 1560,
      statusHistory: [
        { status: 'Available', date: '2023-09-17', notes: 'Checked and calibrated' }
      ]
    },
    {
      id: 5,
      equipmentId: 'XRAY-005',
      name: 'Portable X-Ray',
      category: 'Imaging',
      manufacturer: 'Siemens Healthineers',
      model: 'Mobilett Mira',
      status: 'In Use',
      department: 'Radiology',
      location: 'Radiology Department',
      lastMaintenance: '2023-08-15',
      nextMaintenance: '2023-11-15',
      usageHours: 2890,
      statusHistory: [
        { status: 'In Use', date: '2023-09-20', notes: 'Ward round' },
        { status: 'Available', date: '2023-09-19', notes: 'Battery charged' }
      ]
    },
    {
      id: 6,
      equipmentId: 'DEFIB-006',
      name: 'Defibrillator',
      category: 'Emergency',
      manufacturer: 'Philips Healthcare',
      model: 'HeartStart XL',
      status: 'Available',
      department: 'Cardiology',
      location: 'Cardiac Ward',
      lastMaintenance: '2023-09-01',
      nextMaintenance: '2023-12-01',
      usageHours: 950,
      statusHistory: [
        { status: 'Available', date: '2023-09-16', notes: 'Tested and ready' },
        { status: 'In Use', date: '2023-09-10', notes: 'Emergency procedure' }
      ]
    },
    {
      id: 7,
      equipmentId: 'INF-007',
      name: 'Infusion Pump',
      category: 'Therapy',
      manufacturer: 'Baxter International',
      model: 'Sigma Spectrum',
      status: 'In Use',
      department: 'ICU',
      location: 'ICU Room 102',
      lastMaintenance: '2023-08-28',
      nextMaintenance: '2023-11-28',
      usageHours: 2040,
      statusHistory: [
        { status: 'In Use', date: '2023-09-20', notes: 'Medication administration' },
        { status: 'Maintenance', date: '2023-09-05', notes: 'Software update' }
      ]
    },
    {
      id: 8,
      equipmentId: 'ECG-008',
      name: 'ECG Machine',
      category: 'Diagnostic',
      manufacturer: 'GE Healthcare',
      model: 'MAC 5500 HD',
      status: 'Available',
      department: 'Cardiology',
      location: 'Consultation Room 4',
      lastMaintenance: '2023-09-10',
      nextMaintenance: '2023-12-10',
      usageHours: 1320,
      statusHistory: [
        { status: 'Available', date: '2023-09-18', notes: 'Calibration completed' }
      ]
    }
  ]);

  const departments = ['All', 'ICU', 'Emergency', 'Operating Room', 'Radiology', 'Cardiology', 'Nephrology'];
  const statusOptions = ['All', 'Available', 'In Use', 'Maintenance'];

  const handleStatusChange = (id, newStatus) => {
    setEquipment(equipment.map(item => 
      item.id === id ? { 
        ...item, 
        status: newStatus,
        statusHistory: [
          { status: newStatus, date: new Date().toISOString().split('T')[0], notes: 'Status updated' },
          ...item.statusHistory
        ]
      } : item
    ));
    
    toast({
      title: `Status updated to ${newStatus}`,
      status: "success",
      duration: 2000,
      isClosable: true,
    });
  };

  const handleViewDetails = (item) => {
    setSelectedEquipment(item);
    onOpen();
  };

  const filteredEquipment = equipment.filter(item => {
    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
    const matchesDepartment = departmentFilter === 'All' || item.department === departmentFilter;
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.equipmentId.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesStatus && matchesDepartment && matchesSearch;
  });

  const getStatusColor = (status) => {
    switch(status) {
      case 'Available': return 'green';
      case 'In Use': return 'blue';
      case 'Maintenance': return 'orange';
      default: return 'gray';
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'Available': return FiCheckCircle;
      case 'In Use': return FiActivity;
      case 'Maintenance': return FiAlertTriangle;
      default: return FiBox;
    }
  };

  // Calculate statistics
  const availableCount = equipment.filter(item => item.status === 'Available').length;
  const inUseCount = equipment.filter(item => item.status === 'In Use').length;
  const maintenanceCount = equipment.filter(item => item.status === 'Maintenance').length;
  const totalCount = equipment.length;

  return (
    <Box bg="gray.50" minH="100vh" py={8}>
      <Container maxW="container.xl" px={{ base: 4, md: 8 }}>
        <Box mb={6}>
          <Heading as="h1" size="xl" mb={2} color="gray.700" display="flex" alignItems="center">
            <Icon as={FiActivity} mr={3} color="blue.500" /> Equipment Status Tracker
          </Heading>
          <Text fontSize="lg" color="gray.600">
            Monitor and manage equipment availability and maintenance status
          </Text>
        </Box>

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} mb={6}>
          <Card bg="white" shadow="md">
            <CardBody>
              <Stat>
                <StatLabel display="flex" alignItems="center">
                  <Icon as={FiCheckCircle} mr={2} color="green.500" /> Available
                </StatLabel>
                <StatNumber color="green.600">{availableCount}</StatNumber>
                <StatHelpText>
                  <StatArrow type={availableCount > inUseCount ? 'increase' : 'decrease'} />
                  {Math.round((availableCount / totalCount) * 100)}% of total
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          
          <Card bg="white" shadow="md">
            <CardBody>
              <Stat>
                <StatLabel display="flex" alignItems="center">
                  <Icon as={FiActivity} mr={2} color="blue.500" /> In Use
                </StatLabel>
                <StatNumber color="blue.600">{inUseCount}</StatNumber>
                <StatHelpText>
                  <StatArrow type={inUseCount > availableCount ? 'increase' : 'decrease'} />
                  {Math.round((inUseCount / totalCount) * 100)}% of total
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          
          <Card bg="white" shadow="md">
            <CardBody>
              <Stat>
                <StatLabel display="flex" alignItems="center">
                  <Icon as={FiAlertTriangle} mr={2} color="orange.500" /> Maintenance
                </StatLabel>
                <StatNumber color="orange.600">{maintenanceCount}</StatNumber>
                <StatHelpText>
                  <StatArrow type={maintenanceCount > 2 ? 'increase' : 'decrease'} />
                  {Math.round((maintenanceCount / totalCount) * 100)}% of total
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          
          <Card bg="white" shadow="md">
            <CardBody>
              <Stat>
                <StatLabel display="flex" alignItems="center">
                  <Icon as={FiBarChart2} mr={2} color="purple.500" /> Total Equipment
                </StatLabel>
                <StatNumber color="purple.600">{totalCount}</StatNumber>
                <StatHelpText>
                  Across {new Set(equipment.map(e => e.department)).size} departments
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>

        <Grid templateColumns={{ base: "1fr", lg: "1fr 3fr" }} gap={6}>
          {/* Filters Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.200">
              <CardHeader bg="blue.50" py={3}>
                <Heading as="h2" size="sm" color="blue.700" display="flex" alignItems="center">
                  <Icon as={FiFilter} mr={2} /> Filters
                </Heading>
              </CardHeader>
              <CardBody>
                <Stack spacing={4}>
                  <FormControl>
                    <FormLabel fontSize="sm">Status</FormLabel>
                    <Select 
                      value={statusFilter} 
                      onChange={(e) => setStatusFilter(e.target.value)}
                      size="sm"
                      focusBorderColor="blue.500"
                    >
                      {statusOptions.map(option => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="sm">Department</FormLabel>
                    <Select 
                      value={departmentFilter} 
                      onChange={(e) => setDepartmentFilter(e.target.value)}
                      size="sm"
                      focusBorderColor="blue.500"
                    >
                      {departments.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="sm">Search Equipment</FormLabel>
                    <InputGroup size="sm">
                      <InputLeftElement pointerEvents="none">
                        <FiSearch color="gray.500" />
                      </InputLeftElement>
                      <Input 
                        placeholder="Search by name or ID..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        focusBorderColor="blue.500"
                      />
                    </InputGroup>
                  </FormControl>

                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => {
                      setStatusFilter('All');
                      setDepartmentFilter('All');
                      setSearchTerm('');
                    }}
                  >
                    Clear Filters
                  </Button>
                </Stack>
              </CardBody>
            </Card>

            {/* Status Overview */}
            <Card shadow="md" borderWidth="1px" borderColor="gray.200" mt={4}>
              <CardHeader bg="blue.50" py={3}>
                <Heading as="h3" size="sm" color="blue.700">
                  Status Distribution
                </Heading>
              </CardHeader>
              <CardBody>
                <Stack spacing={3}>
                  <Box>
                    <Flex justify="space-between" mb={1}>
                      <Text fontSize="sm">Available</Text>
                      <Text fontSize="sm" fontWeight="bold">{availableCount}</Text>
                    </Flex>
                    <Progress 
                      value={availableCount} 
                      max={totalCount} 
                      size="sm" 
                      colorScheme="green" 
                      borderRadius="full" 
                    />
                  </Box>
                  <Box>
                    <Flex justify="space-between" mb={1}>
                      <Text fontSize="sm">In Use</Text>
                      <Text fontSize="sm" fontWeight="bold">{inUseCount}</Text>
                    </Flex>
                    <Progress 
                      value={inUseCount} 
                      max={totalCount} 
                      size="sm" 
                      colorScheme="blue" 
                      borderRadius="full" 
                    />
                  </Box>
                  <Box>
                    <Flex justify="space-between" mb={1}>
                      <Text fontSize="sm">Maintenance</Text>
                      <Text fontSize="sm" fontWeight="bold">{maintenanceCount}</Text>
                    </Flex>
                    <Progress 
                      value={maintenanceCount} 
                      max={totalCount} 
                      size="sm" 
                      colorScheme="orange" 
                      borderRadius="full" 
                    />
                  </Box>
                </Stack>
              </CardBody>
            </Card>
          </GridItem>

          {/* Equipment Table Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.200">
              <CardHeader bg="blue.50" py={3}>
                <Flex direction={{ base: "column", md: "row" }} justify="space-between" align={{ base: "flex-start", md: "center" }} gap={3}>
                  <Heading as="h2" size="sm" color="blue.700">
                    Equipment Status ({filteredEquipment.length} items)
                  </Heading>
                  
                  <Text fontSize="sm" color="gray.600">
                    Updated: {new Date().toLocaleTimeString()}
                  </Text>
                </Flex>
              </CardHeader>
              <CardBody>
                {filteredEquipment.length === 0 ? (
                  <Box textAlign="center" py={6}>
                    <Icon as={FiActivity} fontSize="2xl" color="gray.400" mb={2} />
                    <Text color="gray.500" fontSize="sm">No equipment found matching filters.</Text>
                  </Box>
                ) : (
                  <Box overflowX="auto">
                    <Table variant="simple" size="sm">
                      <Thead>
                        <Tr>
                          <Th px={2} py={2} fontSize="xs">Equipment</Th>
                          <Th px={2} py={2} fontSize="xs">Department</Th>
                          <Th px={2} py={2} fontSize="xs">Location</Th>
                          <Th px={2} py={2} fontSize="xs">Last Maintenance</Th>
                          <Th px={2} py={2} fontSize="xs">Status</Th>
                          <Th px={2} py={2} fontSize="xs">Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredEquipment.map(item => (
                          <Tr key={item.id} _hover={{ bg: "gray.50" }}>
                            <Td px={2} py={3}>
                              <Text fontWeight="medium" fontSize="xs">{item.name}</Text>
                              <Text fontSize="xs" color="gray.600">{item.equipmentId} • {item.model}</Text>
                            </Td>
                            <Td px={2} py={3}>
                              <Tag size="sm" colorScheme="blue" borderRadius="full">
                                <TagLabel>{item.department}</TagLabel>
                              </Tag>
                            </Td>
                            <Td px={2} py={3}>
                              <Text fontSize="xs">{item.location}</Text>
                            </Td>
                            <Td px={2} py={3}>
                              <Text fontSize="xs">{item.lastMaintenance}</Text>
                              <Text fontSize="xs" color="gray.600">
                                <Icon as={FiClock} mr={1} /> 
                                Due {new Date(item.nextMaintenance).toLocaleDateString()}
                              </Text>
                            </Td>
                            <Td px={2} py={3}>
                              <Select 
                                value={item.status} 
                                onChange={(e) => handleStatusChange(item.id, e.target.value)}
                                size="xs"
                                width="120px"
                                colorScheme={getStatusColor(item.status)}
                                fontWeight="bold"
                              >
                                <option value="Available">Available</option>
                                <option value="In Use">In Use</option>
                                <option value="Maintenance">Maintenance</option>
                              </Select>
                            </Td>
                            <Td px={2} py={3}>
                              <HStack spacing={1}>
                                <IconButton
                                  icon={<FiInfo size="12px" />}
                                  size="xs"
                                  colorScheme="blue"
                                  variant="ghost"
                                  onClick={() => handleViewDetails(item)}
                                  aria-label="View details"
                                />
                                <IconButton
                                  icon={<FiRefreshCw size="12px" />}
                                  size="xs"
                                  colorScheme="green"
                                  variant="ghost"
                                  onClick={() => handleStatusChange(
                                    item.id, 
                                    item.status === 'Available' ? 'In Use' : 'Available'
                                  )}
                                  aria-label="Toggle status"
                                />
                              </HStack>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                )}
              </CardBody>
            </Card>

            {/* Maintenance Alerts */}
            <Card shadow="md" borderWidth="1px" borderColor="gray.200" mt={4}>
              <CardHeader bg="orange.50" py={3}>
                <Heading as="h3" size="sm" color="orange.700" display="flex" alignItems="center">
                  <Icon as={FiAlertTriangle} mr={2} /> Maintenance Alerts
                </Heading>
              </CardHeader>
              <CardBody>
                <Stack spacing={3}>
                  {equipment
                    .filter(item => new Date(item.nextMaintenance) < new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)) // Due in next 14 days
                    .slice(0, 3)
                    .map(item => (
                      <Flex key={item.id} justify="space-between" align="center" p={2} bg="orange.50" borderRadius="md">
                        <Box>
                          <Text fontSize="sm" fontWeight="medium">{item.name}</Text>
                          <Text fontSize="xs">Due: {new Date(item.nextMaintenance).toLocaleDateString()}</Text>
                        </Box>
                        <Badge colorScheme="orange">Maintenance Due</Badge>
                      </Flex>
                    ))}
                  
                  {equipment.filter(item => new Date(item.nextMaintenance) < new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)).length === 0 && (
                    <Text fontSize="sm" color="gray.500" textAlign="center">
                      No maintenance due in the next 2 weeks
                    </Text>
                  )}
                </Stack>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>

        {/* Equipment Detail Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="lg">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              {selectedEquipment?.name} Details
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              {selectedEquipment && (
                <Stack spacing={4}>
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontWeight="bold">Equipment ID</Text>
                      <Text>{selectedEquipment.equipmentId}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Category</Text>
                      <Text>{selectedEquipment.category}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Manufacturer</Text>
                      <Text>{selectedEquipment.manufacturer}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Model</Text>
                      <Text>{selectedEquipment.model}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Department</Text>
                      <Text>{selectedEquipment.department}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Location</Text>
                      <Text>{selectedEquipment.location}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Last Maintenance</Text>
                      <Text>{selectedEquipment.lastMaintenance}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Next Maintenance</Text>
                      <Text>{selectedEquipment.nextMaintenance}</Text>
                    </Box>
                    <Box>
                      <Text fontWeight="bold">Usage Hours</Text>
                      <Text>{selectedEquipment.usageHours} hours</Text>
                    </Box>
                  </SimpleGrid>
                  
                  <Divider />
                  
                  <Box>
                    <Text fontWeight="bold" mb={2}>Status History</Text>
                    <Stack spacing={2}>
                      {selectedEquipment.statusHistory.map((history, index) => (
                        <Flex key={index} justify="space-between" fontSize="sm">
                          <Badge colorScheme={getStatusColor(history.status)}>
                            {history.status}
                          </Badge>
                          <Text>{history.date}</Text>
                          <Text color="gray.600">{history.notes}</Text>
                        </Flex>
                      ))}
                    </Stack>
                  </Box>
                </Stack>
              )}
            </ModalBody>
            <ModalFooter>
              <Button colorScheme="blue" mr={3} onClick={onClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default EquipmentStatusTracker;