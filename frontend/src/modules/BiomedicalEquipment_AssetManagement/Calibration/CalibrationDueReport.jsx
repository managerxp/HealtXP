import React, { useEffect, useState, useMemo, useRef } from "react";
import {
    Card,
    CardBody,
    CardHeader,
    Heading,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    Button,
    Text,
    Box,
    HStack,
    VStack,
    Icon,
    useToast,
    Flex,
    SimpleGrid,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Progress,
    Input,
    InputGroup,
    InputLeftElement,
    Select,
    TableContainer,
    Spinner,
    Center,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Tooltip,
    IconButton,
    useColorModeValue,
    useDisclosure,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    Divider,
    Grid,
    GridItem,
    Tag,
    TagLabel,
    TagLeftIcon,
    Avatar,
    Image
} from "@chakra-ui/react";
import {
    FiAlertTriangle,
    FiClock,
    FiCheckCircle,
    FiRefreshCw,
    FiSearch,
    FiCalendar,
    FiTool,
    FiChevronLeft,
    FiChevronRight,
    FiChevronsLeft,
    FiChevronsRight,
    FiEye,
    FiFileText,
    FiInfo,
    FiUser,
    FiBriefcase,
    FiDownload,
    FiExternalLink,
    FiCalendar as FiCal,
    FiTool as FiWrench,
    FiCheckSquare,
    FiXSquare
} from "react-icons/fi";
import { calibrationAPI } from "../../../utils/api";

const CalibrationDueReport = () => {
    const toast = useToast();
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [dueFilter, setDueFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
    const [selectedCalibration, setSelectedCalibration] = useState(null);
    const [viewLoading, setViewLoading] = useState(false);

    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const headerBg = useColorModeValue("gray.50", "gray.700");
    const hoverBg = useColorModeValue("gray.50", "gray.700");
    const modalHeaderBg = useColorModeValue("blue.600", "blue.700");

    const isMounted = useRef(true);

    const loadReport = async () => {
        if (!isMounted.current) return;
        setLoading(true);
        try {
            const res = await calibrationAPI.getCalibrationDueReport();
            if (!isMounted.current) return;
            setData(res.data || []);
        } catch {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load calibration report",
                description: "Please try again later",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    useEffect(() => {
        isMounted.current = true;
        loadReport();
        return () => { isMounted.current = false; };
    }, []);

    // Reset to page 1 whenever filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, dueFilter]);

    // Calculate statistics
    const stats = useMemo(() => {
        const total = data.length;
        const overdue = data.filter(item => item.due_status === "Overdue").length;
        const dueSoon = data.filter(item => item.due_status === "Due Soon").length;
        const ok = data.filter(item => item.due_status === "OK").length;
        const certificateUploaded = data.filter(item => item.status === "Certificate Uploaded").length;

        return {
            total,
            overdue,
            dueSoon,
            ok,
            certificateUploaded,
            overduePercentage: total > 0 ? (overdue / total) * 100 : 0,
        };
    }, [data]);

    // Filter and search data
    const filteredData = useMemo(() => {
        return data.filter(item => {
            // Search filter
            const term = searchTerm.toLowerCase();
            const matchesSearch = term === "" ||
                (item.asset_name?.toLowerCase() || "").includes(term) ||
                (item.asset_code?.toLowerCase() || "").includes(term);

            // Status filter
            const matchesStatus = statusFilter === "all" || item.status === statusFilter;

            // Due status filter
            const matchesDue = dueFilter === "all" || item.due_status === dueFilter;

            return matchesSearch && matchesStatus && matchesDue;
        });
    }, [data, searchTerm, statusFilter, dueFilter]);

    // Pagination
    const totalPages = Math.ceil(filteredData.length / itemsPerPage);
    const paginatedData = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        return filteredData.slice(startIndex, endIndex);
    }, [filteredData, currentPage, itemsPerPage]);

    const handlePageChange = (page) => {
        setCurrentPage(page);
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case "Certificate Uploaded":
                return <Badge colorScheme="green" px={2} py={0.5} borderRadius="md">Certificate Uploaded</Badge>;
            case "Completed":
                return <Badge colorScheme="blue" px={2} py={0.5} borderRadius="md">Completed</Badge>;
            case "In Progress":
                return <Badge colorScheme="orange" px={2} py={0.5} borderRadius="md">In Progress</Badge>;
            default:
                return <Badge colorScheme="gray" px={2} py={0.5} borderRadius="md">{status}</Badge>;
        }
    };

    const getDueBadge = (status) => {
        switch (status) {
            case "Overdue":
                return (
                    <Badge colorScheme="red" px={3} py={1} borderRadius="full" fontWeight="medium">
                        <HStack spacing={1}>
                            <Icon as={FiAlertTriangle} boxSize={3} />
                            <Text>Overdue</Text>
                        </HStack>
                    </Badge>
                );
            case "Due Soon":
                return (
                    <Badge colorScheme="orange" px={3} py={1} borderRadius="full" fontWeight="medium">
                        <HStack spacing={1}>
                            <Icon as={FiClock} boxSize={3} />
                            <Text>Due Soon</Text>
                        </HStack>
                    </Badge>
                );
            case "OK":
                return (
                    <Badge colorScheme="green" px={3} py={1} borderRadius="full" fontWeight="medium">
                        <HStack spacing={1}>
                            <Icon as={FiCheckCircle} boxSize={3} />
                            <Text>OK</Text>
                        </HStack>
                    </Badge>
                );
            default:
                return <Badge colorScheme="gray" px={2} py={1} borderRadius="full">{status}</Badge>;
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return "N/A";
        const str = String(dateString);
        // Append local midnight time to prevent UTC shift on date-only strings
        const d = /^\d{4}-\d{2}-\d{2}$/.test(str)
            ? new Date(str + "T00:00:00")
            : new Date(str);
        return d.toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    };

    const handleViewDetails = async (calibration_id) => {
        setSelectedCalibration(null);
        setViewLoading(true);
        onViewOpen();
        try {
            const res = await calibrationAPI.getCalibrationViewDetails(calibration_id);
            if (!isMounted.current) return;
            setSelectedCalibration(res.data);
        } catch (err) {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load details",
                description: err?.response?.data?.message || "Please try again",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setViewLoading(false);
        }
    };

    const getResultIcon = (result) => {
        return result === "Pass" ? FiCheckSquare : FiXSquare;
    };

    const getResultColor = (result) => {
        return result === "Pass" ? "green" : "red";
    };

    return (
        <VStack spacing={6} align="stretch" p={{ base: 4, md: 6 }}>
            {/* Header */}
            <Box>
                <Heading size="xl" color="gray.800" mb={2}>
                    Calibration Due Report
                </Heading>
                <Text color="gray.600" fontSize="md">
                    Track calibration due dates and status of all assets
                </Text>
            </Box>

            {/* Stats Overview */}
            <SimpleGrid columns={{ base: 1, md: 2, lg: 5 }} spacing={4}>
                <Card bg={cardBg} border="1px" borderColor={borderColor}>
                    <CardBody>
                        <Stat>
                            <StatLabel color="gray.600">Total Assets</StatLabel>
                            <StatNumber fontSize="2xl">{stats.total}</StatNumber>
                            <StatHelpText>
                                <HStack spacing={1}>
                                    <Icon as={FiTool} color="blue.500" />
                                    <Text fontSize="sm">All calibrated assets</Text>
                                </HStack>
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>

                <Card bg={cardBg} border="1px" borderColor={borderColor}>
                    <CardBody>
                        <Stat>
                            <StatLabel color="gray.600">Overdue</StatLabel>
                            <StatNumber fontSize="2xl" color="red.500">{stats.overdue}</StatNumber>
                            <StatHelpText>
                                <Progress value={stats.overduePercentage} size="xs" colorScheme="red" borderRadius="full" />
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>

                <Card bg={cardBg} border="1px" borderColor={borderColor}>
                    <CardBody>
                        <Stat>
                            <StatLabel color="gray.600">Due Soon</StatLabel>
                            <StatNumber fontSize="2xl" color="orange.500">{stats.dueSoon}</StatNumber>
                            <StatHelpText>
                                <HStack spacing={1}>
                                    <Icon as={FiClock} color="orange.500" />
                                    <Text fontSize="sm">Next 30 days</Text>
                                </HStack>
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>

                <Card bg={cardBg} border="1px" borderColor={borderColor}>
                    <CardBody>
                        <Stat>
                            <StatLabel color="gray.600">On Schedule</StatLabel>
                            <StatNumber fontSize="2xl" color="green.500">{stats.ok}</StatNumber>
                            <StatHelpText>
                                <HStack spacing={1}>
                                    <Icon as={FiCheckCircle} color="green.500" />
                                    <Text fontSize="sm">Within schedule</Text>
                                </HStack>
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>

                <Card bg={cardBg} border="1px" borderColor={borderColor}>
                    <CardBody>
                        <Stat>
                            <StatLabel color="gray.600">Certificates</StatLabel>
                            <StatNumber fontSize="2xl" color="blue.500">{stats.certificateUploaded}</StatNumber>
                            <StatHelpText>
                                <Text fontSize="sm">{Math.round((stats.certificateUploaded / stats.total) * 100) || 0}% uploaded</Text>
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Filters */}
            <Card bg={cardBg} border="1px" borderColor={borderColor}>
                <CardBody>
                    <VStack spacing={4}>
                        <Flex direction={{ base: "column", md: "row" }} gap={4} width="100%" align={{ md: "center" }}>
                            {/* Search */}
                            <InputGroup flex={1}>
                                <InputLeftElement pointerEvents="none">
                                    <Icon as={FiSearch} color="gray.400" />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search by asset name or code..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    bg="white"
                                />
                            </InputGroup>

                            {/* Filters */}
                            <HStack spacing={3} width={{ base: "100%", md: "auto" }}>
                                <Select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    bg="white"
                                    width={{ base: "100%", md: "180px" }}
                                >
                                    <option value="all">All Status</option>
                                    <option value="Certificate Uploaded">Certificate Uploaded</option>
                                    <option value="Completed">Completed</option>
                                    <option value="In Progress">In Progress</option>
                                </Select>

                                <Select
                                    value={dueFilter}
                                    onChange={(e) => setDueFilter(e.target.value)}
                                    bg="white"
                                    width={{ base: "100%", md: "180px" }}
                                >
                                    <option value="all">All Due Status</option>
                                    <option value="Overdue">Overdue</option>
                                    <option value="Due Soon">Due Soon</option>
                                    <option value="OK">On Schedule</option>
                                </Select>

                                {/* Refresh Button */}
                                <Button
                                    leftIcon={<FiRefreshCw />}
                                    onClick={loadReport}
                                    isLoading={loading}
                                    variant="outline"
                                    colorScheme="blue"
                                    size="sm"
                                    width={{ base: "100%", md: "auto" }}
                                >
                                    Refresh
                                </Button>
                            </HStack>
                        </Flex>

                        {/* Results info */}
                        <Flex justify="space-between" width="100%" fontSize="sm" color="gray.600">
                            <Text>
                                Showing <strong>{paginatedData.length}</strong> of <strong>{filteredData.length}</strong> assets
                                {searchTerm && ` for "${searchTerm}"`}
                            </Text>
                            <Text>
                                Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
                            </Text>
                        </Flex>
                    </VStack>
                </CardBody>
            </Card>

            {/* Main Report Table */}
            <Card bg={cardBg} border="1px" borderColor={borderColor}>
                <CardHeader bg={headerBg} borderBottom="1px" borderColor={borderColor}>
                    <Flex justify="space-between" align="center">
                        <HStack spacing={3}>
                            <Icon as={FiCalendar} color="blue.500" />
                            <Heading size="md">Calibration Due Report</Heading>
                        </HStack>
                        <Badge colorScheme="blue" px={3} py={1}>
                            {filteredData.length} records
                        </Badge>
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    {loading ? (
                        <Center py={12}>
                            <VStack spacing={4}>
                                <Spinner size="xl" color="blue.500" />
                                <Text color="gray.500">Loading calibration report...</Text>
                            </VStack>
                        </Center>
                    ) : filteredData.length === 0 ? (
                        <Alert status="info" m={4} borderRadius="md">
                            <AlertIcon />
                            <Box>
                                <AlertTitle>No records found</AlertTitle>
                                <AlertDescription>
                                    {searchTerm || statusFilter !== "all" || dueFilter !== "all"
                                        ? "Try adjusting your search or filters"
                                        : "No calibration records available"}
                                </AlertDescription>
                            </Box>
                        </Alert>
                    ) : (
                        <TableContainer maxW="100%" overflowX="auto">
                            <Table variant="simple" size="md">
                                <Thead>
                                    <Tr>
                                        <Th pl={6}>Asset Details</Th>
                                        <Th>Last Calibration</Th>
                                        <Th>Next Due</Th>
                                        <Th>Calibration Status</Th>
                                        <Th>Due Status</Th>
                                        <Th textAlign="right" pr={6}>Actions</Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {paginatedData.map((row) => (
                                        <Tr
                                            key={row.calibration_id}
                                            _hover={{ bg: hoverBg }}
                                            transition="background 0.2s"
                                            borderBottom="1px"
                                            borderColor={borderColor}
                                        >
                                            <Td pl={6}>
                                                <VStack align="start" spacing={1}>
                                                    <Text fontWeight="semibold">{row.asset_name}</Text>
                                                    <HStack spacing={2}>
                                                        <Text fontSize="sm" color="gray.600">
                                                            {row.asset_code}
                                                        </Text>
                                                        {row.model && (
                                                            <>
                                                                <Text fontSize="sm" color="gray.400">•</Text>
                                                                <Text fontSize="sm" color="gray.600">{row.model}</Text>
                                                            </>
                                                        )}
                                                    </HStack>
                                                </VStack>
                                            </Td>

                                            <Td>
                                                <HStack spacing={2}>
                                                    <Icon as={FiCalendar} color="blue.500" size="14px" />
                                                    <Text fontSize="sm">{formatDate(row.calibration_date)}</Text>
                                                </HStack>
                                            </Td>

                                            <Td>
                                                <Text fontSize="sm" fontWeight={row.due_status === "Overdue" ? "bold" : "normal"}>
                                                    {formatDate(row.next_calibration_date)}
                                                </Text>
                                            </Td>

                                            <Td>{getStatusBadge(row.status)}</Td>

                                            <Td>{getDueBadge(row.due_status)}</Td>

                                            <Td pr={6}>
                                                <HStack justify="flex-end" spacing={2}>
                                                    <Tooltip label="View Details">
                                                        <IconButton
                                                            icon={<FiEye />}
                                                            size="sm"
                                                            variant="outline"
                                                            colorScheme="blue"
                                                            aria-label="View details"
                                                            onClick={() => handleViewDetails(row.calibration_id)}
                                                        />
                                                    </Tooltip>
                                                </HStack>
                                            </Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </TableContainer>
                    )}
                </CardBody>
            </Card>

            {/* View Details Modal */}
            <Modal
                isOpen={isViewOpen}
                onClose={onViewClose}
                size="xl"
                isCentered
                scrollBehavior="outside"
            >
                <ModalOverlay backdropFilter="blur(2px)" />
                <ModalContent borderRadius="xl" overflow="hidden">
                    <ModalHeader bg={modalHeaderBg} color="white" py={4}>
                        <HStack spacing={3}>
                            <Center bg="whiteAlpha.200" p={2} borderRadius="lg">
                                <Icon as={FiInfo} />
                            </Center>
                            <VStack align="start" spacing={0}>
                                <Text fontSize="lg" fontWeight="bold">Calibration Details</Text>
                                <Text fontSize="sm" color="blue.100">
                                    {selectedCalibration?.asset_name} • {selectedCalibration?.asset_code}
                                </Text>
                            </VStack>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton color="white" />

                    <ModalBody py={6}>
                        {viewLoading ? (
                            <Center py={8}>
                                <VStack spacing={4}>
                                    <Spinner size="lg" color="blue.500" />
                                    <Text color="gray.500">Loading calibration details...</Text>
                                </VStack>
                            </Center>
                        ) : selectedCalibration ? (
                            <VStack spacing={6} align="stretch">
                                {/* Asset Information Card */}
                                <Card variant="outline" borderColor="blue.100">
                                    <CardBody>
                                        <VStack align="start" spacing={4}>
                                            <HStack spacing={2}>
                                                <Icon as={FiTool} color="blue.500" />
                                                <Text fontWeight="bold" color="blue.700">ASSET INFORMATION</Text>
                                            </HStack>
                                            <Grid templateColumns="repeat(2, 1fr)" gap={4} width="100%">
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Asset Name</Text>
                                                    <Text fontWeight="semibold">{selectedCalibration.asset_name}</Text>
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Asset Code</Text>
                                                    <Text fontWeight="semibold">{selectedCalibration.asset_code}</Text>
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Model</Text>
                                                    <Text>{selectedCalibration.model || "N/A"}</Text>
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Serial Number</Text>
                                                    <Text>{selectedCalibration.serial_number || "N/A"}</Text>
                                                </Box>
                                                <GridItem colSpan={2}>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Current Status</Text>
                                                    <Badge colorScheme="blue">{selectedCalibration.current_status}</Badge>
                                                </GridItem>
                                            </Grid>
                                        </VStack>
                                    </CardBody>
                                </Card>

                                {/* Calibration Details Card */}
                                <Card variant="outline" borderColor="green.100">
                                    <CardBody>
                                        <VStack align="start" spacing={4}>
                                            <HStack spacing={2}>
                                                <Icon as={FiWrench} color="green.500" />
                                                <Text fontWeight="bold" color="green.700">CALIBRATION DETAILS</Text>
                                            </HStack>
                                            <SimpleGrid columns={2} spacing={4} width="100%">
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Calibration Date</Text>
                                                    <HStack spacing={2}>
                                                        <Icon as={FiCalendar} color="blue.500" size="14px" />
                                                        <Text fontWeight="semibold">{formatDate(selectedCalibration.calibration_date)}</Text>
                                                    </HStack>
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Next Due Date</Text>
                                                    <HStack spacing={2}>
                                                        <Icon as={FiCal} color={selectedCalibration.due_status === "Overdue" ? "red.500" : "green.500"} size="14px" />
                                                        <Text
                                                            fontWeight="semibold"
                                                            color={selectedCalibration.due_status === "Overdue" ? "red.600" : "inherit"}
                                                        >
                                                            {formatDate(selectedCalibration.next_calibration_date)}
                                                        </Text>
                                                    </HStack>
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Calibration Type</Text>
                                                    <Text>{selectedCalibration.calibration_type}</Text>
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Calibration Result</Text>
                                                    <Tag
                                                        colorScheme={getResultColor(selectedCalibration.calibration_result)}
                                                        size="md"
                                                        borderRadius="full"
                                                        px={3}
                                                        py={1}
                                                    >
                                                        <TagLeftIcon as={getResultIcon(selectedCalibration.calibration_result)} />
                                                        <TagLabel fontWeight="medium">{selectedCalibration.calibration_result}</TagLabel>
                                                    </Tag>
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Calibration Status</Text>
                                                    {getStatusBadge(selectedCalibration.status)}
                                                </Box>
                                                <Box>
                                                    <Text fontSize="xs" color="gray.600" fontWeight="medium">Due Status</Text>
                                                    {getDueBadge(selectedCalibration.due_status)}
                                                </Box>
                                            </SimpleGrid>
                                        </VStack>
                                    </CardBody>
                                </Card>

                                {/* Performed By Card */}
                                <Card variant="outline" borderColor="purple.100">
                                    <CardBody>
                                        <VStack align="start" spacing={4}>
                                            <HStack spacing={2}>
                                                <Icon as={selectedCalibration.performed_by_type === "Engineer" ? FiUser : FiBriefcase} color="purple.500" />
                                                <Text fontWeight="bold" color="purple.700">PERFORMED BY</Text>
                                            </HStack>
                                            <HStack spacing={4} align="center">
                                                <Avatar
                                                    size="md"
                                                    bg="purple.100"
                                                    color="purple.600"
                                                    icon={<Icon as={selectedCalibration.performed_by_type === "Engineer" ? FiUser : FiBriefcase} />}
                                                />
                                                <Box>
                                                    <Text fontWeight="medium">{selectedCalibration.performed_by_name || "N/A"}</Text>
                                                    <Text fontSize="sm" color="gray.600">
                                                        {selectedCalibration.performed_by_type}
                                                    </Text>
                                                </Box>
                                            </HStack>
                                        </VStack>
                                    </CardBody>
                                </Card>

                                {/* Remarks Section */}
                                {selectedCalibration.remarks && (
                                    <Card variant="outline" borderColor="orange.100">
                                        <CardBody>
                                            <VStack align="start" spacing={3}>
                                                <Text fontWeight="bold" color="orange.700">REMARKS</Text>
                                                <Box
                                                    p={3}
                                                    bg="orange.50"
                                                    borderRadius="md"
                                                    borderLeft="4px"
                                                    borderColor="orange.300"
                                                    width="100%"
                                                >
                                                    <Text fontSize="sm">{selectedCalibration.remarks}</Text>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                )}

                                {/* Certificate Section */}
                                <Card variant="outline" borderColor="blue.100">
                                    <CardBody>
                                        <VStack align="start" spacing={3}>
                                            <HStack spacing={2}>
                                                <Icon as={FiFileText} color="blue.500" />
                                                <Text fontWeight="bold" color="blue.700">CALIBRATION CERTIFICATE</Text>
                                            </HStack>

                                            {selectedCalibration.certificate_url ? (
                                                <VStack spacing={3} align="start" width="100%">
                                                    <HStack spacing={3}>
                                                        <Button
                                                            leftIcon={<FiExternalLink />}
                                                            colorScheme="blue"
                                                            size="sm"
                                                            onClick={() => window.open(selectedCalibration.certificate_url, "_blank")}
                                                        >
                                                            View Certificate
                                                        </Button>
                                                        <Button
                                                            leftIcon={<FiDownload />}
                                                            variant="outline"
                                                            colorScheme="blue"
                                                            size="sm"
                                                            onClick={() => {
                                                                const url = selectedCalibration.certificate_url;
                                                                const ext = url.split('.').pop().split('?')[0] || 'pdf';
                                                                const link = document.createElement('a');
                                                                link.href = url;
                                                                link.download = `certificate_${selectedCalibration.asset_code}.${ext}`;
                                                                link.click();
                                                            }}
                                                        >
                                                            Download
                                                        </Button>
                                                    </HStack>
                                                    {selectedCalibration.certificate_url.match(/\.(jpg|jpeg|png|gif)$/i) && (
                                                        <Box
                                                            mt={2}
                                                            border="1px"
                                                            borderColor="gray.200"
                                                            borderRadius="md"
                                                            overflow="hidden"
                                                            maxH="200px"
                                                        >
                                                            <Image
                                                                src={selectedCalibration.certificate_url}
                                                                alt="Calibration Certificate"
                                                                objectFit="contain"
                                                                width="100%"
                                                                height="100%"
                                                            />
                                                        </Box>
                                                    )}
                                                </VStack>
                                            ) : (
                                                <Alert status="info" borderRadius="md" variant="subtle">
                                                    <AlertIcon />
                                                    <Text fontSize="sm">No certificate uploaded for this calibration</Text>
                                                </Alert>
                                            )}
                                        </VStack>
                                    </CardBody>
                                </Card>
                            </VStack>
                        ) : (
                            <Alert status="error" borderRadius="md">
                                <AlertIcon />
                                <AlertDescription>Unable to load calibration details</AlertDescription>
                            </Alert>
                        )}
                    </ModalBody>

                    <ModalFooter borderTop="1px" borderColor="gray.200">
                        <Button
                            onClick={onViewClose}
                            variant="outline"
                            mr={3}
                        >
                            Close
                        </Button>
                        {selectedCalibration?.certificate_url && (
                            <Button
                                colorScheme="blue"
                                leftIcon={<FiDownload />}
                                onClick={() => {
                                    const url = selectedCalibration.certificate_url;
                                    const ext = url.split('.').pop().split('?')[0] || 'pdf';
                                    const link = document.createElement('a');
                                    link.href = url;
                                    link.download = `certificate_${selectedCalibration.asset_code}_${selectedCalibration.calibration_date}.${ext}`;
                                    link.click();
                                }}
                            >
                                Download Certificate
                            </Button>
                        )}
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Pagination */}
            {filteredData.length > 0 && (
                <Card bg={cardBg} border="1px" borderColor={borderColor}>
                    <CardBody>
                        <Flex justify="space-between" align="center">
                            <HStack spacing={3}>
                                <Text fontSize="sm" color="gray.600">Items per page:</Text>
                                <Select
                                    value={itemsPerPage}
                                    onChange={(e) => {
                                        setItemsPerPage(Number(e.target.value));
                                        setCurrentPage(1);
                                    }}
                                    size="sm"
                                    width="100px"
                                    bg="white"
                                >
                                    <option value={5}>5</option>
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                </Select>
                            </HStack>

                            <HStack spacing={2}>
                                <IconButton
                                    icon={<FiChevronsLeft />}
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handlePageChange(1)}
                                    isDisabled={currentPage === 1}
                                    aria-label="First page"
                                />
                                <IconButton
                                    icon={<FiChevronLeft />}
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handlePageChange(currentPage - 1)}
                                    isDisabled={currentPage === 1}
                                    aria-label="Previous page"
                                />

                                <HStack spacing={1}>
                                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                        let pageNum;
                                        if (totalPages <= 5) {
                                            pageNum = i + 1;
                                        } else if (currentPage <= 3) {
                                            pageNum = i + 1;
                                        } else if (currentPage >= totalPages - 2) {
                                            pageNum = totalPages - 4 + i;
                                        } else {
                                            pageNum = currentPage - 2 + i;
                                        }
                                        return (
                                            <Button
                                                key={pageNum}
                                                size="sm"
                                                variant={currentPage === pageNum ? "solid" : "outline"}
                                                colorScheme={currentPage === pageNum ? "blue" : "gray"}
                                                onClick={() => handlePageChange(pageNum)}
                                            >
                                                {pageNum}
                                            </Button>
                                        );
                                    })}
                                </HStack>
                                <IconButton
                                    icon={<FiChevronRight />}
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handlePageChange(currentPage + 1)}
                                    isDisabled={currentPage === totalPages}
                                    aria-label="Next page"
                                />
                                <IconButton
                                    icon={<FiChevronsRight />}
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handlePageChange(totalPages)}
                                    isDisabled={currentPage === totalPages}
                                    aria-label="Last page"
                                />
                            </HStack>

                            <Text fontSize="sm" color="gray.600">
                                {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, filteredData.length)} of {filteredData.length}
                            </Text>
                        </Flex>
                    </CardBody>
                </Card>
            )}
        </VStack>
    );
};
export default CalibrationDueReport;