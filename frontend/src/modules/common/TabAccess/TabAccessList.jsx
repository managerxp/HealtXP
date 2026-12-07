import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Card,
  CardHeader,
  CardBody,
  Heading,
  Text,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Badge,
  Flex,
  Spacer,
  HStack,
  VStack,
  SimpleGrid,
  FormControl,
  FormLabel,
  Select,
  Input,
  ButtonGroup,
  IconButton,
  Switch,
  Spinner,
  Alert,
  AlertIcon,
  useToast,
  Tooltip,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
} from '@chakra-ui/react';
import {
  FaPlus,
  FaFilter,
  FaEye,
  FaEdit,
  FaTrash,
  FaUserCog,
  FaCheck,
  FaTimes,
  FaLayerGroup,
} from 'react-icons/fa';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import axios from 'axios';
import { useAuth } from '../../../context/AuthContext';

const TabAccessList = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const navigate = useNavigate();

  const [tabAccessData, setTabAccessData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [tabMaster, setTabMaster] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
    limit: 10,
  });

  const [filters, setFilters] = useState({
    emp_id: '',
    tab_id: '',
    tab_code: '',
    is_active: '',
  });

  // State for delete confirmation
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = useRef();

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:6100/api';
  const toast = useToast();

  const fetchTabAccessData = async (page = 1) => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({
        page,
        limit: pagination.limit,
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value !== '')
        ),
        hospital_id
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

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/employees`, {
        params: { hospital_id }
      });
      if (response.data.message === "Employees Retrieved Successfully!") {
        setEmployees(response.data.employees);
      }
    } catch (error) {
      console.error('Failed to fetch employees:', error);
    }
  };

  const fetchTabMaster = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/tab-master`, {
        params: { hospital_id }
      });
      if (response.data.success) {
        setTabMaster(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch tab master:', error);
    }
  };

  useEffect(() => {
    fetchTabAccessData();
    fetchEmployees();
    fetchTabMaster();
  }, [filters]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({
      emp_id: '',
      tab_id: '',
      tab_code: '',
      is_active: '',
    });
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Permanent';
    try {
      return format(new Date(dateString), 'MMM dd, yyyy');
    } catch {
      return 'Invalid Date';
    }
  };

  const handleDeleteClick = (record) => {
    setRecordToDelete(record);
    onOpen();
  };

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    try {
      setDeleting(true);
      const res = await axios.delete(`${API_BASE_URL}/tab-access/${recordToDelete.access_id}`);
      if (res.data.success) {
        toast({
          title: 'Access Revoked',
          description: `Tab access for "${recordToDelete.tab_name}" has been revoked successfully.`,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        onClose();
        setRecordToDelete(null);
        fetchTabAccessData(pagination.currentPage);
      }
    } catch (error) {
      toast({
        title: 'Revocation Failed',
        description: error.response?.data?.message || 'Could not revoke tab access',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box p={6}>
      {/* Header */}
      <Card mb={6}>
        <CardHeader>
          <Flex align="center" wrap="wrap" gap={3}>
            <Box>
              <Heading size="lg">Tab Access Management (RBAC)</Heading>
              <Text fontSize="xs" color="gray.500">
                Manage employee and role permissions: view, add more tabs, or revoke access
              </Text>
            </Box>
            <Spacer />
            <Button
              as={RouterLink}
              to="/tab-access/create"
              leftIcon={<FaPlus />}
              colorScheme="blue"
              size="md"
            >
              Assign & Manage Tabs
            </Button>
          </Flex>
        </CardHeader>
      </Card>

      {/* Quick Stats */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={6}>
        <Card bg="blue.50">
          <CardBody>
            <Text fontSize="sm" color="blue.600" fontWeight="medium">Total Assignments</Text>
            <Text fontSize="2xl" fontWeight="bold">{pagination.totalRecords}</Text>
          </CardBody>
        </Card>
        <Card bg="green.50">
          <CardBody>
            <Text fontSize="sm" color="green.600" fontWeight="medium">Active Access Rows</Text>
            <Text fontSize="2xl" fontWeight="bold">
              {tabAccessData.filter(r => r.is_active).length}
            </Text>
          </CardBody>
        </Card>
        <Card bg="orange.50">
          <CardBody>
            <Text fontSize="sm" color="orange.600" fontWeight="medium">Configured Employees</Text>
            <Text fontSize="2xl" fontWeight="bold">
              {[...new Set(tabAccessData.map(r => r.emp_id))].length}
            </Text>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Filters */}
      <Card mb={6}>
        <CardHeader>
          <HStack>
            <FaFilter />
            <Text fontWeight="medium">Search & Filter Access</Text>
          </HStack>
        </CardHeader>
        <CardBody>
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
            <FormControl>
              <FormLabel fontSize="sm">Employee</FormLabel>
              <Select
                value={filters.emp_id}
                onChange={(e) => handleFilterChange('emp_id', e.target.value)}
                placeholder="All Employees"
                size="sm"
              >
                {employees.map((emp) => (
                  <option key={emp.employee_id} value={emp.employee_id}>
                    {emp.first_name} {emp.last_name} ({emp.designation || "Staff"})
                  </option>
                ))}
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="sm">Tab</FormLabel>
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

            <FormControl>
              <FormLabel fontSize="sm">Tab Code</FormLabel>
              <Input
                value={filters.tab_code}
                onChange={(e) => handleFilterChange('tab_code', e.target.value)}
                placeholder="e.g. 1.01 or 12.14"
                size="sm"
              />
            </FormControl>

            <FormControl>
              <FormLabel fontSize="sm">Status</FormLabel>
              <Select
                value={filters.is_active}
                onChange={(e) => handleFilterChange('is_active', e.target.value)}
                placeholder="All Status"
                size="sm"
              >
                <option value="true">Active Only</option>
                <option value="false">Inactive / Revoked Only</option>
              </Select>
            </FormControl>
          </SimpleGrid>
          
          <HStack mt={4} justify="space-between" wrap="wrap">
            <HStack spacing={2}>
              <Button
                onClick={() => fetchTabAccessData(1)}
                size="sm"
                colorScheme="blue"
              >
                Apply Filters
              </Button>
              <Button
                onClick={clearFilters}
                size="sm"
                variant="outline"
              >
                Clear Filters
              </Button>
            </HStack>

            {filters.emp_id && (
              <Button
                as={RouterLink}
                to={`/tab-access/create?employee_id=${filters.emp_id}`}
                size="sm"
                colorScheme="teal"
                leftIcon={<FaUserCog />}
              >
                Manage All Tabs for this Employee
              </Button>
            )}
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
              No tab access records found matching current criteria.
            </Alert>
          ) : (
            <>
              <TableContainer>
                <Table variant="simple" size="sm">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>ID</Th>
                      <Th>Employee</Th>
                      <Th>Tab Name</Th>
                      <Th>Tab Code</Th>
                      <Th>Start Date</Th>
                      <Th>Expiry</Th>
                      <Th>Status</Th>
                      <Th textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {tabAccessData.map((record) => (
                      <Tr key={record.access_id} _hover={{ bg: "gray.50" }}>
                        <Td fontWeight="medium">#{record.access_id}</Td>
                        <Td>
                          <VStack align="start" spacing={0}>
                            <Text fontSize="sm" fontWeight="bold">
                              {record.employee_name || "Employee #" + record.emp_id}
                            </Text>
                            <HStack spacing={1}>
                              <Badge fontSize="10px" colorScheme="gray">
                                ID: {record.emp_id}
                              </Badge>
                              {record.employee_role && (
                                <Badge fontSize="10px" colorScheme="purple">
                                  {record.employee_role}
                                </Badge>
                              )}
                            </HStack>
                          </VStack>
                        </Td>
                        <Td fontWeight="medium">{record.tab_name}</Td>
                        <Td>
                          <Badge colorScheme="blue" fontSize="xs">
                            {record.tab_code}
                          </Badge>
                        </Td>
                        <Td fontSize="xs">{formatDate(record.started_at)}</Td>
                        <Td fontSize="xs">{formatDate(record.ended_at)}</Td>
                        <Td>
                          <Badge
                            colorScheme={record.is_active ? 'green' : 'red'}
                            fontSize="xs"
                          >
                            {record.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </Td>
                        <Td textAlign="center">
                          <HStack spacing={1} justify="center">
                            {/* View Details */}
                            <Tooltip label="View Access Details" placement="top" hasArrow>
                              <IconButton
                                icon={<FaEye />}
                                size="xs"
                                colorScheme="blue"
                                variant="ghost"
                                as={RouterLink}
                                to={`/tab-access/view/${record.access_id}`}
                                aria-label="View details"
                              />
                            </Tooltip>

                            {/* Edit Single Record */}
                            <Tooltip label="Edit Dates / Status" placement="top" hasArrow>
                              <IconButton
                                icon={<FaEdit />}
                                size="xs"
                                colorScheme="green"
                                variant="ghost"
                                as={RouterLink}
                                to={`/tab-access/edit/${record.access_id}`}
                                aria-label="Edit record"
                              />
                            </Tooltip>

                            {/* Bulk Manage Tabs for this Employee */}
                            <Tooltip label="Edit/Add/Remove All Tabs for this Employee" placement="top" hasArrow>
                              <IconButton
                                icon={<FaUserCog />}
                                size="xs"
                                colorScheme="purple"
                                variant="ghost"
                                as={RouterLink}
                                to={`/tab-access/create?employee_id=${record.emp_id}`}
                                aria-label="Manage employee tabs"
                              />
                            </Tooltip>

                            {/* Revoke / Delete Access */}
                            <Tooltip label="Revoke This Tab Access" placement="top" hasArrow>
                              <IconButton
                                icon={<FaTrash />}
                                size="xs"
                                colorScheme="red"
                                variant="ghost"
                                onClick={() => handleDeleteClick(record)}
                                aria-label="Revoke tab access"
                              />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <Flex justify="space-between" align="center" mt={4}>
                  <Text fontSize="sm" color="gray.600">
                    Page {pagination.currentPage} of {pagination.totalPages} ({pagination.totalRecords} records)
                  </Text>
                  
                  <ButtonGroup size="sm">
                    <Button
                      onClick={() => fetchTabAccessData(pagination.currentPage - 1)}
                      disabled={!pagination.hasPrevPage || loading}
                    >
                      Previous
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
            </>
          )}
        </CardBody>
      </Card>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog
        isOpen={isOpen}
        leastDestructiveRef={cancelRef}
        onClose={onClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Revoke Tab Access
            </AlertDialogHeader>

            <AlertDialogBody>
              Are you sure you want to revoke access to{" "}
              <b>{recordToDelete?.tab_name} ({recordToDelete?.tab_code})</b> for employee{" "}
              <b>{recordToDelete?.employee_name || recordToDelete?.emp_id}</b>?
              <Text fontSize="xs" color="gray.500" mt={2}>
                This tab will no longer be visible or accessible to this employee in their sidebar navigation.
              </Text>
            </AlertDialogBody>

            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onClose}>
                Cancel
              </Button>
              <Button
                colorScheme="red"
                onClick={handleConfirmDelete}
                ml={3}
                isLoading={deleting}
              >
                Revoke Access
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default TabAccessList;
