import React, { useState, useEffect } from "react";
import {
  Box, Container, Heading, Text, FormControl, FormLabel, Input, Select,
  Button, Table, Thead, Tbody, Tr, Th, Td, useToast, IconButton, HStack,
  Flex, Tooltip, Spinner, SimpleGrid, Divider,VStack 
} from "@chakra-ui/react";
import {
  FiSearch, FiFilter, FiDatabase, FiRefreshCw, FiInfo, FiX
} from "react-icons/fi";
import { lonicCodesAPI } from "../../utils/api";

const LonicCodesMaster = () => {
  const [codes, setCodes] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [classList, setClassList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedCode, setSelectedCode] = useState(null);

  const toast = useToast();

  useEffect(() => {
    fetchCodes();
  }, [currentPage, itemsPerPage]);

  useEffect(() => {
    if (codes.length > 0) {
      const uniqueClasses = [...new Set(codes.map((c) => c.class).filter(Boolean))];
      setClassList(uniqueClasses.sort());
    }
  }, [codes]);

  const fetchCodes = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: itemsPerPage,
      };

      if (searchTerm) params.search = searchTerm;
      if (classFilter) params.class = classFilter;

      const response = classFilter
        ? await lonicCodesAPI.getLonicCodesByClass(params)
        : await lonicCodesAPI.getAllLonicCodes(params);

      if (response.data?.success) {
        setCodes(response.data.data || []);
        setTotalRecords(response.data.total || 0);
        setTotalPages(response.data.totalPages || 0);

        const allClasses = [...new Set(response.data.data.map((c) => c.class).filter(Boolean))];
        if (allClasses.length > 0) {
          setClassList((prev) => {
            const combined = [...new Set([...prev, ...allClasses])];
            return combined.sort();
          });
        }
      }
    } catch (err) {
      console.error("Fetch error:", err);
      toast({
        title: "Failed to fetch LOINC codes",
        description: err.response?.data?.error || "Please try again",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setCurrentPage(1);
    fetchCodes();
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setClassFilter("");
    setCurrentPage(1);
    setTimeout(() => fetchCodes(), 100);
  };

  const handlePrevPage = () => {
    if (currentPage > 1) setCurrentPage((prev) => prev - 1);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage((prev) => prev + 1);
  };

  const handlePageSizeChange = (e) => {
    setItemsPerPage(Number(e.target.value));
    setCurrentPage(1);
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage + 1;

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #e8ecf1">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Box bg="#e8f0fe" p="8px" borderRadius="6px">
                <FiDatabase size={16} color="#1a73e8" />
              </Box>
              <Heading fontSize="18px" fontWeight="600" color="#2c3e50">LOINC Codes Master</Heading>
            </Flex>
            <Text fontSize="12px" color="#7f8c9b">Manage and view all Logical Observation Identifiers Names and Codes</Text>
          </Box>
          <Button 
            onClick={() => fetchCodes()} 
            isLoading={loading}
            variant="outline" 
            size="sm" 
            h="32px" 
            px="14px" 
            borderRadius="6px" 
            fontSize="12px" 
            fontWeight="500" 
            borderColor="#1a73e8" 
            color="#1a73e8"
            _hover={{ bg: "#f5f7fa" }}
            leftIcon={<FiRefreshCw size={12} />}
          >
            Refresh
          </Button>
        </Flex>

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px" mb="16px">
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
            <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Records</Text>
            <Text fontSize="18px" fontWeight="700" color="#1a73e8" mt="4px">{totalRecords.toLocaleString()}</Text>
            <Text fontSize="11px" color="#b0b8c4" mt="2px">LOINC Codes in Database</Text>
          </Box>
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
            <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Current Page</Text>
            <Text fontSize="18px" fontWeight="700" color="#0d9488" mt="4px">{currentPage} / {totalPages}</Text>
            <Text fontSize="11px" color="#b0b8c4" mt="2px">Viewing {itemsPerPage} per page</Text>
          </Box>
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
            <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Showing Records</Text>
            <Text fontSize="18px" fontWeight="700" color="#7c3aed" mt="4px">
              {codes.length > 0 ? indexOfFirstItem : 0} - {Math.min(indexOfLastItem, totalRecords)}
            </Text>
            <Text fontSize="11px" color="#b0b8c4" mt="2px">{classFilter ? `Class: ${classFilter}` : "All Classes"}</Text>
          </Box>
        </SimpleGrid>

        {/* Search and Filter Section */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden" mb="16px">
          <Flex bg="#fafbfc" px="16px" py="10px" borderBottom="1px solid #e8ecf1" align="center" gap="6px">
            <FiFilter size={12} color="#7f8c9b" />
            <Text fontSize="11px" fontWeight="600" color="#5f6b7a" textTransform="uppercase">Search & Filter</Text>
          </Flex>
          <Box p="16px">
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px">
              <FormControl>
                <FormLabel fontSize="11px" fontWeight="500" color="#7f8c9b" mb="4px">Search</FormLabel>
                <Input
                  placeholder="Code, component, name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyPress={handleKeyPress}
                  size="sm"
                  bg="white"
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="12px"
                  color="#2c3e50"
                  _placeholder={{ color: "#b0b8c4" }}
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="500" color="#7f8c9b" mb="4px">Filter by Class</FormLabel>
                <Select
                  placeholder="All Classes"
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  size="sm"
                  bg="white"
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="12px"
                  color="#2c3e50"
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                >
                  {classList.map((cls) => (
                    <option key={cls} value={cls}>{cls}</option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="500" color="#7f8c9b" mb="4px">Records per page</FormLabel>
                <Select 
                  size="sm" 
                  value={itemsPerPage} 
                  onChange={handlePageSizeChange}
                  bg="white"
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="12px"
                  color="#2c3e50"
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={200}>200</option>
                </Select>
              </FormControl>
            </SimpleGrid>

            <HStack spacing="8px" mt="16px">
              <Button
                size="sm"
                h="30px"
                px="12px"
                bg="#1a73e8"
                color="white"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#1557b0" }}
                leftIcon={<FiSearch size={12} />}
                onClick={handleSearch}
                isLoading={loading}
              >
                Search
              </Button>
              <Button
                size="sm"
                h="30px"
                px="12px"
                variant="outline"
                borderColor="#e8ecf1"
                color="#5f6b7a"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#f8f9fb" }}
                leftIcon={<FiX size={12} />}
                onClick={handleClearFilters}
              >
                Clear Filters
              </Button>
            </HStack>
          </Box>
        </Box>

        {/* LOINC Codes Table */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
          <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
            <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">LOINC Codes</Text>
            <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="2px">
              <Text fontSize="11px" fontWeight="500" color="#1a73e8">{codes.length} displayed</Text>
            </Flex>
          </Flex>
          
          {loading ? (
            <Flex justify="center" align="center" h="300px">
              <VStack spacing={3}>
                <Box w="24px" h="24px" border="2.5px solid #e8ecf1" borderTopColor="#1a73e8" borderRadius="50%" animation="spin 0.6s linear infinite" sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }} />
                <Text fontSize="12px" color="#7f8c9b">Loading LOINC codes…</Text>
              </VStack>
            </Flex>
          ) : codes.length === 0 ? (
            <Flex justify="center" align="center" h="300px">
              <VStack spacing="8px">
                <FiDatabase size={24} color="#b0b8c4" />
                <Text fontSize="12px" color="#7f8c9b" fontWeight="500">No codes found</Text>
                <Text fontSize="11px" color="#b0b8c4">Try adjusting your search or filter criteria</Text>
              </VStack>
            </Flex>
          ) : (
            <>
              <Box overflowX="auto">
                <Table variant="simple" size="sm">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">S.No</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Code</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Component</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Property</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Method</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Class</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Long Name</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Short Name</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1"></Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {codes.map((code, index) => (
                      <Tr key={code.lonic_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                        <Td fontSize="12px" color="#7f8c9b">{indexOfFirstItem + index}</Td>
                        <Td fontSize="12px" fontWeight="600" color="#1a73e8">{code.code}</Td>
                        <Td fontSize="12px" color="#2c3e50" maxW="200px" isTruncated>{code.componets || "—"}</Td>
                        <Td fontSize="12px" color="#5f6b7a">{code.property || "—"}</Td>
                        <Td fontSize="12px" color="#5f6b7a">{code.method || "—"}</Td>
                        <Td>
                          {code.class ? (
                            <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="11px" fontWeight="500" color="#7c3aed">{code.class}</Text>
                            </Flex>
                          ) : "—"}
                        </Td>
                        <Td fontSize="12px" color="#5f6b7a" maxW="250px" isTruncated>{code.long_name || "—"}</Td>
                        <Td fontSize="12px" color="#5f6b7a" maxW="150px" isTruncated>{code.short_name || "—"}</Td>
                        <Td>
                          <Tooltip label="View details" placement="top">
                            <IconButton
                              icon={<FiInfo size={12} />}
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color="#7f8c9b"
                              borderRadius="6px"
                              _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                              onClick={() => setSelectedCode(code)}
                              aria-label="View details"
                            />
                          </Tooltip>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>

              {totalPages > 1 && (
                <Flex mt="12px" p="16px" justify="space-between" align="center" flexWrap="wrap" gap="8px" borderTop="1px solid #e8ecf1">
                  <Text fontSize="11px" color="#7f8c9b">
                    Showing {indexOfFirstItem} to {Math.min(indexOfLastItem, totalRecords)} of {totalRecords.toLocaleString()} entries
                  </Text>
                  <HStack spacing="8px">
                    <Button
                      size="sm"
                      h="30px"
                      px="12px"
                      variant="outline"
                      borderColor="#e8ecf1"
                      color="#5f6b7a"
                      borderRadius="6px"
                      fontSize="12px"
                      fontWeight="500"
                      _hover={{ bg: "#f8f9fb" }}
                      onClick={handlePrevPage}
                      isDisabled={currentPage === 1 || loading}
                    >
                      Previous
                    </Button>
                    <Text fontSize="12px" px="4px" fontWeight="600" color="#2c3e50">
                      Page {currentPage} of {totalPages}
                    </Text>
                    <Button
                      size="sm"
                      h="30px"
                      px="12px"
                      variant="outline"
                      borderColor="#e8ecf1"
                      color="#5f6b7a"
                      borderRadius="6px"
                      fontSize="12px"
                      fontWeight="500"
                      _hover={{ bg: "#f8f9fb" }}
                      onClick={handleNextPage}
                      isDisabled={currentPage === totalPages || loading}
                    >
                      Next
                    </Button>
                  </HStack>
                </Flex>
              )}
            </>
          )}
        </Box>

        {/* Details Section */}
        {selectedCode && (
          <Box mt="16px" bg="white" border="1px solid #1a73e8" borderRadius="8px" overflow="hidden">
            <Flex justify="space-between" align="center" px="16px" py="10px" bg="#e8f0fe" borderBottom="1px solid #e8ecf1">
              <Text fontSize="12.5px" fontWeight="600" color="#1a73e8">LOINC Code Details</Text>
              <IconButton
                icon={<FiX size={12} />}
                size="sm"
                w="24px"
                h="24px"
                minW="24px"
                variant="ghost"
                color="#5f6b7a"
                borderRadius="4px"
                _hover={{ bg: "#f5f7fa" }}
                onClick={() => setSelectedCode(null)}
                aria-label="Close details"
              />
            </Flex>
            <Box p="20px">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" mb="4px">Code</Text>
                  <Text fontSize="14px" fontWeight="600" color="#1a73e8">{selectedCode.code}</Text>
                </Box>
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" mb="4px">Class</Text>
                  {selectedCode.class ? (
                    <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                      <Text fontSize="12px" fontWeight="500" color="#7c3aed">{selectedCode.class}</Text>
                    </Flex>
                  ) : "—"}
                </Box>
                <Box gridColumn={{ base: "1", md: "1 / -1" }}>
                  <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" mb="4px">Component</Text>
                  <Text fontSize="12px" color="#2c3e50">{selectedCode.componets || "—"}</Text>
                </Box>
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" mb="4px">Property</Text>
                  <Text fontSize="12px" color="#2c3e50">{selectedCode.property || "—"}</Text>
                </Box>
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" mb="4px">Method</Text>
                  <Text fontSize="12px" color="#2c3e50">{selectedCode.method || "—"}</Text>
                </Box>
                <Box gridColumn={{ base: "1", md: "1 / -1" }}>
                  <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" mb="4px">Long Name</Text>
                  <Text fontSize="12px" color="#2c3e50">{selectedCode.long_name || "—"}</Text>
                </Box>
                <Box gridColumn={{ base: "1", md: "1 / -1" }}>
                  <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" mb="4px">Short Name</Text>
                  <Text fontSize="12px" color="#2c3e50">{selectedCode.short_name || "—"}</Text>
                </Box>
              </SimpleGrid>
            </Box>
          </Box>
        )}
      </Container>
    </Box>
  );
};

export default LonicCodesMaster;