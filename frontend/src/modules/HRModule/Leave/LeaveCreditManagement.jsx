// pages/HR/Leave/LeaveCreditManagement.jsx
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
} from '@chakra-ui/react';
import {
    AddIcon,
    SearchIcon,
    CalendarIcon,
    TimeIcon,
    ViewIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
} from '@chakra-ui/icons';
import { leaveCreditAPI, leaveTypeAPI, employeeAPI } from '../../../utils/api';
import { useAuth } from '../../../context/AuthContext';

const LeaveCreditManagement = () => {
    const { user } = useAuth();
    const [leaveTypes, setLeaveTypes] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [leaveBalances, setLeaveBalances] = useState([]);
    const [creditHistory, setCreditHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [balancesLoading, setBalancesLoading] = useState(true);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState(0);
    const [creditSummary, setCreditSummary] = useState({
        totalCredited: 0,
        totalEmployees: 0,
        recentCredits: 0,
    });

    // Employee detail view states
    const [selectedEmployee, setSelectedEmployee] = useState(null);
    const [employeeLeaveBalances, setEmployeeLeaveBalances] = useState([]);
    const [employeeCreditHistory, setEmployeeCreditHistory] = useState([]);
    const [isDetailViewOpen, setIsDetailViewOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);

    const { isOpen, onOpen, onClose } = useDisclosure();
    const toast = useToast();
    const hospital_id = user?.hospital_id;

    // Form state for credit leave
    const [formData, setFormData] = useState({
        leave_type_id: '',
        year: new Date().getFullYear(),
        credit_days: '',
        credit_reason: '',
        credit_to: 'ALL',
        department_id: '',
        employee_id: '',
    });

    // Fetch data on mount
    useEffect(() => {
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        try {
            setLoading(true);
            const [leaveTypesRes, employeesRes, balancesRes, historyRes] = await Promise.all([
                leaveTypeAPI.getAllLeaveTypes(),
                employeeAPI.getAllEmployees(hospital_id),
                leaveCreditAPI.getLeaveBalances(),
                leaveCreditAPI.getCreditHistory(),
            ]);

            setLeaveTypes(leaveTypesRes.data.data || []);
            setEmployees(employeesRes.data.employees || []);
            setLeaveBalances(balancesRes.data.data || []);
            setCreditHistory(historyRes.data.data || []);

            // Extract unique departments
            const depts = [...new Set(employeesRes.data.employees?.map(emp => emp.department) || [])];
            setDepartments(depts.filter(Boolean));

            // Calculate summary - now using aggregated data
            const totalCredited = balancesRes.data.data?.reduce((sum, item) => sum + Number(item.total_remaining || 0), 0) || 0;
            const totalEmployees = balancesRes.data.data?.length || 0;

            setCreditSummary({
                totalCredited,
                totalEmployees,
                recentCredits: historyRes.data.data?.length || 0,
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
            setBalancesLoading(false);
            setHistoryLoading(false);
        }
    };

    const fetchLeaveBalances = async () => {
        try {
            setBalancesLoading(true);
            const response = await leaveCreditAPI.getLeaveBalances();
            setLeaveBalances(response.data.data || []);
        } catch (error) {
            toast({
                title: 'Error fetching leave balances',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setBalancesLoading(false);
        }
    };

    const fetchCreditHistory = async () => {
        try {
            setHistoryLoading(true);
            const response = await leaveCreditAPI.getCreditHistory();
            setCreditHistory(response.data.data || []);
        } catch (error) {
            toast({
                title: 'Error fetching credit history',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setHistoryLoading(false);
        }
    };

    const fetchEmployeeDetails = async (employeeId) => {
        try {
            setDetailLoading(true);
            const [balancesRes, historyRes] = await Promise.all([
                leaveCreditAPI.getEmployeeLeaveBalances(employeeId),
                leaveCreditAPI.getEmployeeCreditHistory(employeeId),
            ]);

            setEmployeeLeaveBalances(balancesRes.data.data || []);
            setEmployeeCreditHistory(historyRes.data.data || []);
            setIsDetailViewOpen(true);
        } catch (error) {
            toast({
                title: 'Error fetching employee details',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setDetailLoading(false);
        }
    };

    const handleOpenModal = () => {
        setFormData({
            leave_type_id: '',
            year: new Date().getFullYear(),
            credit_days: '',
            credit_reason: '',
            credit_to: 'ALL',
            department_id: '',
            employee_id: '',
        });
        onOpen();
    };

    const handleCloseModal = () => {
        onClose();
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleCreditSubmit = async () => {
        try {
            const payload = {
                leave_type_id: parseInt(formData.leave_type_id),
                year: parseInt(formData.year),
                credit_days: parseFloat(formData.credit_days),
                credit_reason: formData.credit_reason || undefined,
                credit_to: formData.credit_to,
            };

            if (formData.credit_to === 'DEPARTMENT') {
                payload.department_id = parseInt(formData.department_id);
            } else if (formData.credit_to === 'EMPLOYEE') {
                payload.employee_id = parseInt(formData.employee_id);
            }

            const response = await leaveCreditAPI.creditLeave(payload);

            toast({
                title: 'Leave credited successfully',
                description: response.data.message || `${response.data.total_employees} employees credited`,
                status: 'success',
                duration: 4000,
                isClosable: true,
            });

            handleCloseModal();
            await Promise.all([fetchLeaveBalances(), fetchCreditHistory()]);

        } catch (error) {
            toast({
                title: 'Error crediting leave',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        }
    };

    // Filter balances
    const filteredBalances = leaveBalances.filter((item) => {
        const searchLower = searchTerm.toLowerCase();
        return (
            item.employee_name?.toLowerCase().includes(searchLower) ||
            item.department?.toLowerCase().includes(searchLower)
        );
    });

    // Filter history
    const filteredHistory = creditHistory.filter((item) => {
        const searchLower = searchTerm.toLowerCase();
        return (
            item.employee_name?.toLowerCase().includes(searchLower) ||
            item.department?.toLowerCase().includes(searchLower)
        );
    });

    const getStatusColor = (remaining) => {
        if (remaining === 0) return 'red';
        if (remaining < 5) return 'orange';
        if (remaining < 10) return 'yellow';
        return 'green';
    };

    const getStatusLabel = (remaining) => {
        if (remaining === 0) return 'Exhausted';
        if (remaining < 5) return 'Low';
        if (remaining < 10) return 'Moderate';
        return 'Good';
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    return (
        <Box p={6}>
            {/* Header */}
            <Flex justify="space-between" align="center" mb={6} flexWrap="wrap" gap={4}>
                <Heading size="lg" color="gray.700">
                    Leave Credit Management
                </Heading>
                <Button
                    leftIcon={<AddIcon />}
                    colorScheme="medical"
                    onClick={handleOpenModal}
                >
                    Credit Leave
                </Button>
            </Flex>

            {/* Summary Cards */}
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6} mb={6}>
                <Card>
                    <CardBody>
                        <Stat>
                            <StatLabel>Total Leave Balance</StatLabel>
                            <StatNumber color="medical.500">{creditSummary.totalCredited}</StatNumber>
                            <StatHelpText>
                                <StatArrow type="increase" />
                                Across all employees
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>
                <Card>
                    <CardBody>
                        <Stat>
                            <StatLabel>Employees with Balances</StatLabel>
                            <StatNumber color="medical.500">{creditSummary.totalEmployees}</StatNumber>
                            <StatHelpText>
                                Active employees with leave balance
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>
                <Card>
                    <CardBody>
                        <Stat>
                            <StatLabel>Total Credit Transactions</StatLabel>
                            <StatNumber color="medical.500">{creditSummary.recentCredits}</StatNumber>
                            <StatHelpText>
                                <StatArrow type="increase" />
                                All credit entries
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Search Bar */}
            <Card mb={6}>
                <CardBody>
                    <InputGroup>
                        <InputLeftElement pointerEvents="none">
                            <SearchIcon color="gray.400" />
                        </InputLeftElement>
                        <Input
                            placeholder="Search by employee name or department..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            borderRadius="lg"
                        />
                    </InputGroup>
                </CardBody>
            </Card>

            {/* Tabs */}
            <Card>
                <CardBody p={0}>
                    <Tabs
                        onChange={(index) => setActiveTab(index)}
                        colorScheme="medical"
                    >
                        <TabList px={4} pt={4}>
                            <Tab>
                                <HStack spacing={2}>
                                    <CalendarIcon />
                                    <span>Leave Balances</span>
                                    <Badge colorScheme="medical" ml={1}>
                                        {leaveBalances.length}
                                    </Badge>
                                </HStack>
                            </Tab>
                            <Tab>
                                <HStack spacing={2}>
                                    <TimeIcon />
                                    <span>Credit History</span>
                                    <Badge colorScheme="blue" ml={1}>
                                        {creditHistory.length}
                                    </Badge>
                                </HStack>
                            </Tab>
                        </TabList>

                        <TabPanels>
                            {/* Leave Balances Tab - Aggregated View */}
                            <TabPanel>
                                {balancesLoading ? (
                                    <Flex justify="center" py={10}>
                                        <Spinner size="xl" color="medical.500" />
                                    </Flex>
                                ) : (
                                    <TableContainer>
                                        <Table variant="simple">
                                            <Thead bg="gray.50">
                                                <Tr>
                                                    <Th>Employee</Th>
                                                    <Th>Department</Th>
                                                    <Th>Leave Types</Th>
                                                    <Th>Total Remaining</Th>
                                                    <Th>Last Updated</Th>
                                                    <Th>Status</Th>
                                                    <Th>Actions</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {filteredBalances.length === 0 ? (
                                                    <Tr>
                                                        <Td colSpan={7} textAlign="center" py={10}>
                                                            <Text color="gray.500">No leave balances found</Text>
                                                        </Td>
                                                    </Tr>
                                                ) : (
                                                    filteredBalances.map((balance) => {
                                                        const remaining = Number(balance.total_remaining || 0);
                                                        const statusColor = getStatusColor(remaining);

                                                        return (
                                                            <Tr key={balance.employee_id}>
                                                                <Td fontWeight="500">{balance.employee_name}</Td>
                                                                <Td>{balance.department || 'N/A'}</Td>
                                                                <Td>
                                                                    <Badge colorScheme="blue">
                                                                        {balance.total_leave_types || 0} types
                                                                    </Badge>
                                                                </Td>
                                                                <Td fontWeight="bold" color={`${statusColor}.500`}>
                                                                    {remaining}
                                                                </Td>
                                                                <Td fontSize="sm">{formatDate(balance.last_updated)}</Td>
                                                                <Td>
                                                                    <Badge
                                                                        colorScheme={statusColor}
                                                                        variant="solid"
                                                                    >
                                                                        {getStatusLabel(remaining)}
                                                                    </Badge>
                                                                </Td>
                                                                <Td>
                                                                    <Tooltip label="View Details">
                                                                        <IconButton
                                                                            icon={<ViewIcon />}
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            colorScheme="medical"
                                                                            onClick={() => fetchEmployeeDetails(balance.employee_id)}
                                                                            aria-label="View details"
                                                                        />
                                                                    </Tooltip>
                                                                </Td>
                                                            </Tr>
                                                        );
                                                    })
                                                )}
                                            </Tbody>
                                        </Table>
                                    </TableContainer>
                                )}
                            </TabPanel>

                            {/* Credit History Tab - Aggregated View */}
                            <TabPanel>
                                {historyLoading ? (
                                    <Flex justify="center" py={10}>
                                        <Spinner size="xl" color="medical.500" />
                                    </Flex>
                                ) : (
                                    <TableContainer>
                                        <Table variant="simple">
                                            <Thead bg="gray.50">
                                                <Tr>
                                                    <Th>Employee</Th>
                                                    <Th>Department</Th>
                                                    <Th>Total Transactions</Th>
                                                    <Th>Total Days Credited</Th>
                                                    <Th>Last Credit</Th>
                                                    <Th>Actions</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {filteredHistory.length === 0 ? (
                                                    <Tr>
                                                        <Td colSpan={6} textAlign="center" py={10}>
                                                            <Text color="gray.500">No credit history found</Text>
                                                        </Td>
                                                    </Tr>
                                                ) : (
                                                    filteredHistory.map((history) => (
                                                        <Tr key={history.employee_id}>
                                                            <Td fontWeight="500">{history.employee_name}</Td>
                                                            <Td>{history.department || 'N/A'}</Td>
                                                            <Td>
                                                                <Badge colorScheme="blue">
                                                                    {history.total_transactions || 0}
                                                                </Badge>
                                                            </Td>
                                                            <Td fontWeight="bold" color="medical.500">
                                                                +{history.total_days || 0}
                                                            </Td>
                                                            <Td fontSize="sm">{formatDate(history.last_credit)}</Td>
                                                            <Td>
                                                                <Tooltip label="View Details">
                                                                    <IconButton
                                                                        icon={<ViewIcon />}
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        colorScheme="medical"
                                                                        onClick={() => fetchEmployeeDetails(history.employee_id)}
                                                                        aria-label="View details"
                                                                    />
                                                                </Tooltip>
                                                            </Td>
                                                        </Tr>
                                                    ))
                                                )}
                                            </Tbody>
                                        </Table>
                                    </TableContainer>
                                )}
                            </TabPanel>
                        </TabPanels>
                    </Tabs>
                </CardBody>
            </Card>

            {/* Employee Detail View Modal */}
            <Modal 
                isOpen={isDetailViewOpen} 
                onClose={() => setIsDetailViewOpen(false)} 
                size="xl"
            >
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>
                        <HStack spacing={2}>
                            <ViewIcon color="medical.500" />
                            <span>Employee Leave Details</span>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {detailLoading ? (
                            <Flex justify="center" py={10}>
                                <Spinner size="xl" color="medical.500" />
                            </Flex>
                        ) : (
                            <VStack spacing={6} align="stretch">
                                {/* Leave Balances Section */}
                                <Box>
                                    <Heading size="sm" mb={3} color="gray.600">
                                        Leave Balances
                                    </Heading>
                                    {employeeLeaveBalances.length === 0 ? (
                                        <Text color="gray.500" fontSize="sm">No leave balances found</Text>
                                    ) : (
                                        <TableContainer>
                                            <Table variant="simple" size="sm">
                                                <Thead bg="gray.50">
                                                    <Tr>
                                                        <Th>Leave Type</Th>
                                                        <Th>Year</Th>
                                                        <Th>Opening</Th>
                                                        <Th>Credited</Th>
                                                        <Th>Used</Th>
                                                        <Th>Remaining</Th>
                                                    </Tr>
                                                </Thead>
                                                <Tbody>
                                                    {employeeLeaveBalances.map((balance) => (
                                                        <Tr key={balance.balance_id}>
                                                            <Td>
                                                                <Badge colorScheme="medical" variant="subtle">
                                                                    {balance.leave_code} - {balance.leave_name}
                                                                </Badge>
                                                            </Td>
                                                            <Td>{balance.year}</Td>
                                                            <Td>{balance.opening_balance || 0}</Td>
                                                            <Td color="medical.500">+{balance.credited || 0}</Td>
                                                            <Td color="red.500">-{balance.used || 0}</Td>
                                                            <Td fontWeight="bold">{balance.remaining || 0}</Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        </TableContainer>
                                    )}
                                </Box>

                                <Divider />

                                {/* Credit History Section */}
                                <Box>
                                    <Heading size="sm" mb={3} color="gray.600">
                                        Credit History
                                    </Heading>
                                    {employeeCreditHistory.length === 0 ? (
                                        <Text color="gray.500" fontSize="sm">No credit history found</Text>
                                    ) : (
                                        <TableContainer>
                                            <Table variant="simple" size="sm">
                                                <Thead bg="gray.50">
                                                    <Tr>
                                                        <Th>Leave Type</Th>
                                                        <Th>Year</Th>
                                                        <Th>Days</Th>
                                                        <Th>Reason</Th>
                                                        <Th>Credited By</Th>
                                                        <Th>Date</Th>
                                                    </Tr>
                                                </Thead>
                                                <Tbody>
                                                    {employeeCreditHistory.map((history) => (
                                                        <Tr key={history.history_id}>
                                                            <Td>
                                                                <Badge colorScheme="medical" variant="subtle" size="sm">
                                                                    {history.leave_code}
                                                                </Badge>
                                                            </Td>
                                                            <Td>{history.year}</Td>
                                                            <Td>
                                                                <Badge colorScheme="green" size="sm">
                                                                    +{history.credit_days}
                                                                </Badge>
                                                            </Td>
                                                            <Td>
                                                                <Text fontSize="sm" maxW="150px" isTruncated>
                                                                    {history.credit_reason || 'N/A'}
                                                                </Text>
                                                            </Td>
                                                            <Td fontSize="sm">{history.credited_by || 'System'}</Td>
                                                            <Td fontSize="sm">{formatDate(history.credited_at)}</Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        </TableContainer>
                                    )}
                                </Box>
                            </VStack>
                        )}
                    </ModalBody>

                    <ModalFooter>
                        <Button 
                            colorScheme="medical" 
                            onClick={() => setIsDetailViewOpen(false)}
                        >
                            Close
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Credit Leave Modal */}
            <Modal isOpen={isOpen} onClose={handleCloseModal} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>
                        <HStack spacing={2}>
                            <AddIcon color="medical.500" />
                            <span>Credit Leave</span>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4} align="stretch">
                            <Alert status="info" borderRadius="lg" size="sm">
                                <AlertIcon />
                                <AlertDescription>
                                    Credit leave to all employees, a department, or a specific employee.
                                </AlertDescription>
                            </Alert>

                            <FormControl isRequired>
                                <FormLabel>Credit To</FormLabel>
                                <Select
                                    name="credit_to"
                                    value={formData.credit_to}
                                    onChange={handleInputChange}
                                >
                                    <option value="ALL">All Employees</option>
                                    <option value="DEPARTMENT">Department</option>
                                    <option value="EMPLOYEE">Specific Employee</option>
                                </Select>
                            </FormControl>

                            {formData.credit_to === 'DEPARTMENT' && (
                                <FormControl isRequired>
                                    <FormLabel>Select Department</FormLabel>
                                    <Select
                                        name="department_id"
                                        value={formData.department_id}
                                        onChange={handleInputChange}
                                        placeholder="Select department"
                                    >
                                        {departments.map((dept) => (
                                            <option key={dept} value={dept}>
                                                {dept}
                                            </option>
                                        ))}
                                    </Select>
                                </FormControl>
                            )}

                            {formData.credit_to === 'EMPLOYEE' && (
                                <FormControl isRequired>
                                    <FormLabel>Select Employee</FormLabel>
                                    <Select
                                        name="employee_id"
                                        value={formData.employee_id}
                                        onChange={handleInputChange}
                                        placeholder="Select employee"
                                    >
                                        {employees.map((emp) => (
                                            <option key={emp.employee_id} value={emp.employee_id}>
                                                {emp.first_name} {emp.last_name} - {emp.department}
                                            </option>
                                        ))}
                                    </Select>
                                </FormControl>
                            )}

                            <Divider />

                            <FormControl isRequired>
                                <FormLabel>Leave Type</FormLabel>
                                <Select
                                    name="leave_type_id"
                                    value={formData.leave_type_id}
                                    onChange={handleInputChange}
                                    placeholder="Select leave type"
                                >
                                    {leaveTypes.map((type) => (
                                        <option key={type.leave_type_id} value={type.leave_type_id}>
                                            {type.leave_name} ({type.leave_code})
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>Year</FormLabel>
                                <Input
                                    name="year"
                                    type="number"
                                    value={formData.year}
                                    onChange={handleInputChange}
                                    min={2000}
                                    max={2100}
                                />
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>Credit Days</FormLabel>
                                <Input
                                    name="credit_days"
                                    type="number"
                                    value={formData.credit_days}
                                    onChange={handleInputChange}
                                    placeholder="Number of days to credit"
                                    min={0.5}
                                    step={0.5}
                                />
                            </FormControl>

                            <FormControl>
                                <FormLabel>Reason (Optional)</FormLabel>
                                <Textarea
                                    name="credit_reason"
                                    value={formData.credit_reason}
                                    onChange={handleInputChange}
                                    placeholder="Reason for crediting leave"
                                    rows={3}
                                />
                            </FormControl>
                        </VStack>
                    </ModalBody>

                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={handleCloseModal}>
                            Cancel
                        </Button>
                        <Button
                            colorScheme="medical"
                            onClick={handleCreditSubmit}
                            isDisabled={!formData.leave_type_id || !formData.credit_days}
                        >
                            Credit Leave
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default LeaveCreditManagement;