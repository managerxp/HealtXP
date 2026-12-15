import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  FormControl,
  FormLabel,
  Input,
  Select,
  Switch,
  VStack,
  HStack,
  Text,
  Badge,
  IconButton,
  Flex,
  Spacer,
  useToast,
  Spinner,
  Alert,
  AlertIcon,
  InputGroup,
  InputLeftElement,
  Card,
  CardHeader,
  CardBody,
  Heading,
  Divider,
  ButtonGroup,
  Checkbox,
  CheckboxGroup,
  Grid,
  GridItem,
  SimpleGrid,
  RadioGroup,
  Radio,
  Stack,
} from '@chakra-ui/react';
import {
  FaPlus,
  FaEdit,
  FaSearch,
  FaFilter,
  FaEye,
  FaCalendarAlt,
  FaUser,
  FaCode,
} from 'react-icons/fa';
import { format } from 'date-fns';
import axios from 'axios';

const TabAccess = () => {
  // State management
  const [tabAccessData, setTabAccessData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [tabMaster, setTabMaster] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  
  // Role-based assignment states
  const [assignmentMode, setAssignmentMode] = useState('individual'); // 'individual' or 'role-based'
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [roleEmployees, setRoleEmployees] = useState([]);
  const [selectedRoleEmployees, setSelectedRoleEmployees] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [roleEmployeesLoading, setRoleEmployeesLoading] = useState(false);

  // New states for improved functionality
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedTabs, setSelectedTabs] = useState([]);
  const [tabAccessFetching, setTabAccessFetching] = useState(false);
  const [employeeTabData, setEmployeeTabData] = useState([]);
  const [assignedTabs, setAssignedTabs] = useState([]); // Track already assigned tabs for selected employee
  const [assignedTabsLoading, setAssignedTabsLoading] = useState(false);

  // Pagination state
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
    limit: 10,
  });

  // Filter state
  const [filters, setFilters] = useState({
    tab_id: '',
    emp_id: '',
    tab_code: '',
    is_active: '',
  });

  // Form state (updated to handle multiple tabs)
  const [formData, setFormData] = useState({
    emp_id: '',
    selected_tabs: [], // Array of tab objects
    started_at: '',
    ended_at: '',
    is_active: true,
  });

  // Show inline form flag
  const [showInlineForm, setShowInlineForm] = useState(false);

  const toast = useToast();

  // API base URL
  const API_BASE_URL = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

  // Fetch tab access data
  const fetchTabAccessData = async (page = 1) => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({
        page,
        limit: pagination.limit,
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value !== '')
        ),
      });

      const response = await axios.get(`${API_BASE_URL}/tab-access?${queryParams}`);
      
      if (response.data.success) {
        setTabAccessData(response.data.data);
        setPagination(response.data.pagination);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch tab access data',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch employees for dropdown
  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/employees`);
      console.log('Employees response:', response.data);
      if (response.data.message === "Employees Retrieved Successfully!") {
        setEmployees(response.data.employees);
      }
    } catch (error) {
      console.error('Failed to fetch employees:', error);
    }
  };

  // Fetch tab master for dropdown
  const fetchTabMaster = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/tab-master`);
      if (response.data.success) {
        setTabMaster(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch tab master:', error);
    }
  };

  // Fetch roles for role-based assignment
  const fetchRoles = async () => {
    try {
      setRolesLoading(true);
      const response = await axios.get(`${API_BASE_URL}/roles`);
      if (response.data.message === "Roles Retrieved Successfully") {
        setRoles(response.data.roles.filter(role => role.is_active));
      }
    } catch (error) {
      console.error('Failed to fetch roles:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch roles',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setRolesLoading(false);
    }
  };

  // Fetch employees by role
  const fetchEmployeesByRole = async (role) => {
    try {
      setRoleEmployeesLoading(true);
      const response = await axios.get(`${API_BASE_URL}/employees/role/${role}`);
      if (response.data.employee) {
        setRoleEmployees(response.data.employee);
        setSelectedRoleEmployees([]); // Reset selection
      }
    } catch (error) {
      console.error('Failed to fetch employees by role:', error);
      toast({
        title: 'Error',
        description: `Failed to fetch employees for role: ${role}`,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setRoleEmployees([]);
    } finally {
      setRoleEmployeesLoading(false);
    }
  };

  // Handle role selection
  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    if (role) {
      fetchEmployeesByRole(role);
    } else {
      setRoleEmployees([]);
      setSelectedRoleEmployees([]);
    }
  };

  // Handle role employee selection
  const handleRoleEmployeeSelect = (employeeIds) => {
    const selectedEmps = roleEmployees.filter(emp => employeeIds.includes(emp.employee_id.toString()));
    setSelectedRoleEmployees(selectedEmps);
    
    // Fetch assigned tabs for all selected employees in role-based mode
    if (selectedEmps.length > 0) {
      fetchAssignedTabsForMultipleEmployees(selectedEmps.map(emp => emp.employee_id));
    } else {
      setAssignedTabs([]);
    }
  };

  // Fetch assigned tabs for multiple employees (role-based mode)
  const fetchAssignedTabsForMultipleEmployees = async (employeeIds) => {
    if (!employeeIds || employeeIds.length === 0) {
      setAssignedTabs([]);
      return;
    }

    try {
      setAssignedTabsLoading(true);
      
      // Fetch assignments for all employees in parallel
      const promises = employeeIds.map(empId => 
        axios.get(`${API_BASE_URL}/tab-access/employee/${empId}`)
          .then(response => {
            if (response.data.success && response.data.data) {
              return response.data.data
                .filter(assignment => assignment.is_active)
                .map(assignment => assignment.tab_id);
            }
            return [];
          })
          .catch(error => {
            console.error(`Failed to fetch assignments for employee ${empId}:`, error);
            return [];
          })
      );

      const allAssignments = await Promise.all(promises);
      
      // Flatten and get unique tab IDs that are assigned to any of the employees
      const uniqueAssignedTabs = [...new Set(allAssignments.flat())];
      
      setAssignedTabs(uniqueAssignedTabs);
    } catch (error) {
      console.error('Failed to fetch assigned tabs for multiple employees:', error);
      setAssignedTabs([]);
    } finally {
      setAssignedTabsLoading(false);
    }
  };

  // Fetch existing tab assignments for an employee
  const fetchEmployeeTabAssignments = async (employeeId) => {
    if (!employeeId) {
      setAssignedTabs([]);
      return;
    }

    try {
      setAssignedTabsLoading(true);
      const response = await axios.get(`${API_BASE_URL}/tab-access/employee/${employeeId}`);
      
      if (response.data.success && response.data.data) {
        // Extract tab IDs that are currently active
        const activeAssignedTabs = response.data.data
          .filter(assignment => assignment.is_active)
          .map(assignment => assignment.tab_id);
        
        setAssignedTabs(activeAssignedTabs);

        // Pre-populate selectedTabs with existing assigned tabs
        const currentSelected = tabMaster.filter(t => activeAssignedTabs.includes(t.tab_id));
        setSelectedTabs(currentSelected);
        setFormData(prev => ({
          ...prev,
          selected_tabs: currentSelected
        }));
        setShowInlineForm(currentSelected.length > 0);
      } else {
        setAssignedTabs([]);
      }
    } catch (error) {
      console.error('Failed to fetch employee tab assignments:', error);
      setAssignedTabs([]);
    } finally {
      setAssignedTabsLoading(false);
    }
  };

  // New function to handle employee selection
  const handleEmployeeSelect = (employeeId) => {
    const employee = employees.find(emp => emp.employee_id.toString() === employeeId);
    setSelectedEmployee(employee);
    setEmployeeTabData([]); // Clear previous data
    
    // Fetch existing tab assignments for this employee
    fetchEmployeeTabAssignments(employeeId);
    
    // Update form data
    setFormData(prev => ({
      ...prev,
      emp_id: employeeId
    }));
  };

  // New function to handle tab selection (multiple)
  const handleTabSelect = (tabIds) => {
    const selectedTabsData = tabMaster.filter(tab => tabIds.includes(tab.tab_id.toString()));
    setSelectedTabs(selectedTabsData);
    
    // Update form data
    setFormData(prev => ({
      ...prev,
      selected_tabs: selectedTabsData
    }));

    // Show inline form when tabs are selected
    setShowInlineForm(selectedTabsData.length > 0);

    // Automatically fetch data based on selected tabs
    if (selectedTabsData.length > 0) {
      fetchTabBasedData(selectedTabsData);
    }
  };

  // New function to fetch data based on selected tabs
  const fetchTabBasedData = async (tabs) => {
    if (!selectedEmployee || tabs.length === 0) return;

    try {
      setTabAccessFetching(true);
      const tabCodes = tabs.map(tab => tab.tab_code);
      
      console.log('Fetching data for employee:', selectedEmployee.employee_id);
      console.log('With tab codes:', tabCodes);

      // Example API calls based on tab codes - you can customize these
      const fetchPromises = tabs.map(async (tab) => {
        try {
          // Here you can implement specific API calls based on tab codes
          // This is just an example structure
          const response = await axios.get(`${API_BASE_URL}/tab-data/${tab.tab_code}`, {
            params: {
              employee_id: selectedEmployee.employee_id,
              tab_id: tab.tab_id
            }
          });
          
          return {
            tab_code: tab.tab_code,
            tab_name: tab.tab_name,
            data: response.data,
            success: true
          };
        } catch (error) {
          console.error(`Failed to fetch data for tab ${tab.tab_code}:`, error);
          return {
            tab_code: tab.tab_code,
            tab_name: tab.tab_name,
            data: null,
            success: false,
            error: error.message
          };
        }
      });

      const results = await Promise.all(fetchPromises);
      setEmployeeTabData(results);

      // Show success toast
      toast({
        title: 'Data Fetched',
        description: `Successfully fetched data for ${results.filter(r => r.success).length} tabs`,
        status: 'success',
        duration: 3000,
        isClosable: true,
      });

    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch tab-based data',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setTabAccessFetching(false);
    }
  };

  // Initialize data
  useEffect(() => {
    fetchTabAccessData();
    fetchEmployees();
    fetchTabMaster();
    fetchRoles();
  }, [filters]);

  // Handle form submission (synchronized tab access)
  const handleSubmit = async () => {
    try {
      setLoading(true);

      // Validation based on assignment mode
      if (assignmentMode === 'individual') {
        if (!selectedEmployee) {
          toast({
            title: 'Validation Error',
            description: 'Please select an employee',
            status: 'error',
            duration: 3000,
            isClosable: true,
          });
          return;
        }

        const tabIds = selectedTabs.map(t => t.tab_id);
        const res = await axios.put(`${API_BASE_URL}/tab-access/employee/${selectedEmployee.employee_id}/sync`, {
          tab_ids: tabIds
        });

        if (res.data.success) {
          toast({
            title: 'Success',
            description: `Employee tab access synchronized successfully (${tabIds.length} tabs assigned)`,
            status: 'success',
            duration: 4000,
            isClosable: true,
          });
        }
      } else { // role-based
        if (!selectedRole) {
          toast({
            title: 'Validation Error',
            description: 'Please select a role',
            status: 'error',
            duration: 3000,
            isClosable: true,
          });
          return;
        }

        const tabIds = selectedTabs.map(t => t.tab_id);
        await axios.put(`${API_BASE_URL}/tab-access/role/${selectedRole}/sync`, {
          tab_ids: tabIds,
          hospital_id: 1,
        });

        if (selectedRoleEmployees.length > 0) {
          await Promise.all(
            selectedRoleEmployees.map(emp =>
              axios.put(`${API_BASE_URL}/tab-access/employee/${emp.employee_id}/sync`, {
                tab_ids: tabIds
              })
            )
          );
        }

        toast({
          title: 'Success',
          description: `Role tab access synchronized successfully (${tabIds.length} tabs active)`,
          status: 'success',
          duration: 4000,
          isClosable: true,
        });
      }
      
      // Reset form and refresh data
      handleResetForm();
      fetchTabAccessData(pagination.currentPage);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Operation failed',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle form reset
  const handleResetForm = () => {
    setFormData({
      emp_id: '',
      selected_tabs: [],
      started_at: '',
      ended_at: '',
      is_active: true,
    });
    setSelectedTabs([]);
    setShowInlineForm(false);
    setSelectedEmployee(null);
    setSelectedRole('');
    setRoleEmployees([]);
    setSelectedRoleEmployees([]);
    setAssignedTabs([]);
    setEmployeeTabData([]);
  };

  // Handle assignment mode change
  const handleAssignmentModeChange = (mode) => {
    setAssignmentMode(mode);
    
    // Reset all selections and form
    handleResetForm();
  };

  // Handle filter changes
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  // Clear filters
  const clearFilters = () => {
    setFilters({
      tab_id: '',
      emp_id: '',
      tab_code: '',
      is_active: '',
    });
  };

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return format(new Date(dateString), 'MMM dd, yyyy HH:mm');
    } catch {
      return 'Invalid Date';
    }
  };

  return (
    <Box p={6}>
      {/* Header */}
      <Card mb={6}>
        <CardHeader>
          <Flex align="center">
            <HStack spacing={3}>
              <FaUser color="blue.500" />
              <Heading size="lg">Tab Access Management</Heading>
            </HStack>
            <Spacer />
            <Button
              leftIcon={<FaPlus />}
              colorScheme="blue"
              onClick={handleResetForm}
              size="md"
              variant="outline"
            >
              Reset Form
            </Button>
          </Flex>
        </CardHeader>
      </Card>

      {/* Filters */}
      <Card mb={6}>
        <CardHeader>
          <HStack spacing={3}>
            <FaFilter />
            <Text fontWeight="medium">Filters</Text>
          </HStack>
        </CardHeader>
        <CardBody pt={0}>
          <VStack spacing={6} align="stretch">
            {/* Assignment Mode Selection */}
            <Box mb={6} p={4} bg="gray.50" borderRadius="md">
              <FormControl>
                <FormLabel fontSize="md" fontWeight="semibold" mb={3}>
                  Assignment Mode
                </FormLabel>
                <ButtonGroup size="sm" isAttached variant="outline">
                  <Button
                    colorScheme={assignmentMode === 'individual' ? 'blue' : 'gray'}
                    onClick={() => handleAssignmentModeChange('individual')}
                    variant={assignmentMode === 'individual' ? 'solid' : 'outline'}
                  >
                    Individual Employee
                  </Button>
                  <Button
                    colorScheme={assignmentMode === 'role-based' ? 'blue' : 'gray'}
                    onClick={() => handleAssignmentModeChange('role-based')}
                    variant={assignmentMode === 'role-based' ? 'solid' : 'outline'}
                  >
                    Role-Based Assignment
                  </Button>
                </ButtonGroup>
                <Text fontSize="sm" color="gray.600" mt={2}>
                  {assignmentMode === 'individual' 
                    ? 'Assign tabs to a specific employee'
                    : 'Assign tabs to all employees with a specific role'
                  }
                </Text>
              </FormControl>
            </Box>

            {/* Individual Employee Section */}
            {assignmentMode === 'individual' && (
              <VStack spacing={4} align="stretch">
                <FormControl maxW="400px">
                  <FormLabel fontSize="md" fontWeight="semibold">Select Employee</FormLabel>
                  <Select
                    value={selectedEmployee?.employee_id || ''}
                    onChange={(e) => handleEmployeeSelect(e.target.value)}
                    placeholder="Choose an employee to manage tab access"
                    size="lg"
                  >
                    {employees.map((emp) => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.first_name} {emp.last_name} - {emp.designation} ({emp.department})
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {selectedEmployee && (
                  <Card variant="outline" bg="blue.50">
                    <CardBody>
                      <HStack spacing={4}>
                        <Box>
                          <Text fontWeight="semibold" fontSize="lg">
                            {selectedEmployee.first_name} {selectedEmployee.last_name}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            {selectedEmployee.designation} - {selectedEmployee.department}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            {selectedEmployee.email_id} | {selectedEmployee.phone_number}
                          </Text>
                          {assignedTabsLoading ? (
                            <Text fontSize="sm" color="blue.600">
                              <Spinner size="xs" mr={1} />Loading assigned tabs...
                            </Text>
                          ) : (
                            <Text fontSize="sm" color="blue.600">
                              {assignedTabs.length} tabs currently assigned
                            </Text>
                          )}
                        </Box>
                        <Spacer />
                        <Badge colorScheme="blue" fontSize="sm">ID: {selectedEmployee.employee_id}</Badge>
                      </HStack>
                    </CardBody>
                  </Card>
                )}
              </VStack>
            )}

            {/* Role-Based Assignment Section */}
            {assignmentMode === 'role-based' && (
              <VStack spacing={4} align="stretch">
                <FormControl maxW="400px">
                  <FormLabel fontSize="md" fontWeight="semibold">Select Role</FormLabel>
                  <Select
                    value={selectedRole}
                    onChange={(e) => handleRoleSelect(e.target.value)}
                    placeholder="Choose a role to assign tabs"
                    size="lg"
                    isLoading={rolesLoading}
                  >
                    {roles.map((role) => (
                      <option key={role.rid} value={role.role}>
                        {role.role}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {selectedRole && (
                  <Card variant="outline" bg="green.50">
                    <CardBody>
                      <HStack spacing={4}>
                        <Box>
                          <Text fontWeight="semibold" fontSize="lg">
                            Selected Role: {selectedRole}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            {roleEmployees.length} employees found with this role
                          </Text>
                          {assignedTabsLoading ? (
                            <Text fontSize="sm" color="green.600">
                              <Spinner size="xs" mr={1} />Loading assigned tabs...
                            </Text>
                          ) : selectedRoleEmployees.length > 0 ? (
                            <Text fontSize="sm" color="green.600">
                              {assignedTabs.length} unique tabs assigned across selected employees
                            </Text>
                          ) : null}
                        </Box>
                        <Spacer />
                        <Badge colorScheme="green" fontSize="sm">
                          {selectedRoleEmployees.length} Selected
                        </Badge>
                      </HStack>
                    </CardBody>
                  </Card>
                )}

                {/* Employee Selection for Role */}
                {selectedRole && roleEmployees.length > 0 && (
                  <Box>
                    <FormLabel fontSize="md" fontWeight="semibold" mb={3}>
                      Select Employees from {selectedRole} Role (Multiple Selection)
                    </FormLabel>
                    
                    {roleEmployeesLoading ? (
                      <Flex justify="center" py={4}>
                        <Spinner size="md" color="green.500" />
                        <Text ml={2}>Loading employees...</Text>
                      </Flex>
                    ) : (
                      <>
                        <HStack mb={3}>
                          <Button
                            size="sm"
                            colorScheme="green"
                            variant="outline"
                            onClick={() => {
                              const allIds = roleEmployees.map(emp => emp.employee_id.toString());
                              handleRoleEmployeeSelect(allIds);
                            }}
                          >
                            Select All ({roleEmployees.length})
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRoleEmployeeSelect([])}
                          >
                            Clear Selection
                          </Button>
                        </HStack>

                        <CheckboxGroup
                          value={selectedRoleEmployees.map(emp => emp.employee_id.toString())}
                          onChange={handleRoleEmployeeSelect}
                        >
                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                            {roleEmployees.map((employee) => (
                              <Card key={employee.employee_id} variant="outline" size="sm">
                                <CardBody>
                                  <Checkbox value={employee.employee_id.toString()}>
                                    <VStack align="start" spacing={1}>
                                      <Text fontSize="sm" fontWeight="medium">
                                        {employee.first_name} {employee.last_name}
                                      </Text>
                                      <Text fontSize="sm" color="gray.600">
                                        {employee.designation} - {employee.department}
                                      </Text>
                                      <Badge fontSize="sm" colorScheme="green">
                                        ID: {employee.employee_id}
                                      </Badge>
                                      <Text fontSize="sm" color="gray.500">
                                        {employee.specialization} ({employee.experience_years}y exp)
                                      </Text>
                                    </VStack>
                                  </Checkbox>
                                </CardBody>
                              </Card>
                            ))}
                          </SimpleGrid>
                        </CheckboxGroup>
                      </>
                    )}
                  </Box>
                )}

                {selectedRole && roleEmployees.length === 0 && !roleEmployeesLoading && (
                  <Alert status="info">
                    <AlertIcon />
                    No employees found with the role "{selectedRole}"
                  </Alert>
                )}
              </VStack>
            )}

            {/* Tab Selection Section */}
            {((assignmentMode === 'individual' && selectedEmployee) || 
              (assignmentMode === 'role-based' && selectedRoleEmployees.length > 0)) && (
              <Box mt={6}>
                <FormLabel fontSize="md" fontWeight="semibold" mb={3}>
                  Select Tabs (Multiple Selection Allowed)
                </FormLabel>
                
                {/* Info about assigned tabs for both modes */}
                {((assignmentMode === 'individual' && selectedEmployee && assignedTabs.length > 0) ||
                  (assignmentMode === 'role-based' && selectedRoleEmployees.length > 0 && assignedTabs.length > 0)) && (
                  <Alert status="info" mb={3} size="sm">
                    <AlertIcon />
                    <Text fontSize="sm">
                      {assignmentMode === 'individual' 
                        ? `${assignedTabs.length} tabs are already assigned to this employee and will be disabled for selection.`
                        : `${assignedTabs.length} unique tabs are already assigned to one or more selected employees and will be disabled for selection.`
                      }
                    </Text>
                  </Alert>
                )}
                
                {tabAccessFetching && (
                  <Flex justify="center" py={4}>
                    <Spinner size="md" color="blue.500" />
                    <Text ml={2}>Fetching tab data...</Text>
                  </Flex>
                )}

                <CheckboxGroup
                  value={selectedTabs.map(tab => tab.tab_id.toString())}
                  onChange={(values) => handleTabSelect(values)}
                >
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                    {tabMaster.map((tab) => {
                      const isAssigned = assignedTabs.includes(tab.tab_id);
                      const isSelected = selectedTabs.some(t => t.tab_id === tab.tab_id);
                      const isBeingRemoved = !isSelected && isAssigned;
                      const isBeingAdded = isSelected && !isAssigned;
                      const isKept = isSelected && isAssigned;

                      return (
                        <Card 
                          key={tab.tab_id} 
                          variant="outline" 
                          size="sm"
                          borderWidth={isSelected || isBeingRemoved ? '2px' : '1px'}
                          borderColor={
                            isBeingRemoved ? 'red.300' : isBeingAdded ? 'blue.400' : isKept ? 'green.400' : 'gray.200'
                          }
                          bg={isBeingRemoved ? 'red.50' : isBeingAdded ? 'blue.50' : isKept ? 'green.50' : 'white'}
                        >
                          <CardBody>
                            <Checkbox 
                              value={tab.tab_id.toString()}
                              colorScheme={isBeingRemoved ? "red" : isKept ? "green" : "blue"}
                            >
                              <VStack align="start" spacing={1}>
                                <HStack spacing={2} align="start">
                                  <VStack align="start" spacing={1} flex={1}>
                                    <Text 
                                      fontSize="sm" 
                                      fontWeight="medium"
                                      textDecoration={isBeingRemoved ? 'line-through' : 'none'}
                                      color={isBeingRemoved ? 'red.600' : isBeingAdded ? 'blue.700' : isKept ? 'green.800' : 'black'}
                                    >
                                      {tab.tab_name}
                                    </Text>
                                    <HStack spacing={2}>
                                      <Badge 
                                        fontSize="sm" 
                                        colorScheme={isBeingRemoved ? 'red' : isBeingAdded ? 'blue' : isKept ? 'green' : 'gray'}
                                      >
                                        {isBeingRemoved ? '- Will Remove' : isBeingAdded ? '+ Will Add' : isKept ? 'Assigned' : tab.tab_code}
                                      </Badge>
                                      <Badge fontSize="sm" colorScheme="gray">
                                        {tab.tab_code}
                                      </Badge>
                                    </HStack>
                                    <Text 
                                      fontSize="sm" 
                                      color={isBeingRemoved ? 'red.400' : 'gray.500'}
                                    >
                                      Route: {tab.tab_routes}
                                    </Text>
                                  </VStack>
                                </HStack>
                              </VStack>
                            </Checkbox>
                          </CardBody>
                        </Card>
                      );
                    })}
                  </SimpleGrid>
                </CheckboxGroup>
              </Box>
            )}

            {/* Display fetched tab data */}
            {employeeTabData.length > 0 && (
              <Box mt={6}>
                <Heading size="md" mb={3}>Fetched Tab Data</Heading>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  {employeeTabData.map((tabData, index) => (
                    <Card key={index} variant="outline">
                      <CardHeader pb={2}>
                        <HStack>
                          <Badge colorScheme={tabData.success ? 'green' : 'red'}>
                            {tabData.tab_code}
                          </Badge>
                          <Text fontWeight="medium">{tabData.tab_name}</Text>
                        </HStack>
                      </CardHeader>
                      <CardBody pt={0}>
                        {tabData.success ? (
                          <Text fontSize="sm" color="green.600">
                            Data loaded successfully
                            {tabData.data && (
                              <Text as="span" ml={2} color="gray.600">
                                ({JSON.stringify(tabData.data).length} bytes)
                              </Text>
                            )}
                          </Text>
                        ) : (
                          <Text fontSize="sm" color="red.600">
                            Error: {tabData.error}
                          </Text>
                        )}
                      </CardBody>
                    </Card>
                  ))}
                </SimpleGrid>
              </Box>
            )}

            {/* Tab Assignment Action with Inline Form */}
            {((assignmentMode === 'individual' && selectedEmployee && selectedTabs.length > 0) || 
              (assignmentMode === 'role-based' && selectedRoleEmployees.length > 0 && selectedTabs.length > 0)) && (
              <Box mt={6}>
                <Card bg="green.50" border="1px solid" borderColor="green.200" mb={6}>
                  <CardBody>
                    <VStack spacing={4} align="stretch">
                      <Box textAlign="center">
                        <Heading size="sm" color="green.800" mb={2}>
                          Ready to Assign Tabs
                        </Heading>
                        <Text fontSize="sm" color="green.700">
                          {assignmentMode === 'individual' 
                            ? `Assign ${selectedTabs.length} tabs to ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
                            : `Assign ${selectedTabs.length} tabs to ${selectedRoleEmployees.length} employees with ${selectedRole} role`
                          }
                        </Text>
                        <Text fontSize="sm" color="green.600" mt={1}>
                          This will create {assignmentMode === 'individual' 
                            ? selectedTabs.length 
                            : selectedRoleEmployees.length * selectedTabs.length
                          } tab access records
                        </Text>
                      </Box>

                      {/* Inline Form Fields */}
                      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                        <FormControl>
                          <FormLabel fontSize="sm">Started At</FormLabel>
                          <Input
                            type="datetime-local"
                            value={formData.started_at}
                            onChange={(e) => setFormData(prev => ({ ...prev, started_at: e.target.value }))}
                            size="sm"
                            bg="white"
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="sm">Ended At</FormLabel>
                          <Input
                            type="datetime-local"
                            value={formData.ended_at}
                            onChange={(e) => setFormData(prev => ({ ...prev, ended_at: e.target.value }))}
                            size="sm"
                            bg="white"
                          />
                        </FormControl>

                        <FormControl display="flex" alignItems="center">
                          <FormLabel fontSize="sm" mb={0} mr={3}>
                            Status:
                          </FormLabel>
                          <Switch
                            isChecked={formData.is_active}
                            onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                            colorScheme="green"
                            size="md"
                          />
                          <Text fontSize="sm" ml={2} color={formData.is_active ? 'green.700' : 'red.500'}>
                            {formData.is_active ? 'Active' : 'Inactive'}
                          </Text>
                        </FormControl>
                      </SimpleGrid>

                      {/* Action Buttons */}
                      <HStack spacing={3} justify="center">
                        <Button
                          colorScheme="green"
                          leftIcon={<FaPlus />}
                          onClick={handleSubmit}
                          size="lg"
                          isLoading={loading}
                          loadingText="Creating..."
                        >
                          Create Tab Assignments
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setSelectedTabs([]);
                            setShowInlineForm(false);
                            setFormData(prev => ({ ...prev, selected_tabs: [], started_at: '', ended_at: '' }));
                          }}
                          size="lg"
                        >
                          Reset Selection
                        </Button>
                      </HStack>
                    </VStack>
                  </CardBody>
                </Card>
              </Box>
            )}
          </VStack>
        </CardBody>
      </Card>

      {/* Original Filters */}
      <Card mb={6}>
        <CardHeader>
          <HStack spacing={3}>
            <FaFilter />
            <Text fontWeight="medium">Table Filters</Text>
          </HStack>
        </CardHeader>
        <CardBody>
          <HStack spacing={4} wrap="wrap">
            <FormControl maxW="200px">
              <FormLabel fontSize="sm">Filter by Employee</FormLabel>
              <Select
                value={filters.emp_id}
                onChange={(e) => handleFilterChange('emp_id', e.target.value)}
                placeholder="All Employees"
                size="sm"
              >
                {employees.map((emp) => (
                  <option key={emp.employee_id} value={emp.employee_id}>
                    {emp.first_name} {emp.last_name}
                  </option>
                ))}
              </Select>
            </FormControl>

            <FormControl maxW="200px">
              <FormLabel fontSize="sm">Filter by Tab</FormLabel>
              <Select
                value={filters.tab_id}
                onChange={(e) => handleFilterChange('tab_id', e.target.value)}
                placeholder="All Tabs"
                size="sm"
              >
                {tabMaster.map((tab) => (
                  <option key={tab.tab_id} value={tab.tab_id}>
                    {tab.tab_name} ({tab.tab_code})
                  </option>
                ))}
              </Select>
            </FormControl>

            <FormControl maxW="150px">
              <FormLabel fontSize="sm">Tab Code</FormLabel>
              <Input
                value={filters.tab_code}
                onChange={(e) => handleFilterChange('tab_code', e.target.value)}
                placeholder="Enter tab code"
                size="sm"
              />
            </FormControl>

            <FormControl maxW="150px">
              <FormLabel fontSize="sm">Status</FormLabel>
              <Select
                value={filters.is_active}
                onChange={(e) => handleFilterChange('is_active', e.target.value)}
                placeholder="All Status"
                size="sm"
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Select>
            </FormControl>

            <Button
              onClick={clearFilters}
              size="sm"
              variant="outline"
              mt={8}
            >
              Clear Filters
            </Button>
          </HStack>
        </CardBody>
      </Card>

      {/* Table */}
      <Card>
        <CardBody>
          {loading ? (
            <Flex justify="center" py={8}>
              <Spinner size="lg" color="blue.500" />
            </Flex>
          ) : tabAccessData.length === 0 ? (
            <Alert status="info">
              <AlertIcon />
              No tab access records found
            </Alert>
          ) : (
            <TableContainer>
              <Table variant="simple" size="sm">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>Access ID</Th>
                    <Th>Employee</Th>
                    <Th>Tab Name</Th>
                    <Th>Tab Code</Th>
                    <Th>Started At</Th>
                    <Th>Ended At</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {tabAccessData.map((record) => (
                    <Tr key={record.access_id}>
                      <Td fontWeight="medium">{record.access_id}</Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" fontWeight="medium">
                            {record.employee_name}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            {record.employee_code}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm">{record.tab_name}</Text>
                          <Text fontSize="sm" color="gray.600">
                            Master: {record.master_tab_code}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <Badge colorScheme="blue" fontSize="sm">
                          {record.tab_code}
                        </Badge>
                      </Td>
                      <Td fontSize="sm">{formatDate(record.started_at)}</Td>
                      <Td fontSize="sm">{formatDate(record.ended_at)}</Td>
                      <Td>
                        <Badge
                          colorScheme={record.is_active ? 'green' : 'red'}
                          fontSize="sm"
                        >
                          {record.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </Td>
                      <Td>
                        <IconButton
                          icon={<FaEdit />}
                          size="sm"
                          colorScheme="blue"
                          variant="ghost"
                          onClick={() => handleEdit(record)}
                          aria-label="Edit record"
                        />
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <Flex justify="space-between" align="center" mt={4}>
              <Text fontSize="sm" color="gray.600">
                Showing {((pagination.currentPage - 1) * pagination.limit) + 1} to{' '}
                {Math.min(pagination.currentPage * pagination.limit, pagination.totalRecords)} of{' '}
                {pagination.totalRecords} records
              </Text>
              
              <ButtonGroup size="sm">
                <Button
                  onClick={() => fetchTabAccessData(pagination.currentPage - 1)}
                  disabled={!pagination.hasPrevPage || loading}
                >
                  Previous
                </Button>
                
                <Button variant="outline" disabled>
                  {pagination.currentPage} of {pagination.totalPages}
                </Button>
                
                <Button
                  onClick={() => fetchTabAccessData(pagination.currentPage + 1)}
                  disabled={!pagination.hasNextPage || loading}
                >
                  Next
                </Button>
              </ButtonGroup>
            </Flex>
          )}
        </CardBody>
      </Card>
    </Box>
  );
};

export default TabAccess;