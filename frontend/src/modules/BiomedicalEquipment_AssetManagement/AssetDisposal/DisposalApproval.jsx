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
  Button,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Textarea,
  useDisclosure,
  useToast,
  Text,
  SimpleGrid,
  Divider,
  Flex,
  VStack,
  HStack,
  Icon,
  Tag,
  TagLabel,
  Avatar,
  Stack,
  Container,
  useColorModeValue,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Spinner,
  Grid,
  GridItem,
  Input,
  Tooltip,
} from "@chakra-ui/react";
import { 
  FaCheckCircle, 
  FaEye, 
  FaCalendarAlt, 
  FaUser, 
  FaDollarSign,
  FaCube,
  FaTags,
  FaBuilding,
  FaClock,
  FaExclamationTriangle,
  FaFilter,
  FaSearch,
  FaPaperclip,
  FaThumbsUp,
  FaThumbsDown,
} from "react-icons/fa";
import { useAuth } from "../../../context/AuthContext";
import { assetdisposalAPI } from "../../../utils/api";

const formatDateOnly = (dateStr) => {
  if (!dateStr) return "-";
  const d = String(dateStr).split("T")[0];
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN");
};

const DisposalApproval = () => {
  const { user } = useAuth();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isMounted = useRef(true);

  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");

  // Theme colors
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const headerBg = useColorModeValue("blue.50", "blue.900");
  const hoverBg = useColorModeValue("gray.50", "gray.700");
  const modalBg = useColorModeValue("gray.50", "gray.900");
  const notesBg = useColorModeValue("blue.50", "blue.900");
  const primaryColor = "blue.500";

  const fetchPending = useCallback(async () => {
    setLoading(true);
    try {
      const res = await assetdisposalAPI.getPendingDisposalRequests();
      if (isMounted.current) setRequests(res?.data?.data || []);
    } catch (err) {
      if (isMounted.current) toast({
        title: "Failed to load requests",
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
    fetchPending();
    return () => { isMounted.current = false; };
  }, [fetchPending]);

  const openModal = (row) => {
    setSelected(row);
    setRemarks("");
    onOpen();
  };

  const handleAction = async (action) => {
    if (!remarks.trim()) {
      toast({
        title: "Remarks Required",
        description: "Please provide approval or rejection remarks",
        status: "warning",
        position: "top-right",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (remarks.length < 10) {
      toast({
        title: "Remarks Too Short",
        description: "Please provide at least 10 characters of remarks",
        status: "warning",
        position: "top-right",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setActionLoading(true);
    try {
      await assetdisposalAPI.approveRejectDisposalRequest(
        selected.disposal_id,
        {
          action,
          remarks,
        }
      );

      toast({
        title: action === "APPROVED" ? "Request Approved" : "Request Rejected",
        description: `Disposal request has been ${action.toLowerCase()} successfully`,
        status: "success",
        position: "top-right",
        duration: 4000,
        isClosable: true,
      });

      onClose();
      fetchPending();
    } catch (err) {
      toast({
        title: "Action Failed",
        description: err?.response?.data?.message || "Please try again",
        status: "error",
        position: "top-right",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Filter requests
  const filteredRequests = useMemo(() => {
    return requests.filter(request => {
      // Search filter
      const matchesSearch = searchTerm === "" || 
        request.asset_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        request.asset_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        request.requested_by_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        request.disposal_type?.toLowerCase().includes(searchTerm.toLowerCase());

      return matchesSearch;
    });
  }, [requests, searchTerm]);

  // Calculate stats — all rows are already PENDING (API pre-filters)
  const stats = useMemo(() => {
    const total = requests.length;
    const highValue = requests.filter(r => (r.scrap_value || 0) > 10000).length;
    const urgent = requests.filter(r => {
      const daysSince = (Date.now() - new Date(r.request_date)) / (1000 * 60 * 60 * 24);
      return daysSince > 7;
    }).length;

    return { total, highValue, urgent };
  }, [requests]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  const getTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  };

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={8} align="stretch">
        {/* Header */}
        <Box>
          <Flex align="center" gap={3} mb={2}>
            <Icon as={FaCheckCircle} color={primaryColor} boxSize={6} />
            <Heading size="lg">Disposal Approval Dashboard</Heading>
          </Flex>
          <Text color="gray.600" fontSize="sm">
            Review and approve asset disposal requests. Pending requests require your action.
          </Text>
        </Box>

        {/* Stats Overview */}
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4}>
          {/* Total Pending Card */}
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
                  <Icon as={FaClock} color="blue.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Pending Requests</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="blue.700">
                    {stats.total}
                  </Text>
                  <Text fontSize="xs" color="gray.600">
                    Awaiting your review
                  </Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* High Value Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="orange.100"
            bg="orange.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={4}>
                <Box 
                  bg="orange.100" 
                  p={3} 
                  borderRadius="lg"
                >
                  <Icon as={FaDollarSign} color="orange.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">High Value Items</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="orange.700">
                    {stats.highValue}
                  </Text>
                  <Text fontSize="xs" color="gray.600">Over ₹10,000</Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Urgent Card */}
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
                  <Icon as={FaExclamationTriangle} color="red.600" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Urgent Review</Text>
                  <Text fontSize="2xl" fontWeight="bold" color="red.700">
                    {stats.urgent}
                  </Text>
                  <Text fontSize="xs" color="gray.600">Older than 7 days</Text>
                </VStack>
              </Flex>
            </CardBody>
          </Card>

          {/* Your Actions Card */}
          <Card 
            borderRadius="lg" 
            borderWidth="1px" 
            borderColor="green.100"
            bg="green.50"
            boxShadow="sm"
          >
            <CardBody p={4}>
              <Flex align="center" gap={4}>
                <Avatar bg="green.600" icon={<FaUser />} />
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm" color="gray.600">Approver</Text>
                  <Text fontSize="md" fontWeight="bold" color="green.700">
                    {user?.name || "Admin"}
                  </Text>
                  <Text fontSize="xs" color="gray.600">Ready to review</Text>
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
            <Flex 
              direction={{ base: "column", md: "row" }} 
              gap={4} 
              align={{ base: "stretch", md: "center" }}
            >
              {/* Search */}
              <Flex flex={1} align="center" gap={2}>
                <Icon as={FaSearch} color="gray.400" />
                <Input
                  placeholder="Search assets, requesters, types..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  size="md"
                  borderRadius="lg"
                  borderColor={borderColor}
                  _hover={{ borderColor: primaryColor }}
                />
              </Flex>

              {/* Refresh Button */}
              <Button
                onClick={fetchPending}
                isLoading={loading}
                leftIcon={<Icon as={FaFilter} />}
                colorScheme="blue"
                variant="outline"
                borderRadius="lg"
                minW="120px"
              >
                Refresh
              </Button>
            </Flex>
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
          <CardBody p={0}>
            {loading ? (
              <Flex justify="center" align="center" py={20}>
                <VStack spacing={4}>
                  <Spinner size="xl" color={primaryColor} thickness="3px" />
                  <Text color="gray.600">Loading pending requests...</Text>
                </VStack>
              </Flex>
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
                m={4}
              >
                <AlertIcon boxSize="40px" mr={0} />
                <AlertTitle mt={4} mb={1} fontSize="lg">
                  No pending requests
                </AlertTitle>
                <AlertDescription maxWidth="sm">
                  All disposal requests have been processed. Check back later for new requests.
                </AlertDescription>
              </Alert>
            ) : (
              <Box overflowX="auto">
                <Table size="md" variant="simple">
                  <Thead bg={headerBg}>
                    <Tr>
                      <Th>Asset Details</Th>
                      <Th>Requested By</Th>
                      <Th>Disposal Details</Th>
                      <Th>Time Since</Th>
                      <Th>Value</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredRequests.map((row) => (
                      <Tr
                        key={row.disposal_id}
                        _hover={{ bg: hoverBg }}
                        transition="background 0.2s"
                        borderLeft={row.scrap_value > 10000 ? "4px solid" : "none"}
                        borderLeftColor={row.scrap_value > 10000 ? "orange.400" : "transparent"}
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

                        {/* Requested By */}
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Flex align="center" gap={2}>
                              <Avatar size="xs" name={row.requested_by_name} bg="blue.500" />
                              <Text fontSize="sm" fontWeight="medium">
                                {row.requested_by_name}
                              </Text>
                            </Flex>
                            <Text fontSize="xs" color="gray.500">
                              {row.department || "No Department"}
                            </Text>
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
                              {row.disposal_reason?.substring(0, 80) || "No reason provided"}
                              {row.disposal_reason?.length > 80 ? "..." : ""}
                            </Text>
                          </VStack>
                        </Td>

                        {/* Time Since */}
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontSize="sm">
                              {formatDateOnly(row.request_date)}
                            </Text>
                            <Badge 
                              colorScheme={
                                (Date.now() - new Date(row.request_date)) / (1000 * 60 * 60 * 24) > 7 
                                  ? "red" 
                                  : "yellow"
                              }
                              fontSize="xs"
                              px={2}
                              py={0.5}
                              borderRadius="full"
                            >
                              {getTimeAgo(row.request_date)}
                            </Badge>
                          </VStack>
                        </Td>

                        {/* Value */}
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="semibold" color="green.600">
                              {formatCurrency(row.scrap_value)}
                            </Text>
                            {row.scrap_value > 10000 && (
                              <Badge colorScheme="orange" fontSize="xs">
                                High Value
                              </Badge>
                            )}
                          </VStack>
                        </Td>

                        {/* Actions */}
                        <Td>
                          <Tooltip label="Review this request" hasArrow>
                            <Button
                              size="sm"
                              leftIcon={<FaEye />}
                              onClick={() => openModal(row)}
                              colorScheme="blue"
                              variant="outline"
                              borderRadius="lg"
                              _hover={{
                                transform: "translateY(-1px)",
                                boxShadow: "sm",
                              }}
                              transition="all 0.2s"
                            >
                              Review
                            </Button>
                          </Tooltip>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            )}
          </CardBody>
        </Card>

        {/* Approval Modal */}
        <Modal 
          isOpen={isOpen} 
          onClose={onClose} 
          size="2xl" 
          scrollBehavior="outside"
          closeOnOverlayClick={!actionLoading}
        >
          <ModalOverlay backdropFilter="blur(2px)" />
          <ModalContent borderRadius="xl" maxW="800px">
            <ModalHeader borderBottom="1px" borderColor={borderColor} pb={4}>
              <Flex align="center" gap={3}>
                <Icon as={FaCheckCircle} color={primaryColor} />
                <Text>Review Disposal Request</Text>
                <Badge 
                  colorScheme="yellow" 
                  ml="auto"
                  px={3}
                  py={1}
                  borderRadius="full"
                >
                  PENDING APPROVAL
                </Badge>
              </Flex>
            </ModalHeader>
            <ModalCloseButton isDisabled={actionLoading} />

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
                      <Text fontSize="sm" color="gray.600">Asset Value</Text>
                      <Text fontWeight="bold" fontSize="lg" color="green.600">
                        {formatCurrency(selected.scrap_value)}
                      </Text>
                    </VStack>
                    <VStack align="start" spacing={1}>
                      <Text fontSize="sm" color="gray.600">Requested On</Text>
                      <Text fontWeight="bold">
                        {formatDateOnly(selected.request_date)}
                      </Text>
                    </VStack>
                  </Flex>

                  {/* Asset Details */}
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

                  {/* Request Details */}
                  <Box>
                    <Heading size="sm" mb={4} display="flex" alignItems="center" gap={2}>
                      <Icon as={FaUser} /> Request Details
                    </Heading>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                      <GridItem>
                        <Flex align="center" gap={3}>
                          <Avatar size="sm" name={selected.requested_by_name} bg="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="sm" fontWeight="medium">{selected.requested_by_name}</Text>
                            <Text fontSize="xs" color="gray.500">Requester</Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaTags} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Disposal Type</Text>
                            <Text fontWeight="medium">{selected.disposal_type}</Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaCalendarAlt} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Proposed Date</Text>
                            <Text fontWeight="medium">
                              {formatDateOnly(selected.proposed_disposal_date)}
                            </Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                      <GridItem>
                        <Flex align="center" gap={2} mb={2}>
                          <Icon as={FaBuilding} color="blue.500" />
                          <VStack align="start" spacing={0}>
                            <Text fontSize="xs" color="gray.500">Location</Text>
                            <Text fontWeight="medium">{selected.location_name || "Not specified"}</Text>
                          </VStack>
                        </Flex>
                      </GridItem>
                    </Grid>
                  </Box>

                  <Divider />

                  {/* Disposal Reason */}
                  <Box>
                    <Heading size="sm" mb={3}>Disposal Reason</Heading>
                    <Box bg={modalBg} p={4} borderRadius="lg">
                      <Text fontSize="sm" whiteSpace="pre-wrap">
                        {selected.disposal_reason}
                      </Text>
                    </Box>
                  </Box>

                  {/* Additional Remarks */}
                  {selected.remarks && (
                    <Box>
                      <Heading size="sm" mb={3}>Additional Notes</Heading>
                      <Box bg={notesBg} p={4} borderRadius="lg">

                        <Text fontSize="sm" whiteSpace="pre-wrap">
                          {selected.remarks}
                        </Text>
                      </Box>
                    </Box>
                  )}

                  {/* Approval Remarks */}
                  <Box>
                    <Heading size="sm" mb={3}>
                      <Icon as={FaPaperclip} mr={2} /> 
                      Your Approval Remarks
                    </Heading>
                    <Textarea
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Provide detailed approval or rejection remarks..."
                      size="md"
                      minHeight="120px"
                      borderRadius="lg"
                      borderColor={borderColor}
                      _hover={{ borderColor: primaryColor }}
                      _focus={{
                        borderColor: primaryColor,
                        boxShadow: `0 0 0 1px var(--chakra-colors-${primaryColor})`,
                      }}
                      isDisabled={actionLoading}
                    />
                    <Text fontSize="xs" color="gray.500" mt={2}>
                      Minimum 10 characters required. Be specific about your decision.
                    </Text>
                  </Box>
                </Stack>
              )}
            </ModalBody>

            <ModalFooter borderTop="1px" borderColor={borderColor} pt={4}>
              <HStack spacing={3} width="full">
                <Button
                  onClick={onClose}
                  variant="outline"
                  colorScheme="gray"
                  flex={1}
                  borderRadius="lg"
                  isDisabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => handleAction("REJECTED")}
                  colorScheme="red"
                  variant="outline"
                  flex={1}
                  borderRadius="lg"
                  leftIcon={<FaThumbsDown />}
                  isLoading={actionLoading}
                  loadingText="Rejecting..."
                >
                  Reject Request
                </Button>
                <Button
                  onClick={() => handleAction("APPROVED")}
                  colorScheme="green"
                  flex={1}
                  borderRadius="lg"
                  leftIcon={<FaThumbsUp />}
                  isLoading={actionLoading}
                  loadingText="Approving..."
                  boxShadow="md"
                  _hover={{
                    transform: "translateY(-1px)",
                    boxShadow: "lg",
                  }}
                  transition="all 0.2s"
                >
                  Approve Request
                </Button>
              </HStack>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </VStack>
    </Container>
  );
};

export default DisposalApproval;