import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  VStack,
  HStack,
  Text,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Card,
  CardBody,
  Badge,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Button,
  IconButton,
  useToast,
  SimpleGrid,
  Divider,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  useColorModeValue,
  InputRightElement,
  Skeleton
} from '@chakra-ui/react';
import {
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from '@chakra-ui/icons';
import { FaFileMedical, FaList, FaSearch, FaFilter } from 'react-icons/fa';

const BaseUrl = import.meta.env.VITE_API_URL;

const ICDMaster = () => {
  // State management
  const [icdCodes, setIcdCodes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Filters and search
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);
  
  // Statistics
  const [stats, setStats] = useState({
    totalCodes: 0,
    totalCategories: 0,
    searchResults: 0
  });

  const toast = useToast();
  
  // Color mode values
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const accentColor = useColorModeValue('blue.500', 'blue.300');

  // Fetch all ICD codes on component mount
  useEffect(() => {
    fetchAllIcdCodes();
    fetchCategories();
  }, []);

  // Handle search and category filter
  useEffect(() => {
    handleSearch();
  }, [searchTerm, selectedCategory]);

  const fetchAllIcdCodes = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/icd-master`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch ICD codes');
      }

      const data = await response.json();
      if (data.success) {
        setIcdCodes(data.data);
        setStats(prev => ({
          ...prev,
          totalCodes: data.data.length,
          searchResults: data.data.length
        }));
      } else {
        throw new Error(data.message || 'Failed to fetch ICD codes');
      }
    } catch (error) {
      console.error('Error fetching ICD codes:', error);
      setError(error.message);
      toast({
        title: 'Error',
        description: 'Failed to load ICD codes',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/icd-master/categories`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setCategories(data.data);
          setStats(prev => ({
            ...prev,
            totalCategories: data.data.length
          }));
        }
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const handleSearch = async () => {
    if (!searchTerm && !selectedCategory) {
      fetchAllIcdCodes();
      return;
    }

    try {
      setSearchLoading(true);
      const token = localStorage.getItem('token');
      let url = `${BaseUrl}/icd-master`;
      
      if (searchTerm && selectedCategory) {
        // Search within category
        const categoryResponse = await fetch(`${BaseUrl}/icd-master/category/${encodeURIComponent(selectedCategory)}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (categoryResponse.ok) {
          const categoryData = await categoryResponse.json();
          if (categoryData.success) {
            const filtered = categoryData.data.filter(code => 
              code.condition_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
              code.icd_code.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setIcdCodes(filtered);
            setStats(prev => ({ ...prev, searchResults: filtered.length }));
          }
        }
      } else if (searchTerm) {
        // Search by term
        url = `${BaseUrl}/icd-master/search?search=${encodeURIComponent(searchTerm)}`;
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setIcdCodes(data.data);
            setStats(prev => ({ ...prev, searchResults: data.data.length }));
          }
        }
      } else if (selectedCategory) {
        // Filter by category only
        url = `${BaseUrl}/icd-master/category/${encodeURIComponent(selectedCategory)}`;
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setIcdCodes(data.data);
            setStats(prev => ({ ...prev, searchResults: data.data.length }));
          }
        }
      }
      
      setCurrentPage(1);
    } catch (error) {
      console.error('Error searching ICD codes:', error);
      toast({
        title: 'Search Error',
        description: 'Failed to search ICD codes',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSearchLoading(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedCategory('');
    setCurrentPage(1);
    fetchAllIcdCodes();
  };

  // Pagination
  const totalPages = Math.ceil(icdCodes.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentIcdCodes = icdCodes.slice(startIndex, endIndex);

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

  const StatCard = ({ label, value, helpText, icon, colorScheme }) => (
    <Card bg={cardBg} borderColor={borderColor}>
      <CardBody>
        <Stat>
          <HStack justify="space-between" align="start">
            <VStack align="start" spacing={1}>
              <StatLabel fontSize="sm" color="gray.600">{label}</StatLabel>
              <StatNumber fontSize="2xl" color={`${colorScheme}.500`}>{value}</StatNumber>
              {helpText && <StatHelpText fontSize="xs">{helpText}</StatHelpText>}
            </VStack>
            <Box color={`${colorScheme}.500`} fontSize="2xl">
              {icon}
            </Box>
          </HStack>
        </Stat>
      </CardBody>
    </Card>
  );

  if (loading) {
    return (
      <Box minH="100vh" bg={bgColor}>
        <Container maxW="container.xl" py={8}>
          <VStack spacing={6}>
            <Skeleton height="40px" width="300px" />
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6} w="full">
              <Skeleton height="120px" />
              <Skeleton height="120px" />
              <Skeleton height="120px" />
            </SimpleGrid>
            <VStack spacing={4} w="full">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} height="150px" w="full" />
              ))}
            </VStack>
          </VStack>
        </Container>
      </Box>
    );
  }

  if (error) {
    return (
      <Box minH="100vh" bg={bgColor}>
        <Container maxW="container.xl" py={8}>
          <Alert status="error" borderRadius="md">
            <AlertIcon />
            <Box>
              <AlertTitle>Error Loading ICD Codes!</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Box>
          </Alert>
        </Container>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg={bgColor}>
      <Container maxW="container.xl" py={8}>
        <VStack spacing={8}>
          {/* Header */}
          <Box textAlign="center">
            <HStack justify="center" spacing={3} mb={4}>
              <Box color={accentColor} fontSize="3xl">
                <FaFileMedical />
              </Box>
              <Heading size="xl" color="gray.800">
                ICD-11 Master
              </Heading>
            </HStack>
            <Text color="gray.600" fontSize="lg">
              International Classification of Diseases - 11th Revision
            </Text>
          </Box>

          {/* Statistics */}
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6} w="full">
            <StatCard
              label="Total ICD Codes"
              value={stats.totalCodes}
              helpText="Available diagnostic codes"
              icon={<FaList />}
              colorScheme="blue"
            />
            <StatCard
              label="Categories"
              value={stats.totalCategories}
              helpText="Unique categories"
              icon={<FaFilter />}
              colorScheme="green"
            />
            <StatCard
              label="Search Results"
              value={stats.searchResults}
              helpText="Matching your filters"
              icon={<FaSearch />}
              colorScheme="purple"
            />
          </SimpleGrid>

          {/* Search and Filters */}
          <Card w="full" bg={cardBg} borderColor={borderColor}>
            <CardBody>
              <VStack spacing={4}>
                <Text fontWeight="600" color="gray.700">Search & Filter ICD Codes</Text>
                
                <HStack spacing={4} w="full" flexWrap="wrap">
                  <InputGroup flex={2} minW="250px">
                    <InputLeftElement>
                      <SearchIcon color="gray.400" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search by ICD code or condition name..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      focusBorderColor={accentColor}
                    />
                    {searchLoading && (
                      <InputRightElement>
                        <Spinner size="sm" color={accentColor} />
                      </InputRightElement>
                    )}
                  </InputGroup>
                  
                  <Select
                    placeholder="Filter by category"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    flex={1}
                    minW="200px"
                    focusBorderColor={accentColor}
                  >
                    {categories.map((category, index) => (
                      <option key={index} value={category}>
                        {category}
                      </option>
                    ))}
                  </Select>
                  
                  <Button
                    onClick={clearFilters}
                    variant="outline"
                    colorScheme="gray"
                    size="md"
                  >
                    Clear Filters
                  </Button>
                </HStack>
              </VStack>
            </CardBody>
          </Card>

          {/* Results */}
          <Box w="full">
            {currentIcdCodes.length === 0 ? (
              <Alert status="info" borderRadius="md">
                <AlertIcon />
                <Box>
                  <AlertTitle>No ICD Codes Found!</AlertTitle>
                  <AlertDescription>
                    Try adjusting your search criteria or clear the filters to see all codes.
                  </AlertDescription>
                </Box>
              </Alert>
            ) : (
              <VStack spacing={6}>
                {/* Results Header */}
                <HStack justify="space-between" w="full">
                  <Text fontSize="lg" fontWeight="600" color="gray.700">
                    Showing {startIndex + 1}-{Math.min(endIndex, icdCodes.length)} of {icdCodes.length} results
                  </Text>
                  
                  {/* Pagination Controls */}
                  <HStack spacing={2}>
                    <IconButton
                      icon={<ChevronLeftIcon />}
                      onClick={prevPage}
                      isDisabled={currentPage === 1}
                      size="sm"
                      aria-label="Previous page"
                    />
                    <Text fontSize="sm" color="gray.600">
                      Page {currentPage} of {totalPages}
                    </Text>
                    <IconButton
                      icon={<ChevronRightIcon />}
                      onClick={nextPage}
                      isDisabled={currentPage === totalPages}
                      size="sm"
                      aria-label="Next page"
                    />
                  </HStack>
                </HStack>

                {/* ICD Codes Table */}
                <Card bg={cardBg} borderColor={borderColor} w="full">
                  <CardBody p={0}>
                    <TableContainer>
                      <Table variant="simple" size="md">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th>ICD Code</Th>
                            <Th>Condition Name</Th>
                            <Th>Category</Th>
                            <Th width="80px">ID</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {currentIcdCodes.map((icd, index) => (
                            <Tr key={icd.icd_id} _hover={{ bg: "gray.50" }}>
                              <Td>
                                <Badge colorScheme="blue" fontSize="sm" px={3} py={1}>
                                  {icd.icd_code}
                                </Badge>
                              </Td>
                              <Td>
                                <Text fontWeight="500" color="gray.800">
                                  {icd.condition_name}
                                </Text>
                              </Td>
                              <Td>
                                {icd.icd_category ? (
                                  <Badge colorScheme="gray" size="sm">
                                    {icd.icd_category}
                                  </Badge>
                                ) : (
                                  <Text fontSize="sm" color="gray.400">
                                    -
                                  </Text>
                                )}
                              </Td>
                              <Td>
                                <Text fontSize="sm" color="gray.600">
                                  {icd.icd_id}
                                </Text>
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  </CardBody>
                </Card>

                {/* Bottom Pagination */}
                <HStack spacing={2} justify="center">
                  <Button
                    leftIcon={<ChevronLeftIcon />}
                    onClick={prevPage}
                    isDisabled={currentPage === 1}
                    variant="outline"
                    size="sm"
                  >
                    Previous
                  </Button>
                  <Text fontSize="sm" color="gray.600" px={4}>
                    Page {currentPage} of {totalPages}
                  </Text>
                  <Button
                    rightIcon={<ChevronRightIcon />}
                    onClick={nextPage}
                    isDisabled={currentPage === totalPages}
                    variant="outline"
                    size="sm"
                  >
                    Next
                  </Button>
                </HStack>
              </VStack>
            )}
          </Box>
        </VStack>
      </Container>
    </Box>
  );
};

export default ICDMaster;
