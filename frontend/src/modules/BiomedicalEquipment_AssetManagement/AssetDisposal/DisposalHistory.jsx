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
  ModalFooter,
  ModalCloseButton,
  SimpleGrid,
  Divider,
  useDisclosure,
  Flex,
  HStack,
  Icon,
  Container,
  useColorModeValue,
  Tag,
  TagLabel,
  Avatar,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Grid,
  GridItem,
  Stack,
} from "@chakra-ui/react";
import { 
  FaClipboardList, 
  FaEye, 
  FaSearch, 
  FaFilter, 
  FaCalendarAlt,
  FaUser,
  FaDollarSign,
  FaCube,
  FaTags,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaHistory,
  FaDownload,
  FaPrint,
  FaShare,
} from "react-icons/fa";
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
    icon: FaCheckCircle,
    variant: "subtle" 
  },
  REJECTED: { 
    label: "Rejected", 
    color: "red", 
    icon: FaTimesCircle,
    variant: "subtle" 
  },
  PENDING: { 
    label: "Pending", 
    color: "yellow", 
    icon: FaClock,
    variant: "subtle" 
  },
};

const DisposalHistory = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isMounted = useRef(true);

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("ALL");

  // Theme colors - extracted at top level
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const headerBg = useColorModeValue("blue.50", "blue.900");
  const primaryColor = "blue.500";
  const rowHoverBg = useColorModeValue("gray.50", "gray.700");
  const modalReasonBg = useColorModeValue("gray.50", "gray.900");
  const modalApprovalBg = useColorModeValue("blue.50", "blue.900");

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const res = await assetdisposalAPI.getDisposalHistory();
      if (isMounted.current) setHistory(res?.data?.data || []);
    } catch (err) {
      if (isMounted.current) toast({
        title: "Failed to load disposal history",
        description: err?.response?.data?.message || "Please try again later",
        status: "error",
        position: "top-right",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    isMounted.current = true;
    fetchHistory();
    return () => { isMounted.current = false; };
  }, [fetchHistory]);

  const openViewModal = (row) => {
    setSelected(row);
    onOpen();
  };

  // Filter history
  const filteredHistory = useMemo(() => {
    const cutoff = dateFilter !== "ALL"
      ? new Date(Date.now() - parseInt(dateFilter) * 24 * 60 * 60 * 1000)
      : null;

    return history.filter(item => {
      const matchesSearch = searchTerm === "" ||
        item.asset_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.asset_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.requested_by_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.disposal_type?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === "ALL" ||
        item.approval_status?.toUpperCase() === statusFilter.toUpperCase();

      const matchesDate = !cutoff ||
        new Date(item.request_date) >= cutoff;

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [history, searchTerm, statusFilter, dateFilter]);

  // Calculate statistics — API only returns APPROVED/REJECTED records
  const stats = useMemo(() => {
    const total = history.length;
    const approved = history.filter(h => h.approval_status === "APPROVED").length;
    const rejected = history.filter(h => h.approval_status === "REJECTED").length;
    const totalValue = history.reduce((sum, item) => sum + (Number(item.scrap_value) || 0), 0);
    const approvalRate = total > 0 ? (approved / total) * 100 : 0;
    const rejectionRate = total > 0 ? (rejected / total) * 100 : 0;

    return { total, approved, rejected, totalValue, approvalRate, rejectionRate };
  }, [history]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  const getStatusOptions = () => {
    const statuses = [...new Set(history.map(item => item.approval_status))];
    return ["ALL", ...statuses.filter(Boolean)];
  };

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={8} align="stretch">
        {/* Header */}
        <Box>
          <Flex align="center" gap={3} mb={2}>
            <Icon as={FaClipboardList} color={primaryColor} boxSize={6} />
            <Heading size="lg">Disposal History & Analytics</Heading>
          </Flex>
          <Text color="gray.600" fontSize="sm">
            Complete history of all asset disposal requests with detailed analytics
          </Text>
        </Box>

        {/* Stats Overview */}
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4}>
          {/* Total Requests Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="blue.100"
            bg="blue.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={4}>
                <Box 
                  bg="blue.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaHistory} color="blue.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Total Requests</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="blue.700">
                    {stats.total}
                  </Text>
                  <Text fontSize="xs" color="gray.600">
                    All time records
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Approved Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="green.100"
            bg="green.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={4}>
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
                  <Text fontSize="xs" color="gray.600">
                    {stats.approvalRate.toFixed(1)}% approval rate
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Rejected Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="red.100"
            bg="red.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={4}>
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
                  <Text fontSize="xs" color="gray.600">
                    {stats.rejectionRate.toFixed(1)}% rejection rate
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Total Value Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="purple.100"
            bg="purple.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={4}>
                <Box 
                  bg="purple.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaDollarSign} color="purple.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Total Scrap Value</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="purple.700">
                    {formatCurrency(stats.totalValue)}
                  </Text>
                  <Text fontSize="xs" color="gray.600">
                    Combined asset value
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Filters & Actions */}
        <Card 
          borderRadius="xl" 
          borderWidth="1px" 
          borderColor={borderColor}
          bg={cardBg}
          boxShadow="sm"
        >
          <CardBody>
            <Flex 
              direction={{ base: "column", md: "row" }} 
              gap={4} 
              align={{ base: "stretch", md: "center" }}
              justify="space-between"
            >
              {/* Search and Filters */}
              <Flex 
                flex={1} 
                gap={4} 
                direction={{ base: "column", md: "row" }}
                align={{ base: "stretch", md: "center" }}
              >
                <InputGroup flex={1}>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FaSearch} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search assets, requesters, types..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    borderRadius="lg"
                    borderColor={borderColor}
                    _hover={{ borderColor: primaryColor }}
                  />
                </InputGroup>

                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  borderRadius="lg"
                  borderColor={borderColor}
                  _hover={{ borderColor: primaryColor }}
                  minW="150px"
                >
                  {getStatusOptions().map(status => (
                    <option key={status} value={status}>
                      {status === "ALL" ? "All Status" : status}
                    </option>
                  ))}
                </Select>

                <Select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  borderRadius="lg"
                  borderColor={borderColor}
                  _hover={{ borderColor: primaryColor }}
                  minW="150px"
                >
                  <option value="ALL">All Time</option>
                  <option value="30">Last 30 Days</option>
                  <option value="90">Last 90 Days</option>
                  <option value="365">Last Year</option>
                </Select>
              </Flex>

              {/* Actions */}
              <HStack spacing={2}>
                <Button
                  onClick={fetchHistory}
                  isLoading={loading}
                  leftIcon={<FaFilter />}
                  colorScheme="blue"
                  variant="outline"
                  borderRadius="lg"
                >
                  Refresh
                </Button>
                <Button
                  leftIcon={<FaDownload />}
                  colorScheme="gray"
                  variant="outline"
                  borderRadius="lg"
                >
                  Export
                </Button>
              </HStack>
            </Flex>
          </CardBody>
        </Card>

        {/* Main History Table */}
        <Card 
          borderRadius="xl" 
          borderWidth="1px" 
          borderColor={borderColor}
          bg={cardBg}
          boxShadow="sm"
          overflow="hidden"
        >
          <CardBody p={0}>
            {loading ? (
              <Flex justify="center" align="center" py={20}>
                <VStack spacing={4}>
                  <Spinner size="xl" color={primaryColor} thickness="3px" />
                  <Text color="gray.600">Loading disposal history...</Text>
                </VStack>
              </Flex>
            ) : filteredHistory.length === 0 ? (
              <Alert 
                status="info" 
                borderRadius="lg" 
                variant="subtle"
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                textAlign="center"
                height="200px"
                m={4}
              >
                <AlertIcon boxSize="40px" mr={0} />
                <AlertTitle mt={4} mb={1} fontSize="lg">
                  No disposal history found
                </AlertTitle>
                <AlertDescription maxWidth="sm">
                  {history.length === 0 
                    ? "No disposal records available yet."
                    : "No records match your current filters."}
                </AlertDescription>
              </Alert>
            ) : (
              <Box overflowX="auto">
                <Table size="md" variant="simple">
                  <Thead bg={headerBg}>
                    <Tr>
                      <Th>Asset Details</Th>
                      <Th>Disposal Details</Th>
                      <Th>People Involved</Th>
                      <Th>Dates</Th>
                      <Th>Status & Value</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredHistory.map((row) => {
                      const status = row.approval_status?.toUpperCase();
                      const config = statusConfig[status] || {};
                      
                      return (
                        <Tr 
                          key={row.disposal_id} 
                          _hover={{ bg: rowHoverBg }}
                          transition="background 0.2s"
                        >
                          {/* Asset Details */}
                          <Td>
                            <VStack align="start" spacing={1}>
                              <Flex align="center" gap={2}>
                                <Icon as={FaCube} color="blue.500" boxSize={3} />
                                <Text fontWeight="semibold" fontSize="sm">
                                  {row.asset_code}
                                </Text>
                              </Flex>
                              <Text fontSize="sm" color="gray.600" noOfLines={1}>
                                {row.asset_name}
                              </Text>
                              <HStack spacing={2}>
                                <Text fontSize="xs" color="gray.500">
                                  {row.model || "No Model"}
                                </Text>
                                {row.serial_number && (
                                  <Text fontSize="xs" color="gray.500">
                                    • SN: {row.serial_number}
                                  </Text>
                                )}
                              </HStack>
                            </VStack>
                          </Td>

                          {/* Disposal Details */}
                          <Td>
                            <VStack align="start" spacing={1}>
                              <Tag 
                                colorScheme="blue" 
                                size="sm" 
                                borderRadius="full"
                                variant="subtle"
                              >
                                <TagLabel>{row.disposal_type}</TagLabel>
                              </Tag>
                              <Text fontSize="xs" color="gray.600" noOfLines={2}>
                                {row.disposal_reason?.substring(0, 60) || "No reason"}
                                {row.disposal_reason?.length > 60 ? "..." : ""}
                              </Text>
                            </VStack>
                          </Td>

                          {/* People Involved */}
                          <Td>
                            <VStack align="start" spacing={2}>
                              <Flex align="center" gap={2}>
                                <Avatar size="xs" name={row.requested_by_name} bg="blue.500" />
                                <VStack align="start" spacing={0}>
                                  <Text fontSize="xs" fontWeight="medium">Requested By</Text>
                                  <Text fontSize="xs" color="gray.600">{row.requested_by_name}</Text>
                                </VStack>
                              </Flex>
                              {row.approved_by_name && (
                                <Flex align="center" gap={2}>
                                  <Avatar size="xs" name={row.approved_by_name} bg={config.color || "gray"} />
                                  <VStack align="start" spacing={0}>
                                    <Text fontSize="xs" fontWeight="medium">Action By</Text>
                                    <Text fontSize="xs" color="gray.600">{row.approved_by_name}</Text>
                                  </VStack>
                                </Flex>
                              )}
                            </VStack>
                          </Td>

                          {/* Dates */}
                          <Td>
                            <VStack align="start" spacing={2}>
                              <VStack align="start" spacing={0}>
                                <Text fontSize="xs" color="gray.500">Requested</Text>
                                <Text fontSize="sm">
                                  {formatDateOnly(row.request_date)}
                                </Text>
                              </VStack>
                              {row.approval_date && (
                                <VStack align="start" spacing={0}>
                                  <Text fontSize="xs" color="gray.500">Action Date</Text>
                                  <Text fontSize="sm">
                                    {formatDateOnly(row.approval_date)}
                                  </Text>
                                </VStack>
                              )}
                            </VStack>
                          </Td>

                          {/* Status & Value */}
                          <Td>
                            <VStack align="start" spacing={2}>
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
                              >
                                {config.icon && <Icon as={config.icon} boxSize={3} />}
                                {config.label || status}
                              </Badge>
                              <Text fontSize="sm" fontWeight="semibold" color="green.600">
                                {formatCurrency(row.scrap_value)}
                              </Text>
                            </VStack>
                          </Td>

                          {/* Actions */}
                          <Td>
                            <Button
                              size="sm"
                              leftIcon={<FaEye />}
                              onClick={() => openViewModal(row)}
                              variant="outline"
                              colorScheme="blue"
                              borderRadius="lg"
                              _hover={{
                                transform: "translateY(-1px)",
                                boxShadow: "sm",
                              }}
                              transition="all 0.2s"
                            >
                              Details
                            </Button>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>
            )}
          </CardBody>
        </Card>

        {/* 🔍 DETAILS MODAL */}
        <Modal 
          isOpen={isOpen} 
          onClose={onClose} 
          size="xl" 
          scrollBehavior="outside"
        >
          <ModalOverlay backdropFilter="blur(2px)" />
          <ModalContent borderRadius="xl" maxW="800px">
            <ModalHeader borderBottom="1px" borderColor={borderColor} pb={4}>
              <Flex align="center" gap={3}>
                <Icon as={FaClipboardList} color={primaryColor} />
                <Text>Disposal Request Details</Text>
                {selected && (
                  <Badge 
                    colorScheme={statusColor(selected.approval_status)}
                    ml="auto"
                    fontSize="sm"
                    px={3}
                    py={1}
                    borderRadius="full"
                  >
                    {selected.approval_status}
                  </Badge>
                )}
              </Flex>
            </ModalHeader>
            <ModalCloseButton />

            <ModalBody py={6}>
              {selected && (
                <Stack spacing={6}>
                  {/* Header Summary */}
                  <Flex 
                    justify="space-between" 
                    align="center" 
                    p={4} 
                    bg={headerBg} 
                    borderRadius="lg"
                  >
                    <VStack align="start" spacing={1}>
                      <Text fontSize="sm" color="gray.600">Request ID</Text>
                      <Text fontWeight="bold" fontSize="lg">
                        DIS-{selected.disposal_id?.toString().padStart(5, '0')}
                      </Text>
                    </VStack>
                    <VStack align="start" spacing={1}>
                      <Text fontSize="sm" color="gray.600">Scrap Value</Text>
                      <Text fontWeight="bold" fontSize="lg" color="green.600">
                        {formatCurrency(selected.scrap_value)}
                      </Text>
                    </VStack>
                    <VStack align="start" spacing={1}>
                      <Text fontSize="sm" color="gray.600">Disposal Type</Text>
                      <Tag colorScheme="blue" size="sm">
                        {selected.disposal_type}
                      </Tag>
                    </VStack>
                  </Flex>

                  {/* Asset Information */}
                  <Box>
                    <Heading size="sm" mb={4} display="flex" alignItems="center" gap={2}>
                      <Icon as={FaCube} /> Asset Information
                    </Heading>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Asset Code</Text>
                        <Text fontWeight="medium" fontSize="sm">{selected.asset_code}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Asset Name</Text>
                        <Text fontWeight="medium" fontSize="sm">{selected.asset_name}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Model</Text>
                        <Text fontSize="sm">{selected.model || "Not specified"}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="xs" color="gray.500" mb={1}>Serial Number</Text>
                        <Text fontSize="sm">{selected.serial_number || "Not available"}</Text>
                      </GridItem>
                    </Grid>
                  </Box>

                  <Divider />

                  {/* Timeline Information */}
                  <Box>
                    <Heading size="sm" mb={4} display="flex" alignItems="center" gap={2}>
                      <Icon as={FaCalendarAlt} /> Timeline
                    </Heading>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaClock} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Request Date</Text>
                            <Text fontWeight="medium">
                              {formatDateOnly(selected.request_date)}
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
                              {formatDateOnly(selected.proposed_disposal_date)}
                            </Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaCheckCircle} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Action Date</Text>
                            <Text fontWeight="medium">
                              {selected.approval_date ? formatDateOnly(selected.approval_date) : "Pending"}
                            </Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaUser} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Requested By</Text>
                            <Text fontWeight="medium">{selected.requested_by_name}</Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                    </Grid>
                  </Box>

                  <Divider />

                  {/* Disposal Reason */}
                  <Box>
                    <Heading size="sm" mb={3}>Disposal Reason</Heading>
                    <Box 
                      bg={modalReasonBg}
                      p={4} 
                      borderRadius="lg"
                    >
                      <Text fontSize="sm" whiteSpace="pre-wrap">
                        {selected.disposal_reason}
                      </Text>
                    </Box>
                  </Box>

                  {/* Approval Details */}
                  {(selected.approval_remarks || selected.approved_by_name) && (
                    <Box>
                      <Heading size="sm" mb={3} color={statusColor(selected.approval_status)}>
                        Approval Details
                      </Heading>
                      <Box 
                        bg={modalApprovalBg}
                        p={4} 
                        borderRadius="lg"
                      >
                        <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4} mb={4}>
                          {selected.approved_by_name && (
                            <GridItem>
                              <Text fontSize="xs" color="gray.500" mb={1}>Action By</Text>
                              <Flex align="center" gap={2}>
                                <Avatar size="sm" name={selected.approved_by_name} bg="blue.500" />
                                <Text fontWeight="medium">{selected.approved_by_name}</Text>
                              </Flex>
                            </GridItem>
                          )}
                          {selected.approval_date && (
                            <GridItem>
                              <Text fontSize="xs" color="gray.500" mb={1}>Action Date</Text>
                              <Text fontWeight="medium">
                                {formatDateOnly(selected.approval_date)}
                              </Text>
                            </GridItem>
                          )}
                        </Grid>
                        {selected.approval_remarks && (
                          <>
                            <Text fontSize="xs" color="gray.500" mb={1}>Remarks</Text>
                            <Text fontSize="sm" whiteSpace="pre-wrap">
                              {selected.approval_remarks}
                            </Text>
                          </>
                        )}
                      </Box>
                    </Box>
                  )}
                </Stack>
              )}
            </ModalBody>

            <ModalFooter borderTop="1px" borderColor={borderColor} pt={4}>
              <HStack spacing={3} width="full">
                <Button
                  onClick={onClose}
                  colorScheme="blue"
                  flex={1}
                  borderRadius="lg"
                >
                  Close
                </Button>
                <Button
                  leftIcon={<FaPrint />}
                  colorScheme="gray"
                  variant="outline"
                  borderRadius="lg"
                >
                  Print
                </Button>
                <Button
                  leftIcon={<FaShare />}
                  colorScheme="green"
                  variant="outline"
                  borderRadius="lg"
                >
                  Share
                </Button>
              </HStack>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </VStack>
    </Container>
  );
};

export default DisposalHistory;