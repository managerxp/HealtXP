import {
    Box,
    Button,
    Card,
    CardBody,
    CardHeader,
    FormControl,
    FormLabel,
    Input,
    Select,
    Checkbox,
    CheckboxGroup,
    SimpleGrid,
    Textarea,
    Heading,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    useToast,
    Spinner,
    HStack,
    VStack,
    Text,
    Flex,
    IconButton,
    Badge,
    Tag,
    TagLabel,
    TagCloseButton,
    InputGroup,
    InputLeftElement,
    InputRightElement,
    Divider,
    Container,
    useColorModeValue
} from "@chakra-ui/react";
import { useEffect, useState, useRef, useCallback } from "react";
import {
    amccontractAPI,
    vendormasterAPI,
    assetMasterAPI
} from "../../../utils/api";
import { SearchIcon, ChevronLeftIcon, ChevronRightIcon, CalendarIcon, CheckCircleIcon } from "@chakra-ui/icons";

const LIMIT = 10;

const AMCContractEntry = () => {
    const toast = useToast();

    const [vendors, setVendors] = useState([]);
    const [assets, setAssets] = useState([]);

    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState("");

    const [selectedAssets, setSelectedAssets] = useState([]);
    const [selectedAssetDetails, setSelectedAssetDetails] = useState([]);

    const [loadingAssets, setLoadingAssets] = useState(false);
    const [saving, setSaving] = useState(false);

    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const selectedBg = useColorModeValue("blue.50", "blue.900");

    const isMounted = useRef(true);

    const [form, setForm] = useState({
        contract_type: "AMC",
        contract_number: "",
        vendor_id: "",
        contract_start_date: "",
        contract_end_date: "",
        contract_value: "",
        coverage_pm: true,
        coverage_breakdown: true,
        coverage_spares: false,
        response_time_hours: "",
        resolution_time_hours: "",
        remarks: ""
    });

    useEffect(() => {
        isMounted.current = true;
        const loadVendors = async () => {
            try {
                const res = await vendormasterAPI.getAmcProviderVendors();
                if (!isMounted.current) return;
                setVendors(res.data?.data ?? res.data);
            } catch {
                if (!isMounted.current) return;
                toast({
                    title: "Failed to load vendors",
                    description: "Please refresh and try again",
                    status: "error",
                    duration: 3000,
                    isClosable: true,
                    position: "top-right",
                });
            }
        };
        loadVendors();
        return () => { isMounted.current = false; };
    }, [toast]);

    const fetchAssets = useCallback(async () => {
        if (!isMounted.current) return;
        setLoadingAssets(true);
        try {
            const res = await assetMasterAPI.getAssetsforAMC({
                page,
                limit: LIMIT,
                search
            });
            if (!isMounted.current) return;
            setAssets(res.data.data);
            setTotal(res.data.total);
        } catch {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load assets",
                description: "Please refresh and try again",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setLoadingAssets(false);
        }
    }, [page, search, toast]);

    useEffect(() => {
        fetchAssets();
    }, [fetchAssets]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm({
            ...form,
            [name]: type === "checkbox" ? checked : value
        });
    };

    const toggleAsset = (asset) => {
        if (selectedAssets.includes(asset.asset_id)) {
            setSelectedAssets(prev => prev.filter(id => id !== asset.asset_id));
            setSelectedAssetDetails(prev => prev.filter(a => a.asset_id !== asset.asset_id));
        } else {
            setSelectedAssets(prev => [...prev, asset.asset_id]);
            setSelectedAssetDetails(prev => [...prev, asset]);
        }
    };

    const removeSelectedAsset = (assetId) => {
        setSelectedAssets(prev => prev.filter(id => id !== assetId));
        setSelectedAssetDetails(prev => prev.filter(a => a.asset_id !== assetId));
    };

    const handleSubmit = async () => {
        if (!form.contract_number.trim() || !form.vendor_id) {
            toast({
                title: "Mandatory fields missing",
                description: "Please fill in Contract Number and Vendor",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        if (!form.contract_start_date || !form.contract_end_date) {
            toast({
                title: "Dates required",
                description: "Please select both contract start and end dates",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        if (new Date(form.contract_end_date) <= new Date(form.contract_start_date)) {
            toast({
                title: "Invalid date range",
                description: "Contract end date must be after the start date",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        if (form.contract_value !== "" && Number(form.contract_value) < 0) {
            toast({
                title: "Invalid contract value",
                description: "Contract value cannot be negative",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        if (selectedAssets.length === 0) {
            toast({
                title: "No assets selected",
                description: "Please select at least one asset",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        setSaving(true);
        try {
            await amccontractAPI.createAMCContract({
                ...form,
                vendor_id: Number(form.vendor_id),
                contract_value: form.contract_value !== "" ? Number(form.contract_value) : null,
                response_time_hours: form.response_time_hours !== "" ? Number(form.response_time_hours) : null,
                resolution_time_hours: form.resolution_time_hours !== "" ? Number(form.resolution_time_hours) : null,
                remarks: form.remarks.trim() || null,
                asset_ids: selectedAssets,
            });

            toast({
                title: "Success!",
                description: "AMC / CMC Contract has been created successfully",
                status: "success",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });

            // Reset form
            setForm({
                contract_type: "AMC",
                contract_number: "",
                vendor_id: "",
                contract_start_date: "",
                contract_end_date: "",
                contract_value: "",
                coverage_pm: true,
                coverage_breakdown: true,
                coverage_spares: false,
                response_time_hours: "",
                resolution_time_hours: "",
                remarks: ""
            });
            setSelectedAssets([]);
            setSelectedAssetDetails([]);
            setPage(1);
            fetchAssets();

        } catch (err) {
            if (!isMounted.current) return;
            toast({
                title: "Creation failed",
                description: err?.response?.data?.message || "Please try again",
                status: "error",
                duration: 4000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setSaving(false);
        }
    };

    return (
        <Container maxW="container.xl" p={{ base: 4, md: 6 }}>
            <VStack spacing={6} align="stretch">
                {/* HEADER */}
                <Box>
                    <Heading size="lg" mb={2} color="blue.600">
                        AMC / CMC Contract Entry
                    </Heading>
                    <Text color="gray.600">
                        Create new Annual Maintenance Contract or Comprehensive Maintenance Contract
                    </Text>
                </Box>

                {/* MAIN CONTENT GRID */}
                <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                    {/* LEFT COLUMN - FORM */}
                    <VStack spacing={6} align="stretch">
                        {/* CONTRACT DETAILS CARD */}
                        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                            <CardHeader pb={3}>
                                <Heading size="md">Contract Details</Heading>
                                <Text fontSize="sm" color="gray.500">Enter basic contract information</Text>
                            </CardHeader>
                            <Divider />
                            <CardBody>
                                <VStack spacing={4}>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full">
                                        <FormControl isRequired>
                                            <FormLabel fontSize="sm" fontWeight="medium">Contract Type</FormLabel>
                                            <Select 
                                                name="contract_type" 
                                                value={form.contract_type} 
                                                onChange={handleChange}
                                                size="md"
                                                bg="white"
                                                borderColor="gray.300"
                                            >
                                                <option value="AMC">Annual Maintenance Contract (AMC)</option>
                                                <option value="CMC">Comprehensive Maintenance Contract (CMC)</option>
                                            </Select>
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel fontSize="sm" fontWeight="medium">Contract Number</FormLabel>
                                            <Input 
                                                name="contract_number" 
                                                value={form.contract_number} 
                                                onChange={handleChange}
                                                placeholder="Enter contract number"
                                                size="md"
                                            />
                                        </FormControl>
                                    </SimpleGrid>

                                    <FormControl isRequired>
                                        <FormLabel fontSize="sm" fontWeight="medium">Vendor</FormLabel>
                                        <Select 
                                            name="vendor_id" 
                                            value={form.vendor_id} 
                                            onChange={handleChange}
                                            placeholder="Select vendor"
                                            size="md"
                                            bg="white"
                                            borderColor="gray.300"
                                        >
                                            {vendors.map(v => (
                                                <option key={v.vendor_id} value={v.vendor_id}>
                                                    {v.vendor_name}
                                                </option>
                                            ))}
                                        </Select>
                                    </FormControl>

                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full">
                                        <FormControl isRequired>
                                            <FormLabel fontSize="sm" fontWeight="medium">Start Date</FormLabel>
                                            <InputGroup>
                                                <InputLeftElement pointerEvents="none">
                                                    <CalendarIcon color="gray.400" />
                                                </InputLeftElement>
                                                <Input 
                                                    type="date" 
                                                    name="contract_start_date" 
                                                    value={form.contract_start_date} 
                                                    onChange={handleChange}
                                                    size="md"
                                                />
                                            </InputGroup>
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel fontSize="sm" fontWeight="medium">End Date</FormLabel>
                                            <InputGroup>
                                                <InputLeftElement pointerEvents="none">
                                                    <CalendarIcon color="gray.400" />
                                                </InputLeftElement>
                                                <Input 
                                                    type="date" 
                                                    name="contract_end_date" 
                                                    value={form.contract_end_date} 
                                                    onChange={handleChange}
                                                    size="md"
                                                />
                                            </InputGroup>
                                        </FormControl>
                                    </SimpleGrid>

                                    <FormControl>
                                        <FormLabel fontSize="sm" fontWeight="medium">Contract Value</FormLabel>
                                        <InputGroup>
                                            <InputLeftElement pointerEvents="none" color="gray.500">
                                                ₹
                                            </InputLeftElement>
                                            <Input 
                                                type="number" 
                                                name="contract_value" 
                                                value={form.contract_value} 
                                                onChange={handleChange}
                                                placeholder="0.00"
                                                size="md"
                                            />
                                        </InputGroup>
                                    </FormControl>

                                    {/* COVERAGE SECTION */}
                                    <Box w="full" pt={2}>
                                        <FormLabel fontSize="sm" fontWeight="medium">Coverage Details</FormLabel>
                                        <CheckboxGroup colorScheme="blue">
                                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mt={2}>
                                                <Checkbox 
                                                    name="coverage_pm" 
                                                    isChecked={form.coverage_pm} 
                                                    onChange={handleChange}
                                                    colorScheme="green"
                                                >
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontWeight="medium">Preventive Maintenance</Text>
                                                        <Text fontSize="sm" color="gray.500">PM Covered</Text>
                                                    </VStack>
                                                </Checkbox>

                                                <Checkbox 
                                                    name="coverage_breakdown" 
                                                    isChecked={form.coverage_breakdown} 
                                                    onChange={handleChange}
                                                    colorScheme="green"
                                                >
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontWeight="medium">Breakdown Service</Text>
                                                        <Text fontSize="sm" color="gray.500">Breakdown Covered</Text>
                                                    </VStack>
                                                </Checkbox>

                                                <Checkbox 
                                                    name="coverage_spares" 
                                                    isChecked={form.coverage_spares} 
                                                    onChange={handleChange}
                                                    colorScheme="blue"
                                                >
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontWeight="medium">Spare Parts</Text>
                                                        <Text fontSize="sm" color="gray.500">Spares Included</Text>
                                                    </VStack>
                                                </Checkbox>
                                            </SimpleGrid>
                                        </CheckboxGroup>
                                    </Box>

                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full">
                                        <FormControl>
                                            <FormLabel fontSize="sm" fontWeight="medium">Response Time</FormLabel>
                                            <InputGroup>
                                                <Input
                                                    type="number"
                                                    placeholder="Hours"
                                                    name="response_time_hours"
                                                    value={form.response_time_hours}
                                                    onChange={handleChange}
                                                    size="md"
                                                    pr="3rem"
                                                    min={0}
                                                />
                                                <InputRightElement pointerEvents="none" color="gray.500" width="3rem">
                                                    hrs
                                                </InputRightElement>
                                            </InputGroup>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontSize="sm" fontWeight="medium">Resolution Time</FormLabel>
                                            <InputGroup>
                                                <Input
                                                    type="number"
                                                    placeholder="Hours"
                                                    name="resolution_time_hours"
                                                    value={form.resolution_time_hours}
                                                    onChange={handleChange}
                                                    size="md"
                                                    pr="3rem"
                                                    min={0}
                                                />
                                                <InputRightElement pointerEvents="none" color="gray.500" width="3rem">
                                                    hrs
                                                </InputRightElement>
                                            </InputGroup>
                                        </FormControl>
                                    </SimpleGrid>

                                    <FormControl>
                                        <FormLabel fontSize="sm" fontWeight="medium">Remarks</FormLabel>
                                        <Textarea 
                                            placeholder="Additional notes or special conditions..."
                                            name="remarks" 
                                            value={form.remarks} 
                                            onChange={handleChange}
                                            size="md"
                                            rows={3}
                                        />
                                    </FormControl>
                                </VStack>
                            </CardBody>
                        </Card>
                    </VStack>

                    {/* RIGHT COLUMN - ASSET MAPPING */}
                    <VStack spacing={6} align="stretch">
                        {/* SELECTED ASSETS */}
                        {selectedAssetDetails.length > 0 && (
                            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                                <CardHeader pb={3}>
                                    <Flex justify="space-between" align="center">
                                        <Heading size="md">Selected Assets</Heading>
                                        <Badge colorScheme="blue" fontSize="sm" px={3} py={1}>
                                            {selectedAssetDetails.length} assets
                                        </Badge>
                                    </Flex>
                                </CardHeader>
                                <Divider />
                                <CardBody>
                                    <Flex wrap="wrap" gap={2}>
                                        {selectedAssetDetails.map(asset => (
                                            <Tag
                                                key={asset.asset_id}
                                                size="md"
                                                borderRadius="full"
                                                variant="solid"
                                                colorScheme="blue"
                                                px={3}
                                                py={2}
                                            >
                                                <TagLabel fontWeight="medium">
                                                    {asset.asset_code} - {asset.asset_name.substring(0, 20)}
                                                    {asset.asset_name.length > 20 ? '...' : ''}
                                                </TagLabel>
                                                <TagCloseButton onClick={() => removeSelectedAsset(asset.asset_id)} />
                                            </Tag>
                                        ))}
                                    </Flex>
                                </CardBody>
                            </Card>
                        )}

                        {/* ASSET SELECTION CARD */}
                        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" flex={1}>
                            <CardHeader pb={3}>
                                <Flex justify="space-between" align="center">
                                    <Box>
                                        <Heading size="md">Asset Mapping</Heading>
                                        <Text fontSize="sm" color="gray.500">
                                            Select assets to include in this contract
                                        </Text>
                                    </Box>
                                    <Badge colorScheme="green" fontSize="sm" px={3} py={1}>
                                        {selectedAssets.length} selected
                                    </Badge>
                                </Flex>
                            </CardHeader>
                            <Divider />
                            <CardBody>
                                <VStack spacing={4} align="stretch">
                                    {/* SEARCH */}
                                    <InputGroup>
                                        <InputLeftElement pointerEvents="none">
                                            <SearchIcon color="gray.400" />
                                        </InputLeftElement>
                                        <Input
                                            placeholder="Search by asset code, name, serial number..."
                                            value={search}
                                            onChange={(e) => {
                                                setSearch(e.target.value);
                                                setPage(1);
                                            }}
                                            size="md"
                                        />
                                    </InputGroup>

                                    {/* ASSETS TABLE */}
                                    <Box 
                                        border="1px" 
                                        borderColor={borderColor} 
                                        borderRadius="md" 
                                        overflow="hidden"
                                        maxH="400px"
                                        overflowY="auto"
                                    >
                                        {loadingAssets ? (
                                            <Flex justify="center" align="center" h="200px">
                                                <Spinner size="lg" color="blue.500" />
                                            </Flex>
                                        ) : (
                                            <Table size="sm" variant="simple">
                                                <Thead position="sticky" top={0} bg="gray.50" zIndex={1}>
                                                    <Tr>
                                                        <Th w="50px"></Th>
                                                        <Th>Asset Code</Th>
                                                        <Th>Asset Name</Th>
                                                        <Th>Model</Th>
                                                    </Tr>
                                                </Thead>
                                                <Tbody>
                                                    {assets.map(a => (
                                                        <Tr 
                                                            key={a.asset_id} 
                                                            onClick={() => toggleAsset(a)}
                                                            cursor="pointer"
                                                            _hover={{ bg: selectedBg }}
                                                            bg={selectedAssets.includes(a.asset_id) ? selectedBg : "transparent"}
                                                        >
                                                            <Td onClick={(e) => e.stopPropagation()}>
                                                                <Checkbox
                                                                    isChecked={selectedAssets.includes(a.asset_id)}
                                                                    colorScheme="blue"
                                                                    onChange={() => toggleAsset(a)}
                                                                />
                                                            </Td>
                                                            <Td>
                                                                <Text fontWeight="medium">{a.asset_code}</Text>
                                                            </Td>
                                                            <Td>
                                                                <VStack align="start" spacing={0}>
                                                                    <Text fontWeight="medium">{a.asset_name}</Text>
                                                                    <Text fontSize="sm" color="gray.500">
                                                                        Serial: {a.serial_number || "N/A"}
                                                                    </Text>
                                                                </VStack>
                                                            </Td>
                                                            <Td>
                                                                <Text fontSize="sm">{a.model || "N/A"}</Text>
                                                            </Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        )}
                                    </Box>

                                    {/* PAGINATION */}
                                    {assets.length > 0 && (
                                        <Flex justify="space-between" align="center" pt={2}>
                                            <Button
                                                size="sm"
                                                leftIcon={<ChevronLeftIcon />}
                                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                                isDisabled={page === 1}
                                                variant="outline"
                                            >
                                                Previous
                                            </Button>

                                            <Text fontSize="sm" color="gray.600">
                                                Page <Text as="span" fontWeight="bold">{page}</Text> of{" "}
                                                <Text as="span" fontWeight="bold">{Math.ceil(total / LIMIT)}</Text>
                                                {" "}({total} total assets)
                                            </Text>

                                            <Button
                                                size="sm"
                                                rightIcon={<ChevronRightIcon />}
                                                onClick={() => setPage(p => p + 1)}
                                                isDisabled={page * LIMIT >= total}
                                                variant="outline"
                                            >
                                                Next
                                            </Button>
                                        </Flex>
                                    )}

                                    {assets.length === 0 && !loadingAssets && (
                                        <Flex justify="center" align="center" h="200px">
                                            <VStack spacing={2}>
                                                <SearchIcon boxSize={8} color="gray.400" />
                                                <Text color="gray.500">No assets found</Text>
                                                <Text fontSize="sm" color="gray.400">
                                                    Try adjusting your search criteria
                                                </Text>
                                            </VStack>
                                        </Flex>
                                    )}
                                </VStack>
                            </CardBody>
                        </Card>
                    </VStack>
                </SimpleGrid>

                {/* SAVE BUTTON */}
                <Flex justify="flex-end" pt={4} borderTop="1px" borderColor={borderColor}>
                    <Button
                        colorScheme="blue"
                        size="lg"
                        onClick={handleSubmit}
                        isLoading={saving}
                        loadingText="Creating Contract..."
                        leftIcon={<CheckCircleIcon />}
                        px={8}
                    >
                        Save Contract
                    </Button>
                </Flex>
            </VStack>
        </Container>
    );
};

export default AMCContractEntry;