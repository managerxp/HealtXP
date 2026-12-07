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
  useDisclosure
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
  FiInfo
} from 'react-icons/fi';

const EquipmentMapping = () => {
  const [formData, setFormData] = useState({
    equipment: '',
    room: '',
    bed: '',
    assignmentDate: new Date().toISOString().split('T')[0],
    notes: '',
    status: 'Active'
  });
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isMobile = useBreakpointValue({ base: true, md: false });

  // Sample data
  const departments = ['All', 'ICU', 'Emergency', 'Operating Room', 'Radiology', 'Cardiology', 'Nephrology'];
  
  const equipmentList = [
    { id: 1, name: 'ICU Ventilator', category: 'Ventilators', status: 'Available', department: 'ICU' },
    { id: 2, name: 'Patient Monitor', category: 'Monitors', status: 'In Use', department: 'Emergency' },
    { id: 3, name: 'Dialysis Machine', category: 'Dialysis', status: 'Maintenance', department: 'Nephrology' },
    { id: 4, name: 'Anesthesia Machine', category: 'Anesthesia', status: 'Available', department: 'Operating Room' },
    { id: 5, name: 'Portable X-Ray', category: 'Imaging', status: 'Available', department: 'Radiology' },
    { id: 6, name: 'Defibrillator', category: 'Emergency', status: 'In Use', department: 'Cardiology' },
    { id: 7, name: 'Infusion Pump', category: 'Therapy', status: 'Available', department: 'ICU' },
    { id: 8, name: 'ECG Machine', category: 'Diagnostic', status: 'Available', department: 'Cardiology' }
  ];

  const rooms = [
    { id: 1, number: '101', type: 'ICU', department: 'ICU', floor: '1', beds: ['Bed A', 'Bed B', 'Bed C'] },
    { id: 2, number: '102', type: 'ICU', department: 'ICU', floor: '1', beds: ['Bed A', 'Bed B'] },
    { id: 3, number: '201', type: 'Emergency', department: 'Emergency', floor: '2', beds: ['Bed 1', 'Bed 2', 'Bed 3', 'Bed 4'] },
    { id: 4, number: '301', type: 'Operating', department: 'Operating Room', floor: '3', beds: ['Table 1', 'Table 2'] },
    { id: 5, number: '401', type: 'Dialysis', department: 'Nephrology', floor: '4', beds: ['Station 1', 'Station 2', 'Station 3'] },
    { id: 6, number: '501', type: 'Cardiac', department: 'Cardiology', floor: '5', beds: ['Bed 1', 'Bed 2'] }
  ];

  // Pre-existing mappings
  const [mappings, setMappings] = useState([
    {
      id: 1,
      equipment: { id: 1, name: 'ICU Ventilator', category: 'Ventilators' },
      room: { id: 1, number: '101', type: 'ICU', department: 'ICU' },
      bed: 'Bed A',
      assignedDate: '2023-09-10',
      status: 'Active',
      notes: 'Primary ventilator for critical care'
    },
    {
      id: 2,
      equipment: { id: 2, name: 'Patient Monitor', category: 'Monitors' },
      room: { id: 3, number: '201', type: 'Emergency', department: 'Emergency' },
      bed: 'Bed 2',
      assignedDate: '2023-09-15',
      status: 'Active',
      notes: 'For trauma cases'
    },
    {
      id: 3,
      equipment: { id: 6, name: 'Defibrillator', category: 'Emergency' },
      room: { id: 6, number: '501', type: 'Cardiac', department: 'Cardiology' },
      bed: 'Bed 1',
      assignedDate: '2023-09-05',
      status: 'Active',
      notes: 'Cardiac emergency equipment'
    },
    {
      id: 4,
      equipment: { id: 7, name: 'Infusion Pump', category: 'Therapy' },
      room: { id: 1, number: '101', type: 'ICU', department: 'ICU' },
      bed: 'Bed C',
      assignedDate: '2023-09-12',
      status: 'Inactive',
      notes: 'Needs calibration'
    }
  ]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validate form
    if (!formData.equipment || !formData.room || !formData.bed) {
      toast({
        title: "Please select equipment, room and bed",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Find selected equipment and room details
    const selectedEquipment = equipmentList.find(eq => eq.id === parseInt(formData.equipment));
    const selectedRoom = rooms.find(room => room.id === parseInt(formData.room));
    
    // Add new mapping to the list
    const newMapping = {
      id: Date.now(),
      equipment: selectedEquipment,
      room: selectedRoom,
      bed: formData.bed,
      assignedDate: formData.assignmentDate,
      status: formData.status,
      notes: formData.notes
    };
    
    setMappings([...mappings, newMapping]);
    
    toast({
      title: "Equipment mapped successfully",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    
    // Reset form
    setFormData({
      equipment: '',
      room: '',
      bed: '',
      assignmentDate: new Date().toISOString().split('T')[0],
      notes: '',
      status: 'Active'
    });
  };

  const handleDelete = (id) => {
    setMappings(mappings.filter(mapping => mapping.id !== id));
    toast({
      title: "Mapping removed successfully",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
  };

  const handleStatusChange = (id, newStatus) => {
    setMappings(mappings.map(mapping => 
      mapping.id === id ? { ...mapping, status: newStatus } : mapping
    ));
    
    toast({
      title: `Status updated to ${newStatus}`,
      status: "success",
      duration: 2000,
      isClosable: true,
    });
  };

  const filteredMappings = mappings.filter(mapping => {
    const matchesSearch = mapping.equipment.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         mapping.room.number.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         mapping.bed.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesDepartment = selectedDepartment === 'All' || mapping.room.department === selectedDepartment;
    
    return matchesSearch && matchesDepartment;
  });

  const getStatusColor = (status) => {
    switch(status) {
      case 'Active': return 'green';
      case 'Inactive': return 'red';
      case 'Maintenance': return 'orange';
      default: return 'gray';
    }
  };

  // Get available beds for selected room
  const availableBeds = formData.room ? 
    rooms.find(room => room.id === parseInt(formData.room))?.beds || [] : [];

  return (
    <Box bg="gray.50" minH="100vh" py={8}>
      <Container maxW="container.xl" px={{ base: 4, md: 8 }}>
        <Box mb={6}>
          <Heading as="h1" size="xl" mb={2} color="gray.700" display="flex" alignItems="center">
            <Icon as={FiMapPin} mr={3} color="blue.500" /> Equipment Mapping
          </Heading>
          <Text fontSize="lg" color="gray.600">
            Assign medical equipment to specific rooms and beds
          </Text>
        </Box>

        <Grid templateColumns={{ base: "1fr", lg: "1fr 2fr" }} gap={6}>
          {/* Form Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.200">
              <CardHeader bg="blue.50" py={3}>
                <Heading as="h2" size="sm" color="blue.700" display="flex" alignItems="center">
                  <Icon as={FiPlus} mr={2} /> Assign Equipment
                </Heading>
              </CardHeader>
              <CardBody>
                <form onSubmit={handleSubmit}>
                  <Stack spacing={4}>
                    <FormControl isRequired>
                      <FormLabel fontSize="sm">Select Equipment</FormLabel>
                      <Select 
                        name="equipment" 
                        value={formData.equipment} 
                        onChange={handleInputChange}
                        placeholder="Choose equipment"
                        size="sm"
                        focusBorderColor="blue.500"
                      >
                        {equipmentList
                          .filter(eq => eq.status === 'Available')
                          .map(equipment => (
                            <option key={equipment.id} value={equipment.id}>
                              {equipment.name} ({equipment.department})
                            </option>
                          ))
                        }
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="sm">Select Room</FormLabel>
                      <Select 
                        name="room" 
                        value={formData.room} 
                        onChange={handleInputChange}
                        placeholder="Choose room"
                        size="sm"
                        focusBorderColor="blue.500"
                      >
                        {rooms.map(room => (
                          <option key={room.id} value={room.id}>
                            {room.number} ({room.type} - {room.department})
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="sm">Select Bed</FormLabel>
                      <Select 
                        name="bed" 
                        value={formData.bed} 
                        onChange={handleInputChange}
                        placeholder="Choose bed"
                        size="sm"
                        focusBorderColor="blue.500"
                        isDisabled={!formData.room}
                      >
                        {availableBeds.map(bed => (
                          <option key={bed} value={bed}>{bed}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Assignment Date</FormLabel>
                      <Input
                        type="date"
                        name="assignmentDate"
                        value={formData.assignmentDate}
                        onChange={handleInputChange}
                        size="sm"
                        focusBorderColor="blue.500"
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Status</FormLabel>
                      <Select 
                        name="status" 
                        value={formData.status} 
                        onChange={handleInputChange}
                        size="sm"
                        focusBorderColor="blue.500"
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Maintenance">Maintenance</option>
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Notes</FormLabel>
                      <Input
                        name="notes"
                        value={formData.notes}
                        onChange={handleInputChange}
                        placeholder="Additional notes..."
                        size="sm"
                        focusBorderColor="blue.500"
                      />
                    </FormControl>

                    <Button type="submit" colorScheme="blue" size="sm" width="full" mt={2}>
                      Assign Equipment
                    </Button>
                  </Stack>
                </form>
              </CardBody>
            </Card>

            {/* Equipment Status Summary */}
            <Card shadow="md" borderWidth="1px" borderColor="gray.200" mt={4}>
              <CardHeader bg="blue.50" py={3}>
                <Heading as="h3" size="sm" color="blue.700">
                  Mapping Summary
                </Heading>
              </CardHeader>
              <CardBody>
                <Stack spacing={3}>
                  <Flex justify="space-between">
                    <Text fontSize="sm">Total Mappings</Text>
                    <Text fontSize="sm" fontWeight="bold">{mappings.length}</Text>
                  </Flex>
                  <Flex justify="space-between">
                    <Text fontSize="sm">Active Assignments</Text>
                    <Text fontSize="sm" fontWeight="bold" color="green.600">
                      {mappings.filter(m => m.status === 'Active').length}
                    </Text>
                  </Flex>
                  <Flex justify="space-between">
                    <Text fontSize="sm">Needs Maintenance</Text>
                    <Text fontSize="sm" fontWeight="bold" color="orange.600">
                      {mappings.filter(m => m.status === 'Maintenance').length}
                    </Text>
                  </Flex>
                  <Flex justify="space-between">
                    <Text fontSize="sm">Inactive</Text>
                    <Text fontSize="sm" fontWeight="bold" color="red.600">
                      {mappings.filter(m => m.status === 'Inactive').length}
                    </Text>
                  </Flex>
                </Stack>
              </CardBody>
            </Card>
          </GridItem>

          {/* Table Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.200">
              <CardHeader bg="blue.50" py={3}>
                <Flex direction={{ base: "column", md: "row" }} justify="space-between" align={{ base: "flex-start", md: "center" }} gap={3}>
                  <Heading as="h2" size="sm" color="blue.700">
                    Equipment Assignments
                  </Heading>
                  
                  <HStack spacing={3}>
                    <Select 
                      size="sm" 
                      width="150px" 
                      value={selectedDepartment}
                      onChange={(e) => setSelectedDepartment(e.target.value)}
                    >
                      {departments.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </Select>
                    
                    <InputGroup width="200px" size="sm">
                      <InputLeftElement pointerEvents="none">
                        <FiSearch color="gray.500" size="14px" />
                      </InputLeftElement>
                      <Input 
                        placeholder="Search assignments..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        focusBorderColor="blue.500"
                        fontSize="sm"
                      />
                    </InputGroup>
                  </HStack>
                </Flex>
              </CardHeader>
              <CardBody>
                {filteredMappings.length === 0 ? (
                  <Box textAlign="center" py={6}>
                    <Icon as={FiMapPin} fontSize="2xl" color="gray.400" mb={2} />
                    <Text color="gray.500" fontSize="sm">No equipment assignments found.</Text>
                  </Box>
                ) : (
                  <Box overflowX="auto">
                    <Table variant="simple" size="sm">
                      <Thead>
                        <Tr>
                          <Th px={2} py={2} fontSize="xs">Equipment</Th>
                          <Th px={2} py={2} fontSize="xs">Room</Th>
                          <Th px={2} py={2} fontSize="xs">Bed</Th>
                          <Th px={2} py={2} fontSize="xs">Assigned</Th>
                          <Th px={2} py={2} fontSize="xs">Status</Th>
                          <Th px={2} py={2} fontSize="xs">Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredMappings.map(mapping => (
                          <Tr key={mapping.id} _hover={{ bg: "gray.50" }}>
                            <Td px={2} py={3}>
                              <Text fontWeight="medium" fontSize="xs">{mapping.equipment.name}</Text>
                              <Text fontSize="xs" color="gray.600">{mapping.equipment.category}</Text>
                            </Td>
                            <Td px={2} py={3}>
                              <Text fontSize="xs">Room {mapping.room.number}</Text>
                              <Text fontSize="xs" color="gray.600">{mapping.room.department}</Text>
                            </Td>
                            <Td px={2} py={3}>
                              <Tag size="sm" colorScheme="blue" borderRadius="full">
                                <TagLabel>{mapping.bed}</TagLabel>
                              </Tag>
                            </Td>
                            <Td px={2} py={3}>
                              <Text fontSize="xs">{mapping.assignedDate}</Text>
                            </Td>
                            <Td px={2} py={3}>
                              <Badge 
                                colorScheme={getStatusColor(mapping.status)} 
                                fontSize="2xs" 
                                px={2}
                                py={1}
                                borderRadius="md"
                                cursor="pointer"
                                onClick={() => handleStatusChange(
                                  mapping.id, 
                                  mapping.status === 'Active' ? 'Inactive' : 'Active'
                                )}
                              >
                                {mapping.status}
                              </Badge>
                            </Td>
                            <Td px={2} py={3}>
                              <HStack spacing={1}>
                                <IconButton
                                  icon={<FiInfo size="12px" />}
                                  size="xs"
                                  colorScheme="blue"
                                  variant="ghost"
                                  aria-label="View details"
                                />
                                <IconButton
                                  icon={<FiEdit size="12px" />}
                                  size="xs"
                                  colorScheme="green"
                                  variant="ghost"
                                  aria-label="Edit mapping"
                                />
                                <IconButton
                                  icon={<FiTrash2 size="12px" />}
                                  size="xs"
                                  colorScheme="red"
                                  variant="ghost"
                                  onClick={() => handleDelete(mapping.id)}
                                  aria-label="Delete mapping"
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

            {/* Department Overview */}
            <Card shadow="md" borderWidth="1px" borderColor="gray.200" mt={4}>
              <CardHeader bg="blue.50" py={3}>
                <Heading as="h3" size="sm" color="blue.700">
                  Department Overview
                </Heading>
              </CardHeader>
              <CardBody>
                <Grid templateColumns={{ base: "repeat(2, 1fr)", md: "repeat(3, 1fr)" }} gap={3}>
                  {departments.filter(dept => dept !== 'All').map(dept => {
                    const deptMappings = mappings.filter(m => m.room.department === dept);
                    const activeMappings = deptMappings.filter(m => m.status === 'Active');
                    
                    return (
                      <Box key={dept} p={3} bg="gray.50" borderRadius="md">
                        <Text fontSize="sm" fontWeight="bold">{dept}</Text>
                        <Text fontSize="xs" color="gray.600">
                          {activeMappings.length} active of {deptMappings.length} total
                        </Text>
                      </Box>
                    );
                  })}
                </Grid>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>
      </Container>
    </Box>
  );
};

export default EquipmentMapping;