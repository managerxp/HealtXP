// IPDConversionPage.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Badge,
  Spinner,
  Alert,
  AlertIcon,
  Stat,
  StatLabel,
  StatNumber,
  StatGroup,
  Flex,
  Icon,
  Button,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useColorModeValue,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  ModalFooter,
  useDisclosure,
  SimpleGrid,
  useToast,
} from '@chakra-ui/react';

import {
  FiSearch,
  FiDownload,
  FiFileText,
  FiUser,
  FiCalendar,
} from 'react-icons/fi';

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDConversionPage = () => {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCase, setSelectedCase] = useState(null);
  const [convertingToIPD, setConvertingToIPD] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();

  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');

  useEffect(() => {
    fetchIPDConversionCases();
  }, []);

  const fetchIPDConversionCases = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BaseUrl}/casesheets/ipd-conversion`);
      const data = await response.json();
      
      if (data.success) {
        setCases(data.data);
      } else {
        setError('Failed to fetch data');
      }
    } catch (err) {
      setError('Error connecting to server');
      console.error('Error fetching IPD conversion cases:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredCases = cases.filter(item => {
    const matchesSearch = 
      `${item.first_name} ${item.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.casesheet_id.toString().includes(searchTerm) ||
      item.nursing_notes?.preferred_department?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || item.staus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status) => {
    const colors = {
      'open': 'green',
      'in-progress': 'blue',
      'closed': 'gray'
    };
    return colors[status] || 'purple';
  };

  const calculateAge = (dateOfBirth) => {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleConvertToIPD = async (casesheetId) => {
    try {
      setConvertingToIPD(true);
      
      // Prepare conversion data
      const conversionData = {
        created_by: localStorage.getItem('employee_id') || null,
        conversion_reason: 'Patient requires inpatient care based on clinical assessment',
        notes: 'Converted from OPD to IPD via dashboard'
      };
      
      const response = await fetch(`${BaseUrl}/casesheets/convert-to-ipd/${casesheetId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(conversionData),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Conversion Successful',
          description: 'Patient has been successfully converted to IPD and encounter recorded',
          status: 'success',
          duration: 5000,
          isClosable: true,
          position: 'top-right',
        });
        
        // Refresh the case list
        await fetchIPDConversionCases();
        
        // Close the modal
        onClose();
      } else {
        toast({
          title: 'Conversion Failed',
          description: data.message || 'Failed to convert patient to IPD',
          status: 'error',
          duration: 5000,
          isClosable: true,
          position: 'top-right',
        });
      }
    } catch (err) {
      console.error('Error converting to IPD:', err);
      toast({
        title: 'Error',
        description: 'An error occurred while converting to IPD',
        status: 'error',
        duration: 5000,
        isClosable: true,
        position: 'top-right',
      });
    } finally {
      setConvertingToIPD(false);
    }
  };

  if (loading) {
    return (
      <Flex h="100vh" align="center" justify="center">
        <VStack spacing={4}>
          <Spinner size="xl" thickness="4px" color="blue.500" />
          <Text color="gray.500">Loading IPD conversion cases...</Text>
        </VStack>
      </Flex>
    );
  }

  if (error) {
    return (
      <Container maxW="container.xl" py={10}>
        <Alert status="error" borderRadius="lg">
          <AlertIcon />
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Box bg={bgColor} minH="100vh" py={8}>
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch">
          {/* Header Section */}
          <Flex justify="space-between" align="center">
            <Box>
              <Heading size="lg" color="gray.700">IPD Conversion Dashboard</Heading>
              <Text color="gray.500" mt={1}>Manage patients requiring inpatient care</Text>
            </Box>
            {/* <Button
              leftIcon={<FiDownload />}
              colorScheme="blue"
              variant="outline"
              size="md"
            >
              Export Report
            </Button> */}
          </Flex>

          {/* Statistics Cards */}
          <StatGroup>
            <Stat
              px={4}
              py={3}
              bg={cardBg}
              shadow="sm"
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <StatLabel>Total Cases</StatLabel>
              <StatNumber>{cases.length}</StatNumber>
            </Stat>
            <Stat
              px={4}
              py={3}
              bg={cardBg}
              shadow="sm"
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <StatLabel>Open Cases</StatLabel>
              <StatNumber>{cases.filter(c => c.staus === 'open').length}</StatNumber>
            </Stat>
            <Stat
              px={4}
              py={3}
              bg={cardBg}
              shadow="sm"
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <StatLabel>Pending Review</StatLabel>
              <StatNumber>{cases.filter(c => c.staus === 'in-progress').length}</StatNumber>
            </Stat>
          </StatGroup>

          {/* Search and Filter Bar */}
          <Flex gap={4} direction={{ base: 'column', md: 'row' }}>
            <InputGroup flex={3}>
              <InputLeftElement pointerEvents="none">
                <Icon as={FiSearch} color="gray.400" />
              </InputLeftElement>
              <Input
                placeholder="Search by patient name, case ID, or department..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                bg={cardBg}
              />
            </InputGroup>
            <Select
              flex={1}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              bg={cardBg}
            >
              <option value="all">All Status</option>
              <option value="open">Open</option>
              <option value="in-progress">In Progress</option>
              <option value="closed">Closed</option>
            </Select>
          </Flex>

          {/* Table View */}
          <Box 
            bg={cardBg} 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor={borderColor} 
            overflow="auto"
            boxShadow="sm"
            maxW="100%"
          >
            <Table variant="simple" size="sm">
              <Thead bg="gray.50">
                <Tr>
                  <Th>Case ID</Th>
                  <Th>Patient Name</Th>
                  <Th>Age</Th>
                  <Th>Gender</Th>
                  <Th>Department</Th>
                  <Th>Doctor</Th>
                  <Th>Status</Th>
                  <Th>Created Date</Th>
                  <Th>Action</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredCases.map((item) => (
                  <Tr key={item.casesheet_id} _hover={{ bg: 'gray.50' }}>
                    <Td fontWeight="medium" whiteSpace="nowrap">#{item.casesheet_id}</Td>
                    <Td minW="150px">
                      <HStack>
                        <Icon as={FiUser} color="blue.500" />
                        <Text noOfLines={1}>{`${item.first_name} ${item.last_name}`}</Text>
                      </HStack>
                    </Td>
                    <Td whiteSpace="nowrap">{calculateAge(item.date_of_birth)} yrs</Td>
                    <Td>
                      <Badge colorScheme={item.gender === 'male' ? 'blue' : 'pink'}>
                        {item.gender}
                      </Badge>
                    </Td>
                    <Td minW="120px" maxW="150px">
                      <Text noOfLines={1}>{item.nursing_notes?.preferred_department || '—'}</Text>
                    </Td>
                    <Td minW="120px" maxW="180px">
                      <Text noOfLines={1}>{item.nursing_notes?.preferred_doctors?.[0]?.doctor_name || '—'}</Text>
                    </Td>
                    <Td whiteSpace="nowrap">
                      <Badge colorScheme={getStatusColor(item.staus)}>
                        {item.staus}
                      </Badge>
                    </Td>
                    <Td whiteSpace="nowrap">
                      <HStack>
                        <Icon as={FiCalendar} color="gray.400" />
                        <Text>{formatDate(item.created_at)}</Text>
                      </HStack>
                    </Td>
                    <Td minW="200px">
                      <HStack spacing={2}>
                        <Button
                          size="xs"
                          colorScheme="blue"
                          variant="outline"
                          leftIcon={<FiFileText />}
                          onClick={() => {
                            setSelectedCase(item);
                            onOpen();
                          }}
                        >
                          View
                        </Button>
                        <Button
                          size="xs"
                          colorScheme="green"
                          onClick={() => handleConvertToIPD(item.casesheet_id)}
                          isLoading={convertingToIPD}
                          loadingText="Converting"
                        >
                          Convert to IPD
                        </Button>
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>

          {filteredCases.length === 0 && (
            <Flex
              direction="column"
              align="center"
              justify="center"
              py={10}
              bg={cardBg}
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <Icon as={FiSearch} boxSize={12} color="gray.400" mb={4} />
              <Text fontSize="lg" fontWeight="medium" color="gray.600">
                No IPD conversion cases found
              </Text>
              <Text color="gray.500">
                Try adjusting your search or filter criteria
              </Text>
            </Flex>
          )}
        </VStack>
      </Container>

      {/* Case Details Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent maxH="90vh">
          <ModalHeader>
            <HStack>
              <Icon as={FiFileText} color="blue.500" />
              <Text noOfLines={1}>Case Sheet Details - #{selectedCase?.casesheet_id}</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6} overflowY="auto">
            {selectedCase && (
              <VStack spacing={4} align="stretch">
                {/* Patient Information */}
                <Box>
                  <Heading size="xs" color="gray.500" mb={2}>Patient Information</Heading>
                  <SimpleGrid columns={2} spacing={2}>
                    <Text fontSize="sm" fontWeight="bold">Name:</Text>
                    <Text fontSize="sm">{`${selectedCase.first_name} ${selectedCase.last_name}`}</Text>
                    <Text fontSize="sm" fontWeight="bold">Age/Gender:</Text>
                    <Text fontSize="sm">{calculateAge(selectedCase.date_of_birth)} years / {selectedCase.gender}</Text>
                    <Text fontSize="sm" fontWeight="bold">Department:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.preferred_department || 'Not specified'}</Text>
                    <Text fontSize="sm" fontWeight="bold">Doctor:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.preferred_doctors?.[0]?.doctor_name || 'Not assigned'}</Text>
                  </SimpleGrid>
                </Box>

                {/* Vital Signs */}
                <Box>
                  <Heading size="xs" color="gray.500" mb={2}>Vital Signs</Heading>
                  <SimpleGrid columns={2} spacing={2}>
                    <Text fontSize="sm" fontWeight="bold">Heart Rate:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.vital_signs?.heart_rate || '—'} bpm</Text>
                    <Text fontSize="sm" fontWeight="bold">Temperature:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.vital_signs?.temperature || '—'} °F</Text>
                    <Text fontSize="sm" fontWeight="bold">Blood Pressure:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.vital_signs?.blood_pressure || '—'}</Text>
                    <Text fontSize="sm" fontWeight="bold">O₂ Saturation:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.vital_signs?.oxygen_saturation || '—'}%</Text>
                  </SimpleGrid>
                </Box>

                {/* Medical Notes */}
                <Box>
                  <Heading size="xs" color="gray.500" mb={2}>Medical Information</Heading>
                  <Text fontSize="sm" fontWeight="bold">Diagnosis:</Text>
                  <Text fontSize="sm" mb={2}>{selectedCase.medical_notes?.diagnosis || 'No diagnosis recorded'}</Text>
                  <Text fontSize="sm" fontWeight="bold">Treatment Plan:</Text>
                  <Text fontSize="sm">{selectedCase.medical_notes?.treatment || 'No treatment plan'}</Text>
                </Box>

                {/* Additional Notes */}
                <Box>
                  <Heading size="xs" color="gray.500" mb={2}>Additional Information</Heading>
                  <SimpleGrid columns={2} spacing={2}>
                    <Text fontSize="sm" fontWeight="bold">Nurse:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.attended_nurse_name || 'Not assigned'}</Text>
                    <Text fontSize="sm" fontWeight="bold">Severity Level:</Text>
                    <Text fontSize="sm">{selectedCase.nursing_notes?.severity_level || '—'}</Text>
                    <Text fontSize="sm" fontWeight="bold">Created:</Text>
                    <Text fontSize="sm">{formatDate(selectedCase.created_at)}</Text>
                  </SimpleGrid>
                </Box>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button
              colorScheme="green"
              mr={3}
              onClick={() => handleConvertToIPD(selectedCase?.casesheet_id)}
              isLoading={convertingToIPD}
              loadingText="Converting..."
            >
              Convert to IPD
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default IPDConversionPage;