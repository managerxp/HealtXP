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
  Badge,
  Button,
  Spinner,
  useToast,
  VStack,
  HStack,
  Text,
  Flex,
  Progress,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  SimpleGrid,
  Container,
  IconButton,
  Tooltip,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  useColorModeValue,
  Divider,
  Tag,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Grid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  InputGroup,
  InputLeftElement,
  Input
} from "@chakra-ui/react";
import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { amccontractAPI } from "../../../utils/api";
import {
  TimeIcon,
  WarningIcon,
  CalendarIcon,
  RepeatIcon,
  ChevronDownIcon,
  CheckCircleIcon,
  CloseIcon,
  InfoIcon,
  DownloadIcon,
  HamburgerIcon,
  ViewIcon,
  SearchIcon,
  CopyIcon,
  EditIcon
} from "@chakra-ui/icons";

const AMCExpiryReminder = () => {
  const [contracts, setContracts] = useState([]);
  const [filteredContracts, setFilteredContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState("");
  const [stats, setStats] = useState({ total: 0, expiring: 0, expired: 0, active: 0 });
  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewData, setViewData] = useState(null);

  const isMounted = useRef(true);
  const toast = useToast();
  const navigate = useNavigate();

  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");
  const warningColor = useColorModeValue("orange.500", "orange.300");
  const dangerColor = useColorModeValue("red.500", "red.300");
  const successColor = useColorModeValue("green.500", "green.300");
  const primaryColor = useColorModeValue("blue.600", "blue.300");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await amccontractAPI.getAMCExpiryReminder();
      const data = res.data.data;
      if (!isMounted.current) return;
      setContracts(data);
      setFilteredContracts(data);
    } catch (error) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load expiry data",
        description: error.response?.data?.message || "Please try again later",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "top-right"
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    isMounted.current = true;
    fetchData();
    return () => { isMounted.current = false; };
  }, [fetchData]);

  useEffect(() => {
    setStats({
      total: contracts.length,
      expiring: contracts.filter(c => c.days_left >= 0 && c.days_left <= 30).length,
      expired: contracts.filter(c => c.days_left < 0).length,
      active: contracts.filter(c => c.days_left > 30).length
    });

    let filtered = [...contracts];
    switch (filter) {
      case 'expiring':
        filtered = filtered.filter(c => c.days_left >= 0 && c.days_left <= 30);
        break;
      case 'expired':
        filtered = filtered.filter(c => c.days_left < 0);
        break;
      case 'active':
        filtered = filtered.filter(c => c.days_left > 30);
        break;
      default:
        break;
    }

    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(c =>
        (c.contract_number?.toLowerCase() || "").includes(searchLower) ||
        (c.vendor_name?.toLowerCase() || "").includes(searchLower) ||
        (c.contract_type?.toLowerCase() || "").includes(searchLower)
      );
    }

    filtered.sort((a, b) => {
      if (a.days_left < 0 && b.days_left >= 0) return -1;
      if (a.days_left >= 0 && b.days_left < 0) return 1;
      if (a.days_left <= 30 && b.days_left > 30) return -1;
      if (a.days_left > 30 && b.days_left <= 30) return 1;
      return a.days_left - b.days_left;
    });

    setFilteredContracts(filtered);
  }, [contracts, filter, searchTerm]);

  const handleViewClick = async (contractId) => {
    setViewOpen(true);
    setViewLoading(true);
    setViewData(null);
    try {
      const res = await amccontractAPI.getAMCContractDetailsById(contractId);
      if (!isMounted.current) return;
      setViewData(res.data);
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load contract details",
        description: "Please try again",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right"
      });
      setViewOpen(false);
    } finally {
      if (isMounted.current) setViewLoading(false);
    }
  };

  const getStatusBadge = (days) => {
    if (days < 0) {
      return (
        <Badge colorScheme="red" px={3} py={1} borderRadius="full" fontSize="xs" fontWeight="medium" display="flex" alignItems="center" gap={1}>
          <CloseIcon boxSize={2} />
          <Text>Expired</Text>
        </Badge>
      );
    }
    if (days <= 30) {
      return (
        <Badge colorScheme="orange" px={3} py={1} borderRadius="full" fontSize="xs" fontWeight="medium" display="flex" alignItems="center" gap={1}>
          <WarningIcon boxSize={2} />
          <Text>Expiring Soon</Text>
        </Badge>
      );
    }
    return (
      <Badge colorScheme="green" px={3} py={1} borderRadius="full" fontSize="xs" fontWeight="medium" display="flex" alignItems="center" gap={1}>
        <CheckCircleIcon boxSize={2} />
        <Text>Active</Text>
      </Badge>
    );
  };

  const getDaysLeftDisplay = (days) => {
    if (days < 0) {
      return (
        <Flex align="center" gap={2}>
          <Box w="8px" h="8px" borderRadius="full" bg={dangerColor} />
          <Text fontWeight="bold" color={dangerColor}>{Math.abs(days)} days ago</Text>
        </Flex>
      );
    }
    if (days === 0) {
      return (
        <Flex align="center" gap={2}>
          <Box w="8px" h="8px" borderRadius="full" bg={warningColor} />
          <Text fontWeight="bold" color={warningColor}>Expires today</Text>
        </Flex>
      );
    }
    if (days <= 30) {
      return (
        <Flex align="center" gap={2}>
          <TimeIcon color={warningColor} boxSize={3} />
          <Text fontWeight="bold" color={warningColor}>{days} days</Text>
        </Flex>
      );
    }
    return (
      <Flex align="center" gap={2}>
        <CalendarIcon color={successColor} boxSize={3} />
        <Text fontWeight="medium" color={successColor}>{days} days</Text>
      </Flex>
    );
  };

  const getRenewalEligibility = (days, contractId) => {
    if (days > 60) {
      return (
        <Tooltip label="Renewal available within 60 days of expiry">
          <Button size="xs" variant="outline" isDisabled colorScheme="gray" rightIcon={<InfoIcon />} fontWeight="normal">
            Not Yet
          </Button>
        </Tooltip>
      );
    }
    return (
      <Button
        size="sm"
        colorScheme="blue"
        rightIcon={<RepeatIcon />}
        onClick={(e) => {
          e.stopPropagation();
          navigate(`/biomedical/amc/amc-renewal/${contractId}`);
        }}
        fontWeight="medium"
      >
        Renew Now
      </Button>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateString)
      ? new Date(dateString + "T00:00:00")
      : new Date(dateString);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatCurrency = (value) => {
    if (!value) return "₹ 0";
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({ title: "Copied to clipboard", status: "success", duration: 2000, isClosable: true, position: "top-right" });
    }).catch(() => {
      toast({ title: "Failed to copy", status: "error", duration: 2000, isClosable: true, position: "top-right" });
    });
  };

  const exportToCSV = () => {
    const headers = ['Contract No', 'Vendor', 'End Date', 'Assets', 'Days Left', 'Status', 'Contract Value'];
    const csvContent = [
      headers.join(','),
      ...filteredContracts.map(c => [
        `"${(c.contract_number || '').replace(/"/g, '""')}"`,
        `"${(c.vendor_name || '').replace(/"/g, '""')}"`,
        `"${formatDate(c.contract_end_date)}"`,
        c.asset_count,
        c.days_left,
        `"${c.days_left < 0 ? 'Expired' : c.days_left <= 30 ? 'Expiring Soon' : 'Active'}"`,
        c.contract_value || '0'
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amc-expiry-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast({ title: "Report exported", description: "Expiry report downloaded as CSV", status: "success", duration: 2000, isClosable: true, position: "top-right" });
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="3px" />
          <Text color="gray.500" fontSize="lg">Loading expiry data...</Text>
          <Text fontSize="sm" color="gray.400">Please wait while we fetch contract information</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Container maxW="container.xl" p={{ base: 4, md: 6 }}>
      <VStack spacing={6} align="stretch">
        {/* HEADER */}
        <Box>
          <VStack align="start" spacing={2} mb={6}>
            <Heading size="xl" color={primaryColor} fontWeight="bold">Contract Expiry Dashboard</Heading>
            <Text color="gray.600" fontSize="lg">Monitor and manage AMC/CMC contract renewals</Text>
          </VStack>

          {/* STATISTICS CARDS */}
          <SimpleGrid columns={{ base: 2, sm: 2, md: 4 }} spacing={4} mb={6}>
            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" _hover={{ shadow: 'md', transform: 'translateY(-2px)', transition: 'all 0.2s' }}>
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600" fontSize="sm" mb={2}>Total Contracts</StatLabel>
                  <StatNumber fontSize="3xl" color={primaryColor}>{stats.total}</StatNumber>
                  <StatHelpText fontSize="xs">All tracked contracts</StatHelpText>
                </Stat>
              </CardBody>
            </Card>

            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" _hover={{ shadow: 'md', transform: 'translateY(-2px)', transition: 'all 0.2s' }}>
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600" fontSize="sm" mb={2}>Expiring Soon</StatLabel>
                  <StatNumber fontSize="3xl" color={warningColor}>{stats.expiring}</StatNumber>
                  <StatHelpText fontSize="xs">≤ 30 days remaining</StatHelpText>
                </Stat>
              </CardBody>
            </Card>

            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" _hover={{ shadow: 'md', transform: 'translateY(-2px)', transition: 'all 0.2s' }}>
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600" fontSize="sm" mb={2}>Expired</StatLabel>
                  <StatNumber fontSize="3xl" color={dangerColor}>{stats.expired}</StatNumber>
                  <StatHelpText fontSize="xs">Requires immediate action</StatHelpText>
                </Stat>
              </CardBody>
            </Card>

            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" _hover={{ shadow: 'md', transform: 'translateY(-2px)', transition: 'all 0.2s' }}>
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600" fontSize="sm" mb={2}>Active</StatLabel>
                  <StatNumber fontSize="3xl" color={successColor}>{stats.active}</StatNumber>
                  <StatHelpText fontSize="xs">{'> 30 days remaining'}</StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </SimpleGrid>
        </Box>

        {/* ALERTS */}
        {stats.expired > 0 && (
          <Alert status="error" borderRadius="lg" mb={4} variant="left-accent" alignItems="flex-start">
            <AlertIcon mt={1} />
            <Box flex="1">
              <AlertTitle fontSize="md">Urgent Action Required!</AlertTitle>
              <AlertDescription fontSize="sm">
                {stats.expired} contract{stats.expired !== 1 ? 's have' : ' has'} expired.
                Please renew immediately to avoid service disruption.
              </AlertDescription>
            </Box>
            <Button size="sm" colorScheme="red" variant="solid" onClick={() => setFilter('expired')}>
              View Expired
            </Button>
          </Alert>
        )}

        {stats.expiring > 0 && (
          <Alert status="warning" borderRadius="lg" mb={6} variant="left-accent" alignItems="flex-start">
            <AlertIcon mt={1} />
            <Box flex="1">
              <AlertTitle fontSize="md">Contracts Expiring Soon</AlertTitle>
              <AlertDescription fontSize="sm">
                {stats.expiring} contract{stats.expiring !== 1 ? 's are' : ' is'} expiring within 30 days.
                Plan renewal to ensure continuous service.
              </AlertDescription>
            </Box>
            <Button size="sm" colorScheme="orange" variant="solid" onClick={() => setFilter('expiring')}>
              Review Now
            </Button>
          </Alert>
        )}

        {/* CONTROL BAR */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" position="relative" zIndex={1}>
          <CardBody>
            <VStack spacing={4} align="stretch">
              <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                <HStack spacing={4} flex={1}>
                  <Menu>
                    <MenuButton
                      as={Button}
                      rightIcon={<ChevronDownIcon />}
                      leftIcon={<HamburgerIcon />}
                      variant="outline"
                      size="md"
                    >
                      Filter: {filter === 'all' ? 'All' :
                              filter === 'expiring' ? 'Expiring Soon' :
                              filter === 'expired' ? 'Expired' : 'Active'}
                    </MenuButton>
                    <MenuList zIndex={10} minW="200px">
                      <MenuItem onClick={() => setFilter('all')} icon={<InfoIcon />}>All Contracts</MenuItem>
                      <MenuItem onClick={() => setFilter('expiring')} icon={<WarningIcon />}>Expiring Soon (≤30 days)</MenuItem>
                      <MenuItem onClick={() => setFilter('expired')} icon={<CloseIcon />}>Expired</MenuItem>
                      <MenuItem onClick={() => setFilter('active')} icon={<CheckCircleIcon />}>Active ({'>30 days'})</MenuItem>
                    </MenuList>
                  </Menu>

                  <InputGroup maxW="300px">
                    <InputLeftElement pointerEvents="none">
                      <SearchIcon color="gray.400" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search contracts..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      size="md"
                    />
                  </InputGroup>
                </HStack>

                <HStack spacing={3}>
                  <Badge colorScheme="blue" px={3} py={1.5} borderRadius="full" fontSize="sm">
                    {filteredContracts.length} of {contracts.length}
                  </Badge>
                  <Tooltip label="Refresh data">
                    <IconButton icon={<RepeatIcon />} onClick={fetchData} aria-label="Refresh" variant="outline" size="md" />
                  </Tooltip>
                  <Tooltip label="Export to CSV">
                    <IconButton icon={<DownloadIcon />} onClick={exportToCSV} aria-label="Export" variant="outline" size="md" />
                  </Tooltip>
                </HStack>
              </Flex>
            </VStack>
          </CardBody>
        </Card>

        {/* CONTRACTS TABLE */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" overflow="hidden">
          <CardHeader pb={4}>
            <VStack align="start" spacing={2}>
              <Heading size="md">Contracts Overview</Heading>
              <Text color="gray.600" fontSize="sm">Manage and monitor all maintenance contracts</Text>
            </VStack>
          </CardHeader>
          <Divider />
          <CardBody p={0}>
            <Box overflowX="auto">
              <Table size="md" variant="simple">
                <Thead bg={hoverBg}>
                  <Tr>
                    <Th>Contract Details</Th>
                    <Th>Vendor</Th>
                    <Th>Timeline</Th>
                    <Th>Assets</Th>
                    <Th>Status</Th>
                    <Th textAlign="right">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredContracts.length === 0 ? (
                    <Tr>
                      <Td colSpan={6} textAlign="center" py={10}>
                        <VStack spacing={3}>
                          <SearchIcon boxSize={10} color="gray.400" />
                          <Text color="gray.500">No contracts found</Text>
                          <Text fontSize="sm" color="gray.400">
                            {searchTerm ? "Try a different search term" : "No contracts match the current filter"}
                          </Text>
                        </VStack>
                      </Td>
                    </Tr>
                  ) : (
                    filteredContracts.map((c) => {
                      const progressValue = Math.min(100, Math.max(0,
                        c.days_left < 0 ? 100 :
                        c.days_left > 365 ? 0 :
                          100 - (c.days_left / 365) * 100
                      ));

                      return (
                        <Tr key={c.amc_contract_id} _hover={{ bg: hoverBg }} transition="background-color 0.2s">
                          <Td>
                            <VStack align="start" spacing={2}>
                              <Flex align="center" gap={2}>
                                <Text fontWeight="bold" color={primaryColor} fontSize="md">{c.contract_number}</Text>
                                <Tag size="sm" colorScheme={c.contract_type === 'AMC' ? 'green' : 'blue'} borderRadius="full">
                                  {c.contract_type}
                                </Tag>
                              </Flex>
                              <Text fontSize="sm" color="gray.600">Value: {formatCurrency(c.contract_value)}</Text>
                            </VStack>
                          </Td>
                          <Td>
                            <Text fontWeight="medium">{c.vendor_name}</Text>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={2}>
                              <Flex align="center" gap={2}>
                                <CalendarIcon color="gray.500" boxSize={3} />
                                <Text fontSize="sm">{formatDate(c.contract_end_date)}</Text>
                              </Flex>
                              <Box w="100px">
                                <Progress
                                  value={progressValue}
                                  size="sm"
                                  colorScheme={c.days_left < 0 ? 'red' : c.days_left <= 30 ? 'orange' : 'green'}
                                  borderRadius="full"
                                />
                              </Box>
                              {getDaysLeftDisplay(c.days_left)}
                            </VStack>
                          </Td>
                          <Td>
                            <Flex align="center" gap={2}>
                              <Badge colorScheme="gray" px={3} py={1.5} borderRadius="full" display="flex" alignItems="center" gap={1}>
                                <Text>{c.asset_count}</Text>
                                <Text fontSize="xs">assets</Text>
                              </Badge>
                            </Flex>
                          </Td>
                          <Td>{getStatusBadge(c.days_left)}</Td>
                          <Td>
                            <HStack spacing={2} justify="flex-end">
                              {getRenewalEligibility(c.days_left, c.amc_contract_id)}
                              <Tooltip label="View details">
                                <IconButton
                                  size="sm"
                                  icon={<ViewIcon />}
                                  variant="ghost"
                                  aria-label="View details"
                                  onClick={() => handleViewClick(c.amc_contract_id)}
                                  colorScheme="blue"
                                />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })
                  )}
                </Tbody>
              </Table>
            </Box>
          </CardBody>
        </Card>

        {/* VIEW MODAL */}
        <Modal isOpen={viewOpen} onClose={() => setViewOpen(false)} size="4xl" scrollBehavior="inside" isCentered>
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent maxH="90vh" overflow="hidden">
            <ModalHeader borderBottom="1px" borderColor={borderColor} pb={4} bg={viewData ? "blue.50" : undefined}>
              {viewData ? (
                <VStack align="start" spacing={1}>
                  <Flex align="center" justify="space-between" w="full">
                    <Heading size="lg">Contract Details</Heading>
                    <Flex gap={2}>
                      <Badge
                        colorScheme={viewData.contract.status === "Active" ? "green" : viewData.contract.status === "Expired" ? "red" : "blue"}
                        px={3} py={1} borderRadius="full"
                      >
                        {viewData.contract.status}
                      </Badge>
                      <Badge
                        colorScheme={viewData.contract.contract_type === 'AMC' ? 'green' : 'blue'}
                        px={3} py={1} borderRadius="full"
                      >
                        {viewData.contract.contract_type}
                      </Badge>
                    </Flex>
                  </Flex>
                  <Text color="gray.600" fontSize="sm">
                    {viewData.contract.contract_number} • {viewData.contract.vendor_name}
                  </Text>
                </VStack>
              ) : (
                <Heading size="lg">Contract Details</Heading>
              )}
            </ModalHeader>
            <ModalCloseButton />

            <ModalBody py={6}>
              {viewLoading ? (
                <Flex justify="center" align="center" h="200px">
                  <Spinner size="xl" color="blue.500" />
                </Flex>
              ) : viewData ? (
                <VStack spacing={6} align="stretch">
                  {/* CONTRACT HEADER */}
                  <Grid templateColumns={{ base: "1fr", md: "2fr 1fr" }} gap={6}>
                    <VStack align="start" spacing={4}>
                      <Box>
                        <Text fontSize="sm" color="gray.600" mb={1}>Contract Number</Text>
                        <Flex align="center" gap={2}>
                          <Text fontWeight="bold" fontSize="xl">{viewData.contract.contract_number}</Text>
                          <IconButton
                            icon={<CopyIcon />}
                            size="xs"
                            onClick={() => copyToClipboard(viewData.contract.contract_number)}
                            aria-label="Copy contract number"
                            variant="ghost"
                          />
                        </Flex>
                      </Box>
                      <Box>
                        <Text fontSize="sm" color="gray.600" mb={1}>Vendor</Text>
                        <Text fontWeight="medium">{viewData.contract.vendor_name}</Text>
                      </Box>
                    </VStack>

                    <Card bg="blue.50" border="1px" borderColor="blue.200">
                      <CardBody>
                        <VStack align="center" spacing={2}>
                          <Text fontSize="sm" color="gray.600">Contract Value</Text>
                          <Text fontWeight="bold" fontSize="2xl" color="blue.600">
                            {formatCurrency(viewData.contract.contract_value)}
                          </Text>
                        </VStack>
                      </CardBody>
                    </Card>
                  </Grid>

                  {/* TABS SECTION */}
                  <Tabs colorScheme="blue" variant="enclosed">
                    <TabList>
                      <Tab fontWeight="medium">Overview</Tab>
                      <Tab fontWeight="medium">Assets</Tab>
                      <Tab fontWeight="medium">Coverage</Tab>
                      <Tab fontWeight="medium">Timeline</Tab>
                    </TabList>

                    <TabPanels>
                      {/* OVERVIEW TAB */}
                      <TabPanel>
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                          <VStack align="start" spacing={4}>
                            <Box>
                              <Text fontSize="sm" color="gray.600" mb={1}>Start Date</Text>
                              <Flex align="center" gap={2}>
                                <CalendarIcon color="gray.500" />
                                <Text fontWeight="medium">{formatDate(viewData.contract.contract_start_date)}</Text>
                              </Flex>
                            </Box>
                            <Box>
                              <Text fontSize="sm" color="gray.600" mb={1}>Response Time</Text>
                              <Flex align="center" gap={2}>
                                <TimeIcon color="gray.500" />
                                <Text fontWeight="medium">{viewData.contract.response_time_hours || "N/A"} hours</Text>
                              </Flex>
                            </Box>
                            <Box>
                              <Text fontSize="sm" color="gray.600" mb={1}>Resolution Time</Text>
                              <Flex align="center" gap={2}>
                                <TimeIcon color="gray.500" />
                                <Text fontWeight="medium">{viewData.contract.resolution_time_hours || "N/A"} hours</Text>
                              </Flex>
                            </Box>
                          </VStack>

                          <VStack align="start" spacing={4}>
                            <Box>
                              <Text fontSize="sm" color="gray.600" mb={1}>End Date</Text>
                              <Flex align="center" gap={2}>
                                <CalendarIcon color="gray.500" />
                                <Text fontWeight="medium">{formatDate(viewData.contract.contract_end_date)}</Text>
                              </Flex>
                            </Box>
                            <Box>
                              <Text fontSize="sm" color="gray.600" mb={1}>Contract Period</Text>
                              <Text fontWeight="medium">
                                {formatDate(viewData.contract.contract_start_date)} - {formatDate(viewData.contract.contract_end_date)}
                              </Text>
                            </Box>
                          </VStack>
                        </SimpleGrid>

                        {viewData.contract.remarks && (
                          <Box mt={6} pt={4} borderTop="1px" borderColor={borderColor}>
                            <Text fontSize="sm" color="gray.600" mb={2}>Remarks</Text>
                            <Text color="gray.700">{viewData.contract.remarks}</Text>
                          </Box>
                        )}
                      </TabPanel>

                      {/* ASSETS TAB */}
                      <TabPanel>
                        <VStack align="stretch" spacing={4}>
                          <Flex justify="space-between" align="center">
                            <Text fontWeight="medium">Assets Covered</Text>
                            <Badge colorScheme="blue" px={3} py={1}>{viewData.assets.length} assets</Badge>
                          </Flex>
                          <Box maxH="300px" overflowY="auto">
                            <Table size="sm" variant="simple">
                              <Thead position="sticky" top={0} bg="gray.50">
                                <Tr>
                                  <Th>Asset Code</Th>
                                  <Th>Asset Name</Th>
                                  <Th>Model</Th>
                                  <Th>Serial No</Th>
                                  <Th>Status</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {viewData.assets.map(a => (
                                  <Tr key={a.asset_id}>
                                    <Td fontWeight="medium">{a.asset_code}</Td>
                                    <Td>{a.asset_name}</Td>
                                    <Td>{a.model || "N/A"}</Td>
                                    <Td>{a.serial_number || "N/A"}</Td>
                                    <Td>
                                      <Badge colorScheme="blue" fontSize="xs">{a.asset_status || "Active"}</Badge>
                                    </Td>
                                  </Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </Box>
                        </VStack>
                      </TabPanel>

                      {/* COVERAGE TAB */}
                      <TabPanel>
                        <VStack align="stretch" spacing={4}>
                          <Text fontWeight="medium">Coverage Details</Text>
                          <SimpleGrid columns={{ base: 1, sm: 2, md: 3 }} spacing={4}>
                            <Card border="1px" borderColor={viewData.contract.coverage_pm ? "green.200" : "gray.200"} bg={viewData.contract.coverage_pm ? "green.50" : "gray.50"}>
                              <CardBody>
                                <VStack spacing={2}>
                                  <CheckCircleIcon color={viewData.contract.coverage_pm ? "green.500" : "gray.400"} boxSize={6} />
                                  <Text fontWeight="medium">Preventive Maintenance</Text>
                                  <Text fontSize="sm" color="gray.600">{viewData.contract.coverage_pm ? "Covered" : "Not Covered"}</Text>
                                </VStack>
                              </CardBody>
                            </Card>

                            <Card border="1px" borderColor={viewData.contract.coverage_breakdown ? "blue.200" : "gray.200"} bg={viewData.contract.coverage_breakdown ? "blue.50" : "gray.50"}>
                              <CardBody>
                                <VStack spacing={2}>
                                  <CheckCircleIcon color={viewData.contract.coverage_breakdown ? "blue.500" : "gray.400"} boxSize={6} />
                                  <Text fontWeight="medium">Breakdown Service</Text>
                                  <Text fontSize="sm" color="gray.600">{viewData.contract.coverage_breakdown ? "Covered" : "Not Covered"}</Text>
                                </VStack>
                              </CardBody>
                            </Card>

                            <Card border="1px" borderColor={viewData.contract.coverage_spares ? "purple.200" : "gray.200"} bg={viewData.contract.coverage_spares ? "purple.50" : "gray.50"}>
                              <CardBody>
                                <VStack spacing={2}>
                                  <CheckCircleIcon color={viewData.contract.coverage_spares ? "purple.500" : "gray.400"} boxSize={6} />
                                  <Text fontWeight="medium">Spare Parts</Text>
                                  <Text fontSize="sm" color="gray.600">{viewData.contract.coverage_spares ? "Included" : "Not Included"}</Text>
                                </VStack>
                              </CardBody>
                            </Card>
                          </SimpleGrid>
                        </VStack>
                      </TabPanel>

                      {/* TIMELINE TAB */}
                      <TabPanel>
                        {(() => {
                          const startStr = viewData.contract.contract_start_date;
                          const endStr = viewData.contract.contract_end_date;
                          const startDate = startStr
                            ? (/^\d{4}-\d{2}-\d{2}$/.test(startStr) ? new Date(startStr + "T00:00:00") : new Date(startStr))
                            : null;
                          const endDate = endStr
                            ? (/^\d{4}-\d{2}-\d{2}$/.test(endStr) ? new Date(endStr + "T00:00:00") : new Date(endStr))
                            : null;
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const daysSinceStart = startDate ? Math.max(0, Math.floor((today - startDate) / (1000 * 60 * 60 * 24))) : 0;
                          const daysUntilExpiry = endDate ? Math.floor((endDate - today) / (1000 * 60 * 60 * 24)) : 0;
                          const totalMs = startDate && endDate ? endDate - startDate : 0;
                          const elapsedMs = startDate ? today - startDate : 0;
                          const progressValue = Math.min(100, Math.max(0, totalMs > 0 ? (elapsedMs / totalMs) * 100 : 100));
                          return (
                            <VStack align="stretch" spacing={4}>
                              <SimpleGrid columns={2} spacing={6}>
                                <Box>
                                  <Text fontSize="sm" color="gray.600" mb={1}>Days Since Start</Text>
                                  <Text fontWeight="bold" fontSize="lg">{daysSinceStart} days</Text>
                                </Box>
                                <Box>
                                  <Text fontSize="sm" color="gray.600" mb={1}>Days Until Expiry</Text>
                                  <Text fontWeight="bold" fontSize="lg">{daysUntilExpiry} days</Text>
                                </Box>
                              </SimpleGrid>
                              <Box>
                                <Text fontSize="sm" color="gray.600" mb={2}>Contract Progress</Text>
                                <Progress
                                  value={progressValue}
                                  size="lg"
                                  colorScheme={viewData.contract.status === "Expired" ? "red" : viewData.contract.status === "Active" ? "green" : "blue"}
                                  borderRadius="full"
                                />
                              </Box>
                            </VStack>
                          );
                        })()}
                      </TabPanel>
                    </TabPanels>
                  </Tabs>
                </VStack>
              ) : null}
            </ModalBody>

            <ModalFooter borderTop="1px" borderColor={borderColor} pt={4} justifyContent="space-between">
              <Button variant="outline" onClick={() => setViewOpen(false)} leftIcon={<CloseIcon />}>
                Close
              </Button>

              {viewData && (
                <HStack spacing={3}>
                  <Button
                    variant="outline"
                    leftIcon={<EditIcon />}
                    onClick={() => {
                      setViewOpen(false);
                      navigate(`/biomedical/amc/edit-contract/${viewData.contract.amc_contract_id}`);
                    }}
                  >
                    Edit Contract
                  </Button>

                  {(() => {
                    const endStr = viewData.contract.contract_end_date;
                    if (!endStr) return null;
                    const endDate = /^\d{4}-\d{2}-\d{2}$/.test(endStr)
                      ? new Date(endStr + "T00:00:00")
                      : new Date(endStr);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const daysLeft = Math.floor((endDate - today) / (1000 * 60 * 60 * 24));
                    return daysLeft <= 60 ? (
                      <Button
                        colorScheme="blue"
                        leftIcon={<RepeatIcon />}
                        onClick={() => {
                          setViewOpen(false);
                          navigate(`/biomedical/amc/amc-renewal/${viewData.contract.amc_contract_id}`);
                        }}
                      >
                        Renew Now
                      </Button>
                    ) : null;
                  })()}
                </HStack>
              )}
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* LEGEND SECTION */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardBody>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
              <Box>
                <Text fontWeight="bold" mb={3} fontSize="md">Status Indicators</Text>
                <VStack align="start" spacing={3}>
                  <HStack spacing={3}>
                    <Box w="12px" h="12px" borderRadius="full" bg="green.500" />
                    <VStack align="start" spacing={0}>
                      <Text fontWeight="medium">Active</Text>
                      <Text fontSize="sm" color="gray.600">More than 30 days remaining</Text>
                    </VStack>
                  </HStack>
                  <HStack spacing={3}>
                    <Box w="12px" h="12px" borderRadius="full" bg="orange.500" />
                    <VStack align="start" spacing={0}>
                      <Text fontWeight="medium">Expiring Soon</Text>
                      <Text fontSize="sm" color="gray.600">30 days or less remaining</Text>
                    </VStack>
                  </HStack>
                  <HStack spacing={3}>
                    <Box w="12px" h="12px" borderRadius="full" bg="red.500" />
                    <VStack align="start" spacing={0}>
                      <Text fontWeight="medium">Expired</Text>
                      <Text fontSize="sm" color="gray.600">Contract has expired</Text>
                    </VStack>
                  </HStack>
                </VStack>
              </Box>

              <Box>
                <Text fontWeight="bold" mb={3} fontSize="md">Quick Actions</Text>
                <VStack align="start" spacing={3}>
                  <HStack spacing={3}>
                    <RepeatIcon color="blue.500" />
                    <VStack align="start" spacing={0}>
                      <Text fontWeight="medium">Renew Contract</Text>
                      <Text fontSize="sm" color="gray.600">Available 60 days before expiry</Text>
                    </VStack>
                  </HStack>
                  <HStack spacing={3}>
                    <ViewIcon color="blue.500" />
                    <VStack align="start" spacing={0}>
                      <Text fontWeight="medium">View Details</Text>
                      <Text fontSize="sm" color="gray.600">View complete contract information</Text>
                    </VStack>
                  </HStack>
                  <HStack spacing={3}>
                    <DownloadIcon color="blue.500" />
                    <VStack align="start" spacing={0}>
                      <Text fontWeight="medium">Export Data</Text>
                      <Text fontSize="sm" color="gray.600">Download reports in CSV format</Text>
                    </VStack>
                  </HStack>
                </VStack>
              </Box>
            </SimpleGrid>
          </CardBody>
        </Card>
      </VStack>
    </Container>
  );
};

export default AMCExpiryReminder;
