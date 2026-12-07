import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Container,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  HStack,
  Text,
  Button,
  ButtonGroup,
  Icon,
  Badge,
  useColorModeValue,
  Card,
  CardBody,
  SimpleGrid,
  Flex,
  Spinner,
  Alert,
  AlertIcon,
} from '@chakra-ui/react';
import { SearchIcon, ChevronLeftIcon, ChevronRightIcon } from '@chakra-ui/icons';

const BaseUrl = import .meta.env.VITE_API_URL;

const CountryCurrencyTable = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [filterType, setFilterType] = useState('all');
  const [updatingId, setUpdatingId] = useState(null);
  const headingBg = useColorModeValue('gray.50', 'gray.700');
  const recordsPerPage = 10;

  // Fetch data from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await fetch(`${BaseUrl}/country-currencies`);
        if (!response.ok) {
          throw new Error('Failed to fetch country currencies');
        }

        const result = await response.json();
        setData(result);
        setLoading(false);
      } catch (err) {
        setError('Failed to fetch data. Please try again.');
        setLoading(false);
        console.error(err);
      }
    };

    fetchData();
  }, []);

  // Filter and search logic
  const filteredData = useMemo(() => {
    return data.filter(item => {
      const matchesSearch = 
        item.country_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.currency_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.currency_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.country_code.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesFilter = filterType === 'all' || 
        (filterType === 'active' && item.is_active) ||
        (filterType === 'inactive' && !item.is_active);
      
      return matchesSearch && matchesFilter;
    });
  }, [data, searchTerm, filterType]);

  // Pagination logic
  const totalPages = Math.ceil(filteredData.length / recordsPerPage);
  const startIndex = (currentPage - 1) * recordsPerPage;
  const endIndex = startIndex + recordsPerPage;
  const currentData = filteredData.slice(startIndex, endIndex);

  // Handle page change
  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  // Handle search
  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1); // Reset to first page when searching
  };

  // Handle filter change
  const handleFilterChange = (e) => {
    setFilterType(e.target.value);
    setCurrentPage(1); // Reset to first page when filtering
  };

  // Toggle active status
  const handleStatusChange = async (item) => {
    const nextStatus = !item.is_active;
    try {
      setUpdatingId(item.country_id);
      const response = await fetch(`${BaseUrl}/country-currencies/${item.country_id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ is_active: nextStatus }),
      });

      if (!response.ok) {
        throw new Error('Failed to update status');
      }

      // Update local state optimistically after successful response
      setData((prev) =>
        prev.map((row) =>
          row.country_id === item.country_id ? { ...row, is_active: nextStatus } : row
        )
      );
    } catch (err) {
      console.error(err);
      setError('Failed to update status. Please try again.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Colors for white theme
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const hoverBg = useColorModeValue('gray.50', 'gray.700');

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterType]);

  if (loading) {
    return (
      <Container maxW="container.xl" py={8}>
        <Flex justify="center" align="center" minH="400px">
          <Spinner size="xl" color="blue.500" />
        </Flex>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxW="container.xl" py={8}>
        <Alert status="error" borderRadius="md">
          <AlertIcon />
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Container className="ws-overview" maxW="none" p={0}>
      <div className="ws-title"><h1>Countries &amp; currencies</h1></div>
      {/* Search and Filter Controls */}
      <Card mb={6} shadow="sm" borderWidth="1px" borderColor={borderColor}>
        <CardBody>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box>
              <InputGroup>
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  aria-label="Search countries or currencies" placeholder="Search countries or currencies"
                  value={searchTerm}
                  onChange={handleSearch}
                  bg={bgColor}
                />
              </InputGroup>
            </Box>
            <Box>
              <Select
                aria-label="Currency status" value={filterType}
                onChange={handleFilterChange}
                bg={bgColor}
              >
                <option value="all">All Currencies</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </Select>
            </Box>
          </SimpleGrid>
        </CardBody>
      </Card>

      {/* Table Container */}
      <Card shadow="md" borderWidth="1px" borderColor={borderColor} overflow="hidden">
        <Box overflowX="auto">
          <Table variant="simple">
            <Thead bg={headingBg}>
              <Tr>
                <Th color="gray.600" fontSize="sm" fontWeight="semibold">Country</Th>
                <Th color="gray.600" fontSize="sm" fontWeight="semibold">Country Code</Th>
                <Th color="gray.600" fontSize="sm" fontWeight="semibold">Currency Name</Th>
                <Th color="gray.600" fontSize="sm" fontWeight="semibold">Currency Code</Th>
                <Th color="gray.600" fontSize="sm" fontWeight="semibold">Status</Th>
                <Th color="gray.600" fontSize="sm" fontWeight="semibold">Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {currentData.map((item) => (
                <Tr 
                  key={item.country_id} 
                  _hover={{ bg: hoverBg }}
                  transition="background-color 0.2s"
                >
                  <Td fontWeight="medium">{item.country_name}</Td>
                  <Td>
                    <Badge colorScheme="blue" variant="subtle" px={2} py={1}>
                      {item.country_code}
                    </Badge>
                  </Td>
                  <Td>{item.currency_name}</Td>
                  <Td>
                    <Badge colorScheme="green" variant="subtle" px={2} py={1}>
                      {item.currency_code}
                    </Badge>
                  </Td>
                  <Td>
                    <Badge 
                      colorScheme={item.is_active ? "green" : "red"} 
                      variant="solid"
                      px={3}
                      py={1}
                      borderRadius="full"
                    >
                      {item.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </Td>
                  <Td>
                    <Button
                      size="sm"
                      colorScheme={item.is_active ? 'red' : 'green'}
                      variant="outline"
                      onClick={() => handleStatusChange(item)}
                      isLoading={updatingId === item.country_id}
                    >
                      {item.is_active ? 'Mark Inactive' : 'Mark Active'}
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>

        {/* No results message */}
        {currentData.length === 0 && (
          <Box p={8} textAlign="center">
            <Text color="gray.500">No countries found matching your search criteria.</Text>
          </Box>
        )}

        {/* Pagination */}
        {filteredData.length > 0 && (
          <Box 
            p={4} 
            borderTop="1px" 
            borderColor={borderColor}
            bg={headingBg}
          >
            <Flex 
              direction={{ base: 'column', md: 'row' }} 
              justify="space-between" 
              align="center" 
              gap={4}
            >
              <Text color="gray.600" fontSize="sm">
                Showing {startIndex + 1} to {Math.min(endIndex, filteredData.length)} of {filteredData.length} results
              </Text>
              
              <HStack spacing={2}>
                <ButtonGroup isAttached variant="outline" size="sm">
                  <Button
                    leftIcon={<ChevronLeftIcon />}
                    onClick={() => handlePageChange(currentPage - 1)}
                    isDisabled={currentPage === 1}
                    borderColor={borderColor}
                  >
                    Previous
                  </Button>
                  
                  {/* Page numbers */}
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    
                    return (
                      <Button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        bg={currentPage === pageNum ? 'blue.500' : 'transparent'}
                        color={currentPage === pageNum ? 'white' : 'gray.700'}
                        _hover={{
                          bg: currentPage === pageNum ? 'blue.600' : 'gray.100'
                        }}
                        borderColor={borderColor}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                  
                  <Button
                    rightIcon={<ChevronRightIcon />}
                    onClick={() => handlePageChange(currentPage + 1)}
                    isDisabled={currentPage === totalPages}
                    borderColor={borderColor}
                  >
                    Next
                  </Button>
                </ButtonGroup>
                
                <Box>
                  <Select
                    size="sm"
                    value={currentPage}
                    onChange={(e) => handlePageChange(Number(e.target.value))}
                    bg={bgColor}
                    borderColor={borderColor}
                    width="80px"
                  >
                    {Array.from({ length: totalPages }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </Select>
                </Box>
              </HStack>
            </Flex>
          </Box>
        )}
      </Card>

      
    </Container>
  );
};

export default CountryCurrencyTable;
