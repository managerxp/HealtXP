// pages/HR/Leave/LeaveApplicationManagement.jsx
import React, { useState, useEffect } from 'react';
import {
    Box,
    Button,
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
    TableContainer,
    useDisclosure,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalFooter,
    ModalBody,
    ModalCloseButton,
    FormControl,
    FormLabel,
    Input,
    Select,
    Textarea,
    VStack,
    HStack,
    Badge,
    useToast,
    Spinner,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Flex,
    Text,
    InputGroup,
    InputLeftElement,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    StatArrow,
    SimpleGrid,
    Divider,
    Alert,
    AlertIcon,
    AlertDescription,
    IconButton,
    Tooltip,
    Switch,
    RadioGroup,
    Radio,
    Stack,
    Tag,
    TagLabel,
    TagLeftIcon,
    useColorModeValue,
} from '@chakra-ui/react';
import {
    AddIcon,
    SearchIcon,
    CalendarIcon,
    TimeIcon,
    EditIcon,
    DeleteIcon,
    ViewIcon,
    CheckIcon,
    CloseIcon,
    InfoIcon,
} from '@chakra-ui/icons';
import { leaveApplicationAPI, leaveTypeAPI, employeeAPI, leaveCreditAPI } from '../../../utils/api';
import { useAuth } from '../../../context/AuthContext';

const LeaveApplicationManagement = () => {
    const { user } = useAuth();
    const [leaveTypes, setLeaveTypes] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [myApplications, setMyApplications] = useState([]);
    const [leaveBalances, setLeaveBalances] = useState([]);
    const [loading, setLoading] = useState(true);
    const [applicationsLoading, setApplicationsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState(0);
    const [filterStatus, setFilterStatus] = useState('');
    const [filterYear, setFilterYear] = useState(new Date().getFullYear());
    const [selectedApplication, setSelectedApplication] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isViewing, setIsViewing] = useState(false);

    // Summary stats
    const [summary, setSummary] = useState({
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        cancelled: 0,
    });

    const { isOpen, onOpen, onClose } = useDisclosure();
    const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
    const { isOpen: isCancelOpen, onOpen: onCancelOpen, onClose: onCancelClose } = useDisclosure();
    const toast = useToast();

    // Form state for leave application
    const [formData, setFormData] = useState({
        leave_type_id: '',
        reporting_manager_id: '',
        from_date: '',
        to_date: '',
        is_half_day: false,
        half_day_type: 'FIRST_HALF',
        reason: '',
        status: 'Draft',
    });

    // Fetch data on mount
    useEffect(() => {
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        try {
            setLoading(true);
            const [leaveTypesRes, employeesRes, applicationsRes, balancesRes] = await Promise.all([
                leaveTypeAPI.getAllLeaveTypes(),
                employeeAPI.getAllEmployees(user?.hospital_id),
                leaveApplicationAPI.getMyApplications(),
                leaveCreditAPI.getLeaveBalances(),
            ]);

            setLeaveTypes(leaveTypesRes.data.data || []);
            setEmployees(employeesRes.data.employees || []);
            setMyApplications(applicationsRes.data.data || []);
            setLeaveBalances(balancesRes.data.data || []);

            // Calculate summary
            const apps = applicationsRes.data.data || [];
            const pending = apps.filter(a => a.status === 'Pending').length;
            const approved = apps.filter(a => a.status === 'Approved').length;
            const rejected = apps.filter(a => a.status === 'Rejected').length;
            const cancelled = apps.filter(a => a.status === 'Cancelled').length;

            setSummary({
                total: apps.length,
                pending,
                approved,
                rejected,
                cancelled,
            });

        } catch (error) {
            toast({
                title: 'Error fetching data',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
            setApplicationsLoading(false);
        }
    };

    const fetchMyApplications = async () => {
        try {
            setApplicationsLoading(true);
            const response = await leaveApplicationAPI.getMyApplications();
            setMyApplications(response.data.data || []);
        } catch (error) {
            toast({
                title: 'Error fetching applications',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setApplicationsLoading(false);
        }
    };

    const handleOpenModal = (application = null) => {
        if (application) {
            setIsEditing(true);
            setSelectedApplication(application);
            setFormData({
                leave_type_id: application.leave_type_id,
                reporting_manager_id: application.reporting_manager_id,
                from_date: application.from_date.split('T')[0],
                to_date: application.to_date.split('T')[0],
                is_half_day: application.is_half_day,
                half_day_type: application.half_day_type || 'FIRST_HALF',
                reason: application.reason || '',
                status: application.status,
            });
        } else {
            setIsEditing(false);
            setSelectedApplication(null);
            setFormData({
                leave_type_id: '',
                reporting_manager_id: '',
                from_date: '',
                to_date: '',
                is_half_day: false,
                half_day_type: 'FIRST_HALF',
                reason: '',
                status: 'Draft',
            });
        }
        onOpen();
    };

    const handleCloseModal = () => {
        setFormData({
            leave_type_id: '',
            reporting_manager_id: '',
            from_date: '',
            to_date: '',
            is_half_day: false,
            half_day_type: 'FIRST_HALF',
            reason: '',
            status: 'Draft',
        });
        setIsEditing(false);
        setSelectedApplication(null);
        onClose();
    };

    const handleViewApplication = (application) => {
        setSelectedApplication(application);
        setIsViewing(true);
        onViewOpen();
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
    };

    const handleStatusChange = (value) => {
        setFormData((prev) => ({
            ...prev,
            status: value,
        }));
    };

    const handleSubmit = async () => {
        try {
            const payload = {
                leave_type_id: parseInt(formData.leave_type_id),
                reporting_manager_id: parseInt(formData.reporting_manager_id),
                from_date: formData.from_date,
                to_date: formData.to_date,
                is_half_day: formData.is_half_day,
                half_day_type: formData.is_half_day ? formData.half_day_type : undefined,
                reason: formData.reason || undefined,
                status: formData.status,
            };

            let response;
            if (isEditing && selectedApplication) {
                response = await leaveApplicationAPI.updateApplication(
                    selectedApplication.leave_application_id,
                    payload
                );
                toast({
                    title: 'Application updated successfully',
                    status: 'success',
                    duration: 3000,
                    isClosable: true,
                });
            } else {
                response = await leaveApplicationAPI.applyLeave(payload);
                toast({
                    title: 'Application submitted successfully',
                    description: `Application No: ${response.data.data?.application_no}`,
                    status: 'success',
                    duration: 3000,
                    isClosable: true,
                });
            }

            handleCloseModal();
            await fetchMyApplications();
            // Refresh balances
            const balancesRes = await leaveCreditAPI.getLeaveBalances();
            setLeaveBalances(balancesRes.data.data || []);

        } catch (error) {
            toast({
                title: isEditing ? 'Error updating application' : 'Error submitting application',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        }
    };

    const handleCancel = async () => {
        try {
            await leaveApplicationAPI.cancelApplication(selectedApplication.leave_application_id);
            toast({
                title: 'Application cancelled successfully',
                status: 'success',
                duration: 3000,
                isClosable: true,
            });
            onCancelClose();
            await fetchMyApplications();
        } catch (error) {
            toast({
                title: 'Error cancelling application',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'Approved': return 'green';
            case 'Pending': return 'yellow';
            case 'Rejected': return 'red';
            case 'Cancelled': return 'gray';
            case 'Draft': return 'blue';
            default: return 'gray';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'Approved': return CheckIcon;
            case 'Rejected': return CloseIcon;
            case 'Cancelled': return CloseIcon;
            default: return InfoIcon;
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const formatDateTime = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const getAvailableBalance = (leaveTypeId) => {
        const balance = leaveBalances.find(b => b.leave_type_id === leaveTypeId);
        return balance ? balance.remaining : 0;
    };

    // Filter applications
    const filteredApplications = myApplications.filter((app) => {
        const searchLower = searchTerm.toLowerCase();
        const matchesSearch = 
            app.application_no?.toLowerCase().includes(searchLower) ||
            app.leave_name?.toLowerCase().includes(searchLower) ||
            app.leave_code?.toLowerCase().includes(searchLower) ||
            app.reporting_manager?.toLowerCase().includes(searchLower);

        const matchesStatus = filterStatus ? app.status === filterStatus : true;
        const matchesYear = filterYear ? new Date(app.from_date).getFullYear() === parseInt(filterYear) : true;

        return matchesSearch && matchesStatus && matchesYear;
    });

    const isApplicationEditable = (status) => {
        return status === 'Draft' || status === 'Pending';
    };

    const isApplicationCancellable = (status) => {
        return status === 'Draft' || status === 'Pending';
    };

    return (
        <Box p={6}>
            {/* Header */}
            <Flex justify="space-between" align="center" mb={6} flexWrap="wrap" gap={4}>
                <Heading size="lg" color="gray.700">
                    My Leave Applications
                </Heading>
                <Button
                    leftIcon={<AddIcon />}
                    colorScheme="medical"
                    onClick={() => handleOpenModal()}
                >
                    Apply Leave
                </Button>
            </Flex>

            {/* Summary Cards */}
            <SimpleGrid columns={{ base: 2, md: 5 }} spacing={4} mb={6}>
                <Card>
                    <CardBody py={3}>
                        <Stat size="sm">
                            <StatLabel fontSize="sm">Total</StatLabel>
                            <StatNumber fontSize="2xl">{summary.total}</StatNumber>
                        </Stat>
                    </CardBody>
                </Card>
                <Card borderLeft="4px" borderLeftColor="yellow.400">
                    <CardBody py={3}>
                        <Stat size="sm">
                            <StatLabel fontSize="sm" color="yellow.600">Pending</StatLabel>
                            <StatNumber fontSize="2xl" color="yellow.600">{summary.pending}</StatNumber>
                        </Stat>
                    </CardBody>
                </Card>
                <Card borderLeft="4px" borderLeftColor="green.400">
                    <CardBody py={3}>
                        <Stat size="sm">
                            <StatLabel fontSize="sm" color="green.600">Approved</StatLabel>
                            <StatNumber fontSize="2xl" color="green.600">{summary.approved}</StatNumber>
                        </Stat>
                    </CardBody>
                </Card>
                <Card borderLeft="4px" borderLeftColor="red.400">
                    <CardBody py={3}>
                        <Stat size="sm">
                            <StatLabel fontSize="sm" color="red.600">Rejected</StatLabel>
                            <StatNumber fontSize="2xl" color="red.600">{summary.rejected}</StatNumber>
                        </Stat>
                    </CardBody>
                </Card>
                <Card borderLeft="4px" borderLeftColor="gray.400">
                    <CardBody py={3}>
                        <Stat size="sm">
                            <StatLabel fontSize="sm" color="gray.600">Cancelled</StatLabel>
                            <StatNumber fontSize="2xl" color="gray.600">{summary.cancelled}</StatNumber>
                        </Stat>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Filters */}
            <Card mb={6}>
                <CardBody>
                    <Flex gap={4} flexWrap="wrap" align="center">
                        <InputGroup flex={2} minW="200px">
                            <InputLeftElement pointerEvents="none">
                                <SearchIcon color="gray.400" />
                            </InputLeftElement>
                            <Input
                                placeholder="Search by application no, leave type..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                borderRadius="lg"
                            />
                        </InputGroup>

                        <Select
                            placeholder="Filter by Status"
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            w="180px"
                            borderRadius="lg"
                        >
                            <option value="Draft">Draft</option>
                            <option value="Pending">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Rejected">Rejected</option>
                            <option value="Cancelled">Cancelled</option>
                        </Select>

                        <Select
                            placeholder="Filter by Year"
                            value={filterYear}
                            onChange={(e) => setFilterYear(e.target.value)}
                            w="150px"
                            borderRadius="lg"
                        >
                            {[2024, 2025, 2026, 2027].map(year => (
                                <option key={year} value={year}>{year}</option>
                            ))}
                        </Select>

                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setSearchTerm('');
                                setFilterStatus('');
                                setFilterYear(new Date().getFullYear());
                            }}
                        >
                            Clear Filters
                        </Button>
                    </Flex>
                </CardBody>
            </Card>

            {/* Applications Table */}
            <Card>
                <CardHeader>
                    <Heading size="md">Applications</Heading>
                </CardHeader>
                <CardBody>
                    {applicationsLoading ? (
                        <Flex justify="center" py={10}>
                            <Spinner size="xl" color="medical.500" />
                        </Flex>
                    ) : (
                        <TableContainer>
                            <Table variant="simple">
                                <Thead bg="gray.50">
                                    <Tr>
                                        <Th>Application No</Th>
                                        <Th>Leave Type</Th>
                                        <Th>From - To</Th>
                                        <Th>Days</Th>
                                        <Th>Reporting Manager</Th>
                                        <Th>Status</Th>
                                        <Th>Applied On</Th>
                                        <Th>Actions</Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {filteredApplications.length === 0 ? (
                                        <Tr>
                                            <Td colSpan={8} textAlign="center" py={10}>
                                                <Text color="gray.500">No applications found</Text>
                                            </Td>
                                        </Tr>
                                    ) : (
                                        filteredApplications.map((app) => (
                                            <Tr key={app.leave_application_id}>
                                                <Td fontWeight="600" color="medical.600">
                                                    {app.application_no}
                                                </Td>
                                                <Td>
                                                    <Badge colorScheme="medical" variant="subtle">
                                                        {app.leave_code} - {app.leave_name}
                                                    </Badge>
                                                    {app.is_half_day && (
                                                        <Badge colorScheme="purple" size="sm" ml={1}>
                                                            Half Day
                                                        </Badge>
                                                    )}
                                                </Td>
                                                <Td>
                                                    <Text fontSize="sm">
                                                        {formatDate(app.from_date)} - {formatDate(app.to_date)}
                                                    </Text>
                                                </Td>
                                                <Td fontWeight="bold">{app.total_days}</Td>
                                                <Td>{app.reporting_manager}</Td>
                                                <Td>
                                                    <Tag
                                                        colorScheme={getStatusColor(app.status)}
                                                        size="md"
                                                        borderRadius="full"
                                                    >
                                                        <TagLeftIcon as={getStatusIcon(app.status)} />
                                                        <TagLabel>{app.status}</TagLabel>
                                                    </Tag>
                                                </Td>
                                                <Td fontSize="sm">{formatDateTime(app.applied_on)}</Td>
                                                <Td>
                                                    <HStack spacing={1}>
                                                        <Tooltip label="View Details">
                                                            <IconButton
                                                                icon={<ViewIcon />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="blue"
                                                                onClick={() => handleViewApplication(app)}
                                                                aria-label="View"
                                                            />
                                                        </Tooltip>
                                                        {isApplicationEditable(app.status) && (
                                                            <Tooltip label="Edit">
                                                                <IconButton
                                                                    icon={<EditIcon />}
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    colorScheme="green"
                                                                    onClick={() => handleOpenModal(app)}
                                                                    aria-label="Edit"
                                                                />
                                                            </Tooltip>
                                                        )}
                                                        {isApplicationCancellable(app.status) && (
                                                            <Tooltip label="Cancel">
                                                                <IconButton
                                                                    icon={<DeleteIcon />}
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    colorScheme="red"
                                                                    onClick={() => {
                                                                        setSelectedApplication(app);
                                                                        onCancelOpen();
                                                                    }}
                                                                    aria-label="Cancel"
                                                                />
                                                            </Tooltip>
                                                        )}
                                                    </HStack>
                                                </Td>
                                            </Tr>
                                        ))
                                    )}
                                </Tbody>
                            </Table>
                        </TableContainer>
                    )}
                </CardBody>
            </Card>

            {/* Apply/Edit Leave Modal */}
            <Modal isOpen={isOpen} onClose={handleCloseModal} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>
                        <HStack spacing={2}>
                            <AddIcon color="medical.500" />
                            <span>{isEditing ? 'Edit Leave Application' : 'Apply for Leave'}</span>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4} align="stretch">
                            <Alert status="info" borderRadius="lg" size="sm">
                                <AlertIcon />
                                <AlertDescription>
                                    {isEditing 
                                        ? 'Update your leave application details.'
                                        : 'Submit a new leave application for approval.'}
                                </AlertDescription>
                            </Alert>

                            <FormControl isRequired>
                                <FormLabel>Leave Type</FormLabel>
                                <Select
                                    name="leave_type_id"
                                    value={formData.leave_type_id}
                                    onChange={handleInputChange}
                                    placeholder="Select leave type"
                                >
                                    {leaveTypes.map((type) => {
                                        const balance = getAvailableBalance(type.leave_type_id);
                                        return (
                                            <option key={type.leave_type_id} value={type.leave_type_id}>
                                                {type.leave_name} ({type.leave_code}) - Available: {balance}
                                            </option>
                                        );
                                    })}
                                </Select>
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>Reporting Manager</FormLabel>
                                <Select
                                    name="reporting_manager_id"
                                    value={formData.reporting_manager_id}
                                    onChange={handleInputChange}
                                    placeholder="Select reporting manager"
                                >
                                    {employees.map((emp) => (
                                        <option key={emp.employee_id} value={emp.employee_id}>
                                            {emp.first_name} {emp.last_name} - {emp.department}
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>From Date</FormLabel>
                                <Input
                                    name="from_date"
                                    type="date"
                                    value={formData.from_date}
                                    onChange={handleInputChange}
                                />
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>To Date</FormLabel>
                                <Input
                                    name="to_date"
                                    type="date"
                                    value={formData.to_date}
                                    onChange={handleInputChange}
                                />
                            </FormControl>

                            <FormControl display="flex" alignItems="center">
                                <FormLabel mb="0">Half Day</FormLabel>
                                <Switch
                                    name="is_half_day"
                                    isChecked={formData.is_half_day}
                                    onChange={handleInputChange}
                                    colorScheme="medical"
                                    size="lg"
                                />
                            </FormControl>

                            {formData.is_half_day && (
                                <FormControl>
                                    <FormLabel>Half Day Type</FormLabel>
                                    <RadioGroup
                                        name="half_day_type"
                                        value={formData.half_day_type}
                                        onChange={(value) => setFormData(prev => ({ ...prev, half_day_type: value }))}
                                    >
                                        <Stack direction="row">
                                            <Radio value="FIRST_HALF">First Half</Radio>
                                            <Radio value="SECOND_HALF">Second Half</Radio>
                                        </Stack>
                                    </RadioGroup>
                                </FormControl>
                            )}

                            <FormControl>
                                <FormLabel>Reason</FormLabel>
                                <Textarea
                                    name="reason"
                                    value={formData.reason}
                                    onChange={handleInputChange}
                                    placeholder="Reason for leave"
                                    rows={3}
                                />
                            </FormControl>

                            {isEditing && (
                                <FormControl>
                                    <FormLabel>Status</FormLabel>
                                    <RadioGroup
                                        value={formData.status}
                                        onChange={handleStatusChange}
                                    >
                                        <Stack direction="row">
                                            <Radio value="Draft">Draft</Radio>
                                            <Radio value="Pending">Submit for Approval</Radio>
                                        </Stack>
                                    </RadioGroup>
                                </FormControl>
                            )}
                        </VStack>
                    </ModalBody>

                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={handleCloseModal}>
                            Cancel
                        </Button>
                        <Button
                            colorScheme="medical"
                            onClick={handleSubmit}
                            isDisabled={
                                !formData.leave_type_id ||
                                !formData.reporting_manager_id ||
                                !formData.from_date ||
                                !formData.to_date
                            }
                        >
                            {isEditing ? 'Update' : 'Submit'}
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* View Application Modal */}
            <Modal isOpen={isViewOpen} onClose={onViewClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>
                        <HStack spacing={2}>
                            <ViewIcon color="medical.500" />
                            <span>Application Details</span>
                            {selectedApplication && (
                                <Tag colorScheme={getStatusColor(selectedApplication.status)} ml={2}>
                                    {selectedApplication.status}
                                </Tag>
                            )}
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {selectedApplication && (
                            <VStack spacing={4} align="stretch">
                                <SimpleGrid columns={2} spacing={4}>
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Application No</Text>
                                        <Text fontWeight="bold">{selectedApplication.application_no}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Leave Type</Text>
                                        <Badge colorScheme="medical" fontSize="md">
                                            {selectedApplication.leave_code} - {selectedApplication.leave_name}
                                        </Badge>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">From Date</Text>
                                        <Text>{formatDate(selectedApplication.from_date)}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">To Date</Text>
                                        <Text>{formatDate(selectedApplication.to_date)}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Total Days</Text>
                                        <Text fontWeight="bold">{selectedApplication.total_days}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Half Day</Text>
                                        <Text>{selectedApplication.is_half_day ? 'Yes' : 'No'}</Text>
                                    </Box>
                                    {selectedApplication.is_half_day && (
                                        <Box>
                                            <Text fontSize="sm" color="gray.500">Half Day Type</Text>
                                            <Text>{selectedApplication.half_day_type}</Text>
                                        </Box>
                                    )}
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Reporting Manager</Text>
                                        <Text>{selectedApplication.reporting_manager}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Applied On</Text>
                                        <Text>{formatDateTime(selectedApplication.applied_on)}</Text>
                                    </Box>
                                </SimpleGrid>

                                {selectedApplication.reason && (
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Reason</Text>
                                        <Text>{selectedApplication.reason}</Text>
                                    </Box>
                                )}

                                {selectedApplication.approver_remarks && (
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Approver Remarks</Text>
                                        <Alert status="info" borderRadius="md" size="sm">
                                            <AlertIcon />
                                            <AlertDescription>
                                                {selectedApplication.approver_remarks}
                                            </AlertDescription>
                                        </Alert>
                                    </Box>
                                )}

                                {selectedApplication.approved_rejected_at && (
                                    <Box>
                                        <Text fontSize="sm" color="gray.500">Action Date</Text>
                                        <Text>{formatDateTime(selectedApplication.approved_rejected_at)}</Text>
                                    </Box>
                                )}
                            </VStack>
                        )}
                    </ModalBody>

                    <ModalFooter>
                        <Button colorScheme="medical" onClick={onViewClose}>
                            Close
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Cancel Confirmation Dialog */}
            <Modal isOpen={isCancelOpen} onClose={onCancelClose} size="md">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>
                        <HStack spacing={2}>
                            <DeleteIcon color="red.500" />
                            <span>Cancel Application</span>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <Alert status="warning" borderRadius="lg">
                            <AlertIcon />
                            <AlertDescription>
                                Are you sure you want to cancel this leave application?
                                <Text fontWeight="bold" mt={2}>
                                    Application No: {selectedApplication?.application_no}
                                </Text>
                                <Text>
                                    Leave Type: {selectedApplication?.leave_name}
                                </Text>
                                <Text>
                                    Dates: {formatDate(selectedApplication?.from_date)} - {formatDate(selectedApplication?.to_date)}
                                </Text>
                            </AlertDescription>
                        </Alert>
                    </ModalBody>

                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onCancelClose}>
                            No, Keep It
                        </Button>
                        <Button colorScheme="red" onClick={handleCancel}>
                            Yes, Cancel
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default LeaveApplicationManagement;