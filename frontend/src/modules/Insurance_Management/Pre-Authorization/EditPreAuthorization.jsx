import React, { useEffect, useState } from "react";
import {
    Box,
    Container,
    Heading,
    Text,
    FormControl,
    FormLabel,
    Input,
    Textarea,
    Button,
    Badge,
    VStack,
    HStack,
    useToast,
    IconButton,
    Flex,
    Progress,
    Grid,
    GridItem,
    Alert,
    AlertIcon,
    Divider,
    Tooltip,
    useColorModeValue,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    useDisclosure,
    Select,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    Image,
    Center,
    Spinner,
    SimpleGrid,
    Card,
    CardBody,
} from "@chakra-ui/react";
import {
    AttachmentIcon,
    EditIcon,
    CheckCircleIcon,
    DeleteIcon,
    ViewIcon,
    TimeIcon,
    InfoIcon,
    ArrowBackIcon,
    CloseIcon,
    DownloadIcon,
    WarningIcon,
} from "@chakra-ui/icons";
import ReactSelect from "react-select";
import { useNavigate } from "react-router-dom";
import { PreAuthAPI, PreAuthDocumentAPI, InsuranceMasterAPI, InsurancePlanAPI, patientAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import { format } from "date-fns";

// Get API URL from environment variables (Vite format)
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:6100";

const EditPreAuthorization = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { isOpen: isPreviewOpen, onOpen: onPreviewOpen, onClose: onPreviewClose } = useDisclosure();
    const { isOpen: isDeleteConfirmOpen, onOpen: onDeleteConfirmOpen, onClose: onDeleteConfirmClose } = useDisclosure();

    const [patientOptions, setPatientOptions] = useState([]);
    const [selectedPatient, setSelectedPatient] = useState(null);

    const [preauth, setPreauth] = useState(null);
    const [documents, setDocuments] = useState([]);

    const [companies, setCompanies] = useState([]);
    const [plans, setPlans] = useState([]);
    const [companyOptions, setCompanyOptions] = useState([]);
    const [planOptions, setPlanOptions] = useState([]);
    const [selectedCompany, setSelectedCompany] = useState(null);
    const [selectedPlan, setSelectedPlan] = useState(null);

    const [loading, setLoading] = useState(false);
    const [updateSuccess, setUpdateSuccess] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [files, setFiles] = useState([]);
    const [uploadProgress, setUploadProgress] = useState({});
    const [deletingDoc, setDeletingDoc] = useState(null);

    const [previewDoc, setPreviewDoc] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    // Color mode values
    const bgColor = useColorModeValue("gray.50", "gray.900");
    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const textColor = useColorModeValue("gray.800", "white");
    const mutedColor = useColorModeValue("gray.600", "gray.400");
    const dropzoneBg = useColorModeValue("gray.50", "gray.700");
    const dropzoneHoverBg = useColorModeValue("blue.50", "gray.600");
    const fileItemBg = useColorModeValue("gray.50", "gray.700");
    const modalBg = useColorModeValue("gray.50", "gray.700");

    /* ---------------- Load Initial Data ---------------- */
    useEffect(() => {
        loadPatients();
        loadCompanies();
    }, []);

    const loadPatients = async () => {
        try {
            const res = await patientAPI.getAllPatients();
            const options = (res.data.patients || []).map(p => ({
                value: p.patient_id,
                label: `${p.first_name} ${p.last_name}`,
                subtitle: `ID: ${p.patient_id}`,
            }));
            setPatientOptions(options);
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to load patients",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        }
    };

    const loadCompanies = async () => {
        try {
            const res = await InsuranceMasterAPI.getAllInsurances();
            const companiesData = res.data.data || [];
            setCompanies(companiesData);
            setCompanyOptions(companiesData.map(c => ({
                value: c.insurance_id,
                label: c.company_name,
            })));
        } catch (error) {
            toast({ 
                title: "Error", 
                description: "Failed to load insurance companies", 
                status: "error", 
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        }
    };

    const loadPlans = async (insuranceId) => {
        if (!insuranceId) return [];
        try {
            const res = await InsurancePlanAPI.getPlansByInsuranceId(insuranceId);
            const plansData = res.data.data || [];
            setPlans(plansData);
            setPlanOptions(plansData.map(p => ({
                value: p.plan_id,
                label: p.plan_name,
            })));
            return plansData;
        } catch (error) {
            toast({ 
                title: "Error", 
                description: "Failed to load plans", 
                status: "error", 
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return [];
        }
    };

    /* ---------------- Reset Form ---------------- */
    const resetForm = () => {
        setSelectedPatient(null);
        setPreauth(null);
        setDocuments([]);
        setSelectedCompany(null);
        setSelectedPlan(null);
        setPlanOptions([]);
        setFiles([]);
        setUploadProgress({});
        setUpdateSuccess(false);
    };

    /* ---------------- Patient Selection ---------------- */
    const handlePatientSelect = async (option) => {
        setSelectedPatient(option);
        setPreauth(null);
        setDocuments([]);
        setSelectedCompany(null);
        setSelectedPlan(null);
        setPlanOptions([]);
        setUpdateSuccess(false);

        if (!option) return;

        try {
            setLoading(true);
            const res = await PreAuthAPI.getEditDataByPatient(option.value);

            if (!res.data.data) {
                toast({
                    title: "No Draft Found",
                    description: "This patient has no draft pre-authorization",
                    status: "info",
                    duration: 3000,
                    isClosable: true,
                    position: "top-right",
                });
                return;
            }

            const preauthData = res.data.data.preauth;
            setPreauth(preauthData);
            setDocuments(res.data.data.documents || []);

            // Set insurance company and plan if available
            if (preauthData.insurance_id) {
                const company = companies.find(c => c.insurance_id === Number(preauthData.insurance_id));
                if (company) {
                    setSelectedCompany({ value: company.insurance_id, label: company.company_name });

                    // Load plans and then set selected plan
                    const plansData = await loadPlans(company.insurance_id);

                    if (preauthData.plan_id && plansData.length > 0) {
                        const plan = plansData.find(p => p.plan_id === Number(preauthData.plan_id));
                        if (plan) {
                            setSelectedPlan({ value: plan.plan_id, label: plan.plan_name });
                        }
                    }
                }
            }

            toast({
                title: "Success",
                description: "Draft loaded successfully",
                status: "success",
                duration: 2000,
                isClosable: true,
                position: "top-right",
            });
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to load draft pre-authorization",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setLoading(false);
        }
    };

    /* ---------------- Update Draft ---------------- */
    const handleUpdate = async () => {
        setLoading(true);
        try {
            await PreAuthAPI.updateDraft(preauth.preauth_id, {
                diagnosis: preauth.diagnosis,
                proposed_treatment: preauth.proposed_treatment,
                estimated_amount: preauth.estimated_amount,
                handled_by_type: preauth.handled_by_type,
                handler_name: preauth.handler_name,
                updated_by: user.id,
            });

            setUpdateSuccess(true);
            
            toast({
                title: "Success",
                description: (
                    <VStack align="start" spacing={1}>
                        <Text fontWeight="bold">Draft Updated Successfully</Text>
                        <Text fontSize="sm">
                            ID: {preauth.preauth_id} - Changes saved
                        </Text>
                    </VStack>
                ),
                status: "success",
                duration: 3000,
                isClosable: true,
                position: "top-right",
                icon: <CheckCircleIcon boxSize={5} />,
            });

            // Reset form after 2 seconds
            setTimeout(() => {
                resetForm();
            }, 2000);

        } catch (error) {
            toast({
                title: "Error",
                description: error.response?.data?.message || "Update failed",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            setUpdateSuccess(false);
        } finally {
            setLoading(false);
        }
    };

    /* ---------------- Documents ---------------- */
    const handleFileSelect = (e) => {
        const newFiles = Array.from(e.target.files);
        setFiles(prev => [...prev, ...newFiles]);
        e.target.value = '';
    };

    const removeFile = (index) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const uploadDocs = async () => {
        if (!files.length) return;

        setUploading(true);
        try {
            files.forEach(file => {
                setUploadProgress(prev => ({ ...prev, [file.name]: 0 }));
            });

            const interval = setInterval(() => {
                setUploadProgress(prev => {
                    const newProgress = {};
                    files.forEach(file => {
                        newProgress[file.name] = Math.min((prev[file.name] || 0) + 10, 90);
                    });
                    return newProgress;
                });
            }, 200);

            const formData = new FormData();
            formData.append("preauth_id", preauth.preauth_id);
            formData.append("uploaded_by", user.id);
            files.forEach(f => formData.append("documents", f));

            await PreAuthDocumentAPI.upload(formData);
            clearInterval(interval);

            files.forEach(file => {
                setUploadProgress(prev => ({ ...prev, [file.name]: 100 }));
            });

            const docs = await PreAuthDocumentAPI.getByPreAuthId(preauth.preauth_id);
            setDocuments(docs.data.data || []);

            setTimeout(() => {
                setFiles([]);
                setUploadProgress({});
            }, 1000);

            toast({
                title: "Success",
                description: `${files.length} file(s) uploaded successfully`,
                status: "success",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } catch (error) {
            toast({
                title: "Error",
                description: error.response?.data?.message || "Upload failed",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setUploading(false);
        }
    };

    const previewDocument = (doc) => {
        setPreviewLoading(true);
        setPreviewDoc(doc);
        onPreviewOpen();
        setPreviewLoading(false);
    };

    const handleClosePreview = () => {
        setPreviewDoc(null);
        onPreviewClose();
    };

    const openDeleteConfirm = (doc, fileName) => {
        setDeletingDoc({ id: doc.document_id, name: fileName });
        onDeleteConfirmOpen();
    };

    const handleDeleteDocument = async () => {
        if (!deletingDoc) return;

        onDeleteConfirmClose();
        
        try {
            await PreAuthDocumentAPI.delete(deletingDoc.id);
            setDocuments(docs => docs.filter(d => d.document_id !== deletingDoc.id));
            
            toast({
                title: "Deleted",
                description: (
                    <VStack align="start" spacing={1}>
                        <Text fontWeight="bold">Document Removed Successfully</Text>
                        <Text fontSize="sm" color="gray.200">
                            {deletingDoc.name}
                        </Text>
                    </VStack>
                ),
                status: "success",
                duration: 4000,
                isClosable: true,
                position: "top-right",
                icon: <CheckCircleIcon boxSize={5} />,
            });
        } catch (error) {
            toast({
                title: "Error",
                description: error.response?.data?.message || "Failed to delete document",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setDeletingDoc(null);
        }
    };

    const handleDownloadDocument = async (doc) => {
        try {
            const docUrl = `${API_URL}/${doc.document_path}`;

            const response = await fetch(docUrl);
            const blob = await response.blob();

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = doc.document_path?.split('/').pop() || 'document';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            toast({
                title: "Download Started",
                description: "Document download has started",
                status: "success",
                duration: 2000,
                isClosable: true,
                position: "top-right",
            });
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to download document",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        }
    };

    const getFileIcon = (filename) => {
        const ext = filename.split('.').pop().toLowerCase();
        switch (ext) {
            case 'pdf': return '📄';
            case 'jpg':
            case 'jpeg':
            case 'png':
            case 'gif':
                return '🖼️';
            case 'doc':
            case 'docx':
                return '📝';
            case 'xls':
            case 'xlsx':
                return '📊';
            default: return '📎';
        }
    };

    const getFileIconColor = (filename) => {
        const ext = filename.split('.').pop().toLowerCase();
        switch (ext) {
            case 'pdf': return 'red.500';
            case 'jpg':
            case 'jpeg':
            case 'png':
            case 'gif':
                return 'purple.500';
            case 'doc':
            case 'docx':
                return 'blue.500';
            case 'xls':
            case 'xlsx':
                return 'green.500';
            default: return 'gray.500';
        }
    };

    const getFileBadgeColor = (filename) => {
        const ext = filename.split('.').pop().toLowerCase();
        switch (ext) {
            case 'pdf': return 'red';
            case 'jpg':
            case 'jpeg':
            case 'png':
            case 'gif':
                return 'purple';
            case 'doc':
            case 'docx':
                return 'blue';
            case 'xls':
            case 'xlsx':
                return 'green';
            default: return 'gray';
        }
    };

    const formatFileSize = (bytes) => {
        if (!bytes) return '0 KB';
        const kb = bytes / 1024;
        if (kb < 1024) return `${kb.toFixed(2)} KB`;
        return `${(kb / 1024).toFixed(2)} MB`;
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'DRAFT': return 'gray';
            case 'SUBMITTED': return 'blue';
            case 'APPROVED': return 'green';
            case 'REJECTED': return 'red';
            case 'CANCELLED': return 'orange';
            case 'QUERY': return 'yellow';
            default: return 'gray';
        }
    };

    // React Select styles
    const selectStyles = {
        control: (provided, state) => ({
            ...provided,
            borderColor: state.isFocused ? "#3182CE" : "#E2E8F0",
            borderRadius: "8px",
            minHeight: "42px",
            boxShadow: state.isFocused ? "0 0 0 1px #3182CE" : "none",
            "&:hover": {
                borderColor: "#CBD5E0"
            },
            width: "100%"
        }),
        menu: (provided) => ({
            ...provided,
            borderRadius: "8px",
            boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)",
            zIndex: 9999
        }),
        option: (provided, state) => ({
            ...provided,
            backgroundColor: state.isSelected ? "#3182CE" : state.isFocused ? "#EBF8FF" : "white",
            color: state.isSelected ? "white" : "#1A202C",
            fontSize: "14px",
            padding: "10px 12px",
            cursor: "pointer"
        }),
        placeholder: (provided) => ({
            ...provided,
            color: "#A0AEC0",
            fontSize: "14px"
        }),
        singleValue: (provided) => ({
            ...provided,
            fontSize: "14px"
        })
    };

    return (
        <Box bg={bgColor} minH="100vh">
            <Container maxW="1200px" py={{ base: 4, md: 8 }} px={{ base: 4, md: 6 }}>
                {/* Header */}
                <Flex
                    direction={{ base: "column", sm: "row" }}
                    justify="space-between"
                    align={{ base: "start", sm: "center" }}
                    mb={6}
                    gap={4}
                >
                    <HStack spacing={4} w={{ base: "100%", sm: "auto" }}>
                        <IconButton
                            icon={<ArrowBackIcon />}
                            onClick={() => navigate(-1)}
                            variant="ghost"
                            size="sm"
                            aria-label="Go back"
                        />
                        <Box>
                            <Heading size="lg" color={textColor} fontWeight="semibold">
                                Edit Pre-Authorization
                            </Heading>
                            <Text fontSize="sm" color={mutedColor} mt={1}>
                                View and edit existing pre-authorization drafts
                            </Text>
                        </Box>
                    </HStack>
                </Flex>

                {/* Success Message */}
                {updateSuccess && (
                    <Alert status="success" mb={6} borderRadius="lg">
                        <AlertIcon />
                        <HStack justify="space-between" w="100%">
                            <Text>Draft updated successfully! Form will reset in 2 seconds...</Text>
                            <Button size="sm" onClick={resetForm} leftIcon={<CheckCircleIcon />}>
                                Reset Now
                            </Button>
                        </HStack>
                    </Alert>
                )}

                {/* Patient Selection */}
                <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor} mb={6}>
                    <FormControl>
                        <FormLabel fontSize="sm" color={mutedColor}>Select Patient</FormLabel>
                        <ReactSelect
                            options={patientOptions}
                            value={selectedPatient}
                            onChange={handlePatientSelect}
                            isClearable
                            isSearchable
                            placeholder="Search patient by name or ID..."
                            styles={selectStyles}
                            formatOptionLabel={(data) => (
                                <Flex justify="space-between" align="center">
                                    <Text fontWeight="medium">{data.label}</Text>
                                    <Text fontSize="sm" color="gray.500">{data.subtitle}</Text>
                                </Flex>
                            )}
                        />
                    </FormControl>
                </Box>

                {/* No Selection State */}
                {!selectedPatient && !preauth && (
                    <Alert status="info" borderRadius="lg" bg={cardBg} borderWidth="1px" borderColor={borderColor}>
                        <AlertIcon />
                        <Text fontSize="sm">Select a patient to load their draft pre-authorization</Text>
                    </Alert>
                )}

                {/* Loading State */}
                {loading && !preauth && (
                    <Box bg={cardBg} p={8} borderRadius="xl" borderWidth="1px" borderColor={borderColor} textAlign="center">
                        <Progress size="xs" isIndeterminate colorScheme="blue" mb={4} />
                        <Text color={mutedColor}>Loading draft pre-authorization...</Text>
                    </Box>
                )}

                {/* Edit Form */}
                {preauth && (
                    <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={6}>
                        {/* Left Column - Form Fields */}
                        <GridItem>
                            <VStack spacing={6} align="stretch">
                                {/* Status Banner */}
                                <Box bg={cardBg} p={4} borderRadius="lg" borderWidth="1px" borderColor={borderColor}>
                                    <Flex direction={{ base: "column", sm: "row" }} justify="space-between" align={{ base: "start", sm: "center" }} gap={4}>
                                        <HStack spacing={3}>
                                            <Badge colorScheme={getStatusColor(preauth.status)} px={3} py={1} borderRadius="full" fontSize="sm">
                                                {preauth.status}
                                            </Badge>
                                            <Text fontSize="sm" color={mutedColor}>ID: {preauth.preauth_id}</Text>
                                        </HStack>
                                    </Flex>
                                </Box>

                                {/* Patient & Admission Info */}
                                <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
                                    <HStack spacing={2} mb={4}>
                                        <Box w="4px" h="20px" bg="blue.500" borderRadius="full" />
                                        <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                                            Patient Information
                                        </Text>
                                    </HStack>

                                    <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4}>
                                        <GridItem>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color={mutedColor}>Patient Name</FormLabel>
                                                <Input
                                                    value={selectedPatient?.label || ''}
                                                    isDisabled
                                                    bg={cardBg}
                                                    borderColor={borderColor}
                                                />
                                            </FormControl>
                                        </GridItem>
                                        <GridItem>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color={mutedColor}>Admission ID</FormLabel>
                                                <Input
                                                    value={preauth.admission_id || ''}
                                                    isDisabled
                                                    bg={cardBg}
                                                    borderColor={borderColor}
                                                />
                                            </FormControl>
                                        </GridItem>
                                    </Grid>
                                </Box>

                                {/* Insurance Details Card */}
                                <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
                                    <HStack spacing={2} mb={4}>
                                        <Box w="4px" h="20px" bg="purple.500" borderRadius="full" />
                                        <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                                            Insurance Details
                                        </Text>
                                    </HStack>

                                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                                        <GridItem>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color={mutedColor}>Insurance Company</FormLabel>
                                                <ReactSelect
                                                    options={companyOptions}
                                                    value={selectedCompany}
                                                    isDisabled={preauth.status !== "DRAFT"}
                                                    placeholder="Select company"
                                                    isClearable
                                                    isSearchable
                                                    styles={selectStyles}
                                                    onChange={async (o) => {
                                                        setSelectedCompany(o);
                                                        setSelectedPlan(null);
                                                        if (o?.value) {
                                                            await loadPlans(o.value);
                                                        } else {
                                                            setPlanOptions([]);
                                                        }
                                                    }}
                                                />
                                            </FormControl>
                                        </GridItem>

                                        <GridItem>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color={mutedColor}>Insurance Plan</FormLabel>
                                                <ReactSelect
                                                    options={planOptions}
                                                    value={selectedPlan}
                                                    isDisabled={preauth.status !== "DRAFT" || !selectedCompany}
                                                    placeholder={selectedCompany ? "Select plan..." : "Select company first"}
                                                    isClearable
                                                    isSearchable
                                                    styles={{
                                                        ...selectStyles,
                                                        control: (provided, state) => ({
                                                            ...selectStyles.control(provided, state),
                                                            backgroundColor: !selectedCompany ? "#F7FAFC" : "white",
                                                            cursor: !selectedCompany ? "not-allowed" : "default"
                                                        })
                                                    }}
                                                    onChange={(o) => {
                                                        setSelectedPlan(o);
                                                        setPreauth({ ...preauth, plan_id: o?.value || "" });
                                                    }}
                                                />
                                            </FormControl>
                                        </GridItem>

                                        <GridItem>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color={mutedColor}>Handler Type</FormLabel>
                                                <Select
                                                    value={preauth.handled_by_type}
                                                    isDisabled={preauth.status !== "DRAFT"}
                                                    onChange={(e) => setPreauth({ ...preauth, handled_by_type: e.target.value })}
                                                    bg={cardBg}
                                                    borderColor={borderColor}
                                                >
                                                    <option value="">Select type</option>
                                                    <option value="TPA">TPA</option>
                                                    <option value="INSURANCE">Insurance Company</option>
                                                    <option value="EMAIL">Email</option>
                                                </Select>
                                            </FormControl>
                                        </GridItem>

                                        <GridItem>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color={mutedColor}>Handler Name</FormLabel>
                                                <Input
                                                    value={preauth.handler_name || ""}
                                                    isDisabled={preauth.status !== "DRAFT"}
                                                    onChange={(e) => setPreauth({ ...preauth, handler_name: e.target.value })}
                                                    placeholder="Handler name"
                                                    bg={cardBg}
                                                    borderColor={borderColor}
                                                />
                                            </FormControl>
                                        </GridItem>
                                    </Grid>
                                </Box>

                                {/* Medical Information Card */}
                                <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
                                    <HStack spacing={2} mb={4}>
                                        <Box w="4px" h="20px" bg="green.500" borderRadius="full" />
                                        <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                                            Medical Information
                                        </Text>
                                    </HStack>

                                    <VStack spacing={4} align="stretch">
                                        <FormControl>
                                            <FormLabel fontSize="sm" color={mutedColor}>Diagnosis</FormLabel>
                                            <Textarea
                                                value={preauth.diagnosis || ""}
                                                isDisabled={preauth.status !== "DRAFT"}
                                                onChange={(e) =>
                                                    setPreauth({ ...preauth, diagnosis: e.target.value })
                                                }
                                                placeholder="Enter diagnosis"
                                                rows={3}
                                                bg={cardBg}
                                                borderColor={borderColor}
                                                _hover={{ borderColor: "gray.400" }}
                                                _focus={{ borderColor: "green.500", boxShadow: "0 0 0 1px green.500" }}
                                                resize="vertical"
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontSize="sm" color={mutedColor}>Proposed Treatment</FormLabel>
                                            <Textarea
                                                value={preauth.proposed_treatment || ""}
                                                isDisabled={preauth.status !== "DRAFT"}
                                                onChange={(e) =>
                                                    setPreauth({ ...preauth, proposed_treatment: e.target.value })
                                                }
                                                placeholder="Enter treatment plan"
                                                rows={3}
                                                bg={cardBg}
                                                borderColor={borderColor}
                                                _hover={{ borderColor: "gray.400" }}
                                                _focus={{ borderColor: "green.500", boxShadow: "0 0 0 1px green.500" }}
                                                resize="vertical"
                                            />
                                        </FormControl>

                                        <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                                            <GridItem>
                                                <FormControl>
                                                    <FormLabel fontSize="sm" color={mutedColor}>Estimated Amount (₹)</FormLabel>
                                                    <NumberInput
                                                        value={preauth.estimated_amount || ""}
                                                        isDisabled={preauth.status !== "DRAFT"}
                                                        onChange={(value) =>
                                                            setPreauth({ ...preauth, estimated_amount: value })
                                                        }
                                                        min={0}
                                                        precision={2}
                                                        size="md"
                                                        width="100%"
                                                    >
                                                        <NumberInputField
                                                            placeholder="Enter amount"
                                                            bg={cardBg}
                                                            borderColor={borderColor}
                                                        />
                                                        <NumberInputStepper>
                                                            <NumberIncrementStepper borderColor={borderColor} />
                                                            <NumberDecrementStepper borderColor={borderColor} />
                                                        </NumberInputStepper>
                                                    </NumberInput>
                                                </FormControl>
                                            </GridItem>
                                        </Grid>
                                    </VStack>

                                    {preauth.status === "DRAFT" && (
                                        <>
                                            <Divider my={6} />
                                            <HStack spacing={3}>
                                                <Button
                                                    leftIcon={<EditIcon />}
                                                    onClick={handleUpdate}
                                                    isLoading={loading}
                                                    loadingText="Updating..."
                                                    colorScheme="blue"
                                                    size="md"
                                                    px={6}
                                                    isDisabled={updateSuccess}
                                                >
                                                    Update Draft
                                                </Button>
                                            </HStack>
                                        </>
                                    )}
                                </Box>

                                {/* Additional Info */}
                                {preauth.status !== "DRAFT" && (
                                    <Alert status="info" borderRadius="lg" bg={cardBg} borderWidth="1px" borderColor={borderColor}>
                                        <InfoIcon mr={2} />
                                        <Text fontSize="sm">This pre-authorization is {preauth.status.toLowerCase()} and cannot be edited</Text>
                                    </Alert>
                                )}
                            </VStack>
                        </GridItem>

                        {/* Right Column - Documents */}
                        <GridItem>
                            <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor} position="sticky" top={4}>
                                <Flex justify="space-between" align="center" mb={5}>
                                    <HStack spacing={2}>
                                        <Box w="4px" h="20px" bg="orange.500" borderRadius="full" />
                                        <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                                            Documents
                                        </Text>
                                    </HStack>
                                    {documents.length > 0 && (
                                        <Badge colorScheme="blue" borderRadius="full" px={2} py={1}>
                                            {documents.length} file{documents.length > 1 ? 's' : ''}
                                        </Badge>
                                    )}
                                </Flex>

                                <VStack spacing={4} align="stretch">
                                    {/* Upload Area */}
                                    {preauth.status === "DRAFT" && (
                                        <>
                                            <Box
                                                border="2px dashed"
                                                borderColor={borderColor}
                                                borderRadius="lg"
                                                p={6}
                                                textAlign="center"
                                                bg={dropzoneBg}
                                                cursor="pointer"
                                                onClick={() => document.getElementById('file-upload').click()}
                                                _hover={{ borderColor: "blue.500", bg: dropzoneHoverBg }}
                                                transition="all 0.2s"
                                            >
                                                <input
                                                    type="file"
                                                    id="file-upload"
                                                    multiple
                                                    onChange={handleFileSelect}
                                                    style={{ display: 'none' }}
                                                    accept=".pdf,.jpg,.jpeg,.png,.gif,.doc,.docx,.xls,.xlsx,.txt"
                                                />
                                                <AttachmentIcon color={mutedColor} boxSize={8} mb={3} />
                                                <Text fontSize="sm" fontWeight="medium" color={textColor}>
                                                    Click to upload documents
                                                </Text>
                                                <Text fontSize="xs" color={mutedColor} mt={2}>
                                                    PDF, Images, Documents (Max 10MB each)
                                                </Text>
                                            </Box>

                                            {/* Selected Files */}
                                            {files.length > 0 && (
                                                <Box borderWidth="1px" borderColor={borderColor} borderRadius="lg" p={4}>
                                                    <Flex justify="space-between" align="center" mb={3}>
                                                        <Text fontSize="sm" fontWeight="medium" color={textColor}>
                                                            Selected ({files.length})
                                                        </Text>
                                                        <Button
                                                            size="xs"
                                                            variant="ghost"
                                                            colorScheme="red"
                                                            onClick={() => setFiles([])}
                                                        >
                                                            Clear all
                                                        </Button>
                                                    </Flex>
                                                    <VStack spacing={2} align="stretch" maxH="200px" overflowY="auto">
                                                        {files.map((file, index) => (
                                                            <Flex key={index} justify="space-between" align="center" p={2} bg={fileItemBg} borderRadius="md">
                                                                <HStack spacing={3} flex={1} minW={0}>
                                                                    <Text fontSize="lg">{getFileIcon(file.name)}</Text>
                                                                    <Text fontSize="sm" isTruncated maxW="150px" color={textColor}>
                                                                        {file.name}
                                                                    </Text>
                                                                    <Text fontSize="xs" color={mutedColor}>
                                                                        ({(file.size / 1024 / 1024).toFixed(2)} MB)
                                                                    </Text>
                                                                </HStack>
                                                                {uploadProgress[file.name] ? (
                                                                    <Progress value={uploadProgress[file.name]} size="xs" width="60px" colorScheme="blue" borderRadius="full" />
                                                                ) : (
                                                                    <IconButton
                                                                        icon={<DeleteIcon />}
                                                                        size="xs"
                                                                        variant="ghost"
                                                                        colorScheme="red"
                                                                        onClick={() => removeFile(index)}
                                                                    />
                                                                )}
                                                            </Flex>
                                                        ))}
                                                    </VStack>
                                                    <Button
                                                        size="sm"
                                                        colorScheme="blue"
                                                        onClick={uploadDocs}
                                                        isLoading={uploading}
                                                        loadingText="Uploading"
                                                        leftIcon={<AttachmentIcon />}
                                                        mt={4}
                                                        width="full"
                                                    >
                                                        Upload {files.length} file{files.length > 1 ? 's' : ''}
                                                    </Button>
                                                </Box>
                                            )}
                                        </>
                                    )}

                                    {/* Document Grid */}
                                    {documents.length > 0 ? (
                                        <SimpleGrid columns={{ base: 1 }} spacing={4}>
                                            {documents.map((doc) => {
                                                const fileName = doc.document_path?.split('/').pop() || 'Document';
                                                return (
                                                    <Card
                                                        key={doc.document_id}
                                                        variant="outline"
                                                        borderRadius="lg"
                                                        overflow="hidden"
                                                        cursor="pointer"
                                                        onClick={() => previewDocument(doc)}
                                                        _hover={{
                                                            shadow: 'md',
                                                            borderColor: 'blue.400',
                                                            transform: 'translateY(-2px)',
                                                            transition: 'all 0.2s'
                                                        }}
                                                    >
                                                        <CardBody p={0}>
                                                            {/* Document Preview Area */}
                                                            <Box
                                                                h="120px"
                                                                bg="gray.50"
                                                                position="relative"
                                                                borderBottom="1px solid"
                                                                borderColor="gray.200"
                                                                display="flex"
                                                                alignItems="center"
                                                                justifyContent="center"
                                                                flexDirection="column"
                                                                gap={2}
                                                            >
                                                                <Box
                                                                    fontSize="48px"
                                                                    lineHeight="1"
                                                                    color={getFileIconColor(fileName)}
                                                                >
                                                                    {getFileIcon(fileName)}
                                                                </Box>

                                                                <Badge
                                                                    colorScheme={getFileBadgeColor(fileName)}
                                                                    variant="solid"
                                                                    px={2}
                                                                    py={0.5}
                                                                    borderRadius="full"
                                                                >
                                                                    {fileName.split('.').pop()?.toUpperCase() || 'FILE'}
                                                                </Badge>

                                                                {/* Delete Button */}
                                                                {preauth.status === "DRAFT" && (
                                                                    <Box
                                                                        position="absolute"
                                                                        top={2}
                                                                        right={2}
                                                                        onClick={(e) => e.stopPropagation()}
                                                                    >
                                                                        <Tooltip label="Delete" hasArrow>
                                                                            <IconButton
                                                                                icon={<DeleteIcon />}
                                                                                size="xs"
                                                                                variant="ghost"
                                                                                colorScheme="red"
                                                                                onClick={() => openDeleteConfirm(doc, fileName)}
                                                                                aria-label="Delete document"
                                                                                isRound
                                                                                bg="whiteAlpha.900"
                                                                                _hover={{ bg: 'red.50' }}
                                                                            />
                                                                        </Tooltip>
                                                                    </Box>
                                                                )}
                                                            </Box>

                                                            {/* Document Info */}
                                                            <Box p={3}>
                                                                <VStack align="start" spacing={1}>
                                                                    <Text fontWeight="bold" fontSize="sm" isTruncated w="full">
                                                                        {fileName}
                                                                    </Text>

                                                                    <HStack spacing={2} w="full" fontSize="xs" color="gray.500">
                                                                        <HStack>
                                                                            <TimeIcon boxSize={3} />
                                                                            <Text>
                                                                                {doc.uploaded_at ? format(new Date(doc.uploaded_at), 'dd MMM yyyy') : 'N/A'}
                                                                            </Text>
                                                                        </HStack>
                                                                        <Text>•</Text>
                                                                        <Text>{formatFileSize(doc.file_size)}</Text>
                                                                    </HStack>

                                                                    {/* Action buttons */}
                                                                    <HStack spacing={2} w="full" pt={1}>
                                                                        <Tooltip label="Preview" hasArrow>
                                                                            <Button
                                                                                size="xs"
                                                                                leftIcon={<ViewIcon />}
                                                                                colorScheme="blue"
                                                                                variant="outline"
                                                                                flex={1}
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    previewDocument(doc);
                                                                                }}
                                                                            >
                                                                                Preview
                                                                            </Button>
                                                                        </Tooltip>
                                                                        <Tooltip label="Download" hasArrow>
                                                                            <IconButton
                                                                                icon={<DownloadIcon />}
                                                                                size="xs"
                                                                                colorScheme="green"
                                                                                variant="outline"
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    handleDownloadDocument(doc);
                                                                                }}
                                                                                aria-label="Download"
                                                                            />
                                                                        </Tooltip>
                                                                    </HStack>
                                                                </VStack>
                                                            </Box>
                                                        </CardBody>
                                                    </Card>
                                                );
                                            })}
                                        </SimpleGrid>
                                    ) : (
                                        <Alert status="info" borderRadius="lg" fontSize="sm" bg={fileItemBg}>
                                            <AlertIcon />
                                            <Text>No documents uploaded yet</Text>
                                        </Alert>
                                    )}
                                </VStack>
                            </Box>
                        </GridItem>
                    </Grid>
                )}

                {/* Document Preview Modal */}
                <Modal isOpen={isPreviewOpen} onClose={handleClosePreview} size="full" motionPreset="scale">
                    <ModalOverlay bg="blackAlpha.800" />
                    <ModalContent bg="gray.900" maxH="100vh">
                        <ModalHeader bg="gray.800" borderBottom="1px solid" borderColor="gray.700">
                            <Flex justify="space-between" align="center">
                                <HStack spacing={3}>
                                    <Box
                                        fontSize="32px"
                                        color={previewDoc ? getFileIconColor(previewDoc.document_path?.split('/').pop() || '') : 'gray.400'}
                                    >
                                        {previewDoc ? getFileIcon(previewDoc.document_path?.split('/').pop() || '') : '📄'}
                                    </Box>
                                    <VStack align="start" spacing={0}>
                                        <Text color="white" fontWeight="bold">Document Preview</Text>
                                        <Text color="gray.400" fontSize="sm">
                                            {previewDoc?.document_path?.split('/').pop() || ''}
                                        </Text>
                                    </VStack>
                                </HStack>
                                <Button
                                    variant="ghost"
                                    onClick={handleClosePreview}
                                    colorScheme="whiteAlpha"
                                    leftIcon={<CloseIcon />}
                                >
                                    Close
                                </Button>
                            </Flex>
                        </ModalHeader>
                        <ModalBody p={0}>
                            <Box h="calc(100vh - 120px)" bg="gray.800">
                                {previewLoading ? (
                                    <Center h="full">
                                        <VStack spacing={4}>
                                            <Spinner size="xl" color="blue.400" thickness="4px" />
                                            <Text color="gray.400">Loading preview...</Text>
                                        </VStack>
                                    </Center>
                                ) : previewDoc && (
                                    <Box h="full">
                                        {/* PDF Preview */}
                                        {previewDoc.document_path?.match(/\.(pdf)$/i) && (
                                            <iframe
                                                src={`${previewDoc.document_path}#toolbar=1&navpanes=1`}
                                                width="100%"
                                                height="100%"
                                                style={{ border: 'none' }}
                                                title="PDF Preview"
                                            />
                                        )}

                                        {/* Image Preview */}
                                        {previewDoc.document_path?.match(/\.(jpg|jpeg|png|gif)$/i) && (
                                            <Center h="full">
                                                <Image
                                                    src={`${previewDoc.document_path}`}
                                                    alt="Document preview"
                                                    maxH="90%"
                                                    maxW="90%"
                                                    objectFit="contain"
                                                    borderRadius="md"
                                                    boxShadow="xl"
                                                />
                                            </Center>
                                        )}

                                        {/* Unsupported Format */}
                                        {![
                                            'pdf', 'jpg', 'jpeg', 'png', 'gif'
                                        ].some(ext => previewDoc.document_path?.toLowerCase().includes(ext)) && (
                                                <Center h="full">
                                                    <VStack spacing={4}>
                                                        <WarningIcon boxSize={12} color="yellow.400" />
                                                        <Text color="white" fontSize="lg">Preview not available for this file type</Text>
                                                        <Text color="gray.400">Please use the download option to view this file</Text>
                                                        <Button
                                                            leftIcon={<DownloadIcon />}
                                                            colorScheme="blue"
                                                            onClick={() => handleDownloadDocument(previewDoc)}
                                                        >
                                                            Download
                                                        </Button>
                                                    </VStack>
                                                </Center>
                                            )}
                                    </Box>
                                )}
                            </Box>
                        </ModalBody>
                    </ModalContent>
                </Modal>

                {/* Delete Confirmation Modal */}
                <Modal isOpen={isDeleteConfirmOpen} onClose={onDeleteConfirmClose} isCentered>
                    <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
                    <ModalContent borderRadius="xl">
                        <ModalHeader borderBottomWidth="1px" borderColor={borderColor}>
                            <HStack spacing={2}>
                                <WarningIcon color="red.500" />
                                <Text>Confirm Delete</Text>
                            </HStack>
                        </ModalHeader>
                        <ModalBody py={6}>
                            <VStack align="stretch" spacing={4}>
                                <Text>
                                    Are you sure you want to delete this document?
                                </Text>
                                {deletingDoc && (
                                    <Box bg={modalBg} p={3} borderRadius="md">
                                        <Text fontSize="sm" fontWeight="medium">{deletingDoc.name}</Text>
                                    </Box>
                                )}
                                <Text fontSize="sm" color={mutedColor}>
                                    This action cannot be undone.
                                </Text>
                            </VStack>
                        </ModalBody>
                        <ModalFooter borderTopWidth="1px" borderColor={borderColor} gap={3}>
                            <Button variant="ghost" onClick={onDeleteConfirmClose}>
                                Cancel
                            </Button>
                            <Button
                                colorScheme="red"
                                onClick={handleDeleteDocument}
                                leftIcon={<DeleteIcon />}
                            >
                                Delete
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default EditPreAuthorization;