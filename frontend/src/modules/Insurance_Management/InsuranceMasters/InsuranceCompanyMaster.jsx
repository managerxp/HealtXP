import React, { useState, useEffect } from "react";
import {
  Box,
  VStack,
  HStack,
  Card,
  CardBody,
  Text,
  Heading,
  Button,
  Input,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  FormControl,
  FormLabel,
  Textarea,
  Badge,
  useToast,
  Alert,
  AlertIcon,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Flex,
  Container,
  Divider,
  Skeleton,
  Tooltip,
  Select,
  SimpleGrid,
  useBreakpointValue,
  Tag,
  TagLabel,
  TagCloseButton,
  ScaleFade,
  Progress,
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  SearchIcon,
  EmailIcon,
  PhoneIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  RepeatIcon,
  ViewIcon,
  InfoIcon,
  StarIcon,
  AtSignIcon,
  CheckCircleIcon,
  SettingsIcon,
} from "@chakra-ui/icons";
import { InsuranceMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const InsuranceCompanyMaster = () => {
  const { user } = useAuth();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [viewMode, setViewMode] = useState("table");

  // Data states
  const [companies, setCompanies] = useState([]);
  const [filteredCompanies, setFilteredCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [errors, setErrors] = useState({});

  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [paginatedData, setPaginatedData] = useState([]);

  // Form data
  const [formData, setFormData] = useState({
    company_name: "",
    email: "",
    contact_number: "",
    address: "",
    created_by: user?.id,
    updated_by: user?.id,
  });

  // Responsive values
  const modalSize = useBreakpointValue({ base: "full", md: "lg" });

  /* ---------------- FETCH ---------------- */
  const fetchCompanies = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await InsuranceMasterAPI.getAllInsurances();
      const data = res?.data?.data || [];
      setCompanies(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to fetch insurance companies");
      setCompanies([]);
      toast({
        title: "Error",
        description: "Failed to load insurance companies",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "top-right",
        variant: "solid",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  /* ---------------- FILTERING & SORTING ---------------- */
  useEffect(() => {
    // Safe check for companies array
    if (!companies || !Array.isArray(companies)) {
      setFilteredCompanies([]);
      setTotalPages(0);
      setCurrentPage(1);
      return;
    }

    let filtered = [...companies];

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter((c) =>
        c?.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c?.contact_number?.includes(searchTerm)
      );
    }

    // Apply status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((c) => 
        statusFilter === "active" ? c?.status === "active" : c?.status !== "active"
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case "name":
          comparison = (a?.company_name || "").localeCompare(b?.company_name || "");
          break;
        case "email":
          comparison = (a?.email || "").localeCompare(b?.email || "");
          break;
        case "created":
          comparison = new Date(a?.created_at || 0) - new Date(b?.created_at || 0);
          break;
        default:
          comparison = 0;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    setFilteredCompanies(filtered);
    setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    setCurrentPage(1);
  }, [companies, searchTerm, statusFilter, sortBy, sortOrder, itemsPerPage]);

  /* ---------------- PAGINATION ---------------- */
  useEffect(() => {
    if (!filteredCompanies || !Array.isArray(filteredCompanies)) {
      setPaginatedData([]);
      return;
    }

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    setPaginatedData(filteredCompanies.slice(startIndex, endIndex));
  }, [filteredCompanies, currentPage, itemsPerPage]);

  /* ---------------- FORM HANDLERS ---------------- */
  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleCreateNew = () => {
    setEditingCompany(null);
    setFormData({
      company_name: "",
      email: "",
      contact_number: "",
      address: "",
      created_by: user?.id,
      updated_by: user?.id,
    });
    setErrors({});
    onOpen();
  };

  const handleEdit = (company) => {
    if (!company) return;
    setEditingCompany(company);
    setFormData({ 
      ...company, 
      updated_by: user?.id 
    });
    setErrors({});
    onOpen();
  };

  const validate = () => {
    const e = {};
    if (!formData.company_name?.trim()) {
      e.company_name = "Company name is required";
    }
    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
      e.email = "Invalid email format";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  /* ---------------- SUBMIT ---------------- */
  const handleSubmit = async () => {
    if (formLoading || !validate()) return;
    setFormLoading(true);

    try {
      if (editingCompany) {
        await InsuranceMasterAPI.updateInsurance(
          editingCompany.insurance_id,
          formData
        );
        toast({
          title: "Success",
          description: "Insurance company updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
          variant: "subtle",
        });
      } else {
        await InsuranceMasterAPI.createInsurance(formData);
        toast({
          title: "Success",
          description: "Insurance company created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
          variant: "subtle",
        });
      }

      onClose();
      fetchCompanies();
    } catch (err) {
      if (err.response?.status === 409) {
        setErrors({ company_name: err.response.data.message });
        return;
      }

      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to save insurance company",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "top-right",
        variant: "solid",
      });
    } finally {
      setFormLoading(false);
    }
  };

  /* ---------------- DELETE ---------------- */
  const handleDelete = async (id, companyName) => {
    if (!id) return;

    const result = await new Promise((resolve) => {
      toast({
        title: "Confirm delete",
        description: `Are you sure you want to delete ${companyName || "this company"}?`,
        status: "warning",
        duration: null,
        isClosable: true,
        position: "top",
        render: ({ onClose }) => (
          <Box
            bg="white"
            p={5}
            borderRadius="xl"
            boxShadow="xl"
            border="1px solid"
            borderColor="red.100"
            maxW="400px"
          >
            <VStack spacing={4} align="stretch">
              <HStack spacing={3}>
                <Box
                  bg="red.50"
                  p={2}
                  borderRadius="full"
                  boxShadow="sm"
                >
                  <DeleteIcon color="red.500" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontWeight="bold" fontSize="lg" color="gray.800">
                    Delete Company
                  </Text>
                  <Text fontSize="sm" color="gray.500">
                    This action can be reversed later
                  </Text>
                </VStack>
              </HStack>
              
              <Box bg="gray.50" p={3} borderRadius="lg">
                <Text color="gray.700" fontSize="sm">
                  Are you sure you want to delete <strong>"{companyName || "this company"}"</strong>?
                </Text>
              </Box>
              
              <Divider borderColor="gray.200" />
              
              <HStack spacing={3} justify="flex-end">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    resolve(false);
                    onClose();
                  }}
                  borderRadius="lg"
                  px={4}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  colorScheme="red"
                  leftIcon={<DeleteIcon />}
                  onClick={() => {
                    resolve(true);
                    onClose();
                  }}
                  borderRadius="lg"
                  px={4}
                  boxShadow="sm"
                  _hover={{ transform: "translateY(-1px)", boxShadow: "md" }}
                  transition="all 0.2s"
                >
                  Delete
                </Button>
              </HStack>
            </VStack>
          </Box>
        ),
      });
    });

    if (!result) return;

    try {
      await InsuranceMasterAPI.deleteInsurance(id);
      toast({
        title: "Deleted",
        description: `"${companyName || "Company"}" has been deleted successfully`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "top-right",
        variant: "subtle",
      });
      fetchCompanies();
    } catch (err) {
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to delete insurance company",
        status: "error",
        duration: 5000,
        isClosable: true,
        position: "top-right",
        variant: "solid",
      });
    }
  };

  /* ---------------- UTILITIES ---------------- */
  const handleRefresh = () => {
    fetchCompanies();
    toast({
      title: "Refreshed",
      description: "Data has been refreshed",
      status: "info",
      duration: 2000,
      isClosable: true,
      position: "top-right",
      variant: "subtle",
    });
  };

  const handleExport = () => {
    const safeCompanies = filteredCompanies || [];
    
    if (safeCompanies.length === 0) {
      toast({
        title: "No Data",
        description: "No companies to export",
        status: "info",
        duration: 2000,
        isClosable: true,
        position: "top-right",
        variant: "subtle",
      });
      return;
    }

    const csvContent = [
      ["Company Name", "Email", "Contact Number", "Address", "Status"],
      ...safeCompanies.map(c => [
        c?.company_name || "",
        c?.email || "",
        c?.contact_number || "",
        c?.address || "",
        "Active"
      ])
    ].map(row => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `insurance_companies_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    
    toast({
      title: "Exported",
      description: "Data has been exported to CSV",
      status: "success",
      duration: 2000,
      isClosable: true,
      position: "top-right",
      variant: "subtle",
    });
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setSortBy("name");
    setSortOrder("asc");
    setCurrentPage(1);
  };

  // Calculate stats with safe checks
  const safeCompanies = companies || [];
  const totalCompanies = safeCompanies.length;
  const activeCompanies = safeCompanies.filter(c => c?.status !== "inactive").length;
  const companiesWithEmail = safeCompanies.filter(c => c?.email).length;
  const companiesWithPhone = safeCompanies.filter(c => c?.contact_number).length;
  const completionRate = totalCompanies > 0 ? Math.round((companiesWithEmail / totalCompanies) * 100) : 0;

  /* ---------------- LOADING & ERROR STATES ---------------- */
  if (loading && companies.length === 0) {
    return (
      <Container maxW="container.xl" py={6}>
        <VStack spacing={6}>
          <Skeleton height="80px" w="full" />
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} w="full">
            <Skeleton height="120px" />
            <Skeleton height="120px" />
            <Skeleton height="120px" />
            <Skeleton height="120px" />
          </SimpleGrid>
          <Skeleton height="400px" w="full" />
        </VStack>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxW="container.xl" py={6}>
        <Alert
          status="error"
          variant="solid"
          borderRadius="lg"
          flexDirection="column"
          alignItems="center"
          textAlign="center"
          py={8}
        >
          <AlertIcon boxSize={8} />
          <Heading size="md" mt={4} mb={2}>
            Error Loading Data
          </Heading>
          <Text mb={4}>{error}</Text>
          <Button
            leftIcon={<RepeatIcon />}
            colorScheme="red"
            variant="outline"
            onClick={fetchCompanies}
          >
            Try Again
          </Button>
        </Alert>
      </Container>
    );
  }

  /* ---------------- MAIN UI ---------------- */
  return (
    <Box bg="gray.50" minH="100vh" py={6}>
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch">
          {/* Header Section */}
          <Flex
            direction={{ base: "column", md: "row" }}
            justify="space-between"
            align={{ base: "start", md: "center" }}
            wrap="wrap"
            gap={4}
            mb={2}
          >
            <Box>
              <Heading size="lg" color="gray.800">
                Insurance Companies
              </Heading>
              <Text color="gray.600" fontSize="md">
                Manage and monitor all insurance providers
              </Text>
            </Box>
            <HStack spacing={3}>
              <Button
                leftIcon={<AddIcon />}
                colorScheme="blue"
                onClick={handleCreateNew}
                size={{ base: "sm", md: "md" }}
                boxShadow="sm"
                _hover={{ transform: "translateY(-2px)", boxShadow: "md" }}
                transition="all 0.2s"
              >
                Add Company
              </Button>
              <Tooltip label="Refresh data">
                <IconButton
                  icon={<RepeatIcon />}
                  colorScheme="gray"
                  variant="outline"
                  onClick={handleRefresh}
                  size={{ base: "sm", md: "md" }}
                  boxShadow="sm"
                />
              </Tooltip>
              <Tooltip label="Export to CSV">
                <IconButton
                  icon={<DownloadIcon />}
                  colorScheme="gray"
                  variant="outline"
                  onClick={handleExport}
                  size={{ base: "sm", md: "md" }}
                  boxShadow="sm"
                />
              </Tooltip>
            </HStack>
          </Flex>

          {/* Stats Cards */}
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
            {/* Total Companies Card */}
            <Card
              borderRadius="xl"
              boxShadow="sm"
              _hover={{ boxShadow: "md", transform: "translateY(-2px)" }}
              transition="all 0.2s"
              border="1px solid"
              borderColor="gray.200"
              bg="white"
            >
              <CardBody p={4}>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text color="gray.600" fontSize="sm" fontWeight="medium" mb={1}>
                      Total Companies
                    </Text>
                    <Heading size="xl" color="blue.600">
                      {totalCompanies}
                    </Heading>
                    <Text fontSize="xs" color="gray.500" mt={1}>
                      Registered providers
                    </Text>
                  </Box>
                  <Box
                    bg="blue.50"
                    p={3}
                    borderRadius="lg"
                    color="blue.600"
                  >
                    <SettingsIcon boxSize={6} />
                  </Box>
                </Flex>
              </CardBody>
            </Card>

            {/* Active Companies Card */}
            <Card
              borderRadius="xl"
              boxShadow="sm"
              _hover={{ boxShadow: "md", transform: "translateY(-2px)" }}
              transition="all 0.2s"
              border="1px solid"
              borderColor="gray.200"
              bg="white"
            >
              <CardBody p={4}>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text color="gray.600" fontSize="sm" fontWeight="medium" mb={1}>
                      Active
                    </Text>
                    <Heading size="xl" color="green.600">
                      {activeCompanies}
                    </Heading>
                    <HStack spacing={1} mt={1}>
                      <CheckCircleIcon boxSize={3} color="green.500" />
                      <Text fontSize="xs" color="gray.500">
                        {totalCompanies > 0 ? Math.round((activeCompanies / totalCompanies) * 100) : 0}% of total
                      </Text>
                    </HStack>
                  </Box>
                  <Box
                    bg="green.50"
                    p={3}
                    borderRadius="lg"
                    color="green.600"
                  >
                    <CheckCircleIcon boxSize={6} />
                  </Box>
                </Flex>
              </CardBody>
            </Card>

            {/* With Email Card */}
            <Card
              borderRadius="xl"
              boxShadow="sm"
              _hover={{ boxShadow: "md", transform: "translateY(-2px)" }}
              transition="all 0.2s"
              border="1px solid"
              borderColor="gray.200"
              bg="white"
            >
              <CardBody p={4}>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text color="gray.600" fontSize="sm" fontWeight="medium" mb={1}>
                      With Email
                    </Text>
                    <Heading size="xl" color="purple.600">
                      {companiesWithEmail}
                    </Heading>
                    <Progress
                      value={completionRate}
                      size="xs"
                      colorScheme="purple"
                      borderRadius="full"
                      mt={2}
                      w="100px"
                    />
                  </Box>
                  <Box
                    bg="purple.50"
                    p={3}
                    borderRadius="lg"
                    color="purple.600"
                  >
                    <AtSignIcon boxSize={6} />
                  </Box>
                </Flex>
              </CardBody>
            </Card>

            {/* With Phone Card */}
            <Card
              borderRadius="xl"
              boxShadow="sm"
              _hover={{ boxShadow: "md", transform: "translateY(-2px)" }}
              transition="all 0.2s"
              border="1px solid"
              borderColor="gray.200"
              bg="white"
            >
              <CardBody p={4}>
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text color="gray.600" fontSize="sm" fontWeight="medium" mb={1}>
                      With Phone
                    </Text>
                    <Heading size="xl" color="orange.600">
                      {companiesWithPhone}
                    </Heading>
                    <Text fontSize="xs" color="gray.500" mt={1}>
                      Contact available
                    </Text>
                  </Box>
                  <Box
                    bg="orange.50"
                    p={3}
                    borderRadius="lg"
                    color="orange.600"
                  >
                    <PhoneIcon boxSize={6} />
                  </Box>
                </Flex>
              </CardBody>
            </Card>
          </SimpleGrid>

          {/* Filters Section */}
          <Card borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.200">
            <CardBody p={4}>
              <VStack spacing={4}>
                <SimpleGrid
                  columns={{ base: 1, md: 4 }}
                  spacing={4}
                  w="full"
                >
                  {/* Search */}
                  <InputGroup size={{ base: "sm", md: "md" }}>
                    <InputLeftElement>
                      <SearchIcon color="gray.400" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search by name, email, phone..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      borderRadius="lg"
                      bg="white"
                      borderColor="gray.200"
                      _hover={{ borderColor: "gray.300" }}
                      _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px blue.400" }}
                    />
                    {searchTerm && (
                      <InputRightElement>
                        <Box
                          as="button"
                          onClick={() => setSearchTerm("")}
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          borderRadius="full"
                          p={1}
                          _hover={{ bg: "gray.100" }}
                        >
                          ✕
                        </Box>
                      </InputRightElement>
                    )}
                  </InputGroup>

                  {/* Status Filter */}
                  <Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    borderRadius="lg"
                    bg="white"
                    size={{ base: "sm", md: "md" }}
                    borderColor="gray.200"
                    _hover={{ borderColor: "gray.300" }}
                  >
                    <option value="all">All Status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </Select>

                  {/* Sort By */}
                  <Select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    borderRadius="lg"
                    bg="white"
                    size={{ base: "sm", md: "md" }}
                    borderColor="gray.200"
                    _hover={{ borderColor: "gray.300" }}
                  >
                    <option value="name">Sort by Name</option>
                    <option value="email">Sort by Email</option>
                    <option value="created">Sort by Created Date</option>
                  </Select>

                  {/* Sort Order */}
                  <Button
                    leftIcon={sortOrder === "asc" ? <ChevronDownIcon /> : <ChevronDownIcon transform="rotate(180deg)" />}
                    onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                    variant="outline"
                    borderRadius="lg"
                    size={{ base: "sm", md: "md" }}
                    borderColor="gray.200"
                    _hover={{ bg: "gray.50" }}
                  >
                    {sortOrder === "asc" ? "Ascending" : "Descending"}
                  </Button>
                </SimpleGrid>

                {/* Active Filters */}
                {(searchTerm || statusFilter !== "all") && (
                  <ScaleFade initialScale={0.9} in={true}>
                    <HStack spacing={2} wrap="wrap">
                      <Text fontSize="sm" color="gray.600">
                        Active filters:
                      </Text>
                      {searchTerm && (
                        <Tag size="md" borderRadius="full" variant="subtle" colorScheme="blue">
                          <TagLabel>Search: {searchTerm}</TagLabel>
                          <TagCloseButton onClick={() => setSearchTerm("")} />
                        </Tag>
                      )}
                      {statusFilter !== "all" && (
                        <Tag size="md" borderRadius="full" variant="subtle" colorScheme="green">
                          <TagLabel>Status: {statusFilter}</TagLabel>
                          <TagCloseButton onClick={() => setStatusFilter("all")} />
                        </Tag>
                      )}
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={clearFilters}
                        colorScheme="red"
                      >
                        Clear all
                      </Button>
                    </HStack>
                  </ScaleFade>
                )}
              </VStack>
            </CardBody>
          </Card>

          {/* View Toggle & Items Per Page */}
          <Flex justify="space-between" align="center">
            <HStack spacing={2}>
              <Button
                size="sm"
                variant={viewMode === "table" ? "solid" : "ghost"}
                colorScheme={viewMode === "table" ? "blue" : "gray"}
                onClick={() => setViewMode("table")}
                leftIcon={<ViewIcon />}
                borderRadius="lg"
              >
                Table
              </Button>
              <Button
                size="sm"
                variant={viewMode === "grid" ? "solid" : "ghost"}
                colorScheme={viewMode === "grid" ? "blue" : "gray"}
                onClick={() => setViewMode("grid")}
                leftIcon={<StarIcon />}
                borderRadius="lg"
              >
                Grid
              </Button>
            </HStack>
            <HStack spacing={2}>
              <Text fontSize="sm" color="gray.600">
                Show:
              </Text>
              <Select
                size="sm"
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                w="auto"
                borderRadius="lg"
                borderColor="gray.200"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </Select>
            </HStack>
          </Flex>

          {/* Data Display - Table View */}
          {viewMode === "table" && (
            <Card borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.200" overflow="hidden">
              <Box overflowX="auto" maxH="600px" overflowY="auto">
                <Table variant="simple" size={{ base: "sm", md: "md" }}>
                  <Thead bg="gray.50" position="sticky" top={0} zIndex={1}>
                    <Tr>
                      <Th>Company Name</Th>
                      <Th>Email</Th>
                      <Th>Contact</Th>
                      <Th>Address</Th>
                      <Th>Status</Th>
                      <Th textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(paginatedData || []).length === 0 ? (
                      <Tr>
                        <Td colSpan={6} textAlign="center" py={12}>
                          <VStack spacing={3}>
                            <InfoIcon boxSize={8} color="gray.400" />
                            <Text color="gray.500" fontSize="lg">
                              No insurance companies found
                            </Text>
                            <Button
                              size="sm"
                              colorScheme="blue"
                              onClick={handleCreateNew}
                              leftIcon={<AddIcon />}
                            >
                              Add your first company
                            </Button>
                          </VStack>
                        </Td>
                      </Tr>
                    ) : (
                      (paginatedData || []).map((c) => (
                        <Tr
                          key={c?.insurance_id || Math.random()}
                          _hover={{ bg: "gray.50", cursor: "pointer" }}
                          transition="background 0.2s"
                        >
                          <Td fontWeight="medium">{c?.company_name || "—"}</Td>
                          <Td>
                            {c?.email ? (
                              <HStack spacing={1}>
                                <EmailIcon boxSize={3} color="blue.500" />
                                <Text fontSize="sm">{c.email}</Text>
                              </HStack>
                            ) : (
                              <Text color="gray.400">—</Text>
                            )}
                          </Td>
                          <Td>
                            {c?.contact_number ? (
                              <HStack spacing={1}>
                                <PhoneIcon boxSize={3} color="green.500" />
                                <Text fontSize="sm">{c.contact_number}</Text>
                              </HStack>
                            ) : (
                              <Text color="gray.400">—</Text>
                            )}
                          </Td>
                          <Td>
                            <Tooltip label={c?.address || "No address"} placement="top">
                              <Text
                                maxW="200px"
                                isTruncated
                                fontSize="sm"
                                color={c?.address ? "gray.700" : "gray.400"}
                              >
                                {c?.address || "—"}
                              </Text>
                            </Tooltip>
                          </Td>
                          <Td>
                            <Badge
                              colorScheme="green"
                              variant="subtle"
                              px={2}
                              py={1}
                              borderRadius="full"
                            >
                              Active
                            </Badge>
                          </Td>
                          <Td>
                            <HStack justify="center" spacing={2}>
                              <Tooltip label="Edit company">
                                <IconButton
                                  icon={<EditIcon />}
                                  size="sm"
                                  variant="ghost"
                                  colorScheme="blue"
                                  onClick={() => handleEdit(c)}
                                  borderRadius="full"
                                  isDisabled={!c}
                                />
                              </Tooltip>
                              <Tooltip label="Delete company">
                                <IconButton
                                  icon={<DeleteIcon />}
                                  size="sm"
                                  variant="ghost"
                                  colorScheme="red"
                                  onClick={() => handleDelete(c?.insurance_id, c?.company_name)}
                                  borderRadius="full"
                                  isDisabled={!c}
                                />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      ))
                    )}
                  </Tbody>
                </Table>
              </Box>
            </Card>
          )}

          {/* Data Display - Grid View */}
          {viewMode === "grid" && (
            <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
              {(paginatedData || []).length === 0 ? (
                <Card
                  gridColumn="1/-1"
                  textAlign="center"
                  py={12}
                  borderRadius="xl"
                >
                  <CardBody>
                    <VStack spacing={3}>
                      <InfoIcon boxSize={8} color="gray.400" />
                      <Text color="gray.500" fontSize="lg">
                        No insurance companies found
                      </Text>
                      <Button
                        size="sm"
                        colorScheme="blue"
                        onClick={handleCreateNew}
                        leftIcon={<AddIcon />}
                      >
                        Add your first company
                      </Button>
                    </VStack>
                  </CardBody>
                </Card>
              ) : (
                (paginatedData || []).map((c) => (
                  <ScaleFade key={c?.insurance_id || Math.random()} initialScale={0.9} in={true}>
                    <Card
                      borderRadius="xl"
                      boxShadow="sm"
                      border="1px solid"
                      borderColor="gray.200"
                      _hover={{ transform: "translateY(-4px)", boxShadow: "md", borderColor: "blue.200" }}
                      transition="all 0.3s"
                    >
                      <CardBody p={5}>
                        <VStack spacing={3} align="stretch">
                          <Flex justify="space-between" align="start">
                            <Badge
                              colorScheme="green"
                              variant="subtle"
                              px={2}
                              py={1}
                              borderRadius="full"
                            >
                              Active
                            </Badge>
                            <HStack spacing={1}>
                              <IconButton
                                icon={<EditIcon />}
                                size="xs"
                                variant="ghost"
                                colorScheme="blue"
                                onClick={() => handleEdit(c)}
                                borderRadius="full"
                                isDisabled={!c}
                              />
                              <IconButton
                                icon={<DeleteIcon />}
                                size="xs"
                                variant="ghost"
                                colorScheme="red"
                                onClick={() => handleDelete(c?.insurance_id, c?.company_name)}
                                borderRadius="full"
                                isDisabled={!c}
                              />
                            </HStack>
                          </Flex>

                          <Heading size="md" noOfLines={1} color="gray.800">
                            {c?.company_name || "—"}
                          </Heading>

                          <Divider />

                          {c?.email && (
                            <HStack>
                              <EmailIcon color="blue.500" boxSize={4} />
                              <Text fontSize="sm" color="gray.600" noOfLines={1}>
                                {c.email}
                              </Text>
                            </HStack>
                          )}

                          {c?.contact_number && (
                            <HStack>
                              <PhoneIcon color="green.500" boxSize={4} />
                              <Text fontSize="sm" color="gray.600">
                                {c.contact_number}
                              </Text>
                            </HStack>
                          )}

                          {c?.address && (
                            <Text fontSize="sm" color="gray.500" noOfLines={2}>
                              📍 {c.address}
                            </Text>
                          )}

                          {!c?.email && !c?.contact_number && !c?.address && (
                            <Text fontSize="sm" color="gray.400" fontStyle="italic">
                              No additional information
                            </Text>
                          )}
                        </VStack>
                      </CardBody>
                    </Card>
                  </ScaleFade>
                ))
              )}
            </SimpleGrid>
          )}

          {/* Pagination */}
          {(filteredCompanies || []).length > 0 && (
            <Flex
              direction={{ base: "column", sm: "row" }}
              justify="space-between"
              align="center"
              gap={4}
              bg="white"
              p={4}
              borderRadius="lg"
              boxShadow="sm"
              border="1px solid"
              borderColor="gray.200"
            >
              <Text fontSize="sm" color="gray.600">
                Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                {Math.min(currentPage * itemsPerPage, (filteredCompanies || []).length)} of{" "}
                {(filteredCompanies || []).length} results
              </Text>
              <HStack spacing={2}>
                <IconButton
                  icon={<ChevronLeftIcon />}
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  isDisabled={currentPage === 1}
                  aria-label="Previous page"
                  borderRadius="lg"
                  variant="outline"
                />
                {totalPages > 0 && [...Array(totalPages)].map((_, i) => {
                  const page = i + 1;
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <Button
                        key={page}
                        size="sm"
                        colorScheme={currentPage === page ? "blue" : "gray"}
                        variant={currentPage === page ? "solid" : "ghost"}
                        onClick={() => setCurrentPage(page)}
                        borderRadius="lg"
                      >
                        {page}
                      </Button>
                    );
                  } else if (
                    page === currentPage - 2 ||
                    page === currentPage + 2
                  ) {
                    return <Text key={page}>...</Text>;
                  }
                  return null;
                })}
                <IconButton
                  icon={<ChevronRightIcon />}
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  isDisabled={currentPage === totalPages}
                  aria-label="Next page"
                  borderRadius="lg"
                  variant="outline"
                />
              </HStack>
            </Flex>
          )}
        </VStack>

        {/* Modal */}
        <Modal
          isOpen={isOpen}
          onClose={onClose}
          isCentered
          size={modalSize}
          motionPreset="slideInBottom"
        >
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="xl">
            <ModalHeader bg="blue.50" borderTopRadius="xl">
              <HStack>
                {editingCompany ? (
                  <>
                    <EditIcon color="blue.500" />
                    <Text>Edit Company</Text>
                  </>
                ) : (
                  <>
                    <AddIcon color="blue.500" />
                    <Text>Add New Company</Text>
                  </>
                )}
              </HStack>
            </ModalHeader>
            <ModalBody py={6}>
              <VStack spacing={4}>
                <FormControl isRequired isInvalid={errors.company_name}>
                  <FormLabel>Company Name</FormLabel>
                  <Input
                    value={formData.company_name}
                    onChange={(e) => handleChange("company_name", e.target.value)}
                    placeholder="Enter company name"
                    focusBorderColor="blue.400"
                    borderRadius="lg"
                  />
                  {errors.company_name && (
                    <Text fontSize="xs" color="red.500" mt={1}>
                      {errors.company_name}
                    </Text>
                  )}
                </FormControl>

                <FormControl isInvalid={errors.email}>
                  <FormLabel>Email</FormLabel>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="Enter email address"
                    focusBorderColor="blue.400"
                    borderRadius="lg"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Contact Number</FormLabel>
                  <Input
                    value={formData.contact_number}
                    onChange={(e) => handleChange("contact_number", e.target.value)}
                    placeholder="Enter contact number"
                    focusBorderColor="blue.400"
                    borderRadius="lg"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Address</FormLabel>
                  <Textarea
                    value={formData.address}
                    onChange={(e) => handleChange("address", e.target.value)}
                    placeholder="Enter address"
                    rows={3}
                    focusBorderColor="blue.400"
                    borderRadius="lg"
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter bg="gray.50" borderBottomRadius="xl">
              <Button
                variant="ghost"
                onClick={onClose}
                mr={3}
                borderRadius="lg"
              >
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                onClick={handleSubmit}
                isLoading={formLoading}
                loadingText={editingCompany ? "Updating..." : "Creating..."}
                leftIcon={editingCompany ? <EditIcon /> : <AddIcon />}
                borderRadius="lg"
              >
                {editingCompany ? "Update" : "Create"}
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default InsuranceCompanyMaster;