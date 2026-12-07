import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  Box,
  Card,
  CardBody,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Spinner,
  Text,
  VStack,
  useToast,
  Button,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  SimpleGrid,
  Divider,
  Flex,
  HStack,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Container,
  useColorModeValue,
  Stack,
  Tag,
  TagLabel,
  Tooltip,
  Grid,
  GridItem,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
} from "@chakra-ui/react";
import { 
  FaHistory, 
  FaEye, 
  FaSearch, 
  FaFilter, 
  FaFileAlt,
  FaCalendarAlt,
  FaDollarSign,
  FaCube,
  FaTags,
  FaChevronLeft,
  FaChevronRight,
  FaSort,
  FaSortUp,
  FaSortDown,
  FaClipboardList,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaAngleDoubleLeft,
  FaAngleDoubleRight,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { assetdisposalAPI } from "../../../utils/api";

const formatDateOnly = (dateStr) => {
  if (!dateStr) return "-";
  const d = String(dateStr).split("T")[0];
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN");
};

const statusColor = (status) => {
  switch (status?.toUpperCase()) {
    case "APPROVED":
      return "green";
    case "REJECTED":
      return "red";
    case "PENDING":
      return "yellow";
    default:
      return "gray";
  }
};

const statusConfig = {
  APPROVED: { 
    label: "Approved", 
    color: "green", 
    variant: "subtle",
    icon: FaCheckCircle 
  },
  REJECTED: { 
    label: "Rejected", 
    color: "red", 
    variant: "subtle",
    icon: FaTimesCircle 
  },
  PENDING: { 
    label: "Pending", 
    color: "yellow", 
    variant: "subtle",
    icon: FaClock 
  },
};

const DisposalRequests = () => {
  const { employeeId } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const isMounted = useRef(true);

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  // Enhanced Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  // Filters state
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Sorting
  const [sortField, setSortField] = useState("request_date");
  const [sortDirection, setSortDirection] = useState("desc");

  // Theme colors
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const headerBg = useColorModeValue("blue.50", "blue.900");
  const hoverBg = useColorModeValue("gray.50", "gray.700");
  const modalBg = useColorModeValue("gray.50", "gray.900");
  const primaryColor = "blue.500";

  // Pagination settings
  const itemsPerPageOptions = [5, 10, 25, 50, 100];

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      const res = await assetdisposalAPI.getMyDisposalRequests(employeeId);
      if (isMounted.current) setRequests(res?.data?.data || []);
    } catch {
      if (isMounted.current) toast({
        title: "Failed to load disposal requests",
        description: "Please try again later",
        status: "error",
        position: "top-right",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [toast, employeeId]);

  useEffect(() => {
    isMounted.current = true;
    fetchRequests();
    return () => { isMounted.current = false; };
  }, [fetchRequests]);

  // Filter and sort requests — pure computation, no setState here
  const filteredRequests = useMemo(() => {
    return requests
      .filter(request => {
        const matchesSearch = searchTerm === "" ||
          request.asset_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          request.asset_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          request.disposal_type?.toLowerCase().includes(searchTerm.toLowerCase());

        const status = request.approval_status?.toUpperCase();
        const matchesStatus = statusFilter === "ALL"
          ? true
          : status === statusFilter.toUpperCase();

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        let aVal = a[sortField];
        let bVal = b[sortField];

        if (sortField === "request_date" || sortField === "proposed_disposal_date") {
          aVal = aVal ? new Date(aVal) : new Date(0);
          bVal = bVal ? new Date(bVal) : new Date(0);
        }

        if (sortDirection === "asc") {
          return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        } else {
          return bVal < aVal ? -1 : bVal > aVal ? 1 : 0;
        }
      });
  }, [requests, searchTerm, statusFilter, sortField, sortDirection]);

  // Sync pagination state when filter results or page size changes
  useEffect(() => {
    const total = Math.ceil(filteredRequests.length / itemsPerPage);
    setTotalPages(total || 1);
    setCurrentPage(prev => (prev > total && total > 0 ? 1 : prev));
  }, [filteredRequests.length, itemsPerPage]);

  // Get paginated data
  const paginatedRequests = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredRequests.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredRequests, currentPage, itemsPerPage]);

  // Calculate stats
  const stats = useMemo(() => {
    const total = requests.length;
    const filtered = filteredRequests.length;
    const pending = requests.filter(r => r.approval_status?.toUpperCase() === "PENDING").length;
    const approved = requests.filter(r => r.approval_status?.toUpperCase() === "APPROVED").length;
    const rejected = requests.filter(r => r.approval_status?.toUpperCase() === "REJECTED").length;

    return { total, filtered, pending, approved, rejected };
  }, [requests, filteredRequests]);

  // Status options for filter
  const statusOptions = ["ALL", "PENDING", "APPROVED", "REJECTED"];

  // Pagination helpers
  const generatePageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;
    
    if (totalPages <= maxVisiblePages) {
      // Show all pages
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Always show first page
      pages.push(1);
      
      // Calculate start and end
      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);
      
      // Adjust if at the beginning
      if (currentPage <= 3) {
        start = 2;
        end = Math.min(4, totalPages - 1);
      }
      
      // Adjust if at the end
      if (currentPage >= totalPages - 2) {
        start = Math.max(2, totalPages - 3);
        end = totalPages - 1;
      }
      
      // Add ellipsis if needed
      if (start > 2) {
        pages.push('...');
      }
      
      // Add middle pages
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      // Add ellipsis if needed
      if (end < totalPages - 1) {
        pages.push('...');
      }
      
      // Always show last page
      pages.push(totalPages);
    }
    
    return pages;
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const SortIcon = ({ field }) => {
    if (sortField !== field) return <Icon as={FaSort} opacity={0.3} />;
    return sortDirection === 'asc' ? 
      <Icon as={FaSortUp} /> : 
      <Icon as={FaSortDown} />;
  };

  const openModal = (row) => {
    setSelectedRequest(row);
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setSelectedRequest(null);
  };

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={8} align="stretch">
        {/* Header */}
        <Box>
          <Flex align="center" gap={3} mb={2}>
            <Icon as={FaHistory} color={primaryColor} boxSize={6} />
            <Heading size="lg">Disposal Requests</Heading>
          </Flex>
          <Text color="gray.600" fontSize="sm">
            Track and manage your asset disposal requests
          </Text>
        </Box>

        {/* Stats Cards */}
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 5 }} spacing={4}>
          {/* Total Requests Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="blue.100"
            bg="blue.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={3}>
                <Box 
                  bg="blue.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaClipboardList} color="blue.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Total Requests</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="blue.700">
                    {stats.total}
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Filtered Requests Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="gray.200"
            bg="white"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={3}>
                <Box 
                  bg="gray.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaFilter} color="gray.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Filtered</Text>
                  <Text fontSize="2xl" fontWeight="bold">
                    {stats.filtered}
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Pending Requests Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="yellow.100"
            bg="yellow.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={3}>
                <Box 
                  bg="yellow.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaClock} color="yellow.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Pending</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="yellow.700">
                    {stats.pending}
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Approved Requests Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="green.100"
            bg="green.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={3}>
                <Box 
                  bg="green.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaCheckCircle} color="green.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Approved</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="green.700">
                    {stats.approved}
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Rejected Requests Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="red.100"
            bg="red.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={3}>
                <Box 
                  bg="red.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaTimesCircle} color="red.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Rejected</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="red.700">
                    {stats.rejected}
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Filters Card */}
        <Card 
          borderRadius="xl" 
          borderWidth="1px" 
          borderColor={borderColor}
          bg={cardBg}
          boxShadow="sm"
        >
          <CardBody>
            <VStack spacing={6} align="stretch">
              <Heading size="sm" display="flex" alignItems="center" gap={2}>
                <Icon as={FaFilter} /> Filters & Search
              </Heading>
              
              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                {/* Search */}
                <Box>
                  <Text fontSize="sm" fontWeight="medium" mb={2}>
                    Search Assets
                  </Text>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none">
                      <Icon as={FaSearch} color="gray.400" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search by asset code, name..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setCurrentPage(1);
                      }}
                      borderRadius="lg"
                      borderColor={borderColor}
                      _hover={{ borderColor: primaryColor }}
                      _focus={{
                        borderColor: primaryColor,
                        boxShadow: `0 0 0 1px var(--chakra-colors-${primaryColor})`,
                      }}
                    />
                  </InputGroup>
                </Box>

                {/* Status Filter */}
                <Box>
                  <Text fontSize="sm" fontWeight="medium" mb={2}>
                    Filter by Status
                  </Text>
                  <Select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    borderRadius="lg"
                    borderColor={borderColor}
                    _hover={{ borderColor: primaryColor }}
                    _focus={{
                      borderColor: primaryColor,
                      boxShadow: `0 0 0 1px var(--chakra-colors-${primaryColor})`,
                    }}
                  >
                    {statusOptions.map(status => (
                      <option key={status} value={status}>
                        {status === "ALL" ? "All Statuses" : status.charAt(0) + status.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </Select>
                </Box>

                {/* Actions */}
                <Flex align="flex-end" gap={3}>
                  <Button
                    onClick={fetchRequests}
                    isLoading={loading}
                    width={{ base: "full", md: "auto" }}
                    flex={1}
                    borderRadius="lg"
                    colorScheme="blue"
                    variant="outline"
                    leftIcon={<Icon as={FaFilter} />}
                  >
                    Refresh
                  </Button>
                  {(searchTerm || statusFilter !== "ALL") && (
                    <Button
                      onClick={() => {
                        setSearchTerm("");
                        setStatusFilter("ALL");
                        setCurrentPage(1);
                      }}
                      width={{ base: "full", md: "auto" }}
                      flex={1}
                      borderRadius="lg"
                      colorScheme="gray"
                      variant="ghost"
                    >
                      Clear Filters
                    </Button>
                  )}
                </Flex>
              </SimpleGrid>
            </VStack>
          </CardBody>
        </Card>

        {/* Main Table Card */}
        <Card 
          borderRadius="xl" 
          borderWidth="1px" 
          borderColor={borderColor}
          bg={cardBg}
          boxShadow="sm"
          overflow="hidden"
        >
          <CardBody>
            {loading ? (
              <VStack py={20} spacing={4}>
                <Spinner size="xl" color={primaryColor} thickness="3px" />
                <Text color="gray.600">Loading disposal requests...</Text>
              </VStack>
            ) : filteredRequests.length === 0 ? (
              <Alert 
                status="info" 
                borderRadius="lg" 
                variant="subtle"
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                textAlign="center"
                height="200px"
              >
                <AlertIcon boxSize="40px" mr={0} />
                <AlertTitle mt={4} mb={1} fontSize="lg">
                  {requests.length === 0 
                    ? "No disposal requests found"
                    : "No requests match your filters"}
                </AlertTitle>
                <AlertDescription maxWidth="sm">
                  {requests.length === 0 
                    ? "You haven't submitted any disposal requests yet."
                    : "Try adjusting your search or filter criteria."}
                </AlertDescription>
                {requests.length === 0 && (
                  <Button
                    mt={4}
                    colorScheme="blue"
                    size="sm"
                    onClick={() => navigate('/asset-disposal')}
                  >
                    Create New Request
                  </Button>
                )}
              </Alert>
            ) : (
              <Box overflowX="auto">
                <Table size="md" variant="simple">
                  <Thead bg={headerBg}>
                    <Tr>
                      <Th cursor="pointer" onClick={() => handleSort('asset_code')}>
                        <Flex align="center" gap={2}>
                          Asset <SortIcon field="asset_code" />
                        </Flex>
                      </Th>
                      <Th>Model/Serial</Th>
                      <Th>Disposal Type</Th>
                      <Th cursor="pointer" onClick={() => handleSort('request_date')}>
                        <Flex align="center" gap={2}>
                          Request Date <SortIcon field="request_date" />
                        </Flex>
                      </Th>
                      <Th cursor="pointer" onClick={() => handleSort('approval_status')}>
                        <Flex align="center" gap={2}>
                          Status <SortIcon field="approval_status" />
                        </Flex>
                      </Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {paginatedRequests.map((row) => {
                      const status = row.approval_status?.toUpperCase();
                      const config = statusConfig[status] || {};
                      return (
                        <Tr
                          key={row.disposal_id}
                          _hover={{ bg: hoverBg }}
                          transition="background 0.2s"
                        >
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="medium" fontSize="sm">
                                {row.asset_code}
                              </Text>
                              <Text fontSize="xs" color="gray.500" noOfLines={1}>
                                {row.asset_name}
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontSize="sm">{row.model || "-"}</Text>
                              <Text fontSize="xs" color="gray.500">
                                {row.serial_number || "No Serial"}
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <Tag colorScheme="blue" size="sm" borderRadius="full">
                              <TagLabel>{row.disposal_type}</TagLabel>
                            </Tag>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontSize="sm">
                                {formatDateOnly(row.request_date)}
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <Badge 
                              colorScheme={config.color || "gray"}
                              variant={config.variant || "subtle"}
                              fontSize="xs"
                              px={3}
                              py={1}
                              borderRadius="full"
                              display="flex"
                              alignItems="center"
                              gap={2}
                              width="fit-content"
                            >
                              {config.icon && <Icon as={config.icon} boxSize={3} />}
                              {config.label || status}
                            </Badge>
                          </Td>
                          <Td>
                            <Tooltip label="View details" hasArrow>
                              <Button
                                size="sm"
                                leftIcon={<FaEye />}
                                onClick={() => openModal(row)}
                                variant="outline"
                                colorScheme="blue"
                                borderRadius="lg"
                                _hover={{
                                  transform: "translateY(-1px)",
                                  boxShadow: "sm",
                                }}
                                transition="all 0.2s"
                              >
                                View
                              </Button>
                            </Tooltip>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>

                {/* Enhanced Pagination */}
                {totalPages > 1 && (
                  <Flex 
                    justify="space-between" 
                    align="center" 
                    mt={6} 
                    pt={4} 
                    borderTop="1px" 
                    borderColor={borderColor}
                    flexDirection={{ base: "column", md: "row" }}
                    gap={{ base: 4, md: 0 }}
                  >
                    {/* Left side - Page info and items per page */}
                    <Flex align="center" gap={4}>
                      <Text fontSize="sm" color="gray.600">
                        Showing {((currentPage - 1) * itemsPerPage) + 1} to{" "}
                        {Math.min(currentPage * itemsPerPage, filteredRequests.length)} of{" "}
                        {filteredRequests.length} requests
                      </Text>
                      
                      <Flex align="center" gap={2}>
                        <Text fontSize="sm" color="gray.600">Show:</Text>
                        <Select
                          size="sm"
                          width="70px"
                          value={itemsPerPage}
                          onChange={(e) => {
                            setItemsPerPage(Number(e.target.value));
                            setCurrentPage(1); // Reset to first page
                          }}
                          borderRadius="md"
                          borderColor={borderColor}
                        >
                          {itemsPerPageOptions.map(option => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                        <Text fontSize="sm" color="gray.600">per page</Text>
                      </Flex>
                    </Flex>

                    {/* Right side - Pagination controls */}
                    <HStack spacing={2}>
                      {/* First Page */}
                      <Button
                        size="sm"
                        onClick={() => handlePageChange(1)}
                        isDisabled={currentPage === 1}
                        variant="outline"
                        borderRadius="lg"
                        display={{ base: "none", md: "flex" }}
                      >
                        <Icon as={FaAngleDoubleLeft} />
                      </Button>

                      {/* Previous Page */}
                      <Button
                        size="sm"
                        leftIcon={<FaChevronLeft />}
                        onClick={() => handlePageChange(currentPage - 1)}
                        isDisabled={currentPage === 1}
                        variant="outline"
                        borderRadius="lg"
                      >
                        Previous
                      </Button>

                      {/* Page Numbers */}
                      <HStack spacing={1} display={{ base: "none", md: "flex" }}>
                        {generatePageNumbers().map((page, index) => (
                          page === '...' ? (
                            <Text key={`ellipsis-${index}`} px={2} color="gray.500">
                              ...
                            </Text>
                          ) : (
                            <Button
                              key={page}
                              size="sm"
                              onClick={() => handlePageChange(page)}
                              colorScheme={currentPage === page ? "blue" : "gray"}
                              variant={currentPage === page ? "solid" : "outline"}
                              borderRadius="full"
                              minW="40px"
                            >
                              {page}
                            </Button>
                          )
                        ))}
                      </HStack>

                      {/* Mobile page indicator */}
                      <Text display={{ base: "block", md: "none" }} fontSize="sm">
                        Page {currentPage} of {totalPages}
                      </Text>

                      {/* Go to page input */}
                      <Flex align="center" gap={2} display={{ base: "none", lg: "flex" }}>
                        <Text fontSize="sm" color="gray.600">Go to:</Text>
                        <NumberInput
                          size="sm"
                          width="70px"
                          min={1}
                          max={totalPages}
                          value={currentPage}
                          onChange={(_, num) => handlePageChange(num)}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </Flex>

                      {/* Next Page */}
                      <Button
                        size="sm"
                        rightIcon={<FaChevronRight />}
                        onClick={() => handlePageChange(currentPage + 1)}
                        isDisabled={currentPage === totalPages}
                        variant="outline"
                        borderRadius="lg"
                      >
                        Next
                      </Button>

                      {/* Last Page */}
                      <Button
                        size="sm"
                        onClick={() => handlePageChange(totalPages)}
                        isDisabled={currentPage === totalPages}
                        variant="outline"
                        borderRadius="lg"
                        display={{ base: "none", md: "flex" }}
                      >
                        <Icon as={FaAngleDoubleRight} />
                      </Button>
                    </HStack>
                  </Flex>
                )}
              </Box>
            )}
          </CardBody>
        </Card>

        {/* 🔍 DETAILS MODAL */}
        <Modal 
          isOpen={isOpen} 
          onClose={closeModal} 
          size="xl" 
          scrollBehavior="inside"
        >
          <ModalOverlay backdropFilter="blur(2px)" />
          <ModalContent borderRadius="xl" maxH="90vh">
            <ModalHeader borderBottom="1px" borderColor={borderColor}>
              <Flex align="center" gap={3}>
                <Icon as={FaFileAlt} color={primaryColor} />
                <Text>Disposal Request Details</Text>
                {selectedRequest && (
                  <Badge 
                    colorScheme={statusColor(selectedRequest.approval_status)}
                    ml="auto"
                    fontSize="sm"
                    px={3}
                    py={1}
                    display="flex"
                    alignItems="center"
                    gap={2}
                  >
                    {selectedRequest.approval_status}
                  </Badge>
                )}
              </Flex>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py={6}>
              {selectedRequest && (
                <Stack spacing={6}>
                  {/* Asset Information */}
                  <Box>
                    <Heading size="sm" mb={4} display="flex" alignItems="center" gap={2}>
                      <Icon as={FaCube} /> Asset Information
                    </Heading>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Asset Code</Text>
                        <Text fontWeight="medium">{selectedRequest.asset_code}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Asset Name</Text>
                        <Text fontWeight="medium">{selectedRequest.asset_name}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Model</Text>
                        <Text>{selectedRequest.model || "-"}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Serial Number</Text>
                        <Text>{selectedRequest.serial_number || "-"}</Text>
                      </GridItem>
                    </Grid>
                  </Box>

                  <Divider />

                  {/* Disposal Details */}
                  <Box>
                    <Heading size="sm" mb={4} display="flex" alignItems="center" gap={2}>
                      <Icon as={FaTags} /> Disposal Details
                    </Heading>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaTags} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Disposal Type</Text>
                            <Text fontWeight="medium">{selectedRequest.disposal_type}</Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaCalendarAlt} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Requested On</Text>
                            <Text fontWeight="medium">
                              {formatDateOnly(selectedRequest.request_date)}
                            </Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaCalendarAlt} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Proposed Disposal Date</Text>
                            <Text fontWeight="medium">
                              {formatDateOnly(selectedRequest.proposed_disposal_date)}
                            </Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaDollarSign} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Scrap Value</Text>
                            <Text fontWeight="medium">₹{selectedRequest.scrap_value || "0.00"}</Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      {selectedRequest.approval_date && (
                        <GridItem>
                          <Flex align="center" gap={2} mb={2}>
                            <Icon as={FaCalendarAlt} color="blue.500" />
                            <VStack align="start" spacing={0}>
                              <Text fontSize="xs" color="gray.500">Approval Date</Text>
                              <Text fontWeight="medium">
                                {formatDateOnly(selectedRequest.approval_date)}
                              </Text>
                            </VStack>
                          </Flex>
                        </GridItem>
                      )}
                    </Grid>
                  </Box>

                  <Divider />

                  {/* Disposal Reason */}
                  <Box>
                    <Heading size="sm" mb={3}>Disposal Reason</Heading>
                    <Box 
                      bg={modalBg} 
                      p={4} 
                      borderRadius="lg"
                    >
                      <Text fontSize="sm" whiteSpace="pre-wrap">
                        {selectedRequest.disposal_reason}
                      </Text>
                    </Box>
                  </Box>

                  {/* Additional Remarks */}
                  {selectedRequest.remarks && (
                    <Box>
                      <Heading size="sm" mb={3}>Additional Remarks</Heading>
                      <Box 
                        bg={modalBg} 
                        p={4} 
                        borderRadius="lg"
                      >
                        <Text fontSize="sm" whiteSpace="pre-wrap">
                          {selectedRequest.remarks}
                        </Text>
                      </Box>
                    </Box>
                  )}

                  {/* Approval Remarks */}
                  {selectedRequest.approval_remarks && (
                    <Box>
                      <Heading size="sm" mb={3} color={statusColor(selectedRequest.approval_status)}>
                        Approval Remarks
                      </Heading>
                      <Alert 
                        status={selectedRequest.approval_status === "APPROVED" ? "success" : "error"}
                        borderRadius="lg"
                        variant="subtle"
                      >
                        <AlertIcon />
                        <Text fontSize="sm" whiteSpace="pre-wrap">
                          {selectedRequest.approval_remarks}
                        </Text>
                      </Alert>
                    </Box>
                  )}
                </Stack>
              )}
            </ModalBody>
          </ModalContent>
        </Modal>
      </VStack>
    </Container>
  );
};

export default DisposalRequests;