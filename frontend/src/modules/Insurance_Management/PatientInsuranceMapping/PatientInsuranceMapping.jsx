import React, { useEffect, useState } from "react";
import {
    Box,
    Container,
    Heading,
    Text,
    Card,
    CardBody,
    FormControl,
    FormLabel,
    Input,
    Button,
    Flex,
    Divider,
    Badge,
    HStack,
    VStack,
    IconButton,
    useToast,
    useDisclosure,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    InputGroup,
    InputLeftElement,
    InputRightElement,
    Progress,
    SimpleGrid,
    Tooltip,
    useBreakpointValue,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    StatArrow,
    FormErrorMessage,
    Alert,
    AlertIcon,
    Spinner,
    Center,
    useColorModeValue,
    Image
} from "@chakra-ui/react";
import {
    AddIcon,
    EditIcon,
    DeleteIcon,
    SearchIcon,
    DownloadIcon,
    RepeatIcon,
    ViewIcon,
    InfoIcon,
    AttachmentIcon,
    TimeIcon,
    CalendarIcon,
    CheckCircleIcon,
    WarningIcon,
} from "@chakra-ui/icons";
import Select from "react-select";
import {
    PatientInsuranceAPI,
    InsuranceMasterAPI,
    InsurancePlanAPI,
    DocumentAPI,
    patientAPI
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

// Custom styles for react-select - Fixed z-index for dropdown
const selectStyles = {
    control: (provided, state) => ({
        ...provided,
        borderRadius: '0.5rem',
        borderColor: state.isFocused ? '#3182ce' : '#e2e8f0',
        boxShadow: state.isFocused ? '0 0 0 1px #3182ce' : 'none',
        '&:hover': {
            borderColor: '#3182ce'
        },
        minHeight: '40px',
        backgroundColor: 'white',
    }),
    menu: (provided) => ({
        ...provided,
        borderRadius: '0.5rem',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        zIndex: 9999,
        position: 'absolute',
    }),
    menuPortal: (provided) => ({
        ...provided,
        zIndex: 9999,
    }),
    option: (provided, state) => ({
        ...provided,
        backgroundColor: state.isSelected ? '#3182ce' : state.isFocused ? '#ebf8ff' : 'white',
        color: state.isSelected ? 'white' : '#1a202c',
        cursor: 'pointer',
        '&:active': {
            backgroundColor: '#3182ce'
        }
    }),
    placeholder: (provided) => ({
        ...provided,
        color: '#a0aec0'
    }),
    singleValue: (provided) => ({
        ...provided,
        color: '#1a202c'
    })
};

const PatientInsuranceMapping = ({ patientId: initialPatientId, patientName: initialPatientName }) => {
    const { user } = useAuth();
    const toast = useToast();
    const { isOpen: isPolicyModalOpen, onOpen: onPolicyModalOpen, onClose: onPolicyModalClose } = useDisclosure();
    const { isOpen: isDocModalOpen, onOpen: onDocModalOpen, onClose: onDocModalClose } = useDisclosure();

    // State for selected patient
    const [selectedPatient, setSelectedPatient] = useState(
        initialPatientId ? { value: initialPatientId, label: initialPatientName } : null
    );
    const [patientOptions, setPatientOptions] = useState([]);
    const [loadingPatients, setLoadingPatients] = useState(false);

    // State for policies
    const [policies, setPolicies] = useState([]);
    const [selectedPolicy, setSelectedPolicy] = useState(null);
    const [policyId, setPolicyId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [formLoading, setFormLoading] = useState(false);
    const [editingPolicy, setEditingPolicy] = useState(null);

    // Master data states
    const [companies, setCompanies] = useState([]);
    const [plans, setPlans] = useState([]);

    // React Select options
    const [companyOptions, setCompanyOptions] = useState([]);
    const [planOptions, setPlanOptions] = useState([]);

    // Document states
    const [documents, setDocuments] = useState([]);
    const [uploadingDocs, setUploadingDocs] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [uploadProgress, setUploadProgress] = useState({});

    // Filter states
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState({ value: "ALL", label: "All Status" });

    // Preview states
    const [previewDocument, setPreviewDocument] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    // Status options for filter
    const statusOptions = [
        { value: "ALL", label: "All Status" },
        { value: "PENDING", label: "Pending" },
        { value: "VERIFIED", label: "Verified" },
        { value: "REJECTED", label: "Rejected" }
    ];

    // Form data
    const [formData, setFormData] = useState({
        patient_id: initialPatientId || null,
        insurance_id: null,
        plan_id: null,
        policy_number: "",
        policy_holder_name: "",
        policy_type: null,
        sum_insured: "",
        declared_balance: "",
        policy_start_date: "",
        policy_end_date: "",
        tpa_name: "",
        tpa_contact: "",
        tpa_email: "",
        tpa_phone: "",
        verification_status: { value: "PENDING", label: "Pending" },
        created_by: user?.id,
        updated_by: user?.id,
    });

    // Form errors
    const [errors, setErrors] = useState({});

    // Policy type options
    const policyTypeOptions = [
        { value: "CASHLESS", label: "Cashless" },
        { value: "REIMBURSEMENT", label: "Reimbursement" }
    ];

    // Verification status options
    const verificationStatusOptions = [
        { value: "PENDING", label: "Pending" },
        { value: "VERIFIED", label: "Verified" },
        { value: "REJECTED", label: "Rejected" }
    ];

    // Responsive values
    const modalSize = useBreakpointValue({ base: "full", md: "4xl" });

    // Colors
    const borderColor = useColorModeValue("gray.200", "gray.600");

    // load patients for dropdown with search
    const loadPatients = async (search = "") => {
        setLoadingPatients(true);
        try {
            const res = await patientAPI.getAllPatients({ search, limit: 50 });
            const patientsData = res.data.patients || res.data.data || [];
            setPatientOptions(patientsData.map(p => ({
                value: p.patient_id,
                label: `${p.first_name} ${p.last_name} ${p.uhid ? `(${p.uhid})` : ''}`,
                data: p
            })));
        } catch (err) {
            toast({
                title: "Error",
                description: "Failed to load patients",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setLoadingPatients(false);
        }
    };

    // load insurance companies
    const loadInsuranceCompanies = async () => {
        try {
            const companyRes = await InsuranceMasterAPI.getAllInsurances();

            let companiesData = [];
            if (companyRes.data && companyRes.data.data) {
                companiesData = companyRes.data.data;
            } else if (companyRes.data && Array.isArray(companyRes.data)) {
                companiesData = companyRes.data;
            } else if (Array.isArray(companyRes)) {
                companiesData = companyRes;
            }

            setCompanies(companiesData);

            // Transform to react-select options
            setCompanyOptions(companiesData.map(c => ({
                value: c.insurance_id,
                label: c.company_name,
                data: c
            })));
        } catch (err) {
            console.error("Error loading companies:", err);
            toast({
                title: "Warning",
                description: "Failed to load insurance companies",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        }
    };
    // load policies for selected patient
    const loadPatientPolicies = async () => {
        const patientIdToUse = selectedPatient?.value || initialPatientId;
        if (!patientIdToUse) {
            setPolicies([]);
            return;
        }

        setLoading(true);
        try {
            const policiesRes = await PatientInsuranceAPI.getPoliciesByPatient(patientIdToUse);

            let policiesData = [];
            if (policiesRes.data && policiesRes.data.data) {
                policiesData = policiesRes.data.data;
            } else if (policiesRes.data && Array.isArray(policiesRes.data)) {
                policiesData = policiesRes.data;
            } else if (Array.isArray(policiesRes)) {
                policiesData = policiesRes;
            }

            setPolicies(policiesData);
        } catch (err) {
            console.error("Error loading policies:", err);
            toast({
                title: "Error",
                description: "Failed to load patient policies",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // Load initial patients for dropdown
        loadPatients();
        // Load insurance companies once when component mounts
        loadInsuranceCompanies();
    }, []);

    // Load policies when patient is selected (either from props or dropdown)
    useEffect(() => {
        loadPatientPolicies();
    }, [selectedPatient, initialPatientId]);

    /// Load plans when insurance company is selected in the form
    const loadPlans = async (insurance_id) => {
        if (!insurance_id) {
            setPlans([]);
            setPlanOptions([]);
            return;
        }
        try {
            const res = await InsurancePlanAPI.getPlansByInsuranceId(insurance_id);
            const plansData = res.data.data || [];
            setPlans(plansData);

            const options = plansData.map(p => ({
                value: p.plan_id,
                label: p.plan_name,
                data: p
            }));

            setPlanOptions(options);
        } catch (err) {
            toast({
                title: "Error",
                description: "Failed to load plans",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        }
    };
    // Load documents for selected policy
    const loadDocuments = async (policyId) => {
        if (!policyId) return;

        try {
            const res = await DocumentAPI.getDocumentsByPolicyId(policyId);

            // Handle different response structures and empty responses
            let documentsData = [];

            if (res.data && res.data.data) {
                documentsData = res.data.data;
            } else if (res.data && Array.isArray(res.data)) {
                documentsData = res.data;
            } else if (Array.isArray(res)) {
                documentsData = res;
            }

            setDocuments(documentsData);

            // Silently handle empty results
            if (documentsData.length === 0) {
                console.log("No documents found for this policy");
            }

        } catch (err) {
            console.error("Error loading documents:", err);

            // Check if it's a 404 error (no documents found)
            if (err.response?.status === 404) {
                // This likely means no documents exist - set empty array
                setDocuments([]);
                console.log("No documents found for this policy (404 response)");
            } else {
                // Only show error toast for actual errors, not for empty results
                toast({
                    title: "Error",
                    description: "Failed to load documents",
                    status: "error",
                    duration: 3000,
                    isClosable: true,
                    position: "top-right",
                });
            }
        }
    };
    // Handle form field changes
    const handleChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
    };

    const handlePatientChange = (selected) => {
        setSelectedPatient(selected);
        setFormData(prev => ({ ...prev, patient_id: selected?.value || null }));

        // Clear form errors for patient
        if (errors.patient_id) setErrors((prev) => ({ ...prev, patient_id: "" }));
    };

    const handleCompanyChange = (selected) => {
        setFormData({
            ...formData,
            insurance_id: selected,
            plan_id: null
        });
        if (selected) {
            loadPlans(selected.value);
        } else {
            setPlans([]);
            setPlanOptions([]);
        }
        if (errors.insurance_id) setErrors((prev) => ({ ...prev, insurance_id: "" }));
    };

    const validate = () => {
        const e = {};
        if (!formData.patient_id) e.patient_id = "Patient is required";
        if (!formData.insurance_id) e.insurance_id = "Insurance company is required";
        if (!formData.plan_id) e.plan_id = "Plan is required";
        if (!formData.policy_number?.trim()) e.policy_number = "Policy number is required";
        if (!formData.policy_type) e.policy_type = "Policy type is required";
        if (!formData.sum_insured) e.sum_insured = "Sum insured is required";
        else if (isNaN(formData.sum_insured) || Number(formData.sum_insured) <= 0) {
            e.sum_insured = "Sum insured must be a positive number";
        }
        if (!formData.policy_start_date) e.policy_start_date = "Policy start date is required";
        if (!formData.policy_end_date) e.policy_end_date = "Policy end date is required";
        if (formData.policy_start_date && formData.policy_end_date) {
            if (new Date(formData.policy_end_date) <= new Date(formData.policy_start_date)) {
                e.policy_end_date = "End date must be after start date";
            }
        }
        setErrors(e);
        return Object.keys(e).length === 0;
    };
    //
    const handleSavePolicy = async () => {
        if (!validate()) return;
        setFormLoading(true);

        // Transform data for API
        const apiData = {
            patient_id: formData.patient_id,
            insurance_id: formData.insurance_id?.value,
            plan_id: formData.plan_id?.value,
            policy_number: formData.policy_number,
            policy_holder_name: formData.policy_holder_name,
            policy_type: formData.policy_type?.value,
            sum_insured: Number(formData.sum_insured),
            declared_balance: formData.declared_balance ? Number(formData.declared_balance) : null,
            policy_start_date: formData.policy_start_date,
            policy_end_date: formData.policy_end_date,
            tpa_name: formData.tpa_name,
            tpa_contact: formData.tpa_contact,
            tpa_email: formData.tpa_email,
            tpa_phone: formData.tpa_phone,
            verification_status: formData.verification_status?.value,
            created_by: user?.id,
            updated_by: user?.id,
        };

        try {
            let res;
            if (editingPolicy) {
                res = await PatientInsuranceAPI.updatePolicy(editingPolicy.patient_insurance_id, apiData);
                toast({
                    title: "Success",
                    description: "Policy updated successfully",
                    status: "success",
                    duration: 3000,
                    isClosable: true,
                    position: "top-right",
                });
            } else {
                console.log("Creating policy with data:", apiData);

                res = await PatientInsuranceAPI.createPolicy(apiData);
                toast({
                    title: "Success",
                    description: "Policy saved successfully",
                    status: "success",
                    duration: 3000,
                    isClosable: true,
                    position: "top-right",
                });
            }

            const newPolicyId = res.data.data.patient_insurance_id;
            setPolicyId(newPolicyId);
            setSelectedPolicy(res.data.data);

            onPolicyModalClose();

            // Update selected patient if it was set in the modal and not already selected
            if (formData.patient_id && !selectedPatient && !initialPatientId) {
                // Find and set the patient
                const patient = patientOptions.find(p => p.value === formData.patient_id);
                if (patient) {
                    setSelectedPatient(patient);
                }
            }

            // Reload policies after saving
            loadPatientPolicies();

            resetForm();
        } catch (err) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to save policy",
                status: "error",
                duration: 5000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setFormLoading(false);
        }
    };

    // Function to handle editing a policy
    const handleEditPolicy = async (policy) => {
        setEditingPolicy(policy);
        console.log("Editing policy:", policy);

        const formatDateForInput = (dateString) => {
            if (!dateString) return "";
            const date = new Date(dateString);
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        const selectedCompany = companyOptions.find(c => c.value === policy.insurance_id);

        setFormData({
            patient_id: policy.patient_id,
            insurance_id: selectedCompany || null,
            plan_id: null,
            policy_number: policy.policy_number || "",
            policy_holder_name: policy.policy_holder_name || "",
            policy_type: policyTypeOptions.find(t => t.value === policy.policy_type) || null,
            sum_insured: policy.sum_insured || "",
            declared_balance: policy.declared_balance || "",
            policy_start_date: formatDateForInput(policy.policy_start_date),
            policy_end_date: formatDateForInput(policy.policy_end_date),
            tpa_name: policy.tpa_name || "",
            tpa_contact: policy.tpa_contact_person || "",
            tpa_email: policy.tpa_email || "",
            tpa_phone: policy.tpa_phone_number || "",
            verification_status: verificationStatusOptions.find(s => s.value === policy.verification_status) ||
                verificationStatusOptions[0],
            created_by: policy.created_by,
            updated_by: user?.id,
        });

        if (policy.insurance_id) {
            try {
                const res = await InsurancePlanAPI.getPlansByInsuranceId(policy.insurance_id);
                const plansData = res.data.data || [];

                const options = plansData.map(p => ({
                    value: p.plan_id,
                    label: p.plan_name,
                    data: p
                }));

                setPlanOptions(options);
                const selectedPlan = options.find(p => p.value === policy.plan_id);
                setFormData(prev => ({
                    ...prev,
                    plan_id: selectedPlan || null
                }));

            } catch (err) {
                console.error("Error loading plans:", err);
                toast({
                    title: "Error",
                    description: "Failed to load plans",
                    status: "error",
                    duration: 3000,
                    isClosable: true,
                    position: "top-right",
                });
            }
        }

        onPolicyModalOpen();
    };

    // view documents
    const handleViewDocuments = async (policy) => {
        setSelectedPolicy(policy);
        setPolicyId(policy.patient_insurance_id);

        setDocuments([]);
        onDocModalOpen();

        await loadDocuments(policy.patient_insurance_id);
    };

    // const handleViewDocument = (document) => {
    //     // Get the document URL from document_path
    //     const docUrl = document.document_path || document.url;

    //     if (docUrl) {
    //         window.open(docUrl, '_blank', 'noopener,noreferrer');
    //     } else {
    //         toast({
    //             title: "Error",
    //             description: "Document URL not available",
    //             status: "error",
    //             duration: 3000,
    //             isClosable: true,
    //             position: "top-right",
    //         });
    //     }
    // };

    // direct download document
    const handleDownloadDocument = async (document) => {
        try {
            const docUrl = document.document_path || document.url;
            if (!docUrl) {
                throw new Error("Document URL not available");
            }

            const response = await fetch(docUrl);
            const blob = await response.blob();

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = document.file_name || 'document.pdf';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            toast({
                title: "Success",
                description: "Document download started",
                status: "success",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } catch (err) {
            console.error("Error downloading document:", err);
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

    // document upload handler
    const handleFileSelect = (event) => {
        const files = Array.from(event.target.files);
        setSelectedFiles(prev => [...prev, ...files]);
    };

    const removeSelectedFile = (index) => {
        setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleUploadDocuments = async () => {
        if (selectedFiles.length === 0 || !policyId) return;

        setUploadingDocs(true);

        try {
            const formData = new FormData();

            formData.append("policy_id", policyId);
            formData.append("uploaded_by", user?.id);

            selectedFiles.forEach((file) => {
                formData.append("documents", file);
            });

            await DocumentAPI.uploadDocument(formData);

            toast({
                title: "Success",
                description: `${selectedFiles.length} document(s) uploaded successfully`,
                status: "success",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });

            setSelectedFiles([]);
            setUploadProgress({});
            loadDocuments(policyId);
        } catch (err) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to upload documents",
                status: "error",
                duration: 5000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setUploadingDocs(false);
        }
    };

    // document delete handler with confirmation
    const handleDeleteDocument = async (documentId, documentName) => {
        toast({
            title: "Delete Document",
            description: `Are you sure you want to delete "${documentName}"?`,
            status: "warning",
            duration: null,
            isClosable: true,
            position: "top-right",
            render: ({ onClose }) => (
                <Box
                    bg="white"
                    p={4}
                    borderRadius="lg"
                    boxShadow="xl"
                    border="1px solid"
                    borderColor="red.200"
                >
                    <VStack align="stretch" spacing={3}>
                        <HStack>
                            <WarningIcon color="red.500" boxSize={5} />
                            <Text fontWeight="bold" color="red.600">Confirm Delete</Text>
                        </HStack>
                        <Text>Are you sure you want to delete "{documentName}"?</Text>
                        <Text fontSize="sm" color="gray.600">This action cannot be undone.</Text>
                        <HStack spacing={3} justify="flex-end">
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={onClose}
                            >
                                Cancel
                            </Button>
                            <Button
                                size="sm"
                                colorScheme="red"
                                onClick={async () => {
                                    onClose();
                                    try {
                                        await DocumentAPI.deleteDocument(documentId);
                                        toast({
                                            title: "Success",
                                            description: "Document deleted successfully",
                                            status: "success",
                                            duration: 3000,
                                            isClosable: true,
                                            position: "top-right",
                                        });
                                        loadDocuments(policyId);
                                    } catch (err) {
                                        toast({
                                            title: "Error",
                                            description: "Failed to delete document",
                                            status: "error",
                                            duration: 5000,
                                            isClosable: true,
                                            position: "top-right",
                                        });
                                    }
                                }}
                            >
                                Delete
                            </Button>
                        </HStack>
                    </VStack>
                </Box>
            ),
        });
    };

    // policy delete handler with confirmation
    const handleDeletePolicy = async (policyId, policyNumber) => {
        toast({
            title: "Delete Policy",
            description: `Are you sure you want to delete policy "${policyNumber}"?`,
            status: "warning",
            duration: null,
            isClosable: true,
            position: "top-right",
            render: ({ onClose }) => (
                <Box
                    bg="white"
                    p={4}
                    borderRadius="lg"
                    boxShadow="xl"
                    border="1px solid"
                    borderColor="red.200"
                >
                    <VStack align="stretch" spacing={3}>
                        <HStack>
                            <WarningIcon color="red.500" boxSize={5} />
                            <Text fontWeight="bold" color="red.600">Confirm Delete</Text>
                        </HStack>
                        <Text>Are you sure you want to delete policy "{policyNumber}"?</Text>
                        <Text fontSize="sm" color="gray.600">This will also delete all associated documents. This action cannot be undone.</Text>
                        <HStack spacing={3} justify="flex-end">
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={onClose}
                            >
                                Cancel
                            </Button>
                            <Button
                                size="sm"
                                colorScheme="red"
                                onClick={async () => {
                                    onClose();
                                    try {
                                        await PatientInsuranceAPI.deletePolicy(policyId);
                                        toast({
                                            title: "Success",
                                            description: "Policy deleted successfully",
                                            status: "success",
                                            duration: 3000,
                                            isClosable: true,
                                            position: "top-right",
                                        });
                                        loadPatientPolicies();
                                    } catch (err) {
                                        toast({
                                            title: "Error",
                                            description: "Failed to delete policy",
                                            status: "error",
                                            duration: 5000,
                                            isClosable: true,
                                            position: "top-right",
                                        });
                                    }
                                }}
                            >
                                Delete
                            </Button>
                        </HStack>
                    </VStack>
                </Box>
            ),
        });
    };

    // document preview handler
    const handlePreviewDocument = async (document) => {
        setPreviewLoading(true);
        setPreviewDocument(document);

        const docUrl = document.document_path || document.url;
        const fileExt = document.file_name?.split('.').pop()?.toLowerCase();
        const isPreviewable = ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'txt'].includes(fileExt);

        if (!isPreviewable) {
            window.open(docUrl, '_blank');
            setPreviewDocument(null);
        }

        setPreviewLoading(false);
    };

    const handleClosePreview = () => {
        setPreviewDocument(null);
    };

    // Reset form to initial state
    const resetForm = () => {
        setFormData({
            patient_id: selectedPatient?.value || initialPatientId || null,
            insurance_id: null,
            plan_id: null,
            policy_number: "",
            policy_holder_name: "",
            policy_type: null,
            sum_insured: "",
            declared_balance: "",
            policy_start_date: "",
            policy_end_date: "",
            tpa_name: "",
            tpa_contact: "",
            tpa_email: "",
            tpa_phone: "",
            verification_status: { value: "PENDING", label: "Pending" },
            created_by: user?.id,
            updated_by: user?.id,
        });
        setEditingPolicy(null);
        setErrors({});
        setPlans([]);
        setPlanOptions([]);
    };

    // When "Add New Policy" button is clicked, reset the form and open the modal
    const handleAddPolicyClick = () => {
        resetForm();
        if (!selectedPatient && !initialPatientId) {
            setFormData(prev => ({ ...prev, patient_id: null }));
        }
        onPolicyModalOpen();
    };

    // Filter policies based on search term and status filter
    const filteredPolicies = policies.filter(policy => {
        const matchesSearch =
            policy.policy_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            policy.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            policy.plan_name?.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesStatus = statusFilter.value === "ALL" || policy.verification_status === statusFilter.value;

        return matchesSearch && matchesStatus;
    });

    const activePolicies = policies.filter(p => {
        const endDate = new Date(p.policy_end_date);
        return endDate >= new Date();
    }).length;

    const totalSumInsured = policies.reduce((sum, p) => sum + (Number(p.sum_insured) || 0), 0);
    const verifiedPolicies = policies.filter(p => p.verification_status === "VERIFIED").length;

    const currentPatientName = selectedPatient?.label?.split('(')[0].trim() || initialPatientName;

    const getFileIcon = (filename) => {
        const ext = filename?.split('.').pop()?.toLowerCase();
        switch (ext) {
            case 'pdf':
                return <AttachmentIcon color="red.500" />;
            case 'doc':
            case 'docx':
                return <AttachmentIcon color="blue.500" />;
            case 'xls':
            case 'xlsx':
                return <AttachmentIcon color="green.500" />;
            case 'jpg':
            case 'jpeg':
            case 'png':
            case 'gif':
                return <AttachmentIcon color="purple.500" />;
            default:
                return <AttachmentIcon color="gray.500" />;
        }
    };

    // Format file size
    const formatFileSize = (bytes) => {
        if (!bytes) return '0 KB';
        const kb = bytes / 1024;
        if (kb < 1024) return `${kb.toFixed(2)} KB`;
        return `${(kb / 1024).toFixed(2)} MB`;
    };

    // render
    if (loading && policies.length === 0 && (initialPatientId || selectedPatient)) {
        return (
            <Container maxW="container.xl" py={6}>
                <Center h="200px">
                    <VStack spacing={4}>
                        <Spinner size="xl" color="blue.500" thickness="4px" />
                        <Text color="gray.600">Loading patient insurance data...</Text>
                    </VStack>
                </Center>
            </Container>
        );
    }

    return (
        <Box bg="gray.50" minH="100vh" py={6}>
            <Container maxW="container.xl">
                {/* Header */}
                <Flex
                    direction={{ base: "column", md: "row" }}
                    justify="space-between"
                    align={{ base: "start", md: "center" }}
                    mb={6}
                    gap={4}
                >
                    <Box>
                        <Heading size="lg" color="gray.800">Patient Insurance Mapping</Heading>
                        <Text color="gray.600" fontSize="md" mt={1}>
                            {currentPatientName
                                ? `Managing policies for: ${currentPatientName}`
                                : 'Select a patient from the dropdown below to view their policies'}
                        </Text>
                    </Box>
                    <Button
                        leftIcon={<AddIcon />}
                        colorScheme="blue"
                        onClick={handleAddPolicyClick}
                        size="lg"
                        boxShadow="md"
                        _hover={{ transform: 'translateY(-2px)', boxShadow: 'lg' }}
                        transition="all 0.2s"
                        minW="200px"
                    >
                        Add New Policy
                    </Button>
                </Flex>

                {/* Patient Selection Dropdown for Main View */}
                <Card mb={6} borderRadius="lg" boxShadow="sm">
                    <CardBody>
                        <FormControl>
                            <FormLabel fontWeight="medium" color="gray.700">
                                Select Patient to View Policies
                            </FormLabel>
                            <Select
                                value={selectedPatient}
                                onChange={handlePatientChange}
                                options={patientOptions}
                                styles={selectStyles}
                                placeholder="Search and select patient by name or UHID..."
                                isClearable
                                isSearchable
                                isLoading={loadingPatients}
                                onInputChange={(inputValue) => {
                                    if (inputValue.length > 2) {
                                        loadPatients(inputValue);
                                    }
                                }}
                                menuPortalTarget={document.body}
                            />
                        </FormControl>
                    </CardBody>
                </Card>

                {/* Show message if no patient selected */}
                {!initialPatientId && !selectedPatient && (
                    <Alert
                        status="info"
                        borderRadius="lg"
                        mb={6}
                        variant="subtle"
                        bg="blue.50"
                        border="1px solid"
                        borderColor="blue.200"
                    >
                        <AlertIcon color="blue.500" />
                        <Text color="blue.700" fontWeight="medium">
                            Please select a patient from the dropdown above to view their insurance policies.
                        </Text>
                    </Alert>
                )}

                {/* Only show stats and policies if patient is selected */}
                {(initialPatientId || selectedPatient) && (
                    <>
                        {/* Stats Cards */}
                        <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={4} mb={6}>
                            <Card bg="white" boxShadow="sm" borderRadius="lg">
                                <CardBody>
                                    <Stat>
                                        <StatLabel color="gray.500">Total Policies</StatLabel>
                                        <StatNumber fontSize="3xl" color="blue.600">{policies.length}</StatNumber>
                                        <StatHelpText>
                                            <StatArrow type={activePolicies > 0 ? "increase" : "decrease"} />
                                            Active: {activePolicies}
                                        </StatHelpText>
                                    </Stat>
                                </CardBody>
                            </Card>

                            <Card bg="white" boxShadow="sm" borderRadius="lg">
                                <CardBody>
                                    <Stat>
                                        <StatLabel color="gray.500">Total Sum Insured</StatLabel>
                                        <StatNumber fontSize="3xl" color="green.600">
                                            ₹{totalSumInsured.toLocaleString()}
                                        </StatNumber>
                                        <StatHelpText>Across all policies</StatHelpText>
                                    </Stat>
                                </CardBody>
                            </Card>

                            <Card bg="white" boxShadow="sm" borderRadius="lg">
                                <CardBody>
                                    <Stat>
                                        <StatLabel color="gray.500">Verified Policies</StatLabel>
                                        <StatNumber fontSize="3xl" color="purple.600">{verifiedPolicies}</StatNumber>
                                        <StatHelpText>
                                            <StatArrow type={verifiedPolicies > 0 ? "increase" : "decrease"} />
                                            {Math.round((verifiedPolicies / (policies.length || 1)) * 100)}% verified
                                        </StatHelpText>
                                    </Stat>
                                </CardBody>
                            </Card>

                            <Card bg="white" boxShadow="sm" borderRadius="lg">
                                <CardBody>
                                    <Stat>
                                        <StatLabel color="gray.500">Documents</StatLabel>
                                        <StatNumber fontSize="3xl" color="orange.600">
                                            {documents.length}
                                        </StatNumber>
                                        <StatHelpText>Uploaded</StatHelpText>
                                    </Stat>
                                </CardBody>
                            </Card>
                        </SimpleGrid>

                        {/* Filters */}
                        <Card mb={6} borderRadius="lg" boxShadow="sm">
                            <CardBody>
                                <Flex direction={{ base: "column", md: "row" }} gap={4}>
                                    <InputGroup flex={2}>
                                        <InputLeftElement>
                                            <SearchIcon color="gray.400" />
                                        </InputLeftElement>
                                        <Input
                                            placeholder="Search by policy number, company, plan..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            borderRadius="lg"
                                            bg="white"
                                        />
                                        {searchTerm && (
                                            <InputRightElement>
                                                <IconButton
                                                    icon={<DeleteIcon />}
                                                    size="xs"
                                                    variant="ghost"
                                                    onClick={() => setSearchTerm("")}
                                                    aria-label="Clear search"
                                                />
                                            </InputRightElement>
                                        )}
                                    </InputGroup>
                                    <Box w={{ base: "full", md: "200px" }}>
                                        <Select
                                            value={statusFilter}
                                            onChange={setStatusFilter}
                                            options={statusOptions}
                                            styles={selectStyles}
                                            placeholder="Filter by status"
                                            isClearable={false}
                                            menuPortalTarget={document.body}
                                        />
                                    </Box>
                                    <Tooltip label="Refresh data">
                                        <IconButton
                                            icon={<RepeatIcon />}
                                            onClick={loadPatientPolicies}
                                            variant="outline"
                                            borderRadius="lg"
                                        />
                                    </Tooltip>
                                </Flex>
                            </CardBody>
                        </Card>

                        {/* Policies List */}
                        {filteredPolicies.length === 0 ? (
                            <Card borderRadius="lg" boxShadow="sm">
                                <CardBody py={12}>
                                    <VStack spacing={4}>
                                        <InfoIcon boxSize={12} color="gray.400" />
                                        <Heading size="md" color="gray.500">No Insurance Policies Found</Heading>
                                        <Text color="gray.500" textAlign="center">
                                            This patient doesn't have any insurance policies yet.<br />
                                            Click "Add New Policy" to create the first policy.
                                        </Text>
                                        <Button
                                            leftIcon={<AddIcon />}
                                            colorScheme="blue"
                                            onClick={handleAddPolicyClick}
                                            mt={2}
                                        >
                                            Add New Policy
                                        </Button>
                                    </VStack>
                                </CardBody>
                            </Card>
                        ) : (
                            <VStack spacing={4}>
                                {filteredPolicies.map((policy) => (
                                    <Card
                                        key={policy.patient_insurance_id}
                                        w="full"
                                        borderRadius="lg"
                                        boxShadow="sm"
                                        _hover={{ boxShadow: 'md', transform: 'translateY(-2px)' }}
                                        transition="all 0.2s"
                                        borderLeft="8px solid"
                                        borderLeftColor={
                                            policy.verification_status === "VERIFIED" ? "green.400" :
                                                policy.verification_status === "REJECTED" ? "red.400" : "yellow.400"
                                        }
                                    >
                                        <CardBody>
                                            <Flex direction={{ base: "column", lg: "row" }} justify="space-between" gap={4}>
                                                {/* Policy Info */}
                                                <VStack align="start" spacing={3} flex={2}>
                                                    <HStack spacing={3} wrap="wrap">
                                                        <Badge
                                                            colorScheme={
                                                                policy.verification_status === "VERIFIED" ? "green" :
                                                                    policy.verification_status === "REJECTED" ? "red" : "yellow"
                                                            }
                                                            fontSize="sm"
                                                            px={3}
                                                            py={1}
                                                            borderRadius="full"
                                                            textTransform="uppercase"
                                                        >
                                                            {policy.verification_status}
                                                        </Badge>
                                                        <Badge colorScheme="blue" variant="outline" px={3} py={1}>
                                                            {policy.policy_type}
                                                        </Badge>
                                                    </HStack>

                                                    <Box>
                                                        <Heading size="md" color="gray.800">{policy.company_name}</Heading>
                                                        <Text color="gray.600" fontSize="sm" mt={1}>{policy.plan_name}</Text>
                                                    </Box>

                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full" mt={2}>
                                                        <HStack>
                                                            <Badge colorScheme="purple" variant="subtle" px={2}>Policy #</Badge>
                                                            <Text fontWeight="medium" fontSize="sm">{policy.policy_number}</Text>
                                                        </HStack>
                                                        <HStack>
                                                            <Badge colorScheme="green" variant="subtle" px={2}>Sum Insured</Badge>
                                                            <Text fontWeight="bold" color="green.600" fontSize="sm">
                                                                ₹{Number(policy.sum_insured).toLocaleString()}
                                                            </Text>
                                                        </HStack>
                                                        <HStack spacing={2}>
                                                            <CalendarIcon color="gray.400" boxSize={4} />
                                                            <Text fontSize="sm" color="gray.600">
                                                                {new Date(policy.policy_start_date).toLocaleDateString('en-GB')} - {new Date(policy.policy_end_date).toLocaleDateString('en-GB')}
                                                            </Text>
                                                        </HStack>
                                                        <HStack spacing={2}>
                                                            <TimeIcon color="gray.400" boxSize={4} />
                                                            <Text fontSize="sm" color="gray.600">
                                                                {policy.tpa_name || 'No TPA'}
                                                            </Text>
                                                        </HStack>
                                                    </SimpleGrid>
                                                </VStack>

                                                {/* Actions */}
                                                <VStack spacing={3} align="stretch" justify="center" minW="140px">
                                                    <Button
                                                        leftIcon={<ViewIcon />}
                                                        colorScheme="blue"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleViewDocuments(policy)}
                                                        w="full"
                                                    >
                                                        Documents
                                                    </Button>
                                                    <HStack spacing={2} justify="center">
                                                        <Tooltip label="Edit Policy" hasArrow>
                                                            <IconButton
                                                                icon={<EditIcon />}
                                                                size="sm"
                                                                colorScheme="green"
                                                                variant="ghost"
                                                                onClick={() => handleEditPolicy(policy)}
                                                                aria-label="Edit policy"
                                                            />
                                                        </Tooltip>
                                                        <Tooltip label="Delete Policy" hasArrow>
                                                            <IconButton
                                                                icon={<DeleteIcon />}
                                                                size="sm"
                                                                colorScheme="red"
                                                                variant="ghost"
                                                                onClick={() => handleDeletePolicy(policy.patient_insurance_id, policy.policy_number)}
                                                                aria-label="Delete policy"
                                                            />
                                                        </Tooltip>
                                                    </HStack>
                                                </VStack>
                                            </Flex>
                                        </CardBody>
                                    </Card>
                                ))}
                            </VStack>
                        )}
                    </>
                )}

                {/* Policy Form Modal - Patient dropdown inside modal */}
                <Modal
                    isOpen={isPolicyModalOpen}
                    onClose={onPolicyModalClose}
                    size={modalSize}
                    isCentered
                    scrollBehavior="inside"
                    motionPreset="scale"
                >
                    <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
                    <ModalContent borderRadius="xl" maxH="90vh" boxShadow="2xl">
                        <ModalHeader bg="blue.50" borderTopRadius="xl" py={4}>
                            <HStack spacing={3}>
                                <Box bg="blue.500" p={2} borderRadius="md">
                                    {editingPolicy ? (
                                        <EditIcon color="white" boxSize={5} />
                                    ) : (
                                        <AddIcon color="white" boxSize={5} />
                                    )}
                                </Box>
                                <VStack align="start" spacing={0}>
                                    <Text fontSize="xl" fontWeight="bold" color="gray.800">
                                        {editingPolicy ? "Edit Insurance Policy" : "Add New Insurance Policy"}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                        {editingPolicy ? "Update the policy details below" : "Fill in the policy details below"}
                                    </Text>
                                </VStack>
                            </HStack>
                        </ModalHeader>

                        <ModalBody py={6} px={{ base: 4, md: 6 }} overflowY="auto">
                            <VStack spacing={6} align="stretch">
                                {/* Patient Selection Section */}
                                <Box>
                                    <Heading size="sm" color="blue.600" mb={4} display="flex" alignItems="center">
                                        <Box w={1} h={5} bg="blue.500" borderRadius="full" mr={2} />
                                        Patient Information
                                    </Heading>
                                    <FormControl isRequired isInvalid={errors.patient_id}>
                                        <FormLabel fontWeight="medium" color="gray.700">
                                            Select Patient
                                        </FormLabel>
                                        <Select
                                            value={selectedPatient}
                                            onChange={handlePatientChange}
                                            options={patientOptions}
                                            styles={selectStyles}
                                            placeholder="Search and select patient by name or UHID..."
                                            isClearable
                                            isSearchable
                                            isLoading={loadingPatients}
                                            onInputChange={(inputValue) => {
                                                if (inputValue.length > 2) {
                                                    loadPatients(inputValue);
                                                }
                                            }}
                                            menuPortalTarget={document.body}
                                        />
                                        <FormErrorMessage>{errors.patient_id}</FormErrorMessage>
                                        {!selectedPatient && !editingPolicy && (
                                            <Text fontSize="sm" color="blue.500" mt={1}>
                                                👆 Start by selecting a patient
                                            </Text>
                                        )}
                                    </FormControl>
                                </Box>

                                <Divider borderColor="gray.200" />

                                {/* Insurance Details Section */}
                                <Box>
                                    <Heading size="sm" color="blue.600" mb={4} display="flex" alignItems="center">
                                        <Box w={1} h={5} bg="blue.500" borderRadius="full" mr={2} />
                                        Insurance Details
                                    </Heading>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                        <FormControl isRequired isInvalid={errors.insurance_id}>
                                            <FormLabel fontWeight="medium" color="gray.700">Insurance Company</FormLabel>
                                            <Select
                                                value={formData.insurance_id}
                                                onChange={handleCompanyChange}
                                                options={companyOptions}
                                                styles={selectStyles}
                                                placeholder="Search and select company..."
                                                isClearable
                                                isSearchable
                                                menuPortalTarget={document.body}
                                            />
                                            <FormErrorMessage>{errors.insurance_id}</FormErrorMessage>
                                        </FormControl>

                                        <FormControl isRequired isInvalid={errors.plan_id}>
                                            <FormLabel fontWeight="medium" color="gray.700">Plan</FormLabel>
                                            <Select
                                                value={formData.plan_id}
                                                onChange={(selected) => handleChange("plan_id", selected)}
                                                options={planOptions}
                                                styles={selectStyles}
                                                placeholder="Search and select plan..."
                                                isClearable
                                                isSearchable
                                                isDisabled={!formData.insurance_id}
                                                menuPortalTarget={document.body}
                                            />
                                            <FormErrorMessage>{errors.plan_id}</FormErrorMessage>
                                        </FormControl>

                                        <FormControl isRequired isInvalid={errors.policy_type}>
                                            <FormLabel fontWeight="medium" color="gray.700">Policy Type</FormLabel>
                                            <Select
                                                value={formData.policy_type}
                                                onChange={(selected) => handleChange("policy_type", selected)}
                                                options={policyTypeOptions}
                                                styles={selectStyles}
                                                placeholder="Select policy type..."
                                                isClearable
                                                isSearchable
                                                menuPortalTarget={document.body}
                                            />
                                            <FormErrorMessage>{errors.policy_type}</FormErrorMessage>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">Verification Status</FormLabel>
                                            <Select
                                                value={formData.verification_status}
                                                onChange={(selected) => handleChange("verification_status", selected)}
                                                options={verificationStatusOptions}
                                                styles={selectStyles}
                                                placeholder="Select status..."
                                                isClearable={false}
                                                isSearchable
                                                menuPortalTarget={document.body}
                                            />
                                        </FormControl>
                                    </SimpleGrid>
                                </Box>

                                <Divider borderColor="gray.200" />

                                {/* Policy Details Section */}
                                <Box>
                                    <Heading size="sm" color="blue.600" mb={4} display="flex" alignItems="center">
                                        <Box w={1} h={5} bg="blue.500" borderRadius="full" mr={2} />
                                        Policy Details
                                    </Heading>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                        <FormControl isRequired isInvalid={errors.policy_number}>
                                            <FormLabel fontWeight="medium" color="gray.700">Policy Number</FormLabel>
                                            <Input
                                                value={formData.policy_number}
                                                onChange={(e) => handleChange("policy_number", e.target.value)}
                                                placeholder="Enter policy number"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                            <FormErrorMessage>{errors.policy_number}</FormErrorMessage>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">Policy Holder Name</FormLabel>
                                            <Input
                                                value={formData.policy_holder_name}
                                                onChange={(e) => handleChange("policy_holder_name", e.target.value)}
                                                placeholder="Enter policy holder name"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                        </FormControl>

                                        <FormControl isRequired isInvalid={errors.sum_insured}>
                                            <FormLabel fontWeight="medium" color="gray.700">Sum Insured (₹)</FormLabel>
                                            <Input
                                                type="number"
                                                value={formData.sum_insured}
                                                onChange={(e) => handleChange("sum_insured", e.target.value)}
                                                placeholder="Enter sum insured"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                            <FormErrorMessage>{errors.sum_insured}</FormErrorMessage>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">Declared Balance (₹)</FormLabel>
                                            <Input
                                                type="number"
                                                value={formData.declared_balance}
                                                onChange={(e) => handleChange("declared_balance", e.target.value)}
                                                placeholder="Enter declared balance"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                        </FormControl>

                                        <FormControl isRequired isInvalid={errors.policy_start_date}>
                                            <FormLabel fontWeight="medium" color="gray.700">Policy Start Date</FormLabel>
                                            <Input
                                                type="date"
                                                value={formData.policy_start_date}
                                                onChange={(e) => handleChange("policy_start_date", e.target.value)}
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                            <FormErrorMessage>{errors.policy_start_date}</FormErrorMessage>
                                        </FormControl>

                                        <FormControl isRequired isInvalid={errors.policy_end_date}>
                                            <FormLabel fontWeight="medium" color="gray.700">Policy End Date</FormLabel>
                                            <Input
                                                type="date"
                                                value={formData.policy_end_date}
                                                onChange={(e) => handleChange("policy_end_date", e.target.value)}
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                            <FormErrorMessage>{errors.policy_end_date}</FormErrorMessage>
                                        </FormControl>
                                    </SimpleGrid>
                                </Box>

                                <Divider borderColor="gray.200" />

                                {/* TPA Details Section */}
                                <Box>
                                    <Heading size="sm" color="blue.600" mb={4} display="flex" alignItems="center">
                                        <Box w={1} h={5} bg="blue.500" borderRadius="full" mr={2} />
                                        TPA Details
                                    </Heading>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">TPA Name</FormLabel>
                                            <Input
                                                value={formData.tpa_name}
                                                onChange={(e) => handleChange("tpa_name", e.target.value)}
                                                placeholder="Enter TPA name"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">TPA Contact Person</FormLabel>
                                            <Input
                                                value={formData.tpa_contact}
                                                onChange={(e) => handleChange("tpa_contact", e.target.value)}
                                                placeholder="Enter contact person"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">TPA Email</FormLabel>
                                            <Input
                                                type="email"
                                                value={formData.tpa_email}
                                                onChange={(e) => handleChange("tpa_email", e.target.value)}
                                                placeholder="Enter email"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">TPA Phone</FormLabel>
                                            <Input
                                                value={formData.tpa_phone}
                                                onChange={(e) => handleChange("tpa_phone", e.target.value)}
                                                placeholder="Enter phone number"
                                                borderRadius="lg"
                                                bg="white"
                                                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                                            />
                                        </FormControl>
                                    </SimpleGrid>
                                </Box>
                            </VStack>
                        </ModalBody>

                        <ModalFooter bg="gray.50" borderBottomRadius="xl" py={4}>
                            <HStack spacing={3}>
                                <Button
                                    variant="ghost"
                                    onClick={onPolicyModalClose}
                                    borderRadius="lg"
                                    px={6}
                                    _hover={{ bg: 'gray.200' }}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    colorScheme="blue"
                                    onClick={handleSavePolicy}
                                    isLoading={formLoading}
                                    loadingText={editingPolicy ? "Updating..." : "Saving..."}
                                    leftIcon={editingPolicy ? <EditIcon /> : <AddIcon />}
                                    borderRadius="lg"
                                    px={8}
                                    boxShadow="md"
                                    _hover={{ transform: 'translateY(-2px)', boxShadow: 'lg' }}
                                    transition="all 0.2s"
                                >
                                    {editingPolicy ? "Update Policy" : "Save Policy"}
                                </Button>
                            </HStack>
                        </ModalFooter>
                    </ModalContent>
                </Modal>

                {/* Documents Modal */}
                <Modal isOpen={isDocModalOpen} onClose={onDocModalClose} size="3xl" isCentered motionPreset="scale">
                    <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
                    <ModalContent borderRadius="xl" boxShadow="2xl">
                        <ModalHeader bg="blue.50" borderTopRadius="xl" py={4}>
                            <HStack spacing={3}>
                                <Box bg="blue.500" p={2} borderRadius="md">
                                    <AttachmentIcon color="white" boxSize={5} />
                                </Box>
                                <VStack align="start" spacing={0}>
                                    <Text fontSize="xl" fontWeight="bold" color="gray.800">Insurance Documents</Text>
                                    <Text fontSize="sm" color="gray.600">
                                        {selectedPolicy?.company_name} - {selectedPolicy?.policy_number}
                                    </Text>
                                </VStack>
                            </HStack>
                        </ModalHeader>

                        <ModalBody py={6}>
                            <Tabs variant="enclosed" colorScheme="blue" isLazy>
                                <TabList>
                                    <Tab _selected={{ color: 'blue.600', borderColor: 'blue.500' }}>Upload Documents</Tab>
                                    <Tab _selected={{ color: 'blue.600', borderColor: 'blue.500' }}>
                                        View Documents ({documents.length})
                                    </Tab>
                                </TabList>

                                <TabPanels>
                                    {/* Upload Panel */}
                                    <TabPanel>
                                        <VStack spacing={4} align="stretch">
                                            <Box
                                                border="2px dashed"
                                                borderColor="gray.300"
                                                borderRadius="lg"
                                                p={8}
                                                textAlign="center"
                                                bg="gray.50"
                                                cursor="pointer"
                                                onClick={() => document.getElementById('file-upload').click()}
                                                _hover={{ borderColor: 'blue.400', bg: 'blue.50' }}
                                                transition="all 0.2s"
                                            >
                                                <input
                                                    type="file"
                                                    id="file-upload"
                                                    multiple
                                                    onChange={handleFileSelect}
                                                    style={{ display: 'none' }}
                                                />
                                                <AttachmentIcon boxSize={8} color="gray.400" mb={2} />
                                                <Text fontWeight="medium" color="gray.700">Click to upload documents</Text>
                                                <Text fontSize="sm" color="gray.500">
                                                    Support for PDF, Images, Word documents (Max 10MB each)
                                                </Text>
                                            </Box>

                                            {selectedFiles.length > 0 && (
                                                <VStack spacing={2} align="stretch">
                                                    <Text fontWeight="bold" color="gray.700">Selected Files:</Text>
                                                    {selectedFiles.map((file, index) => (
                                                        <Card key={index} variant="outline" size="sm">
                                                            <CardBody>
                                                                <Flex justify="space-between" align="center">
                                                                    <HStack>
                                                                        {getFileIcon(file.name)}
                                                                        <Box>
                                                                            <Text fontSize="sm" fontWeight="medium">
                                                                                {file.name}
                                                                            </Text>
                                                                            <Text fontSize="xs" color="gray.500">
                                                                                {formatFileSize(file.size)}
                                                                            </Text>
                                                                        </Box>
                                                                    </HStack>
                                                                    {uploadProgress[file.name] ? (
                                                                        <Box w="100px">
                                                                            <Progress
                                                                                value={uploadProgress[file.name]}
                                                                                size="xs"
                                                                                colorScheme="blue"
                                                                                borderRadius="full"
                                                                            />
                                                                            <Text fontSize="xs" textAlign="center">
                                                                                {uploadProgress[file.name]}%
                                                                            </Text>
                                                                        </Box>
                                                                    ) : (
                                                                        <IconButton
                                                                            icon={<DeleteIcon />}
                                                                            size="xs"
                                                                            variant="ghost"
                                                                            colorScheme="red"
                                                                            onClick={() => removeSelectedFile(index)}
                                                                            aria-label="Remove file"
                                                                        />
                                                                    )}
                                                                </Flex>
                                                            </CardBody>
                                                        </Card>
                                                    ))}

                                                    <Button
                                                        colorScheme="blue"
                                                        onClick={handleUploadDocuments}
                                                        isLoading={uploadingDocs}
                                                        loadingText="Uploading..."
                                                        leftIcon={<AttachmentIcon />}
                                                        mt={2}
                                                        size="lg"
                                                    >
                                                        Upload {selectedFiles.length} Document(s)
                                                    </Button>
                                                </VStack>
                                            )}
                                        </VStack>
                                    </TabPanel>

                                    {/* View Documents Panel */}
                                    <TabPanel>
                                        {documents.length === 0 ? (
                                            <VStack spacing={4} py={8}>
                                                <InfoIcon boxSize={12} color="gray.400" />
                                                <Text color="gray.500" fontSize="lg">No documents uploaded yet</Text>
                                                <Text color="gray.400" fontSize="sm" textAlign="center">
                                                    Click on the "Upload Documents" tab to add documents for this policy.
                                                </Text>
                                                <Button
                                                    size="md"
                                                    colorScheme="blue"
                                                    onClick={() => {
                                                        const tabList = document.querySelector('[role="tablist"]');
                                                        if (tabList && tabList.children[0]) {
                                                            tabList.children[0].click();
                                                        }
                                                    }}
                                                >
                                                    Go to Upload
                                                </Button>
                                            </VStack>
                                        ) : (
                                            <Box>
                                                {/* Document Preview Section */}
                                                {previewDocument && (
                                                    <Modal
                                                        isOpen={!!previewDocument}
                                                        onClose={handleClosePreview}
                                                        size="full"
                                                        motionPreset="scale"
                                                    >
                                                        <ModalOverlay bg="blackAlpha.800" />
                                                        <ModalContent bg="gray.900" maxH="100vh">
                                                            <ModalHeader bg="gray.800" borderBottom="1px solid" borderColor="gray.700">
                                                                <Flex justify="space-between" align="center">
                                                                    <HStack spacing={3}>
                                                                        <Box
                                                                            fontSize="24px"
                                                                            color={
                                                                                previewDocument.file_name?.toLowerCase().endsWith('.pdf') ? 'red.400' :
                                                                                    previewDocument.file_name?.toLowerCase().endsWith('.doc') || previewDocument.file_name?.toLowerCase().endsWith('.docx') ? 'blue.400' :
                                                                                        previewDocument.file_name?.toLowerCase().endsWith('.xls') || previewDocument.file_name?.toLowerCase().endsWith('.xlsx') ? 'green.400' :
                                                                                            previewDocument.file_name?.toLowerCase().endsWith('.jpg') || previewDocument.file_name?.toLowerCase().endsWith('.png') ? 'purple.400' :
                                                                                                'gray.400'
                                                                            }
                                                                        >
                                                                            {previewDocument.file_name?.toLowerCase().endsWith('.pdf') ? '📄' :
                                                                                previewDocument.file_name?.toLowerCase().endsWith('.doc') || previewDocument.file_name?.toLowerCase().endsWith('.docx') ? '📝' :
                                                                                    previewDocument.file_name?.toLowerCase().endsWith('.xls') || previewDocument.file_name?.toLowerCase().endsWith('.xlsx') ? '📊' :
                                                                                        previewDocument.file_name?.toLowerCase().endsWith('.jpg') || previewDocument.file_name?.toLowerCase().endsWith('.png') ? '🖼️' :
                                                                                            '📎'}
                                                                        </Box>
                                                                        <VStack align="start" spacing={0}>
                                                                            <Text color="white" fontWeight="bold">Document Preview</Text>
                                                                            <Text color="gray.400" fontSize="sm">{previewDocument.file_name}</Text>
                                                                        </VStack>
                                                                    </HStack>
                                                                    <Button
                                                                        variant="ghost"
                                                                        onClick={handleClosePreview}
                                                                        colorScheme="whiteAlpha"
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
                                                                    ) : (
                                                                        <Box h="full">
                                                                            {/* PDF Preview */}
                                                                            {previewDocument.file_name?.toLowerCase().endsWith('.pdf') && (
                                                                                <iframe
                                                                                    src={`${previewDocument.document_path || previewDocument.url}#toolbar=1&navpanes=1`}
                                                                                    width="100%"
                                                                                    height="100%"
                                                                                    style={{ border: 'none' }}
                                                                                    title="PDF Preview"
                                                                                />
                                                                            )}

                                                                            {/* Image Preview */}
                                                                            {(previewDocument.file_name?.toLowerCase().endsWith('.jpg') ||
                                                                                previewDocument.file_name?.toLowerCase().endsWith('.jpeg') ||
                                                                                previewDocument.file_name?.toLowerCase().endsWith('.png') ||
                                                                                previewDocument.file_name?.toLowerCase().endsWith('.gif')) && (
                                                                                    <Center h="full">
                                                                                        <Image
                                                                                            src={previewDocument.document_path || previewDocument.url}
                                                                                            alt={previewDocument.file_name}
                                                                                            maxH="90%"
                                                                                            maxW="90%"
                                                                                            objectFit="contain"
                                                                                            borderRadius="md"
                                                                                            boxShadow="xl"
                                                                                        />
                                                                                    </Center>
                                                                                )}

                                                                            {/* Text File Preview */}
                                                                            {previewDocument.file_name?.toLowerCase().endsWith('.txt') && (
                                                                                <Box p={6}>
                                                                                    <Text color="white" fontFamily="monospace" whiteSpace="pre-wrap">
                                                                                        {/* You would need to fetch text content here */}
                                                                                        Loading text content...
                                                                                    </Text>
                                                                                </Box>
                                                                            )}

                                                                            {/* Unsupported Format */}
                                                                            {![
                                                                                'pdf', 'jpg', 'jpeg', 'png', 'gif', 'txt'
                                                                            ].includes(previewDocument.file_name?.split('.').pop()?.toLowerCase()) && (
                                                                                    <Center h="full">
                                                                                        <VStack spacing={4}>
                                                                                            <WarningIcon boxSize={12} color="yellow.400" />
                                                                                            <Text color="white" fontSize="lg">Preview not available for this file type</Text>
                                                                                            <Text color="gray.400">Please use the download option to view this file</Text>
                                                                                            <Button
                                                                                                leftIcon={<DownloadIcon />}
                                                                                                colorScheme="blue"
                                                                                                onClick={() => handleDownloadDocument(previewDocument)}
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
                                                )}

                                                {/* Document Grid */}
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                                    {documents.map((doc) => (
                                                        <Card
                                                            key={doc.document_id}
                                                            variant="outline"
                                                            borderRadius="lg"
                                                            overflow="hidden"
                                                            cursor="pointer"
                                                            onClick={() => handlePreviewDocument(doc)}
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
                                                                    h="160px"
                                                                    bg="gray.50"
                                                                    position="relative"
                                                                    borderBottom="1px solid"
                                                                    borderColor="gray.200"
                                                                    display="flex"
                                                                    alignItems="center"
                                                                    justifyContent="center"
                                                                    flexDirection="column"
                                                                    gap={3}
                                                                >
                                                                    {/* File Icon based on type */}
                                                                    <Box
                                                                        fontSize="64px"
                                                                        lineHeight="1"
                                                                        color={
                                                                            doc.file_name?.toLowerCase().endsWith('.pdf') ? 'red.500' :
                                                                                doc.file_name?.toLowerCase().endsWith('.doc') || doc.file_name?.toLowerCase().endsWith('.docx') ? 'blue.500' :
                                                                                    doc.file_name?.toLowerCase().endsWith('.xls') || doc.file_name?.toLowerCase().endsWith('.xlsx') ? 'green.500' :
                                                                                        doc.file_name?.toLowerCase().endsWith('.jpg') || doc.file_name?.toLowerCase().endsWith('.png') ? 'purple.500' :
                                                                                            'gray.500'
                                                                        }
                                                                    >
                                                                        {doc.file_name?.toLowerCase().endsWith('.pdf') ? '📄' :
                                                                            doc.file_name?.toLowerCase().endsWith('.doc') || doc.file_name?.toLowerCase().endsWith('.docx') ? '📝' :
                                                                                doc.file_name?.toLowerCase().endsWith('.xls') || doc.file_name?.toLowerCase().endsWith('.xlsx') ? '📊' :
                                                                                    doc.file_name?.toLowerCase().endsWith('.jpg') || doc.file_name?.toLowerCase().endsWith('.png') ? '🖼️' :
                                                                                        '📎'}
                                                                    </Box>

                                                                    <Badge
                                                                        colorScheme={
                                                                            doc.file_name?.toLowerCase().endsWith('.pdf') ? 'red' :
                                                                                doc.file_name?.toLowerCase().endsWith('.doc') || doc.file_name?.toLowerCase().endsWith('.docx') ? 'blue' :
                                                                                    doc.file_name?.toLowerCase().endsWith('.xls') || doc.file_name?.toLowerCase().endsWith('.xlsx') ? 'green' :
                                                                                        doc.file_name?.toLowerCase().endsWith('.jpg') || doc.file_name?.toLowerCase().endsWith('.png') ? 'purple' :
                                                                                            'gray'
                                                                        }
                                                                        variant="solid"
                                                                        px={3}
                                                                        py={1}
                                                                        borderRadius="full"
                                                                    >
                                                                        {doc.file_name?.split('.').pop()?.toUpperCase() || 'FILE'}
                                                                    </Badge>

                                                                    {/* Delete Button - Separate from card click */}
                                                                    <Box
                                                                        position="absolute"
                                                                        top={2}
                                                                        right={2}
                                                                        onClick={(e) => e.stopPropagation()}
                                                                    >
                                                                        <Tooltip label="Delete" hasArrow>
                                                                            <IconButton
                                                                                icon={<DeleteIcon />}
                                                                                size="sm"
                                                                                variant="ghost"
                                                                                colorScheme="red"
                                                                                onClick={() => handleDeleteDocument(doc.document_id, doc.file_name)}
                                                                                aria-label="Delete document"
                                                                                isRound
                                                                                bg="whiteAlpha.900"
                                                                                _hover={{ bg: 'red.50' }}
                                                                            />
                                                                        </Tooltip>
                                                                    </Box>
                                                                </Box>

                                                                {/* Document Info */}
                                                                <Box p={4}>
                                                                    <VStack align="start" spacing={2}>
                                                                        <HStack w="full" justify="space-between">
                                                                            <Text fontWeight="bold" fontSize="md">
                                                                                Document
                                                                            </Text>
                                                                            {doc.verified && (
                                                                                <Badge colorScheme="green" variant="subtle" px={2} py={1} borderRadius="full">
                                                                                    <HStack spacing={1}>
                                                                                        <CheckCircleIcon boxSize={3} />
                                                                                        <Text fontSize="xs">Verified</Text>
                                                                                    </HStack>
                                                                                </Badge>
                                                                            )}
                                                                        </HStack>

                                                                        <HStack spacing={3} w="full" fontSize="xs" color="gray.500">
                                                                            <HStack>
                                                                                <TimeIcon />
                                                                                <Text>
                                                                                    {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString('en-GB') : 'N/A'}
                                                                                </Text>
                                                                            </HStack>
                                                                            <Text>•</Text>
                                                                            <Text>{formatFileSize(doc.file_size)}</Text>
                                                                        </HStack>

                                                                        {/* Quick action buttons */}
                                                                        <HStack spacing={2} w="full" pt={2}>
                                                                            <Tooltip label="View" hasArrow>
                                                                                <Button
                                                                                    size="xs"
                                                                                    leftIcon={<ViewIcon />}
                                                                                    colorScheme="blue"
                                                                                    variant="outline"
                                                                                    flex={1}
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        handlePreviewDocument(doc);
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
                                                    ))}
                                                </SimpleGrid>
                                            </Box>
                                        )}
                                    </TabPanel>
                                </TabPanels>
                            </Tabs>
                        </ModalBody>

                        <ModalFooter bg="gray.50" borderBottomRadius="xl">
                            <Button onClick={onDocModalClose} borderRadius="lg" px={8}>
                                Close
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default PatientInsuranceMapping;