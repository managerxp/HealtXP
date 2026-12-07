import {
  Box,
  Card,
  CardBody,
  CardHeader,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  HStack,
  VStack,
  Badge,
  Spinner,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  SimpleGrid,
  Text,
  Divider,
  Flex,
  IconButton,
  Tag,
  TagLabel,
  Stat,
  StatLabel,
  StatNumber,
  StatGroup,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Grid,
  GridItem,
  useColorModeValue,
  InputGroup,
  InputLeftElement,
  Input,
  Container
} from "@chakra-ui/react";
import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { amccontractAPI } from "../../../utils/api";
import {
  ViewIcon,
  EditIcon,
  ChevronRightIcon,
  CalendarIcon,
  SearchIcon,
  CheckCircleIcon,
  ChevronLeftIcon
} from "@chakra-ui/icons";

const ActiveAMCContracts = () => {
  const [contracts, setContracts] = useState([]);
  const [filteredContracts, setFilteredContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // View Modal State
  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewData, setViewData] = useState(null);

  const toast = useToast();
  const navigate = useNavigate();

  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const hoverBg = useColorModeValue("blue.50", "blue.900");

  const isMounted = useRef(true);

  /* ---------------- LOAD ACTIVE CONTRACTS ---------------- */

  useEffect(() => {
    isMounted.current = true;
    const fetchContracts = async () => {
      try {
        const res = await amccontractAPI.getActiveAMCContracts();
        if (!isMounted.current) return;
        setContracts(res.data.data);
        setFilteredContracts(res.data.data);
      } catch {
        if (!isMounted.current) return;
        toast({
          title: "Failed to load AMC contracts",
          description: "Please try again later",
          status: "error",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      } finally {
        if (isMounted.current) setLoading(false);
      }
    };
    fetchContracts();
    return () => { isMounted.current = false; };
  }, [toast]);

  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredContracts(contracts);
      return;
    }
    const term = searchTerm.toLowerCase();
    const filtered = contracts.filter(contract =>
      (contract.contract_number?.toLowerCase() || "").includes(term) ||
      (contract.vendor_name?.toLowerCase() || "").includes(term) ||
      (contract.contract_type?.toLowerCase() || "").includes(term)
    );
    setFilteredContracts(filtered);
    setCurrentPage(1);
  }, [searchTerm, contracts]);

  /* ---------------- VIEW HANDLER ---------------- */

  const handleView = async (id) => {
    setViewOpen(true);
    setViewLoading(true);
    setViewData(null);

    try {
      const res = await amccontractAPI.getAMCContractDetailsById(id);
      if (!isMounted.current) return;
      setViewData(res.data);
    } catch {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load contract details",
        description: "Please try again",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      setViewOpen(false);
    } finally {
      if (isMounted.current) setViewLoading(false);
    }
  };

  /* ---------------- PAGINATION ---------------- */

  const totalPages = Math.ceil(filteredContracts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentContracts = filteredContracts.slice(startIndex, endIndex);

  /* ---------------- HELPER FUNCTIONS ---------------- */

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const str = String(dateString);
    // Append local midnight time to prevent UTC shift on date-only strings
    const d = /^\d{4}-\d{2}-\d{2}$/.test(str)
      ? new Date(str + "T00:00:00")
      : new Date(str);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active': return 'green';
      case 'expired': return 'red';
      case 'pending': return 'yellow';
      case 'draft': return 'gray';
      default: return 'blue';
    }
  };

  const getDaysRemaining = (endDate) => {
    if (!endDate) return null;
    const str = String(endDate);
    const end = /^\d{4}-\d{2}-\d{2}$/.test(str)
      ? new Date(str + "T00:00:00")
      : new Date(str);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffTime = end - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  /* ---------------- UI ---------------- */

  return (
    <Container maxW="container.xl" p={{ base: 4, md: 6 }}>
      <VStack spacing={6} align="stretch">
        {/* HEADER */}
        <Box>
          <Flex justify="space-between" align={{ base: "start", md: "center" }} mb={2}>
            <VStack align="start" spacing={1}>
              <Heading size="lg" color="blue.600">
                Active AMC / CMC Contracts
              </Heading>
              <Text color="gray.600" fontSize="sm">
                Manage and monitor all active maintenance contracts
              </Text>
            </VStack>
            <Button
              colorScheme="blue"
              leftIcon={<EditIcon />}
              onClick={() => navigate("/biomedical/amc/contract-entry")}
              size={{ base: "sm", md: "md" }}
            >
              New Contract
            </Button>
          </Flex>

          {/* SUMMARY STATS */}
          <StatGroup mb={6} gridTemplateColumns={{ base: "repeat(2, 1fr)", md: "repeat(4, 1fr)" }} display="grid" gap={4}>
            <Stat px={4} py={3} bg={cardBg} borderRadius="md" border="1px" borderColor={borderColor}>
              <StatLabel fontSize="sm" color="gray.600">Total Contracts</StatLabel>
              <StatNumber fontSize="xl">{contracts.length}</StatNumber>
            </Stat>
            <Stat px={4} py={3} bg={cardBg} borderRadius="md" border="1px" borderColor={borderColor}>
              <StatLabel fontSize="sm" color="gray.600">Active AMC</StatLabel>
              <StatNumber fontSize="xl" color="green.600">
                {contracts.filter(c => c.contract_type === 'AMC').length}
              </StatNumber>
            </Stat>
            <Stat px={4} py={3} bg={cardBg} borderRadius="md" border="1px" borderColor={borderColor}>
              <StatLabel fontSize="sm" color="gray.600">Active CMC</StatLabel>
              <StatNumber fontSize="xl" color="blue.600">
                {contracts.filter(c => c.contract_type === 'CMC').length}
              </StatNumber>
            </Stat>
            <Stat px={4} py={3} bg={cardBg} borderRadius="md" border="1px" borderColor={borderColor}>
              <StatLabel fontSize="sm" color="gray.600">Total Assets</StatLabel>
              <StatNumber fontSize="xl">
                {contracts.reduce((sum, c) => sum + (Number(c.asset_count) || 0), 0)}
              </StatNumber>
            </Stat>
          </StatGroup>
        </Box>

        {/* SEARCH AND FILTER */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardBody>
            <Flex direction={{ base: "column", md: "row" }} gap={4} justify="space-between" align="center">
              <InputGroup maxW="400px">
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by contract number, vendor, or type..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  size="md"
                />
              </InputGroup>
              
              <HStack spacing={3}>
                <Badge colorScheme="blue" px={3} py={1} borderRadius="full">
                  Showing {currentContracts.length} of {filteredContracts.length}
                </Badge>
              </HStack>
            </Flex>
          </CardBody>
        </Card>

        {/* CONTRACTS TABLE */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardHeader pb={3}>
            <Heading size="md">Contract List</Heading>
          </CardHeader>
          <Divider />
          <CardBody>
            {loading ? (
              <Flex justify="center" align="center" h="300px">
                <VStack spacing={4}>
                  <Spinner size="xl" color="blue.500" thickness="3px" />
                  <Text color="gray.500">Loading contracts...</Text>
                </VStack>
              </Flex>
            ) : filteredContracts.length === 0 ? (
              <Flex justify="center" align="center" h="300px">
                <VStack spacing={3}>
                  <SearchIcon boxSize={10} color="gray.400" />
                  <Text color="gray.500">No contracts found</Text>
                  <Text fontSize="sm" color="gray.400">
                    {searchTerm ? "Try a different search term" : "Create your first contract to get started"}
                  </Text>
                </VStack>
              </Flex>
            ) : (
              <>
                <Box overflowX="auto">
                  <Table size="md" variant="simple">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Contract Details</Th>
                        <Th>Vendor</Th>
                        <Th>Duration</Th>
                        <Th>Coverage</Th>
                        <Th>Assets</Th>
                        <Th>Status</Th>
                        <Th textAlign="right">Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {currentContracts.map((c) => {
                        const daysRemaining = getDaysRemaining(c.contract_end_date);
                        return (
                          <Tr 
                            key={c.amc_contract_id}
                            _hover={{ bg: hoverBg }}
                            transition="background-color 0.2s"
                          >
                            <Td>
                              <VStack align="start" spacing={1}>
                                <Flex align="center" gap={2}>
                                  <Text fontWeight="bold" color="blue.600">
                                    {c.contract_number}
                                  </Text>
                                  <Tag size="sm" colorScheme={c.contract_type === 'AMC' ? 'green' : 'blue'}>
                                    {c.contract_type}
                                  </Tag>
                                </Flex>
                                <Text fontSize="sm" color="gray.500">
                                  Value: ₹{c.contract_value ? parseInt(c.contract_value).toLocaleString('en-IN') : 'N/A'}
                                </Text>
                              </VStack>
                            </Td>
                            
                            <Td>
                              <Text fontWeight="medium">{c.vendor_name}</Text>
                            </Td>
                            
                            <Td>
                              <VStack align="start" spacing={1}>
                                <HStack spacing={1}>
                                  <CalendarIcon boxSize={3} color="gray.500" />
                                  <Text fontSize="sm">{formatDate(c.contract_start_date)}</Text>
                                </HStack>
                                <HStack spacing={1}>
                                  <CalendarIcon boxSize={3} color="gray.500" />
                                  <Text fontSize="sm">{formatDate(c.contract_end_date)}</Text>
                                </HStack>
                                {daysRemaining !== null && daysRemaining > 0 && (
                                  <Text fontSize="xs" color={daysRemaining <= 30 ? "red.500" : daysRemaining <= 90 ? "orange.500" : "green.500"}>
                                    {daysRemaining} days remaining
                                  </Text>
                                )}
                                {daysRemaining !== null && daysRemaining <= 0 && (
                                  <Text fontSize="xs" color="red.600" fontWeight="bold">
                                    Expired
                                  </Text>
                                )}
                              </VStack>
                            </Td>
                            
                            <Td>
                              <HStack spacing={2} flexWrap="wrap">
                                {c.coverage_pm && (
                                  <Badge colorScheme="green" fontSize="2xs">PM</Badge>
                                )}
                                {c.coverage_breakdown && (
                                  <Badge colorScheme="blue" fontSize="2xs">Breakdown</Badge>
                                )}
                                {c.coverage_spares && (
                                  <Badge colorScheme="purple" fontSize="2xs">Spares</Badge>
                                )}
                              </HStack>
                            </Td>
                            
                            <Td>
                              <Flex align="center" gap={2}>
                                <Badge colorScheme="gray" px={2} py={1}>
                                  {c.asset_count || 0}
                                </Badge>
                              </Flex>
                            </Td>
                            
                            <Td>
                              <Badge 
                                colorScheme={getStatusColor(c.status)}
                                px={3}
                                py={1}
                                borderRadius="full"
                                fontSize="xs"
                              >
                                {c.status || 'Active'}
                              </Badge>
                            </Td>
                            
                            <Td>
                              <HStack spacing={2} justify="flex-end">
                                <IconButton
                                  size="sm"
                                  icon={<ViewIcon />}
                                  onClick={() => handleView(c.amc_contract_id)}
                                  aria-label="View contract"
                                  colorScheme="blue"
                                  variant="outline"
                                />
                                <IconButton
                                  size="sm"
                                  icon={<EditIcon />}
                                  onClick={() => navigate(`/biomedical/amc/edit-contract/${c.amc_contract_id}`)}
                                  aria-label="Edit contract"
                                  colorScheme="green"
                                  variant="outline"
                                />
                              </HStack>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </Box>

                {/* PAGINATION */}
                {totalPages > 1 && (
                  <Flex justify="space-between" align="center" mt={6} pt={4} borderTop="1px" borderColor={borderColor}>
                    <Text fontSize="sm" color="gray.600">
                      Showing {startIndex + 1}-{Math.min(endIndex, filteredContracts.length)} of {filteredContracts.length}
                    </Text>
                    <HStack spacing={2}>
                      <IconButton
                        size="sm"
                        icon={<ChevronLeftIcon />}
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        isDisabled={currentPage === 1}
                        aria-label="Previous page"
                        variant="outline"
                      />
                      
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
                            size="sm"
                            onClick={() => setCurrentPage(pageNum)}
                            colorScheme={currentPage === pageNum ? "blue" : "gray"}
                            variant={currentPage === pageNum ? "solid" : "outline"}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                      
                      <IconButton
                        size="sm"
                        icon={<ChevronRightIcon />}
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        isDisabled={currentPage === totalPages}
                        aria-label="Next page"
                        variant="outline"
                      />
                    </HStack>
                  </Flex>
                )}
              </>
            )}
          </CardBody>
        </Card>
      </VStack>

      {/* ---------------- VIEW MODAL ---------------- */}

      <Modal 
        isOpen={viewOpen} 
        onClose={() => setViewOpen(false)} 
        size="5xl"
        scrollBehavior="inside"
      >
        <ModalOverlay backdropFilter="blur(2px)" />
        <ModalContent>
          <ModalHeader borderBottom="1px" borderColor={borderColor}>
            <VStack align="start" spacing={1}>
              <Heading size="md">Contract Details</Heading>
              {viewData?.contract && (
                <Text fontSize="sm" color="gray.500">
                  {viewData.contract.contract_number} • {viewData.contract.contract_type}
                </Text>
              )}
            </VStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={6}>
            {viewLoading ? (
              <Flex justify="center" align="center" h="200px">
                <VStack spacing={4}>
                  <Spinner size="xl" color="blue.500" thickness="3px" />
                  <Text color="gray.500">Loading contract details...</Text>
                </VStack>
              </Flex>
            ) : viewData ? (
              <VStack spacing={6} align="stretch">
                    {/* CONTRACT HEADER */}
                    <Card bg="blue.50" border="1px" borderColor="blue.200">
                      <CardBody>
                        <Grid templateColumns={{ base: "1fr", md: "2fr 1fr" }} gap={4}>
                          <VStack align="start" spacing={2}>
                            <Heading size="md">{viewData.contract.contract_number}</Heading>
                            <Text fontWeight="medium">{viewData.contract.vendor_name}</Text>
                            <HStack spacing={4}>
                              <Badge colorScheme={getStatusColor(viewData.contract.status)} px={3} py={1}>
                                {viewData.contract.status}
                              </Badge>
                              <Badge colorScheme={viewData.contract.contract_type === 'AMC' ? 'green' : 'blue'} px={3} py={1}>
                                {viewData.contract.contract_type}
                              </Badge>
                            </HStack>
                          </VStack>
                          <VStack align={{ base: "start", md: "end" }} spacing={2}>
                            <Text fontSize="lg" fontWeight="bold">
                              ₹{viewData.contract.contract_value ? parseInt(viewData.contract.contract_value).toLocaleString('en-IN') : 'N/A'}
                            </Text>
                            <Text fontSize="sm" color="gray.600">Contract Value</Text>
                          </VStack>
                        </Grid>
                      </CardBody>
                    </Card>

                    {/* CONTRACT DETAILS */}
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                      <Card border="1px" borderColor={borderColor}>
                        <CardHeader pb={3}>
                          <Heading size="sm">Timeline</Heading>
                        </CardHeader>
                        <CardBody>
                          <VStack spacing={3} align="stretch">
                            <Flex justify="space-between">
                              <Text color="gray.600">Start Date</Text>
                              <Text fontWeight="medium">{formatDate(viewData.contract.contract_start_date)}</Text>
                            </Flex>
                            <Flex justify="space-between">
                              <Text color="gray.600">End Date</Text>
                              <Text fontWeight="medium">{formatDate(viewData.contract.contract_end_date)}</Text>
                            </Flex>
                            {getDaysRemaining(viewData.contract.contract_end_date) > 0 && (
                              <Alert status="info" size="sm" borderRadius="md">
                                <AlertIcon boxSize={4} />
                                <Text fontSize="sm">
                                  {getDaysRemaining(viewData.contract.contract_end_date)} days remaining
                                </Text>
                              </Alert>
                            )}
                          </VStack>
                        </CardBody>
                      </Card>

                      <Card border="1px" borderColor={borderColor}>
                        <CardHeader pb={3}>
                          <Heading size="sm">Service Levels</Heading>
                        </CardHeader>
                        <CardBody>
                          <VStack spacing={3} align="stretch">
                            <Flex justify="space-between">
                              <Text color="gray.600">Response Time</Text>
                              <Badge colorScheme="blue">
                                {viewData.contract.response_time_hours || "NA"} hrs
                              </Badge>
                            </Flex>
                            <Flex justify="space-between">
                              <Text color="gray.600">Resolution Time</Text>
                              <Badge colorScheme="blue">
                                {viewData.contract.resolution_time_hours || "NA"} hrs
                              </Badge>
                            </Flex>
                          </VStack>
                        </CardBody>
                      </Card>
                    </SimpleGrid>

                    {/* COVERAGE DETAILS */}
                    <Card border="1px" borderColor={borderColor}>
                      <CardHeader pb={3}>
                        <Heading size="sm">Coverage Details</Heading>
                      </CardHeader>
                      <CardBody>
                        <SimpleGrid columns={{ base: 1, sm: 2, md: 3 }} spacing={4}>
                          <Flex align="center" gap={3}>
                            <CheckCircleIcon color={viewData.contract.coverage_pm ? "green.500" : "gray.300"} />
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="medium">Preventive Maintenance</Text>
                              <Text fontSize="sm" color="gray.500">
                                {viewData.contract.coverage_pm ? "Covered" : "Not Covered"}
                              </Text>
                            </VStack>
                          </Flex>
                          <Flex align="center" gap={3}>
                            <CheckCircleIcon color={viewData.contract.coverage_breakdown ? "green.500" : "gray.300"} />
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="medium">Breakdown Service</Text>
                              <Text fontSize="sm" color="gray.500">
                                {viewData.contract.coverage_breakdown ? "Covered" : "Not Covered"}
                              </Text>
                            </VStack>
                          </Flex>
                          <Flex align="center" gap={3}>
                            <CheckCircleIcon color={viewData.contract.coverage_spares ? "green.500" : "gray.300"} />
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="medium">Spare Parts</Text>
                              <Text fontSize="sm" color="gray.500">
                                {viewData.contract.coverage_spares ? "Included" : "Not Included"}
                              </Text>
                            </VStack>
                          </Flex>
                        </SimpleGrid>
                      </CardBody>
                    </Card>

                    {/* ASSETS TABLE */}
                    <Card border="1px" borderColor={borderColor}>
                      <CardHeader pb={3}>
                        <Flex justify="space-between" align="center">
                          <Heading size="sm">Assets Covered</Heading>
                          <Badge colorScheme="blue" px={3} py={1}>
                            {viewData.assets.length} assets
                          </Badge>
                        </Flex>
                      </CardHeader>
                      <Divider />
                      <CardBody>
                        <Box overflowX="auto">
                          <Table size="sm" variant="simple">
                            <Thead>
                              <Tr>
                                <Th>Asset Code</Th>
                                <Th>Asset Name</Th>
                                <Th>Serial No</Th>
                                <Th>Model</Th>
                                <Th>Brand</Th>
                                <Th>Status</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {viewData.assets.map((a) => (
                                <Tr key={a.asset_id}>
                                  <Td fontWeight="medium">{a.asset_code}</Td>
                                  <Td>{a.asset_name}</Td>
                                  <Td>{a.serial_number || "N/A"}</Td>
                                  <Td>{a.model || "N/A"}</Td>
                                  <Td>{a.brand || "N/A"}</Td>
                                  <Td>
                                    <Badge colorScheme="blue" fontSize="xs">
                                      {a.asset_status}
                                    </Badge>
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      </CardBody>
                    </Card>

                    {/* REMARKS */}
                    {viewData.contract.remarks && (
                      <Card border="1px" borderColor={borderColor}>
                        <CardHeader pb={3}>
                          <Heading size="sm">Remarks</Heading>
                        </CardHeader>
                        <CardBody>
                          <Text color="gray.700">{viewData.contract.remarks}</Text>
                        </CardBody>
                      </Card>
                    )}
                  </VStack>
                ) : null}
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor={borderColor} pt={4}>
            <Button
              variant="outline"
              mr={3}
              onClick={() => setViewOpen(false)}
            >
              Close
            </Button>
            {viewData && (
              <Button
                colorScheme="blue"
                leftIcon={<EditIcon />}
                onClick={() => {
                  setViewOpen(false);
                  navigate(`/biomedical/amc/edit-contract/${viewData.contract.amc_contract_id}`);
                }}
              >
                Edit Contract
              </Button>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default ActiveAMCContracts;