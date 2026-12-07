import React, { useEffect, useState } from "react";
import {
  Box,
  VStack,
  HStack,
  Flex,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  FormControl,
  FormLabel,
  Input,
  IconButton,
  useDisclosure,
  useToast,
  Container,
  Badge,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Card,
  CardBody,
  Text,
  SimpleGrid,
  Tooltip,
  Tag,
  TagLabel,
  TagCloseButton,
  ScaleFade,
  Progress,
  Divider,
  Skeleton,
  Alert,
  AlertIcon,
  useBreakpointValue,
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  SearchIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  RepeatIcon,
  ViewIcon,
  InfoIcon,
  StarIcon,
  SettingsIcon,
  CheckCircleIcon,
  WarningIcon,
} from "@chakra-ui/icons";
import ReactSelect from "react-select";
import { InsurancePlanAPI, InsuranceMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const InsurancePlanMaster = () => {
  const { user } = useAuth();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  // Data states
  const [plans, setPlans] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [viewMode, setViewMode] = useState("table");

  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [companyFilter, setCompanyFilter] = useState(null);
  const [sortBy, setSortBy] = useState("plan");
  const [sortOrder, setSortOrder] = useState("asc");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [paginatedData, setPaginatedData] = useState([]);

  // Form data
  const [formData, setFormData] = useState({
    insurance_id: "",
    plan_name: "",
    created_by: user?.id,
    updated_by: user?.id,
  });

  // Form errors
  const [errors, setErrors] = useState({});

  // Responsive values
  const modalSize = useBreakpointValue({ base: "full", md: "lg" });

  // Company options for react-select
  const [companyOptions, setCompanyOptions] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);

  /* ---------------- LOAD DATA ---------------- */
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [plansRes, companyRes] = await Promise.all([
        InsurancePlanAPI.getAllPlans(),
        InsuranceMasterAPI.getAllInsurances(),
      ]);
      
      const plansData = plansRes?.data?.data || [];
      const companiesData = companyRes?.data?.data || [];
      
      // Ensure arrays
      const safePlansData = Array.isArray(plansData) ? plansData : [];
      const safeCompaniesData = Array.isArray(companiesData) ? companiesData : [];
      
      // Enrich plans with company names
      const enrichedPlans = safePlansData.map(plan => ({
        ...plan,
        company_name: safeCompaniesData.find(c => c?.insurance_id === plan?.insurance_id)?.company_name || "Unknown"
      }));
      
      setPlans(enrichedPlans);
      setCompanies(safeCompaniesData);
      
      // Set company options for react-select
      const options = safeCompaniesData.map(c => ({
        value: c?.insurance_id,
        label: c?.company_name || "Unknown"
      }));
      setCompanyOptions(options);
      
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load data");
      setPlans([]);
      setCompanies([]);
      toast({
        title: "Error",
        description: "Failed to load insurance plans",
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
    loadData();
  }, []);

  /* ---------------- FILTERING & SORTING ---------------- */
  // This effect handles filtering and sorting
  useEffect(() => {
    // Safe check for plans array
    if (!plans || !Array.isArray(plans)) {
      setTotalPages(0);
      setCurrentPage(1);
      return;
    }

    let filtered = [...plans];

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter((p) =>
        p?.plan_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p?.company_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply company filter
    if (companyFilter) {
      filtered = filtered.filter((p) => p?.insurance_id === companyFilter?.value);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case "plan":
          comparison = (a?.plan_name || "").localeCompare(b?.plan_name || "");
          break;
        case "company":
          comparison = (a?.company_name || "").localeCompare(b?.company_name || "");
          break;
        case "created":
          comparison = new Date(a?.created_at || 0) - new Date(b?.created_at || 0);
          break;
        default:
          comparison = 0;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    setCurrentPage(1);
  }, [plans, searchTerm, companyFilter, sortBy, sortOrder, itemsPerPage]);

  // This effect handles pagination
  useEffect(() => {
    // Safe check for plans array
    if (!plans || !Array.isArray(plans)) {
      setPaginatedData([]);
      return;
    }

    let filtered = [...plans];

    if (searchTerm) {
      filtered = filtered.filter((p) =>
        p?.plan_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p?.company_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (companyFilter) {
      filtered = filtered.filter((p) => p?.insurance_id === companyFilter?.value);
    }

    filtered.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case "plan":
          comparison = (a?.plan_name || "").localeCompare(b?.plan_name || "");
          break;
        case "company":
          comparison = (a?.company_name || "").localeCompare(b?.company_name || "");
          break;
        case "created":
          comparison = new Date(a?.created_at || 0) - new Date(b?.created_at || 0);
          break;
        default:
          comparison = 0;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    setPaginatedData(filtered.slice(startIndex, endIndex));
  }, [plans, searchTerm, companyFilter, sortBy, sortOrder, currentPage, itemsPerPage]);

  /* ---------------- FORM HANDLERS ---------------- */
  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleCompanyChange = (selected) => {
    setSelectedCompany(selected);
    setFormData((prev) => ({ ...prev, insurance_id: selected ? selected.value : "" }));
    if (errors.insurance_id) setErrors((prev) => ({ ...prev, insurance_id: "" }));
  };

  const handleCreateNew = () => {
    setEditingPlan(null);
    setFormData({
      insurance_id: "",
      plan_name: "",
      created_by: user?.id,
      updated_by: user?.id,
    });
    setSelectedCompany(null);
    setErrors({});
    onOpen();
  };

  const handleEdit = (plan) => {
    if (!plan) return;
    setEditingPlan(plan);
    setFormData({
      insurance_id: plan?.insurance_id || "",
      plan_name: plan?.plan_name || "",
      created_by: plan?.created_by,
      updated_by: user?.id,
    });
    
    // Set selected company for react-select
    const company = companyOptions.find(c => c.value === plan?.insurance_id);
    setSelectedCompany(company || null);
    
    setErrors({});
    onOpen();
  };

  const validate = () => {
    const e = {};
    if (!formData.insurance_id) {
      e.insurance_id = "Insurance company is required";
    }
    if (!formData.plan_name?.trim()) {
      e.plan_name = "Plan name is required";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  /* ---------------- SUBMIT ---------------- */
  const handleSubmit = async () => {
    if (formLoading || !validate()) return;
    setFormLoading(true);

    try {
      if (editingPlan) {
        await InsurancePlanAPI.updatePlan(editingPlan.plan_id, formData);
        toast({
          title: "Success",
          description: "Insurance plan updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
          variant: "subtle",
        });
      } else {
        await InsurancePlanAPI.createPlan(formData);
        toast({
          title: "Success",
          description: "Insurance plan created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
          variant: "subtle",
        });
      }

      onClose();
      loadData();
    } catch (err) {
      if (err.response?.status === 409) {
        setErrors({ plan_name: err.response.data.message });
        return;
      }

      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to save insurance plan",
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
  const handleDelete = async (id, planName) => {
    if (!id) return;

    const result = await new Promise((resolve) => {
      toast({
        title: "Confirm Deletion",
        description: `Are you sure you want to delete ${planName || "this plan"}?`,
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
                  <WarningIcon color="red.500" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontWeight="bold" fontSize="lg" color="gray.800">
                    Delete Insurance Plan
                  </Text>
                  <Text fontSize="sm" color="gray.500">
                    This action cannot be undone
                  </Text>
                </VStack>
              </HStack>
              
              <Box bg="gray.50" p={3} borderRadius="lg">
                <Text color="gray.700" fontSize="sm">
                  Are you sure you want to delete <strong>"{planName || "this plan"}"</strong>?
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
                  Delete Plan
                </Button>
              </HStack>
            </VStack>
          </Box>
        ),
      });
    });

    if (!result) return;

    try {
      await InsurancePlanAPI.deletePlan(id);
      toast({
        title: "Deleted",
        description: `"${planName || "Plan"}" has been deleted successfully`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "top-right",
        variant: "subtle",
      });
      loadData();
    } catch (err) {
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to delete insurance plan",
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
    loadData();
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
    const safePlans = plans || [];
    
    if (safePlans.length === 0) {
      toast({
        title: "No Data",
        description: "No plans to export",
        status: "info",
        duration: 2000,
        isClosable: true,
        position: "top-right",
        variant: "subtle",
      });
      return;
    }

    const csvContent = [
      ["Insurance Company", "Plan Name", "Status"],
      ...safePlans.map(p => [
        p?.company_name || "",
        p?.plan_name || "",
        "Active"
      ])
    ].map(row => row.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `insurance_plans_${new Date().toISOString().split("T")[0]}.csv`;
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
    setCompanyFilter(null);
    setSortBy("plan");
    setSortOrder("asc");
    setCurrentPage(1);
  };

  // Calculate stats with safe checks
  const safePlans = plans || [];
  const totalPlans = safePlans.length;
  const uniqueCompanies = new Set(safePlans.map(p => p?.company_name).filter(Boolean)).size;

  // Custom styles for react-select
  const selectStyles = {
    control: (provided, state) => ({
      ...provided,
      borderColor: errors.insurance_id ? '#E53E3E' : '#E2E8F0',
      borderRadius: '0.5rem',
      minHeight: '40px',
      boxShadow: state.isFocused ? '0 0 0 1px #3182CE' : 'none',
      '&:hover': {
        borderColor: '#CBD5E0'
      }
    }),
    menu: (provided) => ({
      ...provided,
      borderRadius: '0.5rem',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      zIndex: 9999
    }),
    option: (provided, state) => ({
      ...provided,
      backgroundColor: state.isSelected ? '#3182CE' : state.isFocused ? '#EBF8FF' : 'white',
      color: state.isSelected ? 'white' : '#1A202C',
      cursor: 'pointer',
      '&:active': {
        backgroundColor: '#3182CE'
      }
    }),
    placeholder: (provided) => ({
      ...provided,
      color: '#A0AEC0'
    }),
    singleValue: (provided) => ({
      ...provided,
      color: '#1A202C'
    })
  };

  /* ---------------- LOADING & ERROR STATES ---------------- */
  if (loading && safePlans.length === 0) {
    return (
      <Container maxW="container.xl" py={6}>
        <VStack spacing={6}>
          <Skeleton height="80px" w="full" />
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} w="full">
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
            onClick={loadData}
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
                Insurance Plans
              </Heading>
              <Text color="gray.600" fontSize="md">
                Manage all insurance plans across companies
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
                Add Plan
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
          <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
            {/* Total Plans Card */}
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
                      Total Plans
                    </Text>
                    <Heading size="xl" color="blue.600">
                      {totalPlans}
                    </Heading>
                    <Text fontSize="xs" color="gray.500" mt={1}>
                      Active insurance plans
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

            {/* Companies Card */}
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
                      Companies
                    </Text>
                    <Heading size="xl" color="green.600">
                      {uniqueCompanies}
                    </Heading>
                    <Text fontSize="xs" color="gray.500" mt={1}>
                      With active plans
                    </Text>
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

            {/* Avg Plans per Company Card */}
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
                      Avg Plans/Company
                    </Text>
                    <Heading size="xl" color="purple.600">
                      {uniqueCompanies > 0 ? (totalPlans / uniqueCompanies).toFixed(1) : 0}
                    </Heading>
                    <Progress
                      value={75}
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
                    <StarIcon boxSize={6} />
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
                      placeholder="Search by plan or company..."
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

                  {/* Company Filter - React Select */}
                  <Box>
                    <ReactSelect
                      options={companyOptions}
                      value={companyFilter}
                      onChange={setCompanyFilter}
                      placeholder="Filter by company..."
                      isClearable
                      styles={selectStyles}
                      theme={(theme) => ({
                        ...theme,
                        borderRadius: 8,
                        colors: {
                          ...theme.colors,
                          primary: '#3182CE',
                          primary25: '#EBF8FF',
                          primary50: '#BEE3F8',
                        },
                      })}
                    />
                  </Box>

                  {/* Sort By */}
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '0.5rem',
                      border: '1px solid #E2E8F0',
                      backgroundColor: 'white',
                      fontSize: '14px',
                      cursor: 'pointer',
                      outline: 'none',
                      width: '100%'
                    }}
                  >
                    <option value="plan">Sort by Plan Name</option>
                    <option value="company">Sort by Company</option>
                    <option value="created">Sort by Created Date</option>
                  </select>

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
                {(searchTerm || companyFilter) && (
                  <ScaleFade initialScale={0.9} in={true}>
                    <HStack spacing={2} wrap="wrap">
                      <Text fontSize="sm" color="gray.600">
                        Active filters:
                      </Text>
                      {searchTerm && (
                        <Tag 
                          size="md" 
                          borderRadius="full" 
                          variant="subtle" 
                          colorScheme="blue"
                        >
                          <TagLabel>Search: {searchTerm}</TagLabel>
                          <TagCloseButton onClick={() => setSearchTerm("")} />
                        </Tag>
                      )}
                      {companyFilter && (
                        <Tag 
                          size="md" 
                          borderRadius="full" 
                          variant="subtle" 
                          colorScheme="green"
                        >
                          <TagLabel>
                            Company: {companyFilter.label}
                          </TagLabel>
                          <TagCloseButton onClick={() => setCompanyFilter(null)} />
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
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                style={{
                  padding: '4px 8px',
                  borderRadius: '0.5rem',
                  border: '1px solid #E2E8F0',
                  backgroundColor: 'white',
                  fontSize: '14px',
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </HStack>
          </Flex>

          {/* Data Display - Table View */}
          {viewMode === "table" && (
            <Card borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.200" overflow="hidden">
              <Box overflowX="auto" maxH="600px" overflowY="auto">
                <Table variant="simple" size={{ base: "sm", md: "md" }}>
                  <Thead bg="gray.50" position="sticky" top={0} zIndex={1}>
                    <Tr>
                      <Th>Insurance Company</Th>
                      <Th>Plan Name</Th>
                      <Th>Status</Th>
                      <Th textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(paginatedData || []).length === 0 ? (
                      <Tr>
                        <Td colSpan={4} textAlign="center" py={12}>
                          <VStack spacing={3}>
                            <InfoIcon boxSize={8} color="gray.400" />
                            <Text color="gray.500" fontSize="lg">
                              No insurance plans found
                            </Text>
                            <Button
                              size="sm"
                              colorScheme="blue"
                              onClick={handleCreateNew}
                              leftIcon={<AddIcon />}
                            >
                              Add your first plan
                            </Button>
                          </VStack>
                        </Td>
                      </Tr>
                    ) : (
                      (paginatedData || []).map((p) => (
                        <Tr
                          key={p?.plan_id || Math.random()}
                          _hover={{ bg: "gray.50", cursor: "pointer" }}
                          transition="background 0.2s"
                        >
                          <Td fontWeight="medium">{p?.company_name || "—"}</Td>
                          <Td>{p?.plan_name || "—"}</Td>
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
                              <Tooltip label="Edit plan">
                                <IconButton
                                  icon={<EditIcon />}
                                  size="sm"
                                  variant="ghost"
                                  colorScheme="blue"
                                  onClick={() => handleEdit(p)}
                                  borderRadius="full"
                                  isDisabled={!p}
                                />
                              </Tooltip>
                              <Tooltip label="Delete plan">
                                <IconButton
                                  icon={<DeleteIcon />}
                                  size="sm"
                                  variant="ghost"
                                  colorScheme="red"
                                  onClick={() => handleDelete(p?.plan_id, p?.plan_name)}
                                  borderRadius="full"
                                  isDisabled={!p}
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
                        No insurance plans found
                      </Text>
                      <Button
                        size="sm"
                        colorScheme="blue"
                        onClick={handleCreateNew}
                        leftIcon={<AddIcon />}
                      >
                        Add your first plan
                      </Button>
                    </VStack>
                  </CardBody>
                </Card>
              ) : (
                (paginatedData || []).map((p) => (
                  <ScaleFade key={p?.plan_id || Math.random()} initialScale={0.9} in={true}>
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
                              colorScheme="blue"
                              variant="subtle"
                              px={2}
                              py={1}
                              borderRadius="full"
                            >
                              {p?.company_name || "—"}
                            </Badge>
                            <HStack spacing={1}>
                              <IconButton
                                icon={<EditIcon />}
                                size="xs"
                                variant="ghost"
                                colorScheme="blue"
                                onClick={() => handleEdit(p)}
                                borderRadius="full"
                                isDisabled={!p}
                              />
                              <IconButton
                                icon={<DeleteIcon />}
                                size="xs"
                                variant="ghost"
                                colorScheme="red"
                                onClick={() => handleDelete(p?.plan_id, p?.plan_name)}
                                borderRadius="full"
                                isDisabled={!p}
                              />
                            </HStack>
                          </Flex>

                          <Heading size="md" noOfLines={1} color="gray.800">
                            {p?.plan_name || "—"}
                          </Heading>

                          <Divider />

                          <HStack justify="space-between">
                            <Text fontSize="sm" color="gray.500">Status:</Text>
                            <Badge colorScheme="green" variant="subtle">
                              Active
                            </Badge>
                          </HStack>
                        </VStack>
                      </CardBody>
                    </Card>
                  </ScaleFade>
                ))
              )}
            </SimpleGrid>
          )}

          {/* Pagination */}
          {(plans || []).length > 0 && (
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
                {Math.min(currentPage * itemsPerPage, (plans || []).length)} of{" "}
                {(plans || []).length} results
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
                {editingPlan ? (
                  <>
                    <EditIcon color="blue.500" />
                    <Text>Edit Plan</Text>
                  </>
                ) : (
                  <>
                    <AddIcon color="blue.500" />
                    <Text>Add New Plan</Text>
                  </>
                )}
              </HStack>
            </ModalHeader>
            <ModalBody py={6}>
              <VStack spacing={4}>
                <FormControl isRequired isInvalid={errors.insurance_id}>
                  <FormLabel>Insurance Company</FormLabel>
                  <ReactSelect
                    options={companyOptions}
                    value={selectedCompany}
                    onChange={handleCompanyChange}
                    placeholder="Select or search company..."
                    isClearable
                    styles={selectStyles}
                    theme={(theme) => ({
                      ...theme,
                      borderRadius: 8,
                      colors: {
                        ...theme.colors,
                        primary: '#3182CE',
                        primary25: '#EBF8FF',
                        primary50: '#BEE3F8',
                      },
                    })}
                  />
                  {errors.insurance_id && (
                    <Text fontSize="xs" color="red.500" mt={1}>
                      {errors.insurance_id}
                    </Text>
                  )}
                </FormControl>

                <FormControl isRequired isInvalid={errors.plan_name}>
                  <FormLabel>Plan Name</FormLabel>
                  <Input
                    value={formData.plan_name}
                    onChange={(e) => handleChange("plan_name", e.target.value)}
                    placeholder="Enter plan name"
                    focusBorderColor="blue.400"
                    borderRadius="lg"
                  />
                  {errors.plan_name && (
                    <Text fontSize="xs" color="red.500" mt={1}>
                      {errors.plan_name}
                    </Text>
                  )}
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
                loadingText={editingPlan ? "Updating..." : "Creating..."}
                leftIcon={editingPlan ? <EditIcon /> : <AddIcon />}
                borderRadius="lg"
              >
                {editingPlan ? "Update" : "Create"}
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default InsurancePlanMaster;