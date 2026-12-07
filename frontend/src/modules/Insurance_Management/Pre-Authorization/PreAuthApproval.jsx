import React, { useEffect, useState } from "react";
import {
    Box,
    Container,
    Heading,
    Text,
    FormControl,
    FormLabel,
    Input,
    Button,
    VStack,
    HStack,
    useToast,
    IconButton,
    Flex,
    Grid,
    GridItem,
    Alert,
    AlertIcon,
    Divider,
    Badge,
    useColorModeValue,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    useDisclosure,
    Card,
    CardBody,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    SimpleGrid,
    Tooltip,
    Textarea,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    CardHeader,
    Progress,
    InputGroup,
    InputLeftElement,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
} from "@chakra-ui/react";
import {
    CheckCircleIcon,
    TimeIcon,
    InfoIcon,
    WarningIcon,
    ViewIcon,
    RepeatIcon,
    SearchIcon,
    ArrowBackIcon,
    CalendarIcon,
} from "@chakra-ui/icons";
import { useNavigate } from "react-router-dom";
import { PreAuthApprovalAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import { format } from "date-fns";
import ReactSelect from "react-select";

const PreAuthApproval = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { isOpen, onOpen, onClose } = useDisclosure();

    const [loading, setLoading] = useState(false);
    const [loadingPatients, setLoadingPatients] = useState(false);
    const [loadingPending, setLoadingPending] = useState(false);
    const [loadingApproved, setLoadingApproved] = useState(false);
    const [pendingPreAuths, setPendingPreAuths] = useState([]);
    const [approvedPreAuths, setApprovedPreAuths] = useState([]);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [patientOptions, setPatientOptions] = useState([]);
    const [selectedPreAuth, setSelectedPreAuth] = useState(null);
    const [preauthOptions, setPreauthOptions] = useState([]);
    const [menuPortalTarget, setMenuPortalTarget] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [stats, setStats] = useState({
        pending: 0,
        approved: 0,
        totalApprovedAmount: 0,
    });

    const [formData, setFormData] = useState({
        preauth_id: "",
        approved_amount: "",
        approval_reference_no: "",
        approval_date: format(new Date(), "yyyy-MM-dd"),
        validity_end_date: "",
        remarks: "",
    });

    // Color mode values
    const bgColor = useColorModeValue("gray.50", "gray.900");
    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const textColor = useColorModeValue("gray.800", "white");
    const mutedColor = useColorModeValue("gray.600", "gray.400");
    const gradientBg = useColorModeValue(
        "linear(to-r, blue.50, purple.50)",
        "linear(to-r, gray.800, gray.700)"
    );

    useEffect(() => {
        setMenuPortalTarget(document.body);
        loadPatientOptions();
        loadPreauthOptions();
    }, []);

    // Update stats when data changes
    useEffect(() => {
        setStats({
            pending: pendingPreAuths.length,
            approved: approvedPreAuths.length,
            totalApprovedAmount: approvedPreAuths.reduce((sum, a) => sum + Number(a.approved_amount || 0), 0)
        });
    }, [pendingPreAuths, approvedPreAuths]);

    // Filter pending approvals based on search term
    const filterPendingPreAuths = (preauths) => {
        if (!searchTerm) return preauths;
        
        return preauths.filter(preauth => 
            preauth.preauth_id?.toString().includes(searchTerm) ||
            preauth.admission_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            preauth.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            preauth.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            preauth.company_name?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    };

    // Filter approved requests based on search term
    const filterApprovedPreAuths = (preauths) => {
        if (!searchTerm) return preauths;
        
        return preauths.filter(preauth => 
            preauth.preauth_id?.toString().includes(searchTerm) ||
            preauth.admission_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            preauth.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            preauth.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            preauth.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            preauth.approval_reference_no?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    };

    const filteredPendingPreAuths = filterPendingPreAuths(pendingPreAuths);
    const filteredApprovedPreAuths = filterApprovedPreAuths(approvedPreAuths);

    const loadPatientOptions = async () => {
        setLoadingPatients(true);
        try {
            const response = await PreAuthApprovalAPI.getPatientsForPreauthApproval();
            
            if (response.data.success && response.data.data) {
                // Create unique patient options from the data
                const uniquePatients = response.data.data.reduce((acc, item) => {
                    if (!acc[item.patient_id]) {
                        acc[item.patient_id] = {
                            value: item.patient_id,
                            label: `${item.first_name} ${item.last_name}`,
                            subtitle: `ID: ${item.patient_id}`,
                            patientName: `${item.first_name} ${item.last_name}`,
                        };
                    }
                    return acc;
                }, {});
                
                setPatientOptions(Object.values(uniquePatients));
            }
        } catch (error) {
            console.error("Error loading patient options:", error);
            toast({
                title: "Error",
                description: "Failed to load patient options",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoadingPatients(false);
        }
    };

    const loadPreauthOptions = async () => {
        setLoadingPatients(true);
        try {
            const response = await PreAuthApprovalAPI.getPatientsForPreauthApproval();
            
            if (response.data.success && response.data.data) {
                const options = response.data.data.map(item => ({
                    value: item.preauth_id,
                    label: `${item.first_name} ${item.last_name}`,
                    subtitle: `PreAuth #${item.preauth_id} | ${item.company_name} (${item.plan_name}) | ₹${Number(item.estimated_amount).toLocaleString()}`,
                    patientName: `${item.first_name} ${item.last_name}`,
                    patientId: item.patient_id,
                    admissionId: item.admission_id,
                    insuranceName: item.company_name,
                    planName: item.plan_name,
                    estimatedAmount: item.estimated_amount,
                    status: item.status,
                }));
                
                setPreauthOptions(options);
            }
        } catch (error) {
            console.error("Error loading preauth options:", error);
            toast({
                title: "Error",
                description: "Failed to load pre-authorization options",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoadingPatients(false);
        }
    };

    const loadPatientData = async (patientId) => {
        if (!patientId) return;
        
        setLoadingPending(true);
        setLoadingApproved(true);
        setSearchTerm("");
        
        try {
            // Load pending approvals for the selected patient
            const pendingResponse = await PreAuthApprovalAPI.getPendingApprovalsByPatient(patientId);
            if (pendingResponse.data.success) {
                setPendingPreAuths(pendingResponse.data.data || []);
            }

            // Load approved requests for the selected patient
            const approvedResponse = await PreAuthApprovalAPI.getApprovedPreAuthsByPatient(patientId);
            if (approvedResponse.data.success) {
                setApprovedPreAuths(approvedResponse.data.data || []);
            }

        } catch (error) {
            console.error("Error loading patient data:", error);
            toast({
                title: "Error",
                description: "Failed to load patient data",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoadingPending(false);
            setLoadingApproved(false);
        }
    };

    const handlePatientSelect = (option) => {
        setSelectedPatient(option);
        if (option?.value) {
            loadPatientData(option.value);
        } else {
            // Clear data if no patient selected
            setPendingPreAuths([]);
            setApprovedPreAuths([]);
        }
    };

    const handleSaveApproval = async () => {
        if (!formData.preauth_id || !formData.approved_amount || !formData.approval_reference_no || !formData.validity_end_date) {
            toast({
                title: "Validation Error",
                description: "Please fill all required fields",
                status: "warning",
                duration: 3000,
            });
            return;
        }

        setLoading(true);
        try {
            await PreAuthApprovalAPI.save(formData);

            toast({
                title: "Success",
                description: "Approval saved successfully",
                status: "success",
                duration: 3000,
            });

            setFormData({
                preauth_id: "",
                approved_amount: "",
                approval_reference_no: "",
                approval_date: format(new Date(), "yyyy-MM-dd"),
                validity_end_date: "",
                remarks: "",
            });
            onClose();

            // Refresh data if a patient is selected
            if (selectedPatient?.value) {
                await loadPatientData(selectedPatient.value);
            }
            
            // Refresh options
            await loadPreauthOptions();
        } catch (err) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to save approval",
                status: "error",
                duration: 3000,
            });
        } finally {
            setLoading(false);
        }
    };

    const openApprovalModal = (preauth) => {
        setSelectedPreAuth(preauth);
        setFormData({
            ...formData,
            preauth_id: preauth.preauth_id,
            approved_amount: preauth.estimated_amount,
        });
        onOpen();
    };

    const selectStyles = {
        control: (provided, state) => ({
            ...provided,
            borderColor: state.isFocused ? "#3182CE" : borderColor,
            borderRadius: "8px",
            minHeight: "42px",
            boxShadow: state.isFocused ? "0 0 0 1px #3182CE" : "none",
            "&:hover": { borderColor: "#CBD5E0" },
            backgroundColor: cardBg,
        }),
        menu: (provided) => ({
            ...provided,
            borderRadius: "8px",
            zIndex: 9999,
            boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)",
        }),
        menuPortal: (provided) => ({
            ...provided,
            zIndex: 9999,
        }),
        option: (provided, state) => ({
            ...provided,
            backgroundColor: state.isSelected ? "#3182CE" : state.isFocused ? "#EBF8FF" : "white",
            color: state.isSelected ? "white" : textColor,
            cursor: "pointer",
            padding: "12px",
        }),
    };

    const ApprovalCard = ({ preauth, isApproved = false }) => {
        // Determine if this is from pending or approved data structure
        console.log("Rendering ApprovalCard for preauth:", preauth);
        const patientName = preauth.first_name || preauth.last_name 
            ? `${preauth.first_name} ${preauth.last_name}`
            : preauth.patient_name || 'N/A';
        
        const insuranceName = preauth.company_name || preauth.insurance_name || 'N/A';
        const estimatedAmount = preauth.estimated_amount || 0;
        const approvedAmount = preauth.approved_amount || 0;

        return (
            <Card
                bg={cardBg}
                borderWidth="1px"
                borderColor={borderColor}
                borderRadius="lg"
                overflow="hidden"
                _hover={{
                    shadow: 'md',
                    borderColor: isApproved ? 'green.400' : 'blue.400',
                    transform: 'translateY(-2px)',
                    transition: 'all 0.2s'
                }}
            >
                <Box
                    bg={isApproved ? "green.50" : "blue.50"}
                    px={4}
                    py={2}
                    borderBottomWidth="1px"
                    borderColor={borderColor}
                >
                    <Flex justify="space-between" align="center">
                        <HStack spacing={3}>
                            <Badge
                                colorScheme={isApproved ? "green" : "blue"}
                                px={3}
                                py={1}
                                borderRadius="full"
                                fontSize="xs"
                            >
                                {isApproved ? "APPROVED" : "PENDING"}
                            </Badge>
                            <Badge colorScheme="purple" variant="outline" px={3} py={1} borderRadius="full" fontSize="xs">
                                PreAuth #{preauth.preauth_id}
                            </Badge>
                        </HStack>
                        <Text fontSize="xs" color={mutedColor}>
                            {format(new Date(preauth.created_at), "dd MMM yyyy")}
                        </Text>
                    </Flex>
                </Box>

                <CardBody>
                    <VStack align="stretch" spacing={4}>
                        <SimpleGrid columns={2} spacing={4}>
                            <Box>
                                <Text fontSize="xs" color={mutedColor} mb={1}>Patient</Text>
                                <Text fontWeight="medium" fontSize="sm">{patientName}</Text>
                                <Text fontSize="xs" color={mutedColor}>Admission: {preauth.admission_id}</Text>
                            </Box>
                            <Box>
                                <Text fontSize="xs" color={mutedColor} mb={1}>Insurance</Text>
                                <Text fontWeight="medium" fontSize="sm">{insuranceName}</Text>
                                <Text fontSize="xs" color={mutedColor}>Plan: {preauth.plan_name}</Text>
                            </Box>
                        </SimpleGrid>

                        <Box>
                            <Text fontSize="xs" color={mutedColor} mb={1}>Requested Amount</Text>
                            <Text fontSize="lg" fontWeight="bold" color="blue.600">
                                ₹{Number(estimatedAmount).toLocaleString()}
                            </Text>
                        </Box>

                        {isApproved && (
                            <Box bg="green.50" p={4} borderRadius="md">
                                <SimpleGrid columns={2} spacing={4}>
                                    <Box>
                                        <Text fontSize="xs" color="gray.600">Approved Amount</Text>
                                        <Text fontSize="md" fontWeight="bold" color="green.600">
                                            ₹{Number(approvedAmount).toLocaleString()}
                                        </Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="xs" color="gray.600">Reference No.</Text>
                                        <Text fontSize="sm" fontWeight="medium">{preauth.approval_reference_no}</Text>
                                    </Box>
                                </SimpleGrid>
                                {preauth.validity_end_date && (
                                    <HStack mt={2} spacing={2} color={mutedColor} fontSize="xs">
                                        <CalendarIcon boxSize={3} />
                                        <Text>Valid until: {format(new Date(preauth.validity_end_date), "dd MMM yyyy")}</Text>
                                    </HStack>
                                )}
                            </Box>
                        )}

                        {!isApproved && (
                            <Button
                                size="sm"
                                colorScheme="green"
                                leftIcon={<CheckCircleIcon />}
                                onClick={() => openApprovalModal(preauth)}
                                width="full"
                                mt={2}
                            >
                                Process Approval
                            </Button>
                        )}
                    </VStack>
                </CardBody>
            </Card>
        );
    };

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
                    <HStack spacing={4}>
                        <IconButton
                            icon={<ArrowBackIcon />}
                            onClick={() => navigate(-1)}
                            variant="ghost"
                            size="sm"
                        />
                        <Box>
                            <Heading size="lg" color={textColor} fontWeight="semibold">
                                Pre-Authorization Approval
                            </Heading>
                            <Text fontSize="sm" color={mutedColor} mt={1}>
                                Review and approve requests by patient
                            </Text>
                        </Box>
                    </HStack>
                </Flex>

                {/* Patient Selection */}
                <Card bg={cardBg} mb={6} borderRadius="lg" boxShadow="sm">
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} alignItems="flex-end">
                            <FormControl>
                                <FormLabel fontSize="sm" color={mutedColor} fontWeight="medium">
                                    Select Patient to View Requests
                                </FormLabel>
                                <ReactSelect
                                    options={patientOptions}
                                    value={selectedPatient}
                                    onChange={handlePatientSelect}
                                    placeholder="Search and select patient..."
                                    isClearable
                                    isSearchable
                                    styles={selectStyles}
                                    isLoading={loadingPatients}
                                    isDisabled={loadingPatients}
                                    noOptionsMessage={() => loadingPatients ? "Loading..." : "No patients found"}
                                    menuPortalTarget={menuPortalTarget}
                                    menuPosition="fixed"
                                    formatOptionLabel={(data) => (
                                        <Flex justify="space-between" align="center">
                                            <Text fontWeight="medium">{data.label}</Text>
                                            <Text fontSize="sm" color={mutedColor}>{data.subtitle}</Text>
                                        </Flex>
                                    )}
                                />
                            </FormControl>

                            {selectedPatient && (
                                <HStack spacing={4} justify="flex-end">
                                    <Stat size="sm">
                                        <StatLabel fontSize="xs">Pending</StatLabel>
                                        <StatNumber fontSize="lg" color="blue.500">{stats.pending}</StatNumber>
                                    </Stat>
                                    <Stat size="sm">
                                        <StatLabel fontSize="xs">Approved</StatLabel>
                                        <StatNumber fontSize="lg" color="green.500">{stats.approved}</StatNumber>
                                    </Stat>
                                    <Stat size="sm">
                                        <StatLabel fontSize="xs">Total Amount</StatLabel>
                                        <StatNumber fontSize="sm" color="purple.500">
                                            ₹{stats.totalApprovedAmount.toLocaleString()}
                                        </StatNumber>
                                    </Stat>
                                </HStack>
                            )}
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* No Patient Selected Message */}
                {!selectedPatient && (
                    <Alert status="info" borderRadius="lg" bg="blue.50" borderWidth="1px" borderColor="blue.200" mb={6}>
                        <AlertIcon color="blue.500" />
                        <Text color="blue.700">Select a patient to view their approval requests</Text>
                    </Alert>
                )}

                {/* Search Bar - Only show if patient selected and has data */}
                {selectedPatient && (pendingPreAuths.length > 0 || approvedPreAuths.length > 0) && (
                    <Card bg={cardBg} mb={6} borderRadius="lg" boxShadow="sm">
                        <CardBody>
                            <InputGroup size="md">
                                <InputLeftElement pointerEvents="none">
                                    <SearchIcon color="gray.400" />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search by PreAuth ID, Admission ID, patient name, insurance..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    bg={cardBg}
                                    borderRadius="md"
                                />
                            </InputGroup>
                        </CardBody>
                    </Card>
                )}

                {/* Patient Data Display */}
                {selectedPatient && (
                    <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                        {/* Pending Approvals */}
                        <Card bg={cardBg} borderRadius="lg" boxShadow="sm">
                            <CardHeader borderBottomWidth="1px" py={4}>
                                <HStack justify="space-between">
                                    <HStack>
                                        <TimeIcon color="blue.500" />
                                        <Text fontSize="lg" fontWeight="semibold">Pending Approvals</Text>
                                    </HStack>
                                    <Badge colorScheme="blue" borderRadius="full" px={3} py={1}>
                                        {filteredPendingPreAuths.length}
                                    </Badge>
                                </HStack>
                            </CardHeader>
                            <CardBody maxH="600px" overflowY="auto">
                                {loadingPending ? (
                                    <Flex justify="center" py={8}>
                                        <VStack spacing={4}>
                                            <Progress size="xs" isIndeterminate w="200px" />
                                            <Text color={mutedColor}>Loading pending approvals...</Text>
                                        </VStack>
                                    </Flex>
                                ) : filteredPendingPreAuths.length === 0 ? (
                                    <Box textAlign="center" py={8}>
                                        <InfoIcon boxSize={8} color="gray.400" mb={2} />
                                        <Text color={mutedColor}>
                                            {pendingPreAuths.length > 0 
                                                ? "No results match your search"
                                                : "No pending approvals for this patient"}
                                        </Text>
                                    </Box>
                                ) : (
                                    <VStack spacing={4}>
                                        {filteredPendingPreAuths.map((preauth) => (
                                            <ApprovalCard key={preauth.preauth_id} preauth={preauth} isApproved={false} />
                                        ))}
                                    </VStack>
                                )}
                            </CardBody>
                        </Card>

                        {/* Approved Requests */}
                        <Card bg={cardBg} borderRadius="lg" boxShadow="sm">
                            <CardHeader borderBottomWidth="1px" py={4}>
                                <HStack justify="space-between">
                                    <HStack>
                                        <CheckCircleIcon color="green.500" />
                                        <Text fontSize="lg" fontWeight="semibold">Approved Requests</Text>
                                    </HStack>
                                    <Badge colorScheme="green" borderRadius="full" px={3} py={1}>
                                        {filteredApprovedPreAuths.length}
                                    </Badge>
                                </HStack>
                            </CardHeader>
                            <CardBody maxH="600px" overflowY="auto">
                                {loadingApproved ? (
                                    <Flex justify="center" py={8}>
                                        <VStack spacing={4}>
                                            <Progress size="xs" isIndeterminate w="200px" />
                                            <Text color={mutedColor}>Loading approved requests...</Text>
                                        </VStack>
                                    </Flex>
                                ) : filteredApprovedPreAuths.length === 0 ? (
                                    <Box textAlign="center" py={8}>
                                        <InfoIcon boxSize={8} color="gray.400" mb={2} />
                                        <Text color={mutedColor}>
                                            {approvedPreAuths.length > 0
                                                ? "No results match your search"
                                                : "No approved requests for this patient"}
                                        </Text>
                                    </Box>
                                ) : (
                                    <VStack spacing={4}>
                                        {filteredApprovedPreAuths.map((preauth) => (
                                            <ApprovalCard key={preauth.preauth_id} preauth={preauth} isApproved={true} />
                                        ))}
                                    </VStack>
                                )}
                            </CardBody>
                        </Card>
                    </SimpleGrid>
                )}

                {/* Search Results Summary */}
                {selectedPatient && searchTerm && (filteredPendingPreAuths.length + filteredApprovedPreAuths.length) > 0 && (
                    <Box mt={4} textAlign="right">
                        <Text fontSize="sm" color={mutedColor}>
                            Showing {filteredPendingPreAuths.length + filteredApprovedPreAuths.length} of {pendingPreAuths.length + approvedPreAuths.length} requests
                        </Text>
                    </Box>
                )}

                {/* Approval Modal */}
                <Modal isOpen={isOpen} onClose={onClose} size="xl" isCentered>
                    <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
                    <ModalContent borderRadius="xl">
                        <ModalHeader bg="green.50" borderTopRadius="xl" py={4}>
                            <HStack spacing={3}>
                                <Box bg="green.500" p={2} borderRadius="md">
                                    <CheckCircleIcon color="white" boxSize={5} />
                                </Box>
                                <VStack align="start" spacing={0}>
                                    <Text fontSize="xl" fontWeight="bold">Process Approval</Text>
                                    <Text fontSize="sm" color={mutedColor}>Enter approval details</Text>
                                </VStack>
                            </HStack>
                        </ModalHeader>
                        <ModalBody py={6}>
                            <VStack spacing={4}>
                                <FormControl isRequired>
                                    <FormLabel fontWeight="medium">Pre-Authorization</FormLabel>
                                    <ReactSelect
                                        options={preauthOptions}
                                        value={preauthOptions.find(o => o.value === formData.preauth_id)}
                                        onChange={(o) => setFormData({ ...formData, preauth_id: o?.value })}
                                        placeholder="Search and select pre-authorization..."
                                        styles={selectStyles}
                                        isDisabled={selectedPreAuth}
                                        isLoading={loadingPatients}
                                        menuPortalTarget={menuPortalTarget}
                                        menuPosition="fixed"
                                        formatOptionLabel={(data) => (
                                            <Flex direction="column">
                                                <Text fontWeight="medium">{data.label}</Text>
                                                <Text fontSize="xs" color={mutedColor}>{data.subtitle}</Text>
                                            </Flex>
                                        )}
                                    />
                                </FormControl>

                                <Grid templateColumns="repeat(2, 1fr)" gap={4} w="full">
                                    <GridItem>
                                        <FormControl isRequired>
                                            <FormLabel fontWeight="medium">Approved Amount (₹)</FormLabel>
                                            <NumberInput
                                                value={formData.approved_amount}
                                                onChange={(val) => setFormData({ ...formData, approved_amount: val })}
                                                min={0}
                                                precision={2}
                                            >
                                                <NumberInputField />
                                                <NumberInputStepper>
                                                    <NumberIncrementStepper />
                                                    <NumberDecrementStepper />
                                                </NumberInputStepper>
                                            </NumberInput>
                                        </FormControl>
                                    </GridItem>

                                    <GridItem>
                                        <FormControl isRequired>
                                            <FormLabel fontWeight="medium">Reference No.</FormLabel>
                                            <Input
                                                value={formData.approval_reference_no}
                                                onChange={(e) => setFormData({ ...formData, approval_reference_no: e.target.value })}
                                                placeholder="e.g., AP-2024-001"
                                            />
                                        </FormControl>
                                    </GridItem>

                                    <GridItem>
                                        <FormControl>
                                            <FormLabel fontWeight="medium">Approval Date</FormLabel>
                                            <Input
                                                type="date"
                                                value={formData.approval_date}
                                                onChange={(e) => setFormData({ ...formData, approval_date: e.target.value })}
                                            />
                                        </FormControl>
                                    </GridItem>

                                    <GridItem>
                                        <FormControl isRequired>
                                            <FormLabel fontWeight="medium">Valid Until</FormLabel>
                                            <Input
                                                type="date"
                                                value={formData.validity_end_date}
                                                onChange={(e) => setFormData({ ...formData, validity_end_date: e.target.value })}
                                                min={formData.approval_date}
                                            />
                                        </FormControl>
                                    </GridItem>
                                </Grid>

                                <FormControl>
                                    <FormLabel fontWeight="medium">Remarks (Optional)</FormLabel>
                                    <Textarea
                                        value={formData.remarks}
                                        onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                        placeholder="Any additional notes..."
                                        rows={3}
                                    />
                                </FormControl>

                                <Alert status="info" borderRadius="md" bg="yellow.50">
                                    <AlertIcon color="yellow.600" />
                                    <Text fontSize="sm" color="yellow.700">
                                        Approval will change the pre-authorization status to APPROVED
                                    </Text>
                                </Alert>
                            </VStack>
                        </ModalBody>
                        <ModalFooter borderTopWidth="1px" gap={3}>
                            <Button variant="ghost" onClick={onClose}>
                                Cancel
                            </Button>
                            <Button
                                colorScheme="green"
                                onClick={handleSaveApproval}
                                isLoading={loading}
                                leftIcon={<CheckCircleIcon />}
                                px={8}
                            >
                                Save Approval
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default PreAuthApproval;