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
  useBreakpointValue,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Checkbox,
  CheckboxGroup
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
  FiXCircle,
  FiShield,
  FiMap
} from 'react-icons/fi';

const InsuranceMapping = () => {
  const [formData, setFormData] = useState({
    roomCategory: '',
    bedCategory: '',
    insuranceProvider: '',
    insurancePlan: '',
    coveragePercentage: '',
    maxCoverageAmount: '',
    coPayRequired: false,
    coPayAmount: '',
    isActive: true
  });
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlans, setSelectedPlans] = useState([]);
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isMobile = useBreakpointValue({ base: true, md: false });

  // Sample data for dropdowns
  const roomCategories = ['General Ward', 'Semi Private', 'Private Room', 'Deluxe Room', 'ICU', 'Pediatric Ward', 'Maternity Suite'];
  const bedCategories = ['General Bed', 'ICU Bed', 'Pediatric Bed', 'Maternity Bed', 'Deluxe Bed', 'VIP Bed', 'Isolation Bed'];
  const insuranceProviders = ['ICICI Lombard', 'HDFC Ergo', 'Bajaj Allianz', 'Star Health', 'New India Assurance', 'United India', 'National Insurance'];
  
  const insurancePlans = {
    'ICICI Lombard': ['Health Advantage Plus', 'Complete Health Insurance', 'Senior Citizen Plan'],
    'HDFC Ergo': ['Optima Restore', 'MyHealth Suraksha', 'Critical Care'],
    'Bajaj Allianz': ['Health Guard', 'Extra Care', 'Silver Health'],
    'Star Health': ['Comprehensive Insurance', 'Mediclassic', 'Young Star'],
    'New India Assurance': ['Mediclaim', 'Family Floater', 'Senior Citizen Health Insurance'],
    'United India': ['Family Medicare', 'Individual Mediclaim', 'Unit Top-Up'],
    'National Insurance': ['National Mediclaim', 'Varistha Mediclaim', 'Senior Citizen Mediclaim']
  };

  // Pre-entered mapping data
  const [mappings, setMappings] = useState([
    {
      id: 1,
      roomCategory: 'ICU',
      bedCategory: 'ICU Bed',
      insuranceProvider: 'ICICI Lombard',
      insurancePlan: 'Health Advantage Plus',
      coveragePercentage: '80%',
      maxCoverageAmount: '5000',
      coPayRequired: true,
      coPayAmount: '1000',
      isActive: true,
      createdAt: '2023-05-15'
    },
    {
      id: 2,
      roomCategory: 'Private Room',
      bedCategory: 'Deluxe Bed',
      insuranceProvider: 'HDFC Ergo',
      insurancePlan: 'Optima Restore',
      coveragePercentage: '100%',
      maxCoverageAmount: '7500',
      coPayRequired: false,
      coPayAmount: '0',
      isActive: true,
      createdAt: '2023-06-20'
    },
    {
      id: 3,
      roomCategory: 'General Ward',
      bedCategory: 'General Bed',
      insuranceProvider: 'Star Health',
      insurancePlan: 'Mediclassic',
      coveragePercentage: '90%',
      maxCoverageAmount: '3000',
      coPayRequired: true,
      coPayAmount: '500',
      isActive: true,
      createdAt: '2023-07-10'
    },
    {
      id: 4,
      roomCategory: 'Maternity Suite',
      bedCategory: 'Maternity Bed',
      insuranceProvider: 'Bajaj Allianz',
      insurancePlan: 'Health Guard',
      coveragePercentage: '85%',
      maxCoverageAmount: '10000',
      coPayRequired: true,
      coPayAmount: '1500',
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
    if (!formData.roomCategory || !formData.bedCategory || !formData.insuranceProvider || 
        !formData.insurancePlan || !formData.coveragePercentage) {
      toast({
        title: "Please fill all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Add new mapping to the list
    const newMapping = {
      id: Date.now(),
      ...formData,
      createdAt: new Date().toLocaleDateString()
    };
    
    setMappings([...mappings, newMapping]);
    
    toast({
      title: "Insurance mapping added successfully",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    
    // Reset form
    setFormData({
      roomCategory: '',
      bedCategory: '',
      insuranceProvider: '',
      insurancePlan: '',
      coveragePercentage: '',
      maxCoverageAmount: '',
      coPayRequired: false,
      coPayAmount: '',
      isActive: true
    });
  };

  const handleDelete = (id) => {
    setMappings(mappings.filter(mapping => mapping.id !== id));
    toast({
      title: "Mapping deleted successfully",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
  };

  const filteredMappings = mappings.filter(mapping => 
    mapping.roomCategory.toLowerCase().includes(searchTerm.toLowerCase()) ||
    mapping.bedCategory.toLowerCase().includes(searchTerm.toLowerCase()) ||
    mapping.insuranceProvider.toLowerCase().includes(searchTerm.toLowerCase()) ||
    mapping.insurancePlan.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Box bg="gray.50" minH="100vh" py={8}>
      <Container maxW="container.xl" bg="white" p={8} borderRadius="xl" boxShadow="md">
        <Box mb={8}>
          <Heading as="h1" size="xl" mb={2} color="gray.700" display="flex" alignItems="center">
            <Icon as={FiMap} mr={3} color="blue.500" /> Insurance Mapping
          </Heading>
          <Text fontSize="lg" color="gray.600">
            Map room and bed categories to insurance plans and coverage details
          </Text>
        </Box>

        <Grid templateColumns={{ base: "1fr", lg: "1fr 2fr" }} gap={8}>
          {/* Form Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.100" borderRadius="xl">
              <CardHeader bg="blue.50" py={4} borderTopRadius="xl">
                <Heading as="h2" size="md" color="blue.700" display="flex" alignItems="center">
                  <Icon as={FiPlus} mr={2} /> Add New Mapping
                </Heading>
              </CardHeader>
              <CardBody>
                <form onSubmit={handleSubmit}>
                  <Stack spacing={4}>
                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiHome} mr={2} /> Room Category
                      </FormLabel>
                      <Select 
                        name="roomCategory" 
                        value={formData.roomCategory} 
                        onChange={handleInputChange}
                        placeholder="Select Room Category"
                        size="md"
                        focusBorderColor="blue.500"
                      >
                        {roomCategories.map(category => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiHome} mr={2} /> Bed Category
                      </FormLabel>
                      <Select 
                        name="bedCategory" 
                        value={formData.bedCategory} 
                        onChange={handleInputChange}
                        placeholder="Select Bed Category"
                        size="md"
                        focusBorderColor="blue.500"
                      >
                        {bedCategories.map(category => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiShield} mr={2} /> Insurance Provider
                      </FormLabel>
                      <Select 
                        name="insuranceProvider" 
                        value={formData.insuranceProvider} 
                        onChange={handleInputChange}
                        placeholder="Select Insurance Provider"
                        size="md"
                        focusBorderColor="blue.500"
                      >
                        {insuranceProviders.map(provider => (
                          <option key={provider} value={provider}>{provider}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel display="flex" alignItems="center">
                        <Icon as={FiShield} mr={2} /> Insurance Plan
                      </FormLabel>
                      <Select 
                        name="insurancePlan" 
                        value={formData.insurancePlan} 
                        onChange={handleInputChange}
                        placeholder="Select Insurance Plan"
                        size="md"
                        isDisabled={!formData.insuranceProvider}
                        focusBorderColor="blue.500"
                      >
                        {formData.insuranceProvider && insurancePlans[formData.insuranceProvider]?.map(plan => (
                          <option key={plan} value={plan}>{plan}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4}>
                      <FormControl isRequired>
                        <FormLabel>Coverage Percentage</FormLabel>
                        <InputGroup>
                          <Input
                            type="number"
                            name="coveragePercentage"
                            value={formData.coveragePercentage}
                            onChange={handleInputChange}
                            placeholder="0"
                            focusBorderColor="blue.500"
                            max="100"
                            min="0"
                          />
                          <InputLeftElement pointerEvents="none" color="gray.500" width="14">
                            %
                          </InputLeftElement>
                        </InputGroup>
                      </FormControl>

                      <FormControl>
                        <FormLabel>Max Coverage (₹)</FormLabel>
                        <InputGroup>
                          <InputLeftElement pointerEvents="none" color="gray.500">
                            ₹
                          </InputLeftElement>
                          <Input
                            type="number"
                            name="maxCoverageAmount"
                            value={formData.maxCoverageAmount}
                            onChange={handleInputChange}
                            placeholder="0.00"
                            focusBorderColor="blue.500"
                          />
                        </InputGroup>
                      </FormControl>
                    </Grid>

                    <FormControl display="flex" alignItems="center">
                      <FormLabel mb="0">Co-payment Required</FormLabel>
                      <Switch 
                        name="coPayRequired" 
                        isChecked={formData.coPayRequired} 
                        onChange={handleInputChange}
                        colorScheme="blue"
                        size="lg"
                      />
                    </FormControl>

                    {formData.coPayRequired && (
                      <FormControl>
                        <FormLabel>Co-payment Amount (₹)</FormLabel>
                        <InputGroup>
                          <InputLeftElement pointerEvents="none" color="gray.500">
                            ₹
                          </InputLeftElement>
                          <Input
                            type="number"
                            name="coPayAmount"
                            value={formData.coPayAmount}
                            onChange={handleInputChange}
                            placeholder="0.00"
                            focusBorderColor="blue.500"
                          />
                        </InputGroup>
                      </FormControl>
                    )}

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
                      Add Mapping
                    </Button>
                  </Stack>
                </form>
              </CardBody>
            </Card>

            {/* Quick Stats */}
            <Card shadow="md" borderWidth="1px" borderColor="gray.100" borderRadius="xl" mt={6}>
              <CardHeader bg="blue.50" py={4} borderTopRadius="xl">
                <Heading as="h3" size="sm" color="blue.700">
                  Mapping Statistics
                </Heading>
              </CardHeader>
              <CardBody>
                <Stack spacing={3}>
                  <Flex justify="space-between">
                    <Text>Total Mappings</Text>
                    <Text fontWeight="bold">{mappings.length}</Text>
                  </Flex>
                  <Flex justify="space-between">
                    <Text>Active Mappings</Text>
                    <Text fontWeight="bold" color="green.600">
                      {mappings.filter(m => m.isActive).length}
                    </Text>
                  </Flex>
                  <Flex justify="space-between">
                    <Text>Inactive Mappings</Text>
                    <Text fontWeight="bold" color="red.600">
                      {mappings.filter(m => !m.isActive).length}
                    </Text>
                  </Flex>
                </Stack>
              </CardBody>
            </Card>
          </GridItem>

          {/* Table Section */}
          <GridItem>
            <Card shadow="md" borderWidth="1px" borderColor="gray.100" borderRadius="xl">
              <CardHeader bg="blue.50" py={4} borderTopRadius="xl">
                <Flex direction={{ base: "column", md: "row" }} justify="space-between" align={{ base: "flex-start", md: "center" }}>
                  <Heading as="h2" size="md" color="blue.700" mb={{ base: 4, md: 0 }}>
                    Insurance Mappings
                  </Heading>
                  <InputGroup width={{ base: "100%", md: "300px" }}>
                    <InputLeftElement pointerEvents="none">
                      <FiSearch color="gray.500" />
                    </InputLeftElement>
                    <Input 
                      placeholder="Search mappings..." 
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      focusBorderColor="blue.500"
                    />
                  </InputGroup>
                </Flex>
              </CardHeader>
              <CardBody>
                {filteredMappings.length === 0 ? (
                  <Box textAlign="center" py={10}>
                    <Icon as={FiMap} fontSize="4xl" color="gray.400" mb={4} />
                    <Text color="gray.500">No mappings found. Add a new mapping to see it listed here.</Text>
                  </Box>
                ) : (
                  <Box overflowX="auto">
                    <Table variant="simple" size="md">
                      <Thead>
                        <Tr>
                          <Th>Room/Bed Category</Th>
                          <Th>Insurance Details</Th>
                          <Th>Coverage</Th>
                          <Th>Co-pay</Th>
                          <Th>Status</Th>
                          <Th>Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredMappings.map(mapping => (
                          <Tr key={mapping.id} _hover={{ bg: "gray.50" }} transition="background 0.2s">
                            <Td>
                              <Text fontWeight="medium">{mapping.roomCategory}</Text>
                              <Text fontSize="sm" color="gray.600">{mapping.bedCategory}</Text>
                            </Td>
                            <Td>
                              <Text fontWeight="medium">{mapping.insuranceProvider}</Text>
                              <Text fontSize="sm" color="gray.600">{mapping.insurancePlan}</Text>
                            </Td>
                            <Td>
                              <Text fontWeight="bold">{mapping.coveragePercentage}</Text>
                              <Text fontSize="sm" color="gray.600">Max: ₹{mapping.maxCoverageAmount}</Text>
                            </Td>
                            <Td>
                              {mapping.coPayRequired ? (
                                <Text fontWeight="bold">₹{mapping.coPayAmount}</Text>
                              ) : (
                                <Text fontSize="sm" color="gray.500">Not required</Text>
                              )}
                            </Td>
                            <Td>
                              <Badge 
                                colorScheme={mapping.isActive ? 'green' : 'red'} 
                                fontSize="0.8em" 
                                p={1} 
                                borderRadius="md"
                                display="flex" 
                                alignItems="center" 
                                justifyContent="center"
                                width="90px"
                              >
                                {mapping.isActive ? (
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
                                  aria-label="Edit mapping"
                                />
                                <IconButton
                                  icon={<FiTrash2 />}
                                  size="sm"
                                  colorScheme="red"
                                  variant="outline"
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

            {/* Insurance Provider Summary */}
            <Card shadow="md" borderWidth="1px" borderColor="gray.100" borderRadius="xl" mt={6}>
              <CardHeader bg="blue.50" py={4} borderTopRadius="xl">
                <Heading as="h3" size="md" color="blue.700">
                  Insurance Provider Coverage
                </Heading>
              </CardHeader>
              <CardBody>
                <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                  {insuranceProviders.slice(0, 4).map(provider => (
                    <Box key={provider} p={4} bg="gray.50" borderRadius="md">
                      <Text fontWeight="bold" mb={2}>{provider}</Text>
                      <Text fontSize="sm" color="gray.600">
                        {mappings.filter(m => m.insuranceProvider === provider && m.isActive).length} active mappings
                      </Text>
                    </Box>
                  ))}
                </Grid>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>
      </Container>
    </Box>
  );
};

export default InsuranceMapping;