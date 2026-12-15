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
  Switch,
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
  Tag,
  Flex,
  Icon,
  Divider,
  useBreakpointValue
} from '@chakra-ui/react';
import { 
  FiPlus, 
  FiSearch, 
  FiEdit, 
  FiTrash2, 
  FiDollarSign, 
  FiHome, 
  FiLayers,  
  FiClock,
  FiTrendingUp,
  FiCheckCircle,
  FiXCircle
} from 'react-icons/fi';
import { FaBuilding } from "react-icons/fa";


const TariffMaster = () => {
  const [formData, setFormData] = useState({
    building: '',
    floor: '',
    department: '',
    roomNo: '',
    bedType: '',
    dailyRate: '',
    hourlyRate: '',
    isActive: true
  });
  
  const [searchTerm, setSearchTerm] = useState('');
  const toast = useToast();
  const isMobile = useBreakpointValue({ base: true, md: false });

  // Sample data for dropdowns
  const buildings = ['Main Building', 'Annex Building', 'ICU Block', 'Private Wing', 'Pediatric Center'];
  const floors = {
    'Main Building': ['Ground Floor', 'First Floor', 'Second Floor', 'Third Floor'],
    'Annex Building': ['Ground Floor', 'First Floor'],
    'ICU Block': ['Ground Floor', 'First Floor'],
    'Private Wing': ['First Floor', 'Second Floor'],
    'Pediatric Center': ['Ground Floor', 'First Floor']
  };
  const departments = ['General Ward', 'ICU', 'Pediatrics', 'Maternity', 'Orthopedics', 'Cardiology', 'Oncology'];
  const rooms = {
    'Ground Floor': ['101', '102', '103', '104', '105'],
    'First Floor': ['201', '202', '203', '204', '205'],
    'Second Floor': ['301', '302', '303', '304', '305'],
    'Third Floor': ['401', '402', '403', '404', '405']
  };
  const bedTypes = ['General Bed', 'ICU Bed', 'Deluxe Bed', 'VIP Bed', 'Pediatric Bed', 'Isolation Bed', 'Bariatric Bed'];

  // Pre-entered tariff data
  const [tariffs, setTariffs] = useState([
    {
      id: 1,
      building: 'Main Building',
      floor: 'First Floor',
      department: 'General Ward',
      roomNo: '201',
      bedType: 'General Bed',
      dailyRate: '2500',
      hourlyRate: '150',
      isActive: true,
      createdAt: '2023-05-15'
    },
    {
      id: 2,
      building: 'ICU Block',
      floor: 'Ground Floor',
      department: 'ICU',
      roomNo: '101',
      bedType: 'ICU Bed',
      dailyRate: '8500',
      hourlyRate: '500',
      isActive: true,
      createdAt: '2023-06-20'
    },
    {
      id: 3,
      building: 'Private Wing',
      floor: 'Second Floor',
      department: 'Maternity',
      roomNo: '304',
      bedType: 'Deluxe Bed',
      dailyRate: '6000',
      hourlyRate: '350',
      isActive: true,
      createdAt: '2023-07-10'
    },
    {
      id: 4,
      building: 'Annex Building',
      floor: 'First Floor',
      department: 'Orthopedics',
      roomNo: '202',
      bedType: 'Bariatric Bed',
      dailyRate: '4500',
      hourlyRate: '280',
      isActive: false,
      createdAt: '2023-08-05'
    }
  ]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validate form
    if (!formData.building || !formData.floor || !formData.department || 
        !formData.roomNo || !formData.bedType || (!formData.dailyRate && !formData.hourlyRate)) {
      toast({
        title: "Please fill all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Add new tariff to the list
    const newTariff = {
      id: Date.now(),
      ...formData,
      createdAt: new Date().toLocaleDateString()
    };
    
    setTariffs([...tariffs, newTariff]);
    
    toast({
      title: "Tariff added successfully",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    
    // Reset form
    setFormData({
      building: '',
      floor: '',
      department: '',
      roomNo: '',
      bedType: '',
      dailyRate: '',
      hourlyRate: '',
      isActive: true
    });
  };

  const handleDelete = (id) => {
    setTariffs(tariffs.filter(tariff => tariff.id !== id));
    toast({
      title: "Tariff deleted successfully",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
  };

  const filteredTariffs = tariffs.filter(tariff => 
    tariff.building.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tariff.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tariff.bedType.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tariff.roomNo.includes(searchTerm)
  );

  return (
    <Box bg="gray.50" minH="100vh" py={8}>
      <Container maxW="container.xl" bg="white" p={8} borderRadius="xl" boxShadow="md">
        <Box mb={8}>
          <Heading as="h1" size="xl" mb={2} color="gray.700" display="flex" alignItems="center">
            <Icon as={FiTrendingUp} mr={3} color="blue.500" /> Tariff Master
          </Heading>
          <Text fontSize="lg" color="gray.600">
            Configure charges per room and bed type (daily/hourly rates in ₹)
          </Text>
        </Box>

        <Grid templateColumns={{ base: "1fr", lg: "1fr 2fr" }} gap={8}>
          {/* Form Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.100" borderRadius="xl">
              <CardHeader bg="blue.50" py={4} borderTopRadius="xl">
                <Heading as="h2" size="md" color="blue.700" display="flex" alignItems="center">
                  <Icon as={FiPlus} mr={2} /> Add New Tariff
                </Heading>
              </CardHeader>
              <CardBody>
                <form onSubmit={handleSubmit}>
                  <Stack spacing={4}>
                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FaBuilding} mr={2} /> Building
                      </FormLabel>
                      <Select 
                        name="building" 
                        value={formData.building} 
                        onChange={handleInputChange}
                        placeholder="Select Building"
                        size="md"
                        focusBorderColor="blue.500"
                      >
                        {buildings.map(building => (
                          <option key={building} value={building}>{building}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiLayers} mr={2} /> Floor
                      </FormLabel>
                      <Select 
                        name="floor" 
                        value={formData.floor} 
                        onChange={handleInputChange}
                        placeholder="Select Floor"
                        size="md"
                        isDisabled={!formData.building}
                        focusBorderColor="blue.500"
                      >
                        {formData.building && floors[formData.building]?.map(floor => (
                          <option key={floor} value={floor}>{floor}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiHome} mr={2} /> Department
                      </FormLabel>
                      <Select 
                        name="department" 
                        value={formData.department} 
                        onChange={handleInputChange}
                        placeholder="Select Department"
                        size="md"
                        focusBorderColor="blue.500"
                      >
                        {departments.map(dept => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiHome} mr={2} /> Room Number
                      </FormLabel>
                      <Select 
                        name="roomNo" 
                        value={formData.roomNo} 
                        onChange={handleInputChange}
                        placeholder="Select Room"
                        size="md"
                        isDisabled={!formData.floor}
                        focusBorderColor="blue.500"
                      >
                        {formData.floor && rooms[formData.floor]?.map(room => (
                          <option key={room} value={room}>{room}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiHome} mr={2} /> Bed Type
                      </FormLabel>
                      <Select 
                        name="bedType" 
                        value={formData.bedType} 
                        onChange={handleInputChange}
                        placeholder="Select Bed Type"
                        size="md"
                        focusBorderColor="blue.500"
                      >
                        {bedTypes.map(bed => (
                          <option key={bed} value={bed}>{bed}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4}>
                      <FormControl>
                        <FormLabel display="flex" alignItems="center">
                          <Icon as={FiDollarSign} mr={2} /> Daily Rate (₹)
                        </FormLabel>
                        <InputGroup>
                          <InputLeftElement pointerEvents="none" color="gray.500">
                            ₹
                          </InputLeftElement>
                          <Input
                            type="number"
                            name="dailyRate"
                            value={formData.dailyRate}
                            onChange={handleInputChange}
                            placeholder="0.00"
                            focusBorderColor="blue.500"
                          />
                        </InputGroup>
                      </FormControl>

                      <FormControl>
                        <FormLabel display="flex" alignItems="center">
                          <Icon as={FiClock} mr={2} /> Hourly Rate (₹)
                        </FormLabel>
                        <InputGroup>
                          <InputLeftElement pointerEvents="none" color="gray.500">
                            ₹
                          </InputLeftElement>
                          <Input
                            type="number"
                            name="hourlyRate"
                            value={formData.hourlyRate}
                            onChange={handleInputChange}
                            placeholder="0.00"
                            focusBorderColor="blue.500"
                          />
                        </InputGroup>
                      </FormControl>
                    </Grid>

                    <FormControl display="flex" alignItems="center">
                      <FormLabel mb="0">Active Status</FormLabel>
                      <Switch 
                        name="isActive" 
                        isChecked={formData.isActive} 
                        onChange={handleInputChange}
                        colorScheme="blue"
                        size="lg"
                      />
                    </FormControl>

                    <Button type="submit" colorScheme="blue" size="lg" width="full" mt={4}>
                      Add Tariff
                    </Button>
                  </Stack>
                </form>
              </CardBody>
            </Card>
          </GridItem>

          {/* Table Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.100" borderRadius="xl">
              <CardHeader bg="blue.50" py={4} borderTopRadius="xl">
                <Flex direction={{ base: "column", md: "row" }} justify="space-between" align={{ base: "flex-start", md: "center" }}>
                  <Heading as="h2" size="md" color="blue.700" mb={{ base: 4, md: 0 }}>
                    Configured Tariffs
                  </Heading>
                  <InputGroup width={{ base: "100%", md: "300px" }}>
                    <InputLeftElement pointerEvents="none">
                      <FiSearch color="gray.500" />
                    </InputLeftElement>
                    <Input 
                      placeholder="Search tariffs..." 
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      focusBorderColor="blue.500"
                    />
                  </InputGroup>
                </Flex>
              </CardHeader>
              <CardBody>
                {filteredTariffs.length === 0 ? (
                  <Box textAlign="center" py={10}>
                    <Icon as={FiTrendingUp} fontSize="4xl" color="gray.400" mb={4} />
                    <Text color="gray.500">No tariffs found. Add a new tariff to see it listed here.</Text>
                  </Box>
                ) : (
                  <Box overflowX="auto">
                    <Table variant="simple" size="md">
                      <Thead>
                        <Tr>
                          <Th>Building/Room</Th>
                          <Th>Department</Th>
                          <Th>Bed Type</Th>
                          <Th isNumeric>Daily (₹)</Th>
                          <Th isNumeric>Hourly (₹)</Th>
                          <Th>Status</Th>
                          <Th>Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredTariffs.map(tariff => (
                          <Tr key={tariff.id} _hover={{ bg: "gray.50" }} transition="background 0.2s">
                            <Td>
                              <Text fontWeight="medium">{tariff.building}</Text>
                              <Text fontSize="sm" color="gray.600">Room {tariff.roomNo}</Text>
                            </Td>
                            <Td>
                              <Tag size="md" colorScheme="blue" borderRadius="full">
                                {tariff.department}
                              </Tag>
                            </Td>
                            <Td>{tariff.bedType}</Td>
                            <Td isNumeric>
                              <Text fontWeight="bold">₹{tariff.dailyRate}</Text>
                            </Td>
                            <Td isNumeric>
                              <Text fontWeight="bold">₹{tariff.hourlyRate}</Text>
                            </Td>
                            <Td>
                              <Badge 
                                colorScheme={tariff.isActive ? 'green' : 'red'} 
                                fontSize="0.8em" 
                                p={1} 
                                borderRadius="md"
                                display="flex" 
                                alignItems="center" 
                                justifyContent="center"
                                width="90px"
                              >
                                {tariff.isActive ? (
                                  <>
                                    <Icon as={FiCheckCircle} mr={1} /> Active
                                  </>
                                ) : (
                                  <>
                                    <Icon as={FiXCircle} mr={1} /> Inactive
                                  </>
                                )}
                              </Badge>
                            </Td>
                            <Td>
                              <HStack spacing={2}>
                                <IconButton
                                  icon={<FiEdit />}
                                  size="sm"
                                  colorScheme="blue"
                                  variant="outline"
                                  aria-label="Edit tariff"
                                />
                                <IconButton
                                  icon={<FiTrash2 />}
                                  size="sm"
                                  colorScheme="red"
                                  variant="outline"
                                  onClick={() => handleDelete(tariff.id)}
                                  aria-label="Delete tariff"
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

            {/* Statistics Section */}
            <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={4} mt={6}>
              <Box bg="blue.50" p={4} borderRadius="lg" borderWidth="1px" borderColor="blue.100">
                <Text fontWeight="bold" color="gray.600">Total Tariffs</Text>
                <Text fontSize="2xl" fontWeight="bold" color="blue.600">{tariffs.length}</Text>
              </Box>
              <Box bg="green.50" p={4} borderRadius="lg" borderWidth="1px" borderColor="green.100">
                <Text fontWeight="bold" color="gray.600">Active Tariffs</Text>
                <Text fontSize="2xl" fontWeight="bold" color="green.600">
                  {tariffs.filter(t => t.isActive).length}
                </Text>
              </Box>
              <Box bg="purple.50" p={4} borderRadius="lg" borderWidth="1px" borderColor="purple.100">
                <Text fontWeight="bold" color="gray.600">Average Daily Rate</Text>
                <Text fontSize="2xl" fontWeight="bold" color="purple.600">
                  ₹{(tariffs.reduce((sum, t) => sum + parseInt(t.dailyRate || 0), 0) / (tariffs.length || 1)).toFixed(2)}
                </Text>
              </Box>
            </Grid>
          </GridItem>
        </Grid>
      </Container>
    </Box>
  );
};

export default TariffMaster;