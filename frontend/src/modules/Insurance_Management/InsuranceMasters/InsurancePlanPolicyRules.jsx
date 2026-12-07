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
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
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
    WarningIcon
} from "@chakra-ui/icons";
import { InsurancePolicyRuleAPI, InsurancePlanAPI, InsuranceMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import ReactSelect from "react-select";

const InsurancePlanPolicyRules = () => {
    const { user } = useAuth();
    const toast = useToast();
    const { isOpen, onOpen, onClose } = useDisclosure();

    // Data states
    const [rules, setRules] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [formLoading, setFormLoading] = useState(false);
    const [editingRule, setEditingRule] = useState(null);
    const [viewMode, setViewMode] = useState("table");

    // Filter states
    const [searchTerm, setSearchTerm] = useState("");
    const [companyFilter, setCompanyFilter] = useState(null);
    const [planFilter, setPlanFilter] = useState(null);
    const [sortBy, setSortBy] = useState("company");
    const [sortOrder, setSortOrder] = useState("asc");

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [totalPages, setTotalPages] = useState(1);
    const [paginatedData, setPaginatedData] = useState([]);

    // Form data
    const [formData, setFormData] = useState({
        insurance_id: "",
        plan_id: "",
        co_pay_percent: "",
        room_rent_limit: "",
        icu_limit: "",
        created_by: user?.id,
        updated_by: user?.id,
    });

    // Form errors
    const [errors, setErrors] = useState({});

    // React Select options
    const [companyOptions, setCompanyOptions] = useState([]);
    const [planOptions, setPlanOptions] = useState([]);
    const [selectedCompany, setSelectedCompany] = useState(null);
    const [selectedPlan, setSelectedPlan] = useState(null);

    // Responsive values
    const modalSize = useBreakpointValue({ base: "full", md: "lg" });

    /* ---------------- LOAD DATA ---------------- */
    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [ruleRes, companyRes] = await Promise.all([
                InsurancePolicyRuleAPI.getAllRules(),
                InsuranceMasterAPI.getAllInsurances(),
            ]);

            const rulesData = ruleRes?.data?.data || [];
            const companiesData = companyRes?.data?.data || [];

            // Ensure arrays
            const safeRulesData = Array.isArray(rulesData) ? rulesData : [];
            const safeCompaniesData = Array.isArray(companiesData) ? companiesData : [];

            // Enrich rules with company and plan names
            const enrichedRules = safeRulesData.map(rule => ({
                ...rule,
                company_name: rule?.company_name || "Unknown",
                plan_name: rule?.plan_name || "Unknown",
            }));

            setRules(enrichedRules);
            setCompanies(safeCompaniesData);

            // Set company options for react-select
            const options = safeCompaniesData.map(c => ({
                value: c?.insurance_id,
                label: c?.company_name || "Unknown"
            }));
            setCompanyOptions(options);

        } catch (err) {
            setError(err?.response?.data?.message || "Failed to load data");
            setRules([]);
            setCompanies([]);
            toast({
                title: "Error",
                description: "Failed to load policy rules",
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

    /* ---------------- LOAD PLANS ---------------- */
    const loadPlans = async (insurance_id) => {
        if (!insurance_id) return [];
        
        try {
            const res = await InsurancePlanAPI.getPlansByInsuranceId(insurance_id);
            const plansData = res?.data?.data || [];
            const safePlansData = Array.isArray(plansData) ? plansData : [];
            setPlans(safePlansData);

            // Set plan options for react-select
            const options = safePlansData.map(p => ({
                value: p?.plan_id,
                label: p?.plan_name || "Unknown"
            }));
            setPlanOptions(options);
            
            return options;
        } catch (err) {
            toast({
                title: "Error",
                description: "Failed to load plans",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
                variant: "solid",
            });
            return [];
        }
    };

    /* ---------------- FILTERING & SORTING ---------------- */
    useEffect(() => {
        // Safe check for rules array
        if (!rules || !Array.isArray(rules)) {
            setTotalPages(0);
            setCurrentPage(1);
            return;
        }

        let filtered = [...rules];

        // Apply search filter
        if (searchTerm) {
            filtered = filtered.filter((r) =>
                r?.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                r?.plan_name?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        // Apply company filter
        if (companyFilter) {
            filtered = filtered.filter((r) => r?.insurance_id === companyFilter?.value);
        }

        // Apply plan filter
        if (planFilter) {
            filtered = filtered.filter((r) => r?.plan_id === planFilter?.value);
        }

        // Apply sorting
        filtered.sort((a, b) => {
            let comparison = 0;
            switch (sortBy) {
                case "company":
                    comparison = (a?.company_name || "").localeCompare(b?.company_name || "");
                    break;
                case "plan":
                    comparison = (a?.plan_name || "").localeCompare(b?.plan_name || "");
                    break;
                case "copay":
                    comparison = (a?.co_pay_percent || 0) - (b?.co_pay_percent || 0);
                    break;
                default:
                    comparison = 0;
            }
            return sortOrder === "asc" ? comparison : -comparison;
        });

        setTotalPages(Math.ceil(filtered.length / itemsPerPage));
        setCurrentPage(1);
    }, [rules, searchTerm, companyFilter, planFilter, sortBy, sortOrder, itemsPerPage]);

    // Pagination effect
    useEffect(() => {
        // Safe check for rules array
        if (!rules || !Array.isArray(rules)) {
            setPaginatedData([]);
            return;
        }

        let filtered = [...rules];

        if (searchTerm) {
            filtered = filtered.filter((r) =>
                r?.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                r?.plan_name?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        if (companyFilter) {
            filtered = filtered.filter((r) => r?.insurance_id === companyFilter?.value);
        }

        if (planFilter) {
            filtered = filtered.filter((r) => r?.plan_id === planFilter?.value);
        }

        filtered.sort((a, b) => {
            let comparison = 0;
            switch (sortBy) {
                case "company":
                    comparison = (a?.company_name || "").localeCompare(b?.company_name || "");
                    break;
                case "plan":
                    comparison = (a?.plan_name || "").localeCompare(b?.plan_name || "");
                    break;
                case "copay":
                    comparison = (a?.co_pay_percent || 0) - (b?.co_pay_percent || 0);
                    break;
                default:
                    comparison = 0;
            }
            return sortOrder === "asc" ? comparison : -comparison;
        });

        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        setPaginatedData(filtered.slice(startIndex, endIndex));
    }, [rules, searchTerm, companyFilter, planFilter, sortBy, sortOrder, currentPage, itemsPerPage]);

    /* ---------------- FORM HANDLERS ---------------- */
    const handleChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
    };

    const handleCompanyChange = (selected) => {
        setSelectedCompany(selected);
        setFormData((prev) => ({ ...prev, insurance_id: selected ? selected.value : "", plan_id: "" }));
        setSelectedPlan(null);
        setPlanOptions([]);
        if (selected) {
            loadPlans(selected.value);
        }
        if (errors.insurance_id) setErrors((prev) => ({ ...prev, insurance_id: "" }));
    };

    const handlePlanChange = (selected) => {
        setSelectedPlan(selected);
        setFormData((prev) => ({ ...prev, plan_id: selected ? selected.value : "" }));
        if (errors.plan_id) setErrors((prev) => ({ ...prev, plan_id: "" }));
    };

    const handleCreateNew = () => {
        setEditingRule(null);
        setFormData({
            insurance_id: "",
            plan_id: "",
            co_pay_percent: "",
            room_rent_limit: "",
            icu_limit: "",
            created_by: user?.id,
            updated_by: user?.id,
        });
        setSelectedCompany(null);
        setSelectedPlan(null);
        setPlanOptions([]);
        setErrors({});
        onOpen();
    };

    const handleEdit = async (rule) => {
        if (!rule) return;
        
        setEditingRule(rule);
        
        // Set form data first
        setFormData({
            insurance_id: rule?.insurance_id || "",
            plan_id: rule?.plan_id || "",
            co_pay_percent: rule?.co_pay_percent || "",
            room_rent_limit: rule?.room_rent_limit || "",
            icu_limit: rule?.icu_limit || "",
            created_by: rule?.created_by,
            updated_by: user?.id,
        });

        // Set selected company
        const company = companyOptions.find(c => c.value === rule?.insurance_id);
        setSelectedCompany(company || null);

        // Load plans and then set selected plan
        if (rule?.insurance_id) {
            const options = await loadPlans(rule.insurance_id);
            // Small delay to ensure state is updated
            setTimeout(() => {
                const plan = options.find(p => p.value === rule?.plan_id);
                setSelectedPlan(plan || null);
            }, 100);
        }

        setErrors({});
        onOpen();
    };

    const validate = () => {
        const e = {};
        if (!formData.insurance_id) {
            e.insurance_id = "Insurance company is required";
        }
        if (!formData.plan_id) {
            e.plan_id = "Plan is required";
        }
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    /* ---------------- SUBMIT ---------------- */
    const handleSubmit = async () => {
        if (formLoading || !validate()) return;
        setFormLoading(true);

        try {
            if (editingRule) {
                await InsurancePolicyRuleAPI.updateRule(editingRule.rule_id, formData);
                toast({
                    title: "Success",
                    description: "Policy rule updated successfully",
                    status: "success",
                    duration: 3000,
                    isClosable: true,
                    position: "top-right",
                    variant: "subtle",
                });
            } else {
                await InsurancePolicyRuleAPI.createRule(formData);
                toast({
                    title: "Success",
                    description: "Policy rule created successfully",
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
            toast({
                title: "Error",
                description: err?.response?.data?.message || "Failed to save policy rule",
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
    const handleDelete = async (id, ruleName) => {
        if (!id) return;
        
        const result = await new Promise((resolve) => {
            toast({
                title: "Confirm Deletion",
                description: `Are you sure you want to delete this policy rule?`,
                status: "warning",
                duration: null,
                isClosable: true,
                position: "top",
                render: ({ onClose }) => (
                    <Box
                        bg="white"
                        p={4}
                        borderRadius="xl"
                        boxShadow="xl"
                        border="1px solid"
                        borderColor="red.200"
                    >
                        <VStack spacing={3} align="stretch">
                            <HStack>
                                <Box
                                    bg="red.50"
                                    p={2}
                                    borderRadius="full"
                                >
                                    <WarningIcon color="red.500" boxSize={5} />
                                </Box>
                                <VStack align="start" spacing={0}>
                                    <Text fontWeight="bold" color="gray.800">
                                        Delete Policy Rule
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                        This action cannot be undone
                                    </Text>
                                </VStack>
                            </HStack>
                            
                            <Text color="gray.700">
                                Are you sure you want to delete this policy rule?
                            </Text>
                            
                            <Divider />
                            
                            <HStack spacing={2} justify="flex-end">
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                        resolve(false);
                                        onClose();
                                    }}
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
            await InsurancePolicyRuleAPI.deleteRule(id);
            toast({
                title: "Deleted",
                description: "Policy rule has been deleted successfully",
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
                description: err?.response?.data?.message || "Failed to delete policy rule",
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
        const safeRules = rules || [];
        
        if (safeRules.length === 0) {
            toast({
                title: "No Data",
                description: "No rules to export",
                status: "info",
                duration: 2000,
                isClosable: true,
                position: "top-right",
                variant: "subtle",
            });
            return;
        }

        const csvContent = [
            ["Insurance Company", "Plan", "Co-Pay %", "Room Rent Limit", "ICU Limit", "Status"],
            ...safeRules.map(r => [
                r?.company_name || "",
                r?.plan_name || "",
                r?.co_pay_percent || "—",
                r?.room_rent_limit || "No Limit",
                r?.icu_limit || "No Limit",
                "Active"
            ])
        ].map(row => row.join(",")).join("\n");

        const blob = new Blob([csvContent], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `policy_rules_${new Date().toISOString().split("T")[0]}.csv`;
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
        setPlanFilter(null);
        setSortBy("company");
        setSortOrder("asc");
        setCurrentPage(1);
    };

    // Calculate stats with safe checks
    const safeRules = rules || [];
    const totalRules = safeRules.length;
    const rulesWithCopay = safeRules.filter(r => r?.co_pay_percent).length;
    const rulesWithLimits = safeRules.filter(r => r?.room_rent_limit || r?.icu_limit).length;

    // Custom styles for react-select
    const selectStyles = {
        control: (provided, state) => ({
            ...provided,
            borderColor: errors.insurance_id && !state.isFocused ? '#FC8181' : '#E2E8F0',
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
    if (loading && safeRules.length === 0) {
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
                                Plan Policy Rules
                            </Heading>
                            <Text color="gray.600" fontSize="md">
                                Define coverage rules for insurance plans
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
                                Add Rule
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
                        {/* Total Rules Card */}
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
                                            Total Rules
                                        </Text>
                                        <Heading size="xl" color="blue.600">
                                            {totalRules}
                                        </Heading>
                                        <Text fontSize="xs" color="gray.500" mt={1}>
                                            Active policy rules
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

                        {/* With Co-Pay Card */}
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
                                            With Co-Pay
                                        </Text>
                                        <Heading size="xl" color="green.600">
                                            {rulesWithCopay}
                                        </Heading>
                                        <HStack spacing={1} mt={1}>
                                            <CheckCircleIcon boxSize={3} color="green.500" />
                                            <Text fontSize="xs" color="gray.500">
                                                {totalRules > 0 ? Math.round((rulesWithCopay / totalRules) * 100) : 0}% of total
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

                        {/* With Limits Card */}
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
                                            With Limits
                                        </Text>
                                        <Heading size="xl" color="purple.600">
                                            {rulesWithLimits}
                                        </Heading>
                                        <Progress
                                            value={totalRules > 0 ? (rulesWithLimits / totalRules) * 100 : 0}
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
                                    columns={{ base: 1, md: 5 }}
                                    spacing={4}
                                    w="full"
                                >
                                    {/* Search */}
                                    <InputGroup size={{ base: "sm", md: "md" }}>
                                        <InputLeftElement>
                                            <SearchIcon color="gray.400" />
                                        </InputLeftElement>
                                        <Input
                                            placeholder="Search by company or plan..."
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
                                        />
                                    </Box>

                                    {/* Plan Filter - React Select */}
                                    <Box>
                                        <ReactSelect
                                            options={planOptions}
                                            value={planFilter}
                                            onChange={setPlanFilter}
                                            placeholder="Filter by plan..."
                                            isClearable
                                            isDisabled={!companyFilter}
                                            styles={selectStyles}
                                        />
                                    </Box>

                                    {/* Sort By - Native Select */}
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
                                        <option value="company">Sort by Company</option>
                                        <option value="plan">Sort by Plan</option>
                                        <option value="copay">Sort by Co-Pay</option>
                                    </select>

                                    {/* Sort Order Button */}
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
                                {(searchTerm || companyFilter || planFilter) && (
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
                                            {companyFilter && (
                                                <Tag size="md" borderRadius="full" variant="subtle" colorScheme="green">
                                                    <TagLabel>Company: {companyFilter.label}</TagLabel>
                                                    <TagCloseButton onClick={() => setCompanyFilter(null)} />
                                                </Tag>
                                            )}
                                            {planFilter && (
                                                <Tag size="md" borderRadius="full" variant="subtle" colorScheme="purple">
                                                    <TagLabel>Plan: {planFilter.label}</TagLabel>
                                                    <TagCloseButton onClick={() => setPlanFilter(null)} />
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
                                            <Th>Plan</Th>
                                            <Th>Co-Pay %</Th>
                                            <Th>Room Rent Limit</Th>
                                            <Th>ICU Limit</Th>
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
                                                            No policy rules found
                                                        </Text>
                                                        <Button
                                                            size="sm"
                                                            colorScheme="blue"
                                                            onClick={handleCreateNew}
                                                            leftIcon={<AddIcon />}
                                                        >
                                                            Add your first rule
                                                        </Button>
                                                    </VStack>
                                                </Td>
                                            </Tr>
                                        ) : (
                                            (paginatedData || []).map((r) => (
                                                <Tr
                                                    key={r?.rule_id || Math.random()}
                                                    _hover={{ bg: "gray.50", cursor: "pointer" }}
                                                    transition="background 0.2s"
                                                >
                                                    <Td fontWeight="medium">{r?.company_name || "—"}</Td>
                                                    <Td>{r?.plan_name || "—"}</Td>
                                                    <Td>
                                                        {r?.co_pay_percent ? (
                                                            <Badge colorScheme="blue" variant="subtle">
                                                                {r.co_pay_percent}%
                                                            </Badge>
                                                        ) : "—"}
                                                    </Td>
                                                    <Td>
                                                        {r?.room_rent_limit ? (
                                                            <Badge colorScheme="green" variant="subtle">
                                                                ₹{Number(r.room_rent_limit).toLocaleString()}
                                                            </Badge>
                                                        ) : "No Limit"}
                                                    </Td>
                                                    <Td>
                                                        {r?.icu_limit ? (
                                                            <Badge colorScheme="purple" variant="subtle">
                                                                ₹{Number(r.icu_limit).toLocaleString()}
                                                            </Badge>
                                                        ) : "No Limit"}
                                                    </Td>
                                                    <Td>
                                                        <HStack justify="center" spacing={2}>
                                                            <Tooltip label="Edit rule">
                                                                <IconButton
                                                                    icon={<EditIcon />}
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    colorScheme="blue"
                                                                    onClick={() => handleEdit(r)}
                                                                    borderRadius="full"
                                                                    isDisabled={!r}
                                                                />
                                                            </Tooltip>
                                                            <Tooltip label="Delete rule">
                                                                <IconButton
                                                                    icon={<DeleteIcon />}
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    colorScheme="red"
                                                                    onClick={() => handleDelete(r?.rule_id, `${r?.plan_name} rule`)}
                                                                    borderRadius="full"
                                                                    isDisabled={!r}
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
                                                No policy rules found
                                            </Text>
                                            <Button
                                                size="sm"
                                                colorScheme="blue"
                                                onClick={handleCreateNew}
                                                leftIcon={<AddIcon />}
                                            >
                                                Add your first rule
                                            </Button>
                                        </VStack>
                                    </CardBody>
                                </Card>
                            ) : (
                                (paginatedData || []).map((r) => (
                                    <ScaleFade key={r?.rule_id || Math.random()} initialScale={0.9} in={true}>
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
                                                        <Box>
                                                            <Badge colorScheme="blue" variant="subtle" mb={2}>
                                                                {r?.company_name || "—"}
                                                            </Badge>
                                                            <Heading size="sm" color="gray.800">
                                                                {r?.plan_name || "—"}
                                                            </Heading>
                                                        </Box>
                                                        <HStack spacing={1}>
                                                            <IconButton
                                                                icon={<EditIcon />}
                                                                size="xs"
                                                                variant="ghost"
                                                                colorScheme="blue"
                                                                onClick={() => handleEdit(r)}
                                                                borderRadius="full"
                                                                isDisabled={!r}
                                                            />
                                                            <IconButton
                                                                icon={<DeleteIcon />}
                                                                size="xs"
                                                                variant="ghost"
                                                                colorScheme="red"
                                                                onClick={() => handleDelete(r?.rule_id, `${r?.plan_name} rule`)}
                                                                borderRadius="full"
                                                                isDisabled={!r}
                                                            />
                                                        </HStack>
                                                    </Flex>

                                                    <Divider />

                                                    <SimpleGrid columns={2} spacing={2}>
                                                        <Box>
                                                            <Text fontSize="xs" color="gray.500">Co-Pay</Text>
                                                            <Text fontSize="md" fontWeight="medium" color="blue.600">
                                                                {r?.co_pay_percent ? `${r.co_pay_percent}%` : "—"}
                                                            </Text>
                                                        </Box>
                                                        <Box>
                                                            <Text fontSize="xs" color="gray.500">Room Rent</Text>
                                                            <Text fontSize="md" fontWeight="medium" color="green.600">
                                                                {r?.room_rent_limit ? `₹${Number(r.room_rent_limit).toLocaleString()}` : "No Limit"}
                                                            </Text>
                                                        </Box>
                                                        <Box gridColumn="span 2">
                                                            <Text fontSize="xs" color="gray.500">ICU Limit</Text>
                                                            <Text fontSize="md" fontWeight="medium" color="purple.600">
                                                                {r?.icu_limit ? `₹${Number(r.icu_limit).toLocaleString()}` : "No Limit"}
                                                            </Text>
                                                        </Box>
                                                    </SimpleGrid>
                                                </VStack>
                                            </CardBody>
                                        </Card>
                                    </ScaleFade>
                                ))
                            )}
                        </SimpleGrid>
                    )}

                    {/* Pagination */}
                    {(rules || []).length > 0 && (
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
                                {Math.min(currentPage * itemsPerPage, (rules || []).length)} of{" "}
                                {(rules || []).length} results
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
                                {editingRule ? (
                                    <>
                                        <EditIcon color="blue.500" />
                                        <Text>Edit Policy Rule</Text>
                                    </>
                                ) : (
                                    <>
                                        <AddIcon color="blue.500" />
                                        <Text>Add New Policy Rule</Text>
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
                                    />
                                    {errors.insurance_id && (
                                        <Text fontSize="xs" color="red.500" mt={1}>
                                            {errors.insurance_id}
                                        </Text>
                                    )}
                                </FormControl>

                                <FormControl isRequired isInvalid={errors.plan_id}>
                                    <FormLabel>Plan</FormLabel>
                                    <ReactSelect
                                        options={planOptions}
                                        value={selectedPlan}
                                        onChange={handlePlanChange}
                                        placeholder="Select or search plan..."
                                        isClearable
                                        isDisabled={!selectedCompany}
                                        styles={selectStyles}
                                    />
                                    {errors.plan_id && (
                                        <Text fontSize="xs" color="red.500" mt={1}>
                                            {errors.plan_id}
                                        </Text>
                                    )}
                                </FormControl>

                                <FormControl>
                                    <FormLabel>Co-Pay Percentage</FormLabel>
                                    <NumberInput
                                        value={formData.co_pay_percent}
                                        onChange={(value) => handleChange("co_pay_percent", value)}
                                        min={0}
                                        max={100}
                                        precision={2}
                                        step={0.1}
                                    >
                                        <NumberInputField
                                            placeholder="Enter co-pay percentage"
                                            focusBorderColor="blue.400"
                                            borderRadius="lg"
                                        />
                                        <NumberInputStepper>
                                            <NumberIncrementStepper />
                                            <NumberDecrementStepper />
                                        </NumberInputStepper>
                                    </NumberInput>
                                </FormControl>

                                <FormControl>
                                    <FormLabel>Room Rent Limit (₹)</FormLabel>
                                    <NumberInput
                                        value={formData.room_rent_limit}
                                        onChange={(value) => handleChange("room_rent_limit", value)}
                                        min={0}
                                        precision={0}
                                        step={1000}
                                    >
                                        <NumberInputField
                                            placeholder="Leave empty for No Limit"
                                            focusBorderColor="blue.400"
                                            borderRadius="lg"
                                        />
                                        <NumberInputStepper>
                                            <NumberIncrementStepper />
                                            <NumberDecrementStepper />
                                        </NumberInputStepper>
                                    </NumberInput>
                                </FormControl>

                                <FormControl>
                                    <FormLabel>ICU Limit (₹)</FormLabel>
                                    <NumberInput
                                        value={formData.icu_limit}
                                        onChange={(value) => handleChange("icu_limit", value)}
                                        min={0}
                                        precision={0}
                                        step={1000}
                                    >
                                        <NumberInputField
                                            placeholder="Leave empty for No Limit"
                                            focusBorderColor="blue.400"
                                            borderRadius="lg"
                                        />
                                        <NumberInputStepper>
                                            <NumberIncrementStepper />
                                            <NumberDecrementStepper />
                                        </NumberInputStepper>
                                    </NumberInput>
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
                                loadingText={editingRule ? "Updating..." : "Creating..."}
                                leftIcon={editingRule ? <EditIcon /> : <AddIcon />}
                                borderRadius="lg"
                            >
                                {editingRule ? "Update" : "Create"}
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default InsurancePlanPolicyRules;