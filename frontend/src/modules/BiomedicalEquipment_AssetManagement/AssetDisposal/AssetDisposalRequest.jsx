import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
    Box,
    Button,
    Card,
    CardBody,
    CardHeader,
    FormControl,
    FormLabel,
    Input,
    Textarea,
    Heading,
    SimpleGrid,
    Stack,
    Divider,
    HStack,
    Text,
    Spinner,
    useToast,
    Badge,
    Icon,
    Grid,
    GridItem,
    VStack,
    Flex,
    Tag,
    TagLabel,
    useColorModeValue,
    Container,
    Tooltip,
} from "@chakra-ui/react";
import Select from "react-select";
import {
    FaTrashAlt,
    FaCalendarAlt,
    FaDollarSign,
    FaInfoCircle,
    FaTimes,
    FaPaperPlane,
    FaCube,
    FaTags,
    FaWarehouse
} from "react-icons/fa";
import { assetdisposalAPI } from "../../../utils/api";

/* ---------------- DISPOSAL TYPE MASTER ---------------- */
const DISPOSAL_TYPE_OPTIONS = [
    { value: "SCRAP", label: "Scrap" },
    { value: "WRITE_OFF", label: "Write-off" },
    { value: "AUCTION", label: "Auction" },
    { value: "RETURN_TO_VENDOR", label: "Return to Vendor" },
    { value: "DONATION", label: "Donation" },
];

const AssetDisposalRequest = () => {
    const toast = useToast();

    /* ---------------- REFS FOR SELECT COMPONENTS ---------------- */
    const assetSelectRef = useRef(null);
    const disposalTypeSelectRef = useRef(null);
    const isMounted = useRef(true);

    /* ---------------- STATE ---------------- */
    const [form, setForm] = useState({
        asset_id: null,
        disposal_type: null,
        disposal_reason: "",
        proposed_disposal_date: "",
        scrap_value: "",
        remarks: "",
    });

    const [assets, setAssets] = useState([]);
    const [assetDetails, setAssetDetails] = useState(null);
    const [loadingAssets, setLoadingAssets] = useState(false);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    /* ---------------- THEME COLORS ---------------- */
    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const headerBg = useColorModeValue("blue.50", "blue.900");
    const detailBg = useColorModeValue("gray.50", "gray.900");
    const primaryColor = "blue.500";
    const hoverBg = useColorModeValue("blue.50", "blue.900");

    /* ---------------- CUSTOM SELECT STYLES ---------------- */
    const customStyles = {
        control: (provided, state) => ({
            ...provided,
            borderColor: state.isFocused ? primaryColor : borderColor,
            borderRadius: "8px",
            minHeight: "40px",
            "&:hover": {
                borderColor: state.isFocused ? primaryColor : borderColor,
            },
            boxShadow: state.isFocused ? `0 0 0 1px ${primaryColor}` : "none",
        }),
        option: (provided, state) => ({
            ...provided,
            backgroundColor: state.isSelected ? primaryColor : "white",
            color: state.isSelected ? "white" : "gray.800",
            padding: "12px 16px",
            "&:hover": {
                backgroundColor: hoverBg,
            },
        }),
    };

    /* ---------------- FETCH ASSETS ---------------- */
    const fetchAssets = useCallback(async () => {
        setLoadingAssets(true);
        try {
            const res = await assetdisposalAPI.getassetsforDisposal();
            if (!isMounted.current) return;
            setAssets(res?.data || []);
        } catch {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load assets",
                description: "Please try again later",
                status: "error",
                position: "top-right",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            if (isMounted.current) setLoadingAssets(false);
        }
    }, [toast]);

    useEffect(() => {
        isMounted.current = true;
        fetchAssets();
        return () => { isMounted.current = false; };
    }, [fetchAssets]);

    /* ---------------- ASSET OPTIONS ---------------- */
    const assetOptions = useMemo(
        () =>
            assets.map((a) => ({
                value: a.asset_id,
                label: `${a.asset_name} (${a.asset_code})`,
                subLabel: a.model || "",
            })),
        [assets]
    );

    /* ---------------- HANDLERS ---------------- */
    const handleAssetChange = async (selected) => {
        if (!selected) {
            setForm((prev) => ({ ...prev, asset_id: null }));
            setAssetDetails(null);
            return;
        }

        setForm((prev) => ({ ...prev, asset_id: selected.value }));

        try {
            setLoadingDetails(true);
            const res = await assetdisposalAPI.getassetdetailsforDisposalbyId(selected.value);
            setAssetDetails(res?.data?.data || null);
        } catch (err) {
            toast({
                title: "Failed to fetch asset details",
                status: "error",
                position: "top-right",
                duration: 3000,
            });
        } finally {
            setLoadingDetails(false);
        }
    };

    const handleDisposalTypeChange = (selected) => {
        setForm((prev) => ({
            ...prev,
            disposal_type: selected ? selected.value : null,
        }));
    };

    const handleChange = (e) => {
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const resetForm = () => {
        setForm({
            asset_id: null,
            disposal_type: null,
            disposal_reason: "",
            proposed_disposal_date: "",
            scrap_value: "",
            remarks: "",
        });
        setAssetDetails(null);
        if (assetSelectRef.current) assetSelectRef.current.clearValue();
        if (disposalTypeSelectRef.current) disposalTypeSelectRef.current.clearValue();

        toast({
            title: "Form cleared",
            status: "info",
            duration: 2000,
            position: "top-right",
            isClosable: true,
        });
    };

    /* ---------------- SUBMIT ---------------- */
    const handleSubmit = async () => {
        const requiredFields = {
            "Asset": form.asset_id,
            "Disposal Type": form.disposal_type,
            "Disposal Reason": form.disposal_reason,
            "Proposed Date": form.proposed_disposal_date,
        };

        const missingFields = Object.entries(requiredFields)
            .filter(([, value]) => !value)
            .map(([key]) => key);

        if (missingFields.length > 0) {
            toast({
                title: "Missing required fields",
                description: `Please fill: ${missingFields.join(", ")}`,
                status: "warning",
                position: "top-right",
                duration: 4000,
                isClosable: true,
            });
            return;
        }

        if (form.disposal_reason.trim().length < 10) {
            toast({
                title: "Disposal reason too short",
                description: "Please provide at least 10 characters",
                status: "warning",
                position: "top-right",
                duration: 4000,
                isClosable: true,
            });
            return;
        }

        const proposedDate = new Date(form.proposed_disposal_date + "T00:00:00");
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (proposedDate < today) {
            toast({
                title: "Invalid proposed date",
                description: "Proposed disposal date must be today or in the future",
                status: "warning",
                position: "top-right",
                duration: 4000,
                isClosable: true,
            });
            return;
        }

        const payload = {
            asset_id: form.asset_id,
            disposal_type: form.disposal_type,
            disposal_reason: form.disposal_reason.trim(),
            proposed_disposal_date: form.proposed_disposal_date,
            scrap_value: form.scrap_value ? Number(form.scrap_value) : 0,
            remarks: form.remarks.trim() || null,
        };

        try {
            setSubmitting(true);
            const res = await assetdisposalAPI.createAssetDisposalRequest(payload);

            if (res?.status === 201 || res?.data?.success === true) {
                toast({
                    title: "Request submitted",
                    description: "Asset disposal request has been sent for approval",
                    status: "success",
                    position: "top-right",
                    duration: 5000,
                    isClosable: true,
                });
                resetForm();
            } else {
                throw new Error(res?.data?.message || "Disposal request failed");
            }
        } catch (err) {
            toast({
                title: "Submission failed",
                description: err?.response?.data?.message || err.message || "Unable to submit request",
                status: "error",
                position: "top-right",
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setSubmitting(false);
        }
    };

    /* ---------------- UI ---------------- */
    return (
        <Container maxW="container.xl" py={8}>
            <VStack spacing={8} align="stretch">
                {/* Header Section */}
                <Box>
                    <Flex align="center" gap={3} mb={2}>
                        <Icon as={FaTrashAlt} color={primaryColor} boxSize={6} />
                        <Heading size="lg">Asset Disposal Request</Heading>
                    </Flex>
                    <Text color="gray.600" fontSize="sm">
                        Submit a request for asset disposal. All requests require approval.
                    </Text>
                </Box>

                {/* Main Form Card */}
                <Card
                    borderRadius="xl"
                    borderWidth="1px"
                    borderColor={borderColor}
                    bg={cardBg}
                    boxShadow="sm"
                    overflow="hidden"
                >
                    <CardHeader
                        bg={headerBg}
                        borderBottom="1px"
                        borderColor={borderColor}
                        py={4}
                    >
                        <Flex justify="space-between" align="center">
                            <Heading size="md">
                                <Icon as={FaCube} mr={2} />
                                Asset & Disposal Details
                            </Heading>
                            <Tooltip label="All fields marked with * are required">
                                <Badge colorScheme="blue" variant="subtle">
                                    Required *
                                </Badge>
                            </Tooltip>
                        </Flex>
                    </CardHeader>

                    <CardBody>
                        <Stack spacing={8}>
                            {/* Selection Grid */}
                            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                                <FormControl isRequired>
                                    <FormLabel display="flex" alignItems="center" gap={2}>
                                        <Icon as={FaCube} /> Asset Selection
                                    </FormLabel>
                                    <Select
                                        ref={assetSelectRef}
                                        options={assetOptions}
                                        isClearable
                                        isSearchable
                                        isLoading={loadingAssets}
                                        placeholder="Search by name or code..."
                                        onChange={handleAssetChange}
                                        styles={customStyles}
                                        formatOptionLabel={({ label, subLabel }) => (
                                            <VStack align="start" spacing={0}>
                                                <Text fontWeight="medium">{label}</Text>
                                                <Text fontSize="sm" color="gray.600">{subLabel}</Text>
                                            </VStack>
                                        )}
                                        value={assetOptions.find(option => option.value === form.asset_id) || null}
                                    />
                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                        Select the asset you want to dispose
                                    </Text>
                                </FormControl>

                                <FormControl isRequired>
                                    <FormLabel display="flex" alignItems="center" gap={2}>
                                        <Icon as={FaTags} /> Disposal Type
                                    </FormLabel>
                                    <Select
                                        ref={disposalTypeSelectRef}
                                        options={DISPOSAL_TYPE_OPTIONS}
                                        isClearable
                                        isSearchable
                                        placeholder="Select disposal method..."
                                        onChange={handleDisposalTypeChange}
                                        styles={customStyles}
                                        formatOptionLabel={({ label, value }) => {
                                            const option = DISPOSAL_TYPE_OPTIONS.find(o => o.value === value);
                                            return (
                                                <Flex align="center" gap={2}>
                                                    <Text>{label}</Text>
                                                </Flex>
                                            );
                                        }}
                                        value={DISPOSAL_TYPE_OPTIONS.find(option => option.value === form.disposal_type) || null}
                                    />
                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                        How do you want to dispose this asset?
                                    </Text>
                                </FormControl>
                            </SimpleGrid>

                            {/* Asset Details Panel */}
                            {loadingDetails ? (
                                <Flex justify="center" py={8}>
                                    <VStack spacing={4}>
                                        <Spinner size="lg" color={primaryColor} />
                                        <Text color="gray.600">Loading asset details...</Text>
                                    </VStack>
                                </Flex>
                            ) : assetDetails && (
                                <Box
                                    bg={detailBg}
                                    p={6}
                                    borderRadius="lg"
                                    borderWidth="1px"
                                    borderColor={borderColor}
                                >
                                    <Heading size="sm" mb={4} display="flex" alignItems="center" gap={2}>
                                        <Icon as={FaInfoCircle} /> Selected Asset Details
                                    </Heading>
                                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }} gap={4}>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Asset Code</Text>
                                            <Text fontWeight="medium">{assetDetails.asset_code}</Text>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Asset Name</Text>
                                            <Text fontWeight="medium">{assetDetails.asset_name}</Text>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Category</Text>
                                            <Tag colorScheme="blue" size="sm">
                                                <TagLabel>{assetDetails.category_name}</TagLabel>
                                            </Tag>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Serial Number</Text>
                                            <Text fontWeight="medium">{assetDetails.serial_number || "N/A"}</Text>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Purchase Date</Text>
                                            <Text fontWeight="medium">
                                                {assetDetails.purchase_date
                                                    ? new Date(assetDetails.purchase_date).toLocaleDateString("en-IN")
                                                    : "N/A"}
                                            </Text>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Purchase Cost</Text>
                                            <Badge colorScheme="green" fontSize="sm" p={1}>
                                                ₹{assetDetails.purchase_cost}
                                            </Badge>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Location</Text>
                                            <Flex align="center" gap={2}>
                                                <Icon as={FaWarehouse} size="xs" />
                                                <Text>{assetDetails.location_name}</Text>
                                            </Flex>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Status</Text>
                                            <Badge
                                                colorScheme={
                                                    assetDetails.status === "Active" ? "green" :
                                                        assetDetails.status === "Inactive" ? "red" : "gray"
                                                }
                                            >
                                                {assetDetails.status}
                                            </Badge>
                                        </GridItem>
                                        <GridItem>
                                            <Text fontSize="xs" color="gray.500" mb={1}>Model</Text>
                                            <Text fontWeight="medium">{assetDetails.model || "N/A"}</Text>
                                        </GridItem>
                                    </Grid>
                                </Box>
                            )}

                            {/* Disposal Details */}
                            <Box>
                                <Heading size="sm" mb={4} display="flex" alignItems="center" gap={2}>
                                    <Icon as={FaTrashAlt} /> Disposal Information
                                </Heading>

                                <FormControl isRequired mb={6}>
                                    <FormLabel>Disposal Reason *</FormLabel>
                                    <Textarea
                                        name="disposal_reason"
                                        value={form.disposal_reason}
                                        onChange={handleChange}
                                        placeholder="Explain why this asset needs to be disposed..."
                                        size="lg"
                                        minHeight="120px"
                                        borderRadius="lg"
                                        borderColor={borderColor}
                                        _hover={{ borderColor: primaryColor }}
                                        _focus={{
                                            borderColor: primaryColor,
                                            boxShadow: `0 0 0 1px var(--chakra-colors-${primaryColor})`,
                                        }}
                                    />
                                    <Text fontSize="xs" color="gray.500" mt={2}>
                                        Provide detailed justification for disposal
                                    </Text>
                                </FormControl>

                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                    <FormControl isRequired>
                                        <FormLabel display="flex" alignItems="center" gap={2}>
                                            <Icon as={FaCalendarAlt} /> Proposed Disposal Date
                                        </FormLabel>
                                        <Input
                                            type="date"
                                            name="proposed_disposal_date"
                                            value={form.proposed_disposal_date}
                                            onChange={handleChange}
                                            borderRadius="lg"
                                            borderColor={borderColor}
                                            _hover={{ borderColor: primaryColor }}
                                            _focus={{
                                                borderColor: primaryColor,
                                                boxShadow: `0 0 0 1px var(--chakra-colors-${primaryColor})`,
                                            }}
                                        />
                                        <Text fontSize="xs" color="gray.500" mt={1}>
                                            When do you plan to dispose?
                                        </Text>
                                    </FormControl>

                                    <FormControl>
                                        <FormLabel display="flex" alignItems="center" gap={2}>
                                            <Icon as={FaDollarSign} /> Scrap / Residual Value
                                        </FormLabel>
                                        <Input
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            name="scrap_value"
                                            value={form.scrap_value}
                                            onChange={handleChange}
                                            placeholder="0.00"
                                            borderRadius="lg"
                                            borderColor={borderColor}
                                            _hover={{ borderColor: primaryColor }}
                                            _focus={{
                                                borderColor: primaryColor,
                                                boxShadow: `0 0 0 1px var(--chakra-colors-${primaryColor})`,
                                            }}
                                        />
                                        <Text fontSize="xs" color="gray.500" mt={1}>
                                            Estimated value if sold as scrap
                                        </Text>
                                    </FormControl>
                                </SimpleGrid>

                                <FormControl mt={6}>
                                    <FormLabel display="flex" alignItems="center" gap={2}>
                                        <Icon as={FaInfoCircle} /> Additional Remarks
                                    </FormLabel>
                                    <Textarea
                                        name="remarks"
                                        value={form.remarks}
                                        onChange={handleChange}
                                        placeholder="Any additional information or special instructions..."
                                        size="md"
                                        minHeight="100px"
                                        borderRadius="lg"
                                        borderColor={borderColor}
                                        _hover={{ borderColor: primaryColor }}
                                        _focus={{
                                            borderColor: primaryColor,
                                            boxShadow: `0 0 0 1px var(--chakra-colors-${primaryColor})`,
                                        }}
                                    />
                                </FormControl>
                            </Box>

                            <Divider />

                            {/* Action Buttons */}
                            <Flex justify="space-between" align="center" pt={4}>
                                <Button
                                    variant="ghost"
                                    leftIcon={<FaTimes />}
                                    onClick={resetForm}
                                    color="gray.600"
                                    _hover={{ bg: "gray.100" }}
                                >
                                    Clear Form
                                </Button>

                                <HStack spacing={4}>
                                    <Button
                                        colorScheme="red"
                                        leftIcon={<FaPaperPlane />}
                                        isLoading={submitting}
                                        onClick={handleSubmit}
                                        size="lg"
                                        px={8}
                                        borderRadius="lg"
                                        boxShadow="md"
                                        _hover={{
                                            transform: "translateY(-1px)",
                                            boxShadow: "lg",
                                        }}
                                        transition="all 0.2s"
                                    >
                                        Submit for Approval
                                    </Button>
                                </HStack>
                            </Flex>
                        </Stack>
                    </CardBody>
                </Card>

                {/* Footer Note */}
                <Text fontSize="xs" color="gray.500" textAlign="center" pt={4}>
                    <Icon as={FaInfoCircle} mr={1} />
                    This request will be reviewed by the Asset Management team. You'll be notified of the approval status.
                </Text>
            </VStack>
        </Container>
    );
};

export default AssetDisposalRequest;