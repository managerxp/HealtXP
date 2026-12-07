import React, { useEffect, useState, useRef } from "react";
import {
    Box, Table, Thead, Tbody, Tr, Th, Td,
    Text, Badge, Button, Flex, Input, Card, CardHeader,
    CardBody, VStack, HStack, Modal, ModalOverlay, ModalContent,
    ModalHeader, ModalBody, ModalCloseButton, Spinner, useDisclosure,
    useToast, InputGroup, InputLeftElement, InputRightElement,
    Select as CSelect, Grid, IconButton, Heading, Tooltip,
    Divider, SimpleGrid, Progress, Alert, AlertIcon,
    TableContainer, Tag, TagLabel, TagLeftIcon, Center
} from "@chakra-ui/react";
import {
    indentAPI,
    masterDataAPI
} from "../../../utils/api";
import {
    FiSearch,
    FiFilter,
    FiEye,
    FiDownload,
    FiCalendar,
    FiCheckCircle,
    FiXCircle,
    FiClock,
    FiUser,
    FiHash,
    FiPackage
} from "react-icons/fi";

import { useAuth } from "../../../context/AuthContext";


const IndentList = () => {
    const toast = useToast();
    const { user } = useAuth();
    const { isOpen, onOpen, onClose } = useDisclosure();
    const isMounted = useRef(true);

    const [loading, setLoading] = useState(true);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [indents, setIndents] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [details, setDetails] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    const [filters, setFilters] = useState({
        department_id: "",
        status: "",
        from_date: "",
        to_date: "",
    });
    const hospital_id = user?.hospital_id;
    // Load departments + list
    useEffect(() => {
        isMounted.current = true;
        loadInitial();
        return () => { isMounted.current = false; };
    }, []);

    const loadInitial = async () => {
        try {
            const deptRes = await masterDataAPI.getAllDepartments(hospital_id);
            if (!isMounted.current) return;
            setDepartments(deptRes.data?.departments || []);
            await loadIndents();
        } catch (err) {
            if (!isMounted.current) return;
            toast({
                title: "Error loading data",
                status: "error",
                position: "top-right"
            });
        }
    };

    const loadIndents = async (overrideFilters) => {
        setLoading(true);
        try {
            const params = overrideFilters ?? filters;
            const res = await indentAPI.getIndentList(params);
            if (!isMounted.current) return;
            setIndents(res.data?.data || []);
        } catch (err) {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load indents",
                status: "error",
                position: "top-right"
            });
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    const openDetails = async (indent_id) => {
        setLoadingDetails(true);
        try {
            const res = await indentAPI.getIndentDetails(indent_id);
            setDetails(res.data);
            onOpen();
        } catch (err) {
            toast({
                title: "Error loading details",
                status: "error",
                position: "top-right"
            });
        }
        setLoadingDetails(false);
    };

    const clearFilters = () => {
        const cleared = { department_id: "", status: "", from_date: "", to_date: "" };
        setFilters(cleared);
        setSearchTerm("");
        loadIndents(cleared);
    };

    const getStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'approved': return 'green';
            case 'pending': return 'orange';
            case 'rejected': return 'red';
            case 'partial': return 'blue';
            default: return 'gray';
        }
    };

    const getStatusIcon = (status) => {
        switch (status?.toLowerCase()) {
            case 'approved': return FiCheckCircle;
            case 'pending': return FiClock;
            case 'rejected': return FiXCircle;
            default: return FiClock;
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return "—";
        const normalized = dateString.includes("T") ? dateString : `${dateString}T00:00:00`;
        return new Date(normalized).toLocaleDateString('en-US', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
    };

    const formatDateTime = (dateString) => {
        if (!dateString) return "—";
        return new Date(dateString).toLocaleString('en-US', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    };

    // Filter indents based on search term
    const filteredIndents = indents.filter(indent =>
        indent.indent_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        indent.department?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        indent.created_by_name?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <Box p={6} bg="gray.50" minH="100vh">
            {/* Header */}
            <VStack spacing={4} mb={8} align="flex-start">
                <Flex justify="space-between" w="full" align="center">
                    <VStack align="flex-start" spacing={1}>
                        <Heading size="xl" color="gray.800" fontWeight="bold">
                            Indent Management
                        </Heading>
                        <Text color="gray.600" fontSize="lg">
                            Track and manage all indent requests
                        </Text>
                    </VStack>
                    <Button
                        leftIcon={<FiDownload />}
                        colorScheme="blue"
                        variant="outline"
                    >
                        Export
                    </Button>
                </Flex>
            </VStack>

            {/* Stats Cards */}
            <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={6}>
                <Card bg="white" shadow="sm">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="blue.50" borderRadius="md">
                                <FiPackage size={24} color="#3182CE" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Total Indents</Text>
                                <Heading size="lg" color="gray.800">{indents.length}</Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="orange.50" borderRadius="md">
                                <FiClock size={24} color="#DD6B20" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Pending</Text>
                                <Heading size="lg" color="gray.800">
                                    {indents.filter(i => i.status === 'Pending').length}
                                </Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="green.50" borderRadius="md">
                                <FiCheckCircle size={24} color="#38A169" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Approved</Text>
                                <Heading size="lg" color="gray.800">
                                    {indents.filter(i => i.status === 'Approved').length}
                                </Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="red.50" borderRadius="md">
                                <FiXCircle size={24} color="#E53E3E" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Rejected</Text>
                                <Heading size="lg" color="gray.800">
                                    {indents.filter(i => i.status === 'Rejected').length}
                                </Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Filters Card */}
            <Card shadow="md" mb={6} bg="white">
                <CardHeader pb={3}>
                    <Flex align="center">
                        <FiFilter style={{ marginRight: '8px' }} color="#3182CE" />
                        <Heading size="md">Filters & Search</Heading>
                    </Flex>
                </CardHeader>
                <CardBody>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(5, 1fr)" }} gap={4} mb={4}>
                        <InputGroup>
                            <InputLeftElement>
                                <FiSearch color="gray.400" />
                            </InputLeftElement>
                            <Input
                                placeholder="Search indent no, department..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                bg="white"
                            />
                        </InputGroup>

                        <CSelect
                            placeholder="All Departments"
                            value={filters.department_id}
                            onChange={(e) => setFilters({ ...filters, department_id: e.target.value })}
                            bg="white"
                        >
                            {departments.map((d) => (
                                <option key={d.dept_id} value={d.dept_id}>{d.department}</option>
                            ))}
                        </CSelect>

                        <CSelect
                            placeholder="All Status"
                            value={filters.status}
                            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                            bg="white"
                        >
                            <option value="Pending">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Rejected">Rejected</option>
                            <option value="Partial">Partial</option>
                        </CSelect>

                        <InputGroup>
                            <InputLeftElement>
                                <FiCalendar color="gray.400" />
                            </InputLeftElement>
                            <Input
                                type="date"
                                value={filters.from_date}
                                onChange={(e) => setFilters({ ...filters, from_date: e.target.value })}
                                bg="white"
                            />
                        </InputGroup>

                        <InputGroup>
                            <InputLeftElement>
                                <FiCalendar color="gray.400" />
                            </InputLeftElement>
                            <Input
                                type="date"
                                value={filters.to_date}
                                onChange={(e) => setFilters({ ...filters, to_date: e.target.value })}
                                bg="white"
                            />
                        </InputGroup>
                    </Grid>

                    <Flex justify="space-between">
                        <HStack spacing={3}>
                            <Button
                                leftIcon={<FiSearch />}
                                colorScheme="blue"
                                onClick={loadIndents}
                            >
                                Apply Filters
                            </Button>

                            <Button
                                variant="outline"
                                onClick={clearFilters}
                            >
                                Clear All
                            </Button>
                        </HStack>

                        <Text color="gray.600">
                            Showing {filteredIndents.length} of {indents.length} indents
                        </Text>
                    </Flex>
                </CardBody>
            </Card>

            {/* Indents Table */}
            <Card shadow="md" bg="white">
                <CardHeader pb={3}>
                    <Flex justify="space-between" align="center">
                        <Heading size="md">Indent List</Heading>
                        {loading && (
                            <HStack>
                                <Spinner size="sm" />
                                <Text fontSize="sm" color="gray.600">Loading indents...</Text>
                            </HStack>
                        )}
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    <TableContainer>
                        <Table variant="simple">
                            <Thead bg="gray.50">
                                <Tr>
                                    <Th>#</Th>
                                    <Th>Indent Details</Th>
                                    <Th>Department</Th>
                                    <Th>Items</Th>
                                    <Th>Status</Th>
                                    <Th>Created</Th>
                                    <Th>Actions</Th>
                                </Tr>
                            </Thead>
                            <Tbody>
                                {loading ? (
                                    <Tr>
                                        <Td colSpan={7}>
                                            <Center py={8}>
                                                <VStack>
                                                    <Spinner size="lg" color="blue.500" />
                                                    <Text color="gray.600">Loading indents...</Text>
                                                </VStack>
                                            </Center>
                                        </Td>
                                    </Tr>
                                ) : filteredIndents.length === 0 ? (
                                    <Tr>
                                        <Td colSpan={7}>
                                            <Center py={12}>
                                                <VStack spacing={3}>
                                                    <FiPackage size={48} color="#CBD5E0" />
                                                    <Text color="gray.500" fontSize="lg">No indents found</Text>
                                                    <Text color="gray.400" textAlign="center">
                                                        Try adjusting your filters or creating a new indent
                                                    </Text>
                                                    <Button
                                                        variant="link"
                                                        colorScheme="blue"
                                                        onClick={loadIndents}
                                                    >
                                                        Refresh
                                                    </Button>
                                                </VStack>
                                            </Center>
                                        </Td>
                                    </Tr>
                                ) : (
                                    filteredIndents.map((it, index) => {
                                        const StatusIcon = getStatusIcon(it.status);
                                        return (
                                            <Tr
                                                key={it.indent_id}
                                                _hover={{ bg: "gray.50" }}
                                                transition="background 0.2s"
                                            >
                                                <Td fontWeight="medium">{index + 1}</Td>
                                                <Td>
                                                    <VStack align="flex-start" spacing={1}>
                                                        <HStack spacing={2}>
                                                            <FiHash size={14} color="#718096" />
                                                            <Text fontWeight="600" color="blue.600">
                                                                {it.indent_no}
                                                            </Text>
                                                        </HStack>
                                                        <HStack spacing={2}>
                                                            <FiUser size={12} color="#718096" />
                                                            <Text fontSize="sm" color="gray.600">
                                                                {it.created_by_name || 'N/A'}
                                                            </Text>
                                                        </HStack>
                                                    </VStack>
                                                </Td>
                                                <Td>
                                                    <Badge colorScheme="purple" variant="subtle">
                                                        {it.department}
                                                    </Badge>
                                                </Td>
                                                <Td>
                                                    <VStack align="flex-start" spacing={1}>
                                                        <Text fontWeight="500">{it.total_items} items</Text>
                                                        <Progress
                                                            value={Math.min(it.total_items * 10, 100)}
                                                            size="xs"
                                                            width="60px"
                                                            colorScheme="blue"
                                                            borderRadius="full"
                                                        />
                                                    </VStack>
                                                </Td>
                                                <Td>
                                                    <Tag
                                                        colorScheme={getStatusColor(it.status)}
                                                        size="lg"
                                                        borderRadius="full"
                                                        variant="subtle"
                                                    >
                                                        <TagLeftIcon as={StatusIcon} />
                                                        <TagLabel>{it.status}</TagLabel>
                                                    </Tag>
                                                </Td>
                                                <Td>
                                                    <VStack align="flex-start" spacing={1}>
                                                        <Text fontSize="sm" fontWeight="500">
                                                            {formatDate(it.indent_date)}
                                                        </Text>
                                                        <Text fontSize="xs" color="gray.500">
                                                            {it.indent_date?.split('T')[1]?.substring(0, 5) || ''}
                                                        </Text>
                                                    </VStack>
                                                </Td>
                                                <Td>
                                                    <HStack spacing={2}>
                                                        <Tooltip label="View Details">
                                                            <IconButton
                                                                icon={<FiEye />}
                                                                colorScheme="blue"
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => openDetails(it.indent_id)}
                                                            />
                                                        </Tooltip>
                                                    </HStack>
                                                </Td>
                                            </Tr>
                                        );
                                    })
                                )}
                            </Tbody>
                        </Table>
                    </TableContainer>
                </CardBody>
            </Card>

            {/* Details Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="4xl">
                <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
                <ModalContent borderRadius="xl">
                    <ModalHeader borderBottom="1px" borderColor="gray.200">
                        <VStack align="flex-start" spacing={2}>
                            <Flex align="center" w="full" justify="space-between">
                                <Heading size="lg">Indent Details</Heading>
                                {details && (
                                    <Tag
                                        colorScheme={getStatusColor(details.indent?.status)}
                                        size="lg"
                                        borderRadius="full"
                                    >
                                        <TagLeftIcon as={getStatusIcon(details.indent?.status)} />
                                        <TagLabel>{details.indent?.status}</TagLabel>
                                    </Tag>
                                )}
                            </Flex>
                            <Text color="gray.600" fontSize="sm">
                                Complete details of the indent request
                            </Text>
                        </VStack>
                    </ModalHeader>
                    <ModalCloseButton />

                    <ModalBody py={6}>
                        {loadingDetails ? (
                            <Center py={10}>
                                <VStack>
                                    <Spinner size="xl" color="blue.500" />
                                    <Text color="gray.600">Loading details...</Text>
                                </VStack>
                            </Center>
                        ) : details ? (
                            <VStack spacing={6} align="stretch">
                                {/* Indent Info */}
                                <Card variant="outline">
                                    <CardBody>
                                        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                                            <Box>
                                                <Text fontSize="sm" color="gray.600">Indent Number</Text>
                                                <Text fontWeight="600" fontSize="lg">{details.indent.indent_no}</Text>
                                            </Box>
                                            <Box>
                                                <Text fontSize="sm" color="gray.600">Department</Text>
                                                <Badge colorScheme="purple" fontSize="md">
                                                    {details.indent.department}
                                                </Badge>
                                            </Box>
                                            <Box>
                                                <Text fontSize="sm" color="gray.600">Created By</Text>
                                                <Text fontWeight="600">{details.indent.created_by_name}</Text>
                                            </Box>
                                            <Box>
                                                <Text fontSize="sm" color="gray.600">Created Date</Text>
                                                <Text fontWeight="600">{formatDateTime(details.indent.indent_date)}</Text>
                                            </Box>
                                        </SimpleGrid>
                                    </CardBody>
                                </Card>

                                {/* Items List */}
                                <Card variant="outline">
                                    <CardHeader pb={3}>
                                        <Heading size="md">Items Requested</Heading>
                                    </CardHeader>
                                    <CardBody>
                                        <Table variant="simple">
                                            <Thead>
                                                <Tr>
                                                    <Th>Item Name</Th>
                                                    <Th>UOM</Th>
                                                    <Th>Pack Size</Th>
                                                    <Th>Requested Qty</Th>
                                                    <Th>Status</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {details.items.map((item) => (
                                                    <Tr key={item.indent_item_id}>
                                                        <Td fontWeight="500">{(() => {
                                                            const specsValues = item.specifications && typeof item.specifications === "object"
                                                                ? Object.values(item.specifications).filter(Boolean).join(" - ")
                                                                : "";
                                                            return `${item.item_name}${specsValues ? ` (${specsValues})` : ""}`;
                                                        })()}</Td>
                                                        <Td>
                                                            <Badge colorScheme="blue">
                                                                {item.uom_name}
                                                            </Badge>
                                                        </Td>
                                                        <Td>{item.pack_size}</Td>
                                                        <Td>
                                                            <Text fontWeight="600">{item.requested_qty}</Text>
                                                        </Td>
                                                        <Td>
                                                            <Badge
                                                                colorScheme={item.current_status === 'Approved' ? 'green' : item.current_status === 'Pending' ? 'orange' : 'red'}
                                                            >
                                                                {item.current_status || 'Pending'}
                                                            </Badge>
                                                        </Td>
                                                    </Tr>
                                                ))}
                                            </Tbody>
                                        </Table>
                                    </CardBody>
                                </Card>

                                {/* Approval Log */}
                                {details.logs && details.logs.length > 0 && (
                                    <Card variant="outline">
                                        <CardHeader pb={3}>
                                            <Heading size="md">Approval History</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={3} align="stretch">
                                                {details.logs.map((log, index) => (
                                                    <Box
                                                        key={log.log_id ?? log.approval_id ?? index}
                                                        p={4}
                                                        borderLeft="4px"
                                                        borderColor={getStatusColor(log.action)}
                                                        bg="gray.50"
                                                        borderRadius="md"
                                                    >
                                                        <Flex justify="space-between" align="center">
                                                            <Box>
                                                                <Text fontWeight="600">{log.action_by_name || log.action_by}</Text>
                                                                <Text fontSize="sm" color="gray.600">{log.remarks}</Text>
                                                            </Box>
                                                            <VStack align="flex-end" spacing={1}>
                                                                <Badge colorScheme={getStatusColor(log.action)}>
                                                                    {log.action}
                                                                </Badge>
                                                                <Text fontSize="sm" color="gray.600">
                                                                    {formatDateTime(log.action_date)}
                                                                </Text>
                                                            </VStack>
                                                        </Flex>
                                                    </Box>
                                                ))}
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                )}
                            </VStack>
                        ) : (
                            <Alert status="info" borderRadius="md">
                                <AlertIcon />
                                No details available
                            </Alert>
                        )}
                    </ModalBody>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default IndentList;