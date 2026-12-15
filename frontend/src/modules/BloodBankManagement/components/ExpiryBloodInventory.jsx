import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Heading,
  VStack,
  HStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Badge,
  useToast,
  Flex,
  IconButton,
  Tooltip,
  Card,
  CardHeader,
  CardBody,
  Text,
  SimpleGrid,
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  Progress,
  Alert,
  AlertIcon,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Stack,
  Wrap,
} from "@chakra-ui/react";
import {
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  WarningIcon,
  InfoIcon,
  CalendarIcon,
  DownloadIcon,
} from "@chakra-ui/icons";
import { FaFilter as FilterIcon } from "react-icons/fa";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";

const ExpiryBloodInventory = ({ bloodExpiry: mockInventory }) => {
  const [inventory, setInventory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState({
    blood_group: "",
    component_type: "",
    status: "Available",
    days_to_expiry: 7, // Default: Show expiring within 7 days
    search_term: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const toast = useToast();

  // Mock data - replace with actual API call
  useEffect(() => {
    // Calculate days remaining for each item
    const today = new Date();
    const enrichedInventory = mockInventory.map((item) => {
      const expiryDate = new Date(item.expiry_date);

      const timeDiff = expiryDate.getTime() - today.getTime();
      const daysRemaining = Math.ceil(timeDiff / (1000 * 3600 * 24));
      return { ...item, days_remaining: daysRemaining };
    });

    setInventory(enrichedInventory);
    setIsLoading(false);
  }, [mockInventory]);

  // Filter inventory
  const filteredInventory = inventory.filter((item) => {
    const matchesBloodGroup =
      !filters.blood_group || item.blood_group === filters.blood_group;
    const matchesComponentType =
      !filters.component_type || item.component_type === filters.component_type;
    const matchesStatus = !filters.status || item.status === filters.status;
    const matchesDaysRemaining =
      filters.days_to_expiry === "all" ||
      (item.days_remaining <= filters.days_to_expiry &&
        item.days_remaining >= -7);
    const matchesSearch =
      !filters.search_term ||
      item.component_id
        .toLowerCase()
        .includes(filters.search_term.toLowerCase()) ||
      item.donor_name
        .toLowerCase()
        .includes(filters.search_term.toLowerCase()) ||
      item.bag_number.toLowerCase().includes(filters.search_term.toLowerCase());

    return (
      matchesBloodGroup &&
      matchesComponentType &&
      matchesStatus &&
      matchesDaysRemaining &&
      matchesSearch
    );
  });

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredInventory.slice(
    indexOfFirstItem,
    indexOfLastItem,
  );

  const totalPages = Math.ceil(filteredInventory.length / itemsPerPage);

  // Statistics
  const expiringSoonCount = inventory.filter(
    (item) => item.days_remaining <= 7 && item.days_remaining >= 0,
  ).length;
  const expiredCount = inventory.filter(
    (item) => item.days_remaining < 0,
  ).length;
  const criticalExpiryCount = inventory.filter(
    (item) => item.days_remaining <= 3 && item.days_remaining >= 0,
  ).length;

  const getExpiryStatusBadge = (daysRemaining) => {
    if (daysRemaining < 0) {
      return (
        <Badge colorScheme="red" variant="solid">
          EXPIRED
        </Badge>
      );
    } else if (daysRemaining <= 3) {
      return (
        <Badge colorScheme="orange" variant="solid">
          CRITICAL
        </Badge>
      );
    } else if (daysRemaining <= 7) {
      return (
        <Badge colorScheme="yellow" variant="solid">
          WARNING
        </Badge>
      );
    } else if (daysRemaining <= 30) {
      return (
        <Badge colorScheme="blue" variant="solid">
          NEAR
        </Badge>
      );
    } else {
      return (
        <Badge colorScheme="green" variant="solid">
          SAFE
        </Badge>
      );
    }
  };

  const getStatusBadge = (status) => {
    const colorSchemes = {
      Available: "green",
      Reserved: "blue",
      Issued: "purple",
      Discarded: "gray",
      Expired: "red",
    };

    return <Badge colorScheme={colorSchemes[status] || "gray"}>{status}</Badge>;
  };

  const getComponentTypeBadge = (type) => {
    const colorSchemes = {
      PRBC: "red",
      PLASMA: "blue",
      PLATELETS: "orange",
      WHOLE: "green",
      CRYO: "purple",
    };

    return <Badge colorScheme={colorSchemes[type] || "gray"}>{type}</Badge>;
  };

  const handleFilterChange = (name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setCurrentPage(1); // Reset to first page on filter change
  };

  //   const handleExportData = () => {
  //     // Implement export functionality
  //     toast({
  //       title: "Export Started",
  //       description: "Preparing data for export...",
  //       status: "info",
  //       duration: 3000,
  //       isClosable: true,
  //     });
  //   };

  if (isLoading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        height="400px"
      >
        <Text>Loading inventory data...</Text>
      </Box>
    );
  }

  // if (mockInventory.length === 0) return <OverlaySpinner />;

  return (
    <Container
      maxW="full"
      py={{ base: 4, md: 8 }}
      px={{ base: 0, sm: 0, md: 4 }}
    >
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Box>
          <Heading
            as="h1"
            size={{ base: "md", md: "xl" }}
            mb={2}
            color="red.600"
          >
            Blood Inventory Expiry Management
          </Heading>
          <Text color="gray.600">
            Monitor and manage blood components nearing expiry
          </Text>
        </Box>

        {/* Summary Statistics */}
        <Card>
          <CardBody>
            <SimpleGrid
              columns={{ base: 1, sm: 2, lg: 4 }}
              spacing={{ base: 3, md: 4 }}
            >
              <Stat>
                <StatLabel>Total Components</StatLabel>
                <StatNumber>{inventory.length}</StatNumber>
                <StatHelpText>
                  <StatArrow type="increase" />
                  All types
                </StatHelpText>
              </Stat>

              <Stat>
                <StatLabel>Expiring Soon (≤7 days)</StatLabel>
                <StatNumber
                  color={expiringSoonCount > 0 ? "orange.500" : "green.500"}
                >
                  {expiringSoonCount}
                </StatNumber>
                <StatHelpText>
                  {criticalExpiryCount} critical (≤3 days)
                </StatHelpText>
              </Stat>

              <Stat>
                <StatLabel>Already Expired</StatLabel>
                <StatNumber color={expiredCount > 0 ? "red.500" : "green.500"}>
                  {expiredCount}
                </StatNumber>
                <StatHelpText>Needs immediate action</StatHelpText>
              </Stat>

              <Stat>
                <StatLabel>Available Components</StatLabel>
                <StatNumber>
                  {
                    inventory.filter((item) => item.status === "Available")
                      .length
                  }
                </StatNumber>
                <StatHelpText>Ready for issue</StatHelpText>
              </Stat>
            </SimpleGrid>
          </CardBody>
        </Card>

        {/* Filters */}
        <Card>
          <CardHeader pb={3}>
            <HStack justify="space-between">
              <Heading size={{ base: "sm", md: "md" }}>Filters</Heading>
              <Button
                size={{ base: "xs", md: "sm" }}
                variant="outline"
                onClick={() =>
                  setFilters({
                    blood_group: "",
                    component_type: "",
                    status: "Available",
                    days_to_expiry: 7,
                    search_term: "",
                  })
                }
                leftIcon={<FilterIcon />}
              >
                Clear Filters
              </Button>
            </HStack>
          </CardHeader>
          <CardBody pt={0}>
            <Grid
              templateColumns={{
                base: "1fr",
                sm: "repeat(2, 1fr)",
                lg: "repeat(5, 1fr)",
              }}
              gap={4}
            >
              <FormControl>
                <FormLabel>Blood Group</FormLabel>
                <Select
                  value={filters.blood_group}
                  onChange={(e) =>
                    handleFilterChange("blood_group", e.target.value)
                  }
                  placeholder="All Blood Groups"
                >
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Component Type</FormLabel>
                <Select
                  value={filters.component_type}
                  onChange={(e) =>
                    handleFilterChange("component_type", e.target.value)
                  }
                  placeholder="All Components"
                >
                  <option value="PRBC">PRBC</option>
                  <option value="PLASMA">Plasma</option>
                  <option value="PLATELETS">Platelets</option>
                  <option value="WHOLE">Whole Blood</option>
                  <option value="CRYO">Cryoprecipitate</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Status</FormLabel>
                <Select
                  value={filters.status}
                  onChange={(e) => handleFilterChange("status", e.target.value)}
                >
                  <option value="Available">Available</option>
                  {/* <option value="Reserved">Reserved</option> */}
                  <option value="Issued">Issued</option>
                  {/* <option value="Discarded">Discarded</option> */}
                  <option value="Expired">Expired</option>
                  <option value="">All Status</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Expiry Within (days)</FormLabel>
                <Select
                  value={filters.days_to_expiry}
                  onChange={(e) =>
                    handleFilterChange(
                      "days_to_expiry",
                      e.target.value === "all"
                        ? "all"
                        : parseInt(e.target.value),
                    )
                  }
                >
                  <option value={3}>3 days (Critical)</option>
                  <option value={7}>7 days (Warning)</option>
                  <option value={30}>30 days (Near)</option>
                  <option value="all">All Expiry Dates</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Search</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.300" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search ID, donor, bag..."
                    value={filters.search_term}
                    onChange={(e) =>
                      handleFilterChange("search_term", e.target.value)
                    }
                  />
                </InputGroup>
              </FormControl>
            </Grid>
          </CardBody>
        </Card>

        {/* Warning Alert */}
        {(criticalExpiryCount > 0 || expiredCount > 0) && (
          <Alert
            status="warning"
            borderRadius="md"
            flexDirection={{ base: "column", md: "row" }}
            alignItems={{ base: "start", md: "center" }}
          >
            <AlertIcon />
            <Box flex="1">
              <Text fontWeight="bold">Attention Required!</Text>
              <Text fontSize="sm">
                {criticalExpiryCount > 0 &&
                  `${criticalExpiryCount} component(s) expiring in ≤3 days. `}
                {expiredCount > 0 &&
                  `${expiredCount} component(s) already expired. `}
                Please take necessary action.
              </Text>
            </Box>
            {/* <Button size="sm" colorScheme="orange" variant="outline">
              View Critical Items
            </Button> */}
          </Alert>
        )}

        {/* Inventory Table */}
        <Card>
          <CardHeader>
            <HStack justify="space-between">
              <Heading size="md">
                Blood Components ({filteredInventory.length})
                <Text fontSize="sm" color="gray.600" fontWeight="normal">
                  Showing {Math.min(currentItems.length, itemsPerPage)} items
                </Text>
              </Heading>
              {/* <Button
                leftIcon={<DownloadIcon />}
                variant="outline"
                size="sm"
                onClick={handleExportData}
              >
                Export Data
              </Button> */}
            </HStack>
          </CardHeader>
          <CardBody p={{ base: 1, sm: 2, md: 6 }}>
            <Box overflowX="auto">
              <Table variant="simple" minW="1100px">
                <Thead>
                  <Tr>
                    <Th>Component ID</Th>
                    <Th>Donor</Th>
                    <Th>Blood Group</Th>
                    <Th>Component</Th>
                    <Th>Expiry Date</Th>
                    <Th>Days Left</Th>
                    <Th>Status</Th>
                    <Th>Storage</Th>
                    <Th>Volume</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {currentItems.map((item) => (
                    <Tr
                      key={item.inventory_id}
                      bg={
                        item.days_remaining < 0
                          ? "red.50"
                          : item.days_remaining <= 3
                            ? "orange.50"
                            : item.days_remaining <= 7
                              ? "yellow.50"
                              : "transparent"
                      }
                      _hover={{
                        bg:
                          item.days_remaining < 0
                            ? "red.100"
                            : item.days_remaining <= 3
                              ? "orange.100"
                              : item.days_remaining <= 7
                                ? "yellow.100"
                                : "gray.50",
                      }}
                    >
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text
                            fontWeight="medium"
                            fontSize={{ base: "sm", md: "md" }}
                            wordBreak="break-word"
                          >
                            {item.component_id}
                          </Text>
                          <Text fontSize="sm" color="gray.600" wordBreak="break-word">
                            Bag: {item.bag_number}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <Text fontSize={{ base: "xs", md: "sm" }}>
                          {item.full_name}
                        </Text>
                        <Text
                          fontSize={{ base: "xs", md: "sm" }}
                          color="gray.600"
                          wordBreak="break-word"
                        >
                          ID: {item.donor_id}
                        </Text>
                      </Td>
                      <Td>
                        <Badge colorScheme="red" variant="solid">
                          {item.blood_group}
                        </Badge>
                      </Td>
                      <Td>{getComponentTypeBadge(item.component_type)}</Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontSize={{ base: "xs", md: "sm" }}>
                            {
                              new Date(item.expiry_date)
                                .toLocaleString()
                                .split("T")[0]
                            }
                          </Text>
                          {getExpiryStatusBadge(item.days_remaining)}
                        </VStack>
                      </Td>
                      <Td>
                        <Box>
                          <Text
                            fontWeight="bold"
                            color={
                              item.days_remaining < 0
                                ? "red.600"
                                : item.days_remaining <= 3
                                  ? "orange.600"
                                  : item.days_remaining <= 7
                                    ? "yellow.600"
                                    : "green.600"
                            }
                            fontSize={{ base: "xs", md: "sm" }}
                          >
                            {item.days_remaining < 0
                              ? `Expired ${Math.abs(
                                  item.days_remaining,
                                )} days ago`
                              : `${item.days_remaining} days`}
                          </Text>
                          {item.days_remaining >= 0 &&
                            item.days_remaining <= 30 && (
                              <Progress
                                value={100 - (item.days_remaining / 30) * 100}
                                size="xs"
                                colorScheme={
                                  item.days_remaining <= 3
                                    ? "red"
                                    : item.days_remaining <= 7
                                      ? "orange"
                                      : item.days_remaining <= 15
                                        ? "yellow"
                                        : "green"
                                }
                                mt={1}
                              />
                            )}
                        </Box>
                      </Td>
                      <Td>{getStatusBadge(item.status)}</Td>
                      <Td>
                        <VStack align="start" spacing={0}>
                          <Text fontSize={{ base: "xs", md: "sm" }} wordBreak="break-word">
                            {item.storage_location}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            {item.storage_temperature}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <Text fontWeight="medium">{item.volume_ml} ml</Text>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>

            {/* No results */}
            {filteredInventory.length === 0 && (
              <Box textAlign="center" py={8}>
                <WarningIcon boxSize={8} color="yellow.500" mb={3} />
                <Text color="gray.500">
                  No blood components found matching the filters
                </Text>
              </Box>
            )}

            {/* Pagination */}
            {filteredInventory.length > 0 && (
              <Stack
                direction={{ base: "column", md: "row" }}
                justify="space-between"
                align={{ base: "stretch", md: "center" }}
                spacing={4} 
                mt={4}
              >
                <Text fontSize="sm" color="gray.600">
                  Showing {indexOfFirstItem + 1} to{" "}
                  {Math.min(indexOfLastItem, filteredInventory.length)} of{" "}
                  {filteredInventory.length} entries
                </Text>
                <Wrap spacing={2} justify="center">
                  <Button
                    size="sm"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
                    isDisabled={currentPage === 1}
                    leftIcon={<ChevronLeftIcon />}
                  >
                    Previous
                  </Button>
                  <Text fontSize={{ base: "xs", md: "sm" }}>
                    Page {currentPage} of {totalPages}
                  </Text>
                  <Button
                    size="sm"
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                    }
                    isDisabled={currentPage === totalPages}
                    rightIcon={<ChevronRightIcon />}
                  >
                    Next
                  </Button>
                </Wrap>
              </Stack>
            )}
          </CardBody>
        </Card>

        {/* Quick Actions Card */}
        {/* <Card variant="outline">
          <CardHeader pb={3}>
            <Heading size="md" color="blue.600">
              Quick Actions
            </Heading>
          </CardHeader>
          <CardBody pt={0}>
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
              <Button
                colorScheme="orange"
                leftIcon={<WarningIcon />}
                onClick={() => handleFilterChange("days_to_expiry", 3)}
              >
                View Critical (≤3 days)
              </Button>
              <Button
                colorScheme="red"
                leftIcon={<CalendarIcon />}
                onClick={() => handleFilterChange("status", "Expired")}
              >
                View Expired Items
              </Button>
              <Button
                colorScheme="blue"
                leftIcon={<InfoIcon />}
                variant="outline"
                onClick={() => {
                  // Navigate to full inventory
                  toast({
                    title: "View All Inventory",
                    description: "Redirecting to full inventory view...",
                    status: "info",
                    duration: 2000,
                  });
                }}
              >
                View Full Inventory
              </Button>
            </SimpleGrid>
          </CardBody>
        </Card> */}
      </VStack>
    </Container>
  );
};

export default ExpiryBloodInventory;
