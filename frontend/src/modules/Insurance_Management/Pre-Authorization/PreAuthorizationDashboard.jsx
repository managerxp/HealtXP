import React, { useEffect, useState } from "react";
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
  Button,
  Badge,
  HStack,
  VStack,
  Text,
  Spinner,
  useToast,
  Flex,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Card,
  CardBody,
  SimpleGrid,
  Tooltip,
  useColorModeValue,
  Alert,
  AlertIcon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Tag,
} from "@chakra-ui/react";
import {
  CheckCircleIcon,
  SearchIcon,
  RepeatIcon,
  DownloadIcon,
  CalendarIcon,
  TimeIcon,
  InfoIcon,
  WarningIcon,
} from "@chakra-ui/icons";
import { PreAuthAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import { format } from "date-fns";

const PreAuthorizationDashboard = () => {
  const [drafts, setDrafts] = useState([]);
  const [submitted, setSubmitted] = useState([]);
  const [approved, setApproved] = useState([]);
  const [rejected, setRejected] = useState([]);
  const [cancelled, setCancelled] = useState([]);
  const [query, setQuery] = useState([]);
  
  const [filteredDrafts, setFilteredDrafts] = useState([]);
  const [filteredSubmitted, setFilteredSubmitted] = useState([]);
  const [filteredApproved, setFilteredApproved] = useState([]);
  const [filteredRejected, setFilteredRejected] = useState([]);
  const [filteredCancelled, setFilteredCancelled] = useState([]);
  const [filteredQuery, setFilteredQuery] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [submittingId, setSubmittingId] = useState(null);
  const [selectedDraft, setSelectedDraft] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    totalAmount: 0,
    today: 0,
    submitted: 0,
    approved: 0,
    rejected: 0,
  });
  const [tabIndex, setTabIndex] = useState(0);

  const toast = useToast();
  const { user } = useAuth();
  const { isOpen: isConfirmOpen, onOpen: onConfirmOpen, onClose: onConfirmClose } = useDisclosure();

  // Color mode values
  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const textColor = useColorModeValue("gray.800", "white");
  const mutedColor = useColorModeValue("gray.600", "gray.400");
  const modalBg = useColorModeValue("gray.50", "gray.700");

  useEffect(() => {
    fetchAllPreAuths();
  }, []);

  useEffect(() => {
    // Filter based on search term and date filter for each category
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const filterData = (data) => {
      let filtered = data;

      // Search filter
      if (searchTerm) {
        filtered = filtered.filter(
          (item) =>
            item.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.insurance_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.preauth_id?.toString().includes(searchTerm) ||
            item.admission_id?.toString().includes(searchTerm)
        );
      }

      // Date filter
      if (dateFilter === "today") {
        filtered = filtered.filter((item) => {
          const itemDate = new Date(item.created_at);
          itemDate.setHours(0, 0, 0, 0);
          return itemDate.getTime() === today.getTime();
        });
      } else if (dateFilter === "week") {
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        filtered = filtered.filter((item) => new Date(item.created_at) >= weekAgo);
      } else if (dateFilter === "month") {
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        filtered = filtered.filter((item) => new Date(item.created_at) >= monthAgo);
      }

      return filtered;
    };

    setFilteredDrafts(filterData(drafts));
    setFilteredSubmitted(filterData(submitted));
    setFilteredApproved(filterData(approved));
    setFilteredRejected(filterData(rejected));
    setFilteredCancelled(filterData(cancelled));
    setFilteredQuery(filterData(query));
  }, [searchTerm, dateFilter, drafts, submitted, approved, rejected, cancelled, query]);

  const fetchAllPreAuths = async () => {
    try {
      const res = await PreAuthAPI.getDrafts();
      const allData = res.data.data || [];
      
      // Separate by status
      const draftData = allData.filter(item => item.status === 'DRAFT');
      const submittedData = allData.filter(item => item.status === 'SUBMITTED');
      const approvedData = allData.filter(item => item.status === 'APPROVED');
      const rejectedData = allData.filter(item => item.status === 'REJECTED');
      const cancelledData = allData.filter(item => item.status === 'CANCELLED');
      const queryData = allData.filter(item => item.status === 'QUERY');

      setDrafts(draftData);
      setSubmitted(submittedData);
      setApproved(approvedData);
      setRejected(rejectedData);
      setCancelled(cancelledData);
      setQuery(queryData);
      
      setFilteredDrafts(draftData);
      setFilteredSubmitted(submittedData);
      setFilteredApproved(approvedData);
      setFilteredRejected(rejectedData);
      setFilteredCancelled(cancelledData);
      setFilteredQuery(queryData);

      // Calculate stats
      const total = allData.length;
      const totalAmount = allData.reduce((sum, item) => sum + (Number(item.estimated_amount) || 0), 0);
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayCount = allData.filter(item => {
        const itemDate = new Date(item.created_at);
        itemDate.setHours(0, 0, 0, 0);
        return itemDate.getTime() === today.getTime();
      }).length;

      setStats({ 
        total, 
        totalAmount, 
        today: todayCount,
        submitted: submittedData.length,
        approved: approvedData.length,
        rejected: rejectedData.length,
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to load pre-authorizations",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      setLoading(false);
    }
  };

  const openConfirmModal = (draft) => {
    setSelectedDraft(draft);
    onConfirmOpen();
  };

  const handleSubmit = async () => {
    if (!selectedDraft) return;

    setSubmittingId(selectedDraft.preauth_id);
    onConfirmClose();

    try {
      await PreAuthAPI.submit(selectedDraft.preauth_id, user.id);

      toast({
        title: "Success",
        description: (
          <VStack align="start" spacing={1}>
            <Text fontWeight="bold">Pre-authorization Submitted Successfully</Text>
            <Text fontSize="sm">
              ID: {selectedDraft.preauth_id} - {selectedDraft.patient_name}
            </Text>
          </VStack>
        ),
        status: "success",
        duration: 5000,
        isClosable: true,
        position: "top-right",
        icon: <CheckCircleIcon boxSize={5} />,
      });

      fetchAllPreAuths(); // refresh all data
    } catch (err) {
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to submit pre-authorization",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      setSubmittingId(null);
      setSelectedDraft(null);
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    fetchAllPreAuths();
  };

  const handleExport = () => {
    // Determine which data to export based on current tab
    let dataToExport = [];
    switch(tabIndex) {
      case 0: dataToExport = filteredDrafts; break;
      case 1: dataToExport = filteredSubmitted; break;
      case 2: dataToExport = filteredApproved; break;
      case 3: dataToExport = filteredRejected; break;
      case 4: dataToExport = filteredCancelled; break;
      case 5: dataToExport = filteredQuery; break;
      default: dataToExport = filteredDrafts;
    }

    // Create CSV content with Admission ID
    const headers = ["PreAuth ID", "Admission ID", "Patient ID", "Patient Name", "Insurance", "Amount (₹)", "Created Date", "Status"];
    const csvContent = [
      headers.join(","),
      ...dataToExport.map(item => [
        item.preauth_id,
        item.admission_id,
        item.patient_id,
        `"${item.patient_name}"`,
        `"${item.insurance_name}"`,
        item.estimated_amount,
        format(new Date(item.created_at), "dd/MM/yyyy"),
        item.status
      ].join(","))
    ].join("\n");

    // Download CSV
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `preauth-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: "Export Started",
      description: `${dataToExport.length} records exported successfully`,
      status: "success",
      duration: 3000,
      isClosable: true,
      position: "top-right",
    });
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'DRAFT': return 'gray';
      case 'SUBMITTED': return 'blue';
      case 'APPROVED': return 'green';
      case 'REJECTED': return 'red';
      case 'CANCELLED': return 'orange';
      case 'QUERY': return 'yellow';
      default: return 'gray';
    }
  };

  const renderTable = (data, showSubmitButton = false) => (
    <Box overflowX="auto">
      <Table variant="simple">
        <Thead bg="gray.50">
          <Tr>
            <Th>PreAuth ID</Th>
            <Th>Admission ID</Th>
            <Th>Patient</Th>
            <Th>Insurance</Th>
            <Th isNumeric>Amount (₹)</Th>
            <Th>Created On</Th>
            <Th>Status</Th>
            <Th textAlign="center">Actions</Th>
          </Tr>
        </Thead>
        <Tbody>
          {data.map((row) => (
            <Tr key={row.preauth_id}>
              <Td fontWeight="medium">{row.preauth_id}</Td>
              <Td>
                <Badge colorScheme="purple" variant="subtle" px={2} py={1}>
                  {row.admission_id}
                </Badge>
              </Td>
              <Td>
                <VStack align="start" spacing={0}>
                  <Text fontWeight="medium">{row.patient_name}</Text>
                  <Text fontSize="xs" color={mutedColor}>
                    ID: {row.patient_id}
                  </Text>
                </VStack>
              </Td>
              <Td>
                <Text>{row.insurance_name}</Text>
                <Text fontSize="xs" color={mutedColor}>
                  {row.plan_name || 'Standard Plan'}
                </Text>
              </Td>
              <Td isNumeric fontWeight="bold" color="green.600">
                ₹{Number(row.estimated_amount).toLocaleString()}
              </Td>
              <Td>
                <VStack align="start" spacing={0}>
                  <Text fontSize="sm">
                    {format(new Date(row.created_at), "dd MMM yyyy")}
                  </Text>
                  <Text fontSize="xs" color={mutedColor}>
                    {format(new Date(row.created_at), "hh:mm a")}
                  </Text>
                </VStack>
              </Td>
              <Td>
                <Badge
                  colorScheme={getStatusColor(row.status)}
                  px={2}
                  py={1}
                  borderRadius="full"
                  variant="subtle"
                >
                  {row.status}
                </Badge>
              </Td>
              <Td>
                <HStack justify="center" spacing={2}>
                  {showSubmitButton && row.status === 'DRAFT' && (
                    <Tooltip label="Submit for Approval">
                      <Button
                        size="sm"
                        colorScheme="green"
                        leftIcon={<CheckCircleIcon />}
                        onClick={() => openConfirmModal(row)}
                        isLoading={submittingId === row.preauth_id}
                        loadingText="..."
                        px={6}
                      >
                        Submit
                      </Button>
                    </Tooltip>
                  )}
                  {!showSubmitButton && (
                    <Badge colorScheme="gray" variant="outline" px={3} py={1}>
                      No Actions
                    </Badge>
                  )}
                </HStack>
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Box>
  );

  const getCurrentData = () => {
    switch(tabIndex) {
      case 0: return { data: filteredDrafts, showSubmit: true };
      case 1: return { data: filteredSubmitted, showSubmit: false };
      case 2: return { data: filteredApproved, showSubmit: false };
      case 3: return { data: filteredRejected, showSubmit: false };
      case 4: return { data: filteredCancelled, showSubmit: false };
      case 5: return { data: filteredQuery, showSubmit: false };
      default: return { data: [], showSubmit: false };
    }
  };

  const { data: currentData, showSubmit } = getCurrentData();

  return (
    <Box bg={bgColor} minH="100vh" py={6}>
      <Container maxW="1400px">
        {/* Header */}
        <Flex
          direction={{ base: "column", md: "row" }}
          justify="space-between"
          align={{ base: "start", md: "center" }}
          mb={6}
          gap={4}
        >
          <Box>
            <Heading size="lg" color={textColor} fontWeight="semibold">
              Pre-Authorization Dashboard
            </Heading>
            <Text fontSize="sm" color={mutedColor} mt={1}>
              Track and manage all pre-authorization requests
            </Text>
          </Box>
          <HStack spacing={3}>
            <Tooltip label="Refresh data">
              <IconButton
                icon={<RepeatIcon />}
                onClick={handleRefresh}
                isLoading={loading}
                aria-label="Refresh"
                variant="outline"
                size="md"
              />
            </Tooltip>
            <Tooltip label="Export to CSV">
              <IconButton
                icon={<DownloadIcon />}
                onClick={handleExport}
                aria-label="Export"
                colorScheme="green"
                variant="outline"
                size="md"
                isDisabled={currentData.length === 0}
              />
            </Tooltip>
          </HStack>
        </Flex>

        {/* Stats Cards */}
        <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={4} mb={6}>
          <Card bg={cardBg} boxShadow="sm" borderRadius="lg">
            <CardBody>
              <Stat>
                <StatLabel color={mutedColor}>Total Requests</StatLabel>
                <StatNumber fontSize="3xl" color="blue.600">{stats.total}</StatNumber>
                <StatHelpText>
                  <TimeIcon boxSize={3} mr={1} />
                  {stats.today} created today
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card bg={cardBg} boxShadow="sm" borderRadius="lg">
            <CardBody>
              <Stat>
                <StatLabel color={mutedColor}>Total Amount</StatLabel>
                <StatNumber fontSize="3xl" color="green.600">
                  ₹{stats.totalAmount.toLocaleString()}
                </StatNumber>
                <StatHelpText>Estimated sum insured</StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card bg={cardBg} boxShadow="sm" borderRadius="lg">
            <CardBody>
              <Stat>
                <StatLabel color={mutedColor}>Submitted</StatLabel>
                <StatNumber fontSize="3xl" color="purple.600">{stats.submitted}</StatNumber>
                <StatHelpText>Awaiting approval</StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card bg={cardBg} boxShadow="sm" borderRadius="lg">
            <CardBody>
              <Stat>
                <StatLabel color={mutedColor}>Approved/Rejected</StatLabel>
                <StatNumber fontSize="3xl" color="orange.600">
                  {stats.approved}/{stats.rejected}
                </StatNumber>
                <StatHelpText>Approved / Rejected</StatHelpText>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Filters */}
        <Card bg={cardBg} mb={6} borderRadius="lg" boxShadow="sm">
          <CardBody>
            <Flex direction={{ base: "column", md: "row" }} gap={4}>
              <InputGroup flex={2}>
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by patient name, insurance, admission ID, or preauth ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  bg={cardBg}
                  borderColor={borderColor}
                  _focus={{ borderColor: "blue.500" }}
                />
              </InputGroup>

              <Box w={{ base: "full", md: "200px" }}>
                <Select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  bg={cardBg}
                  borderColor={borderColor}
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="week">Last 7 Days</option>
                  <option value="month">Last 30 Days</option>
                </Select>
              </Box>

              <HStack spacing={2}>
                <Text fontSize="sm" color={mutedColor}>
                  {currentData.length} {currentData.length === 1 ? 'result' : 'results'}
                </Text>
              </HStack>
            </Flex>
          </CardBody>
        </Card>

        {/* Tabs */}
        <Card bg={cardBg} borderRadius="lg" boxShadow="sm" overflow="hidden">
          <Tabs onChange={(index) => setTabIndex(index)} colorScheme="blue">
            <TabList px={4} pt={2}>
              <Tab>DRAFT <Tag ml={2} size="sm" colorScheme="gray">{drafts.length}</Tag></Tab>
              <Tab>SUBMITTED <Tag ml={2} size="sm" colorScheme="blue">{submitted.length}</Tag></Tab>
              <Tab>APPROVED <Tag ml={2} size="sm" colorScheme="green">{approved.length}</Tag></Tab>
              <Tab>REJECTED <Tag ml={2} size="sm" colorScheme="red">{rejected.length}</Tag></Tab>
              <Tab>CANCELLED <Tag ml={2} size="sm" colorScheme="orange">{cancelled.length}</Tag></Tab>
              <Tab>QUERY <Tag ml={2} size="sm" colorScheme="yellow">{query.length}</Tag></Tab>
            </TabList>

            <TabPanels>
              <TabPanel px={0}>
                {loading ? (
                  <Flex justify="center" py={12}>
                    <VStack spacing={4}>
                      <Spinner size="xl" color="blue.500" thickness="4px" />
                      <Text color={mutedColor}>Loading pre-authorizations...</Text>
                    </VStack>
                  </Flex>
                ) : filteredDrafts.length === 0 ? (
                  <Box py={12}>
                    <VStack spacing={4}>
                      <InfoIcon boxSize={12} color="gray.400" />
                      <Heading size="md" color={mutedColor}>No Draft Pre-Authorizations Found</Heading>
                      <Text color={mutedColor} textAlign="center">
                        There are no draft pre-authorization requests to display.
                      </Text>
                    </VStack>
                  </Box>
                ) : (
                  renderTable(filteredDrafts, true)
                )}
              </TabPanel>

              <TabPanel px={0}>
                {loading ? (
                  <Flex justify="center" py={12}>
                    <Spinner size="xl" />
                  </Flex>
                ) : filteredSubmitted.length === 0 ? (
                  <Box py={12}>
                    <VStack spacing={4}>
                      <InfoIcon boxSize={12} color="gray.400" />
                      <Heading size="md" color={mutedColor}>No Submitted Pre-Authorizations Found</Heading>
                    </VStack>
                  </Box>
                ) : (
                  renderTable(filteredSubmitted, false)
                )}
              </TabPanel>

              <TabPanel px={0}>
                {loading ? (
                  <Flex justify="center" py={12}>
                    <Spinner size="xl" />
                  </Flex>
                ) : filteredApproved.length === 0 ? (
                  <Box py={12}>
                    <VStack spacing={4}>
                      <InfoIcon boxSize={12} color="gray.400" />
                      <Heading size="md" color={mutedColor}>No Approved Pre-Authorizations Found</Heading>
                    </VStack>
                  </Box>
                ) : (
                  renderTable(filteredApproved, false)
                )}
              </TabPanel>

              <TabPanel px={0}>
                {loading ? (
                  <Flex justify="center" py={12}>
                    <Spinner size="xl" />
                  </Flex>
                ) : filteredRejected.length === 0 ? (
                  <Box py={12}>
                    <VStack spacing={4}>
                      <InfoIcon boxSize={12} color="gray.400" />
                      <Heading size="md" color={mutedColor}>No Rejected Pre-Authorizations Found</Heading>
                    </VStack>
                  </Box>
                ) : (
                  renderTable(filteredRejected, false)
                )}
              </TabPanel>

              <TabPanel px={0}>
                {loading ? (
                  <Flex justify="center" py={12}>
                    <Spinner size="xl" />
                  </Flex>
                ) : filteredCancelled.length === 0 ? (
                  <Box py={12}>
                    <VStack spacing={4}>
                      <InfoIcon boxSize={12} color="gray.400" />
                      <Heading size="md" color={mutedColor}>No Cancelled Pre-Authorizations Found</Heading>
                    </VStack>
                  </Box>
                ) : (
                  renderTable(filteredCancelled, false)
                )}
              </TabPanel>

              <TabPanel px={0}>
                {loading ? (
                  <Flex justify="center" py={12}>
                    <Spinner size="xl" />
                  </Flex>
                ) : filteredQuery.length === 0 ? (
                  <Box py={12}>
                    <VStack spacing={4}>
                      <InfoIcon boxSize={12} color="gray.400" />
                      <Heading size="md" color={mutedColor}>No Query Pre-Authorizations Found</Heading>
                    </VStack>
                  </Box>
                ) : (
                  renderTable(filteredQuery, false)
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>

          {/* Table Footer */}
          <Box bg="gray.50" px={4} py={3} borderTopWidth="1px">
            <Flex justify="space-between" align="center">
              <Text fontSize="sm" color={mutedColor}>
                Showing {currentData.length} records
              </Text>
              <Button
                size="sm"
                leftIcon={<RepeatIcon />}
                onClick={handleRefresh}
                isLoading={loading}
              >
                Refresh
              </Button>
            </Flex>
          </Box>
        </Card>

        {/* Confirmation Modal */}
        <Modal isOpen={isConfirmOpen} onClose={onConfirmClose} isCentered>
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="xl">
            <ModalHeader borderBottomWidth="1px" borderColor={borderColor}>
              <HStack spacing={2}>
                <WarningIcon color="orange.500" />
                <Text>Confirm Submission</Text>
              </HStack>
            </ModalHeader>
            <ModalBody py={6}>
              <VStack align="stretch" spacing={4}>
                <Text>
                  Are you sure you want to submit this pre-authorization request?
                </Text>
                {selectedDraft && (
                  <Box bg={modalBg} p={3} borderRadius="md">
                    <VStack align="stretch" spacing={2}>
                      <HStack justify="space-between">
                        <Text fontSize="sm" color={mutedColor}>PreAuth ID:</Text>
                        <Text fontSize="sm" fontWeight="bold">{selectedDraft.preauth_id}</Text>
                      </HStack>
                      <HStack justify="space-between">
                        <Text fontSize="sm" color={mutedColor}>Admission ID:</Text>
                        <Text fontSize="sm" fontWeight="medium">{selectedDraft.admission_id}</Text>
                      </HStack>
                      <HStack justify="space-between">
                        <Text fontSize="sm" color={mutedColor}>Patient:</Text>
                        <Text fontSize="sm" fontWeight="medium">{selectedDraft.patient_name}</Text>
                      </HStack>
                      <HStack justify="space-between">
                        <Text fontSize="sm" color={mutedColor}>Insurance:</Text>
                        <Text fontSize="sm">{selectedDraft.insurance_name}</Text>
                      </HStack>
                      <HStack justify="space-between">
                        <Text fontSize="sm" color={mutedColor}>Amount:</Text>
                        <Text fontSize="sm" fontWeight="bold" color="green.600">
                          ₹{Number(selectedDraft.estimated_amount).toLocaleString()}
                        </Text>
                      </HStack>
                    </VStack>
                  </Box>
                )}
                <Text fontSize="sm" color={mutedColor}>
                  This action cannot be undone. The request will be sent for approval.
                </Text>
              </VStack>
            </ModalBody>
            <ModalFooter borderTopWidth="1px" borderColor={borderColor} gap={3}>
              <Button variant="ghost" onClick={onConfirmClose}>
                Cancel
              </Button>
              <Button
                colorScheme="green"
                onClick={handleSubmit}
                leftIcon={<CheckCircleIcon />}
                isLoading={submittingId === selectedDraft?.preauth_id}
                loadingText="Submitting..."
              >
                Confirm Submit
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default PreAuthorizationDashboard;