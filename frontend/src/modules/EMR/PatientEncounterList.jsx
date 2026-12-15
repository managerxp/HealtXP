import { API_ORIGIN } from '../../utils/apiOrigin';
// PatientsPage.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Container,
  Heading,
  Flex,
  Text,
  Badge,
  Button,
  Skeleton,
  useToast,
  Avatar,
  Icon,
  Tag,
  TagLabel,
  Divider,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  HStack,
  VStack,
  Card,
  CardBody,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Tooltip,
  useColorModeValue,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Grid,
  GridItem,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel
} from '@chakra-ui/react';
import { 
  FiUser, 
  FiPhone, 
  FiCalendar, 
  FiDroplet, 
  FiExternalLink,
  FiSearch,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
  FiMail,
  FiPhone as FiPhoneIcon,
  FiMapPin,
  FiEye,
  FiRefreshCw
} from 'react-icons/fi';
import { FaMars, FaVenus } from 'react-icons/fa';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const BaseUrl = import .meta.env.VITE_API_URL;

const PatientsPage = () => {
  const [patients, setPatients] = useState([]);
  const [filteredPatients, setFilteredPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [bloodGroupFilter, setBloodGroupFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [patientsPerPage] = useState(5);
  
  const toast = useToast();
  const navigate = useNavigate();
  
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const hoverBg = useColorModeValue('gray.50', 'gray.700');

  useEffect(() => {
    fetchPatients();
  }, []);

  useEffect(() => {
    filterPatients();
  }, [searchQuery, genderFilter, bloodGroupFilter, patients]);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/patients`);
      setPatients(response.data.patients);
      setFilteredPatients(response.data.patients);
    } catch (error) {
      toast({
        title: 'Error fetching patients',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const filterPatients = () => {
    let filtered = [...patients];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(patient => 
        patient.first_name.toLowerCase().includes(query) ||
        patient.last_name.toLowerCase().includes(query) ||
        patient.phone_number.includes(query) ||
        patient.email_id.toLowerCase().includes(query) ||
        patient.patient_id.toString().includes(query)
      );
    }

    // Gender filter
    if (genderFilter !== 'all') {
      filtered = filtered.filter(patient => patient.gender === genderFilter);
    }

    // Blood group filter
    if (bloodGroupFilter !== 'all') {
      filtered = filtered.filter(patient => patient.blood_group === bloodGroupFilter);
    }

    setFilteredPatients(filtered);
    setCurrentPage(1); // Reset to first page when filters change
  };

  const calculateAge = (dob) => {
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const handleViewEncounters = (patientId) => {
    navigate(`/patient-encounters/${patientId}`);
  };

  // Pagination logic
  const indexOfLastPatient = currentPage * patientsPerPage;
  const indexOfFirstPatient = indexOfLastPatient - patientsPerPage;
  const currentPatients = filteredPatients.slice(indexOfFirstPatient, indexOfLastPatient);
  const totalPages = Math.ceil(filteredPatients.length / patientsPerPage);

  const goToPage = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const nextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const prevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleRefresh = () => {
    fetchPatients();
    toast({
      title: 'Refreshing data',
      status: 'info',
      duration: 2000,
      isClosable: true,
    });
  };

  const getGenderIcon = (gender) => {
    return gender === 'male' ? <FaMars color="#3182CE" /> : <FaVenus color="#D53F8C" />;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const bloodGroups = useMemo(() => {
    const groups = new Set(patients.map(p => p.blood_group).filter(Boolean));
    return Array.from(groups).sort();
  }, [patients]);

  if (loading) {
    return (
      <Container maxW="container.xl" py={8}>
        <VStack spacing={6} align="stretch">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height="100px" borderRadius="lg" />
          ))}
        </VStack>
      </Container>
    );
  }

  return (
    <Container maxW="container.xl" py={8}>
      {/* Header Section */}
      <Box mb={8}>
        <Flex justify="space-between" align="center" mb={6}>
          <Box>
            <Heading as="h1" size="xl" mb={2} color="gray.800">
              Patient Management System
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Manage and monitor patient records and medical history
            </Text>
          </Box>
          <Button
            leftIcon={<FiRefreshCw />}
            colorScheme="blue"
            variant="outline"
            onClick={handleRefresh}
          >
            Refresh
          </Button>
        </Flex>

        {/* Stats Cards */}
        <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={6} mb={8}>
          <GridItem>
            <Card bg="blue.50" border="1px solid" borderColor="blue.100">
              <CardBody>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Total Patients</Text>
                    <Text fontSize="2xl" fontWeight="bold" color="blue.700">{patients.length}</Text>
                  </Box>
                  <Icon as={FiUser} boxSize={6} color="blue.500" />
                </Flex>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem>
            <Card bg="green.50" border="1px solid" borderColor="green.100">
              <CardBody>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Active Today</Text>
                    <Text fontSize="2xl" fontWeight="bold" color="green.700">
                      {patients.filter(p => new Date(p.updated_at).toDateString() === new Date().toDateString()).length}
                    </Text>
                  </Box>
                  <Icon as={FiCalendar} boxSize={6} color="green.500" />
                </Flex>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem>
            <Card bg="purple.50" border="1px solid" borderColor="purple.100">
              <CardBody>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Male Patients</Text>
                    <Text fontSize="2xl" fontWeight="bold" color="purple.700">
                      {patients.filter(p => p.gender === 'male').length}
                    </Text>
                  </Box>
                  <Icon as={FaMars} boxSize={6} color="purple.500" />
                </Flex>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem>
            <Card bg="pink.50" border="1px solid" borderColor="pink.100">
              <CardBody>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Female Patients</Text>
                    <Text fontSize="2xl" fontWeight="bold" color="pink.700">
                      {patients.filter(p => p.gender === 'female').length}
                    </Text>
                  </Box>
                  <Icon as={FaVenus} boxSize={6} color="pink.500" />
                </Flex>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>
      </Box>

      {/* Search and Filter Section */}
      <Card mb={6} border="1px solid" borderColor={borderColor} bg={bgColor}>
        <CardBody>
          <VStack spacing={4} align="stretch">
            <Flex direction={{ base: "column", md: "row" }} gap={4}>
              {/* Search Input */}
              <Box flex={1}>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FiSearch} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search patients by name, ID, phone, or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    bg="white"
                  />
                </InputGroup>
              </Box>

              {/* Gender Filter */}
              <Box minW="150px">
                <Select
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}
                  bg="white"
                >
                  <option value="all">All Genders</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </Select>
              </Box>

              {/* Blood Group Filter */}
              <Box minW="150px">
                <Select
                  value={bloodGroupFilter}
                  onChange={(e) => setBloodGroupFilter(e.target.value)}
                  bg="white"
                >
                  <option value="all">All Blood Groups</option>
                  {bloodGroups.map(group => (
                    <option key={group} value={group}>{group}</option>
                  ))}
                </Select>
              </Box>
            </Flex>

            {/* Filter Summary */}
            {filteredPatients.length !== patients.length && (
              <Flex align="center" justify="space-between">
                <Text fontSize="sm" color="gray.600">
                  Showing {filteredPatients.length} of {patients.length} patients
                </Text>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSearchQuery('');
                    setGenderFilter('all');
                    setBloodGroupFilter('all');
                  }}
                >
                  Clear Filters
                </Button>
              </Flex>
            )}
          </VStack>
        </CardBody>
      </Card>

      {/* Patients List - Table-like Flex Layout */}
      <Card border="1px solid" borderColor={borderColor} bg={bgColor} mb={6}>
        <CardBody p={0}>
          {/* Header */}
          <Flex
            px={6}
            py={4}
            borderBottom="1px solid"
            borderColor={borderColor}
            bg="gray.50"
            display={{ base: "none", md: "flex" }}
          >
            <Box flex="2">
              <Text fontWeight="600" color="gray.700">PATIENT INFORMATION</Text>
            </Box>
            <Box flex="1">
              <Text fontWeight="600" color="gray.700">DEMOGRAPHICS</Text>
            </Box>
            <Box flex="1">
              <Text fontWeight="600" color="gray.700">CONTACT DETAILS</Text>
            </Box>
            <Box flex="0.5" textAlign="center">
              <Text fontWeight="600" color="gray.700">ACTIONS</Text>
            </Box>
          </Flex>

          {/* Patients List */}
          {currentPatients.length === 0 ? (
            <Box p={8} textAlign="center">
              <Icon as={FiUser} boxSize={12} color="gray.400" mb={3} />
              <Text fontSize="lg" color="gray.600" mb={2}>No patients found</Text>
              <Text color="gray.500">Try adjusting your search or filters</Text>
            </Box>
          ) : (
            currentPatients.map((patient, index) => (
              <Box key={patient.patient_id}>
                <Flex
                  px={6}
                  py={4}
                  align="center"
                  borderBottom={index < currentPatients.length - 1 ? "1px solid" : "none"}
                  borderColor={borderColor}
                  _hover={{ bg: hoverBg }}
                  transition="background 0.2s"
                  direction={{ base: "column", md: "row" }}
                >
                  {/* Patient Information */}
                  <Box flex={{ base: "auto", md: "2" }} mb={{ base: 4, md: 0 }}>
                    <Flex align="center" gap={4}>
                      <Avatar
                        size="md"
                        src={patient.photo_url ? `${API_ORIGIN}${patient.photo_url}` : undefined}
                        name={`${patient.first_name} ${patient.last_name}`}
                        bg="blue.500"
                        color="white"
                      />
                      <Box>
                        <Flex align="center" gap={2} mb={1}>
                          <Text fontWeight="600" color="gray.800">
                            {patient.first_name} {patient.last_name}
                          </Text>
                          {getGenderIcon(patient.gender)}
                        </Flex>
                        <Flex align="center" gap={2} flexWrap="wrap">
                          <Badge colorScheme="blue" fontSize="sm" px={2} py={1}>
                            ID: {patient.patient_id}
                          </Badge>
                          {patient.blood_group && (
                            <Badge colorScheme="red" fontSize="sm" px={2} py={1}>
                              {patient.blood_group}
                            </Badge>
                          )}
                        </Flex>
                      </Box>
                    </Flex>
                  </Box>

                  {/* Demographics */}
                  <Box flex={{ base: "auto", md: "1" }} mb={{ base: 4, md: 0 }}>
                    <VStack align="start" spacing={1}>
                      <Flex align="center" gap={2}>
                        <Icon as={FiCalendar} color="gray.500" size="14px" />
                        <Text fontSize="sm" color="gray.700">
                          {formatDate(patient.date_of_birth)}
                        </Text>
                      </Flex>
                      <Text fontSize="sm" color="gray.600">
                        Age: {calculateAge(patient.date_of_birth)} years
                      </Text>
                    </VStack>
                  </Box>

                  {/* Contact Details */}
                  <Box flex={{ base: "auto", md: "1" }} mb={{ base: 4, md: 0 }}>
                    <VStack align="start" spacing={1}>
                      <Flex align="center" gap={2}>
                        <Icon as={FiPhoneIcon} color="gray.500" size="14px" />
                        <Text fontSize="sm" color="gray.700">{patient.phone_number}</Text>
                      </Flex>
                      <Flex align="center" gap={2}>
                        <Icon as={FiMail} color="gray.500" size="14px" />
                        <Text fontSize="sm" color="gray.700" noOfLines={1}>
                          {patient.email_id}
                        </Text>
                      </Flex>
                    </VStack>
                  </Box>

                  {/* Actions */}
                  <Box flex={{ base: "auto", md: "0.5" }} textAlign={{ base: "left", md: "center" }}>
                    <Tooltip label="View Medical History" hasArrow>
                      <Button
                        size="sm"
                        colorScheme="blue"
                        variant="outline"
                        leftIcon={<FiEye />}
                        onClick={() => handleViewEncounters(patient.patient_id)}
                      >
                        <Text display={{ base: "inline", md: "none" }}>View History</Text>
                        <Text display={{ base: "none", md: "inline" }}>View</Text>
                      </Button>
                    </Tooltip>
                  </Box>
                </Flex>
              </Box>
            ))
          )}
        </CardBody>
      </Card>

      {/* Pagination */}
      {filteredPatients.length > 0 && (
        <Card border="1px solid" borderColor={borderColor} bg={bgColor}>
          <CardBody>
            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
              <Text color="gray.600" fontSize="sm">
                Showing {indexOfFirstPatient + 1} to {Math.min(indexOfLastPatient, filteredPatients.length)} of {filteredPatients.length} patients
              </Text>
              
              <HStack spacing={2}>
                {/* First Page */}
                <IconButton
                  icon={<FiChevronsLeft />}
                  size="sm"
                  onClick={() => goToPage(1)}
                  isDisabled={currentPage === 1}
                  aria-label="First page"
                  variant="outline"
                />

                {/* Previous Page */}
                <IconButton
                  icon={<FiChevronLeft />}
                  size="sm"
                  onClick={prevPage}
                  isDisabled={currentPage === 1}
                  aria-label="Previous page"
                  variant="outline"
                />

                {/* Page Numbers */}
                <HStack spacing={1}>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNumber;
                    if (totalPages <= 5) {
                      pageNumber = i + 1;
                    } else if (currentPage <= 3) {
                      pageNumber = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNumber = totalPages - 4 + i;
                    } else {
                      pageNumber = currentPage - 2 + i;
                    }

                    return (
                      <Button
                        key={pageNumber}
                        size="sm"
                        variant={currentPage === pageNumber ? "solid" : "outline"}
                        colorScheme={currentPage === pageNumber ? "blue" : "gray"}
                        onClick={() => goToPage(pageNumber)}
                      >
                        {pageNumber}
                      </Button>
                    );
                  })}
                </HStack>

                {/* Next Page */}
                <IconButton
                  icon={<FiChevronRight />}
                  size="sm"
                  onClick={nextPage}
                  isDisabled={currentPage === totalPages}
                  aria-label="Next page"
                  variant="outline"
                />

                {/* Last Page */}
                <IconButton
                  icon={<FiChevronsRight />}
                  size="sm"
                  onClick={() => goToPage(totalPages)}
                  isDisabled={currentPage === totalPages}
                  aria-label="Last page"
                  variant="outline"
                />

                {/* Page Selector */}
                <Select
                  size="sm"
                  width="70px"
                  value={currentPage}
                  onChange={(e) => goToPage(parseInt(e.target.value))}
                >
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                    <option key={page} value={page}>{page}</option>
                  ))}
                </Select>
              </HStack>
            </Flex>
          </CardBody>
        </Card>
      )}
    </Container>
  );
};

export default PatientsPage;