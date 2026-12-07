import React, { useEffect, useState, useMemo, useRef } from "react";
import {
    Box,
    Button,
    Heading,
    FormControl,
    FormLabel,
    Textarea,
    Card,
    CardBody,
    CardHeader,
    Grid,
    GridItem,
    Stack,
    useToast,
    Spinner,
    VStack,
    HStack,
    Icon,
    Text,
    useColorModeValue,
    Container,
    Fade,
    ScaleFade,
} from "@chakra-ui/react";
import {
    FiAlertTriangle,
    FiCheckCircle,
    FiPackage,
    FiTool,
    FiFlag,
    FiEdit2,
} from "react-icons/fi";
import Select from "react-select";
import { assetMasterAPI, breakdownAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const breakdownOptions = [
    { value: "Electrical", label: "Electrical" },
    { value: "Mechanical", label: "Mechanical" },
    { value: "Software", label: "Software" },
    { value: "Calibration", label: "Calibration" },
    { value: "Others", label: "Others" },
];

const priorityOptions = [
    { value: "Low", label: "Low - Non-critical" },
    { value: "Medium", label: "Medium - Standard" },
    { value: "High", label: "High - Urgent" },
    { value: "Critical", label: "Critical - Emergency" },
];

const BreakdownComplaintRegister = () => {
    const toast = useToast();
    const user = useAuth(); // ❌ DO NOT CHANGE

    const [assets, setAssets] = useState([]);
    const [loadingAssets, setLoadingAssets] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formTouched, setFormTouched] = useState(false);

    const [formData, setFormData] = useState({
        asset_id: "",
        breakdown_type: "",
        priority: "Medium",
        complaint_description: "",
    });

    /* ================= THEME ================= */
    const cardBg = useColorModeValue("white", "gray.800");
    const headerBg = useColorModeValue("blue.50", "blue.900");
    const borderColor = useColorModeValue("gray.200", "gray.600");
    const focusColor = useColorModeValue("blue.500", "blue.300");
    const shadow = useColorModeValue("sm", "dark-lg");
    const selectBg = useColorModeValue("white", "gray.700");

    const isMounted = useRef(true);

    /* ================= LOAD ASSETS ================= */
    const loadAssets = async () => {
        if (!isMounted.current) return;
        setLoadingAssets(true);
        try {
            const res = await assetMasterAPI.getAll();
            if (!isMounted.current) return;
            setAssets(res?.data?.data || []);
        } catch (err) {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load assets",
                description: err?.response?.data?.error,
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setLoadingAssets(false);
        }
    };

    useEffect(() => {
        isMounted.current = true;
        loadAssets();
        return () => { isMounted.current = false; };
    }, []);

    /* ================= OPTIONS ================= */
    const assetOptions = useMemo(() => {
        return assets
            .filter(a => a.asset_status !== "Out of Service" && a.current_status !== "Out of Service")
            .map(a => ({
                value: a.asset_id,
                label: `${a.asset_name} - ${a.asset_code}`,
            }));
    }, [assets]);

    /* ================= react-select styles (UNCHANGED) ================= */
    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            borderColor: state.isFocused ? focusColor : borderColor,
            boxShadow: state.isFocused ? `0 0 0 1px ${focusColor}` : "none",
            "&:hover": {
                borderColor: state.isFocused ? focusColor : "gray.300",
            },
            transition: "all 0.2s",
            borderRadius: "8px",
            padding: "2px",
            backgroundColor: selectBg,
            minHeight: "48px",
        }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
        }),
    };

    /* ================= RESET FIX ================= */
    const resetForm = () => {
        setFormTouched(false);
        setFormData({
            asset_id: "",
            breakdown_type: "",
            priority: "Medium",
            complaint_description: "",
        });
    };

    /* ================= HANDLERS ================= */
    const handleAssetChange = (option) => {
        setFormTouched(true);
        setFormData(prev => ({
            ...prev,
            asset_id: option ? option.value : "",
        }));
    };

    const handleBreakdownTypeChange = (option) => {
        setFormTouched(true);
        setFormData(prev => ({
            ...prev,
            breakdown_type: option ? option.value : "",
        }));
    };

    const handlePriorityChange = (option) => {
        setFormTouched(true);
        setFormData(prev => ({
            ...prev,
            priority: option ? option.value : "Medium",
        }));
    };

    const handleChange = (e) => {
        setFormTouched(true);
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value,
        }));
    };

    const isFormValid = formData.asset_id && formData.breakdown_type;

    /* ================= SUBMIT ================= */
    const handleSubmit = async () => {
        if (!isFormValid) {
            toast({
                title: "Required fields missing",
                description: "Please select Asset and Breakdown Type",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        try {
            setSubmitting(true);

            const res = await breakdownAPI.registerBreakdown(formData);

            toast({
                title: "Success!",
                description: `Complaint No: ${res.data.complaint_no} has been registered`,
                status: "success",
                duration: 4000,
                isClosable: true,
                position: "top-right",
            });

            resetForm(); // ✅ FIXED CLEAR

        } catch (err) {
            toast({
                title: "Registration Failed",
                description: err?.response?.data?.error || "Server error",
                status: "error",
                duration: 4000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setSubmitting(false);
        }
    };

    /* ================= UI (UNCHANGED) ================= */
    return (
        <Container maxW="6xl" py={8}>
            <ScaleFade in initialScale={0.95}>
                <VStack spacing={8} align="stretch">
                    <Box>
                        <Heading size="lg" mb={2} color="blue.600">
                            Breakdown Complaint Registration
                        </Heading>
                        <Text color="gray.600">
                            Report equipment issues quickly and efficiently
                        </Text>
                    </Box>

                    <Card
                        bg={cardBg}
                        borderRadius="xl"
                        borderWidth="1px"
                        borderColor={borderColor}
                        boxShadow={shadow}
                    >
                        <CardHeader bg={headerBg} py={6}>
                            <HStack spacing={3}>
                                <Icon as={FiTool} boxSize={6} color="blue.500" />
                                <Heading size="md">New Complaint Form</Heading>
                            </HStack>
                        </CardHeader>

                        <CardBody py={8}>
                            <Stack spacing={8}>
                                {/* Asset */}
                                <FormControl isRequired>
                                    <FormLabel>
                                        <HStack spacing={2}>
                                            <Icon as={FiPackage} />
                                            <Text>Select Asset</Text>
                                        </HStack>
                                    </FormLabel>
                                    <Select
                                        options={assetOptions}
                                        placeholder="Search and select asset"
                                        value={
                                            formData.asset_id
                                                ? assetOptions.find(opt => opt.value === formData.asset_id)
                                                : null
                                        }
                                        onChange={handleAssetChange}
                                        isClearable
                                        isLoading={loadingAssets}
                                        styles={customSelectStyles}
                                    />
                                </FormControl>

                                {/* Breakdown + Priority */}
                                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={6}>
                                    <FormControl isRequired>
                                        <FormLabel>
                                            <HStack spacing={2}>
                                                <Icon as={FiAlertTriangle} />
                                                <Text>Breakdown Type</Text>
                                            </HStack>
                                        </FormLabel>
                                        <Select
                                            options={breakdownOptions}
                                            value={
                                                formData.breakdown_type
                                                    ? breakdownOptions.find(opt => opt.value === formData.breakdown_type)
                                                    : null
                                            }
                                            onChange={handleBreakdownTypeChange}
                                            isClearable
                                            styles={customSelectStyles}
                                        />
                                    </FormControl>

                                    <FormControl isRequired>
                                        <FormLabel>
                                            <HStack spacing={2}>
                                                <Icon as={FiFlag} />
                                                <Text>Priority</Text>
                                            </HStack>
                                        </FormLabel>
                                        <Select
                                            options={priorityOptions}
                                            value={
                                                formData.priority
                                                    ? priorityOptions.find(opt => opt.value === formData.priority)
                                                    : null
                                            }
                                            onChange={handlePriorityChange}
                                            styles={customSelectStyles}
                                        />
                                    </FormControl>
                                </Grid>

                                {/* Description */}
                                <FormControl>
                                    <FormLabel>
                                        <HStack spacing={2}>
                                            <Icon as={FiEdit2} />
                                            <Text>Issue Description</Text>
                                        </HStack>
                                    </FormLabel>
                                    <Textarea
                                        name="complaint_description"
                                        value={formData.complaint_description}
                                        onChange={handleChange}
                                        minHeight="120px"
                                    />
                                </FormControl>

                                <Button
                                    colorScheme="blue"
                                    size="lg"
                                    onClick={handleSubmit}
                                    isDisabled={!isFormValid || submitting}
                                    isLoading={submitting}
                                    leftIcon={<FiCheckCircle />}
                                >
                                    Register Complaint
                                </Button>
                            </Stack>
                        </CardBody>
                    </Card>
                </VStack>
            </ScaleFade>
        </Container>
    );
};

export default BreakdownComplaintRegister;
