import React, { useState, useEffect } from 'react';
import {
  Box, Container, Heading, Text, Button, Table, Thead, Tbody, Tr, Th, Td,
  VStack, HStack, useToast, Spinner, Alert, AlertIcon, AlertTitle,
  AlertDescription, Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter,
  ModalBody, ModalCloseButton, useDisclosure, FormControl, FormLabel, Input,
  Grid, GridItem, Tag, IconButton, Tooltip, SimpleGrid, Flex, Select 
} from '@chakra-ui/react';
import {
  FiPlus, FiTrash2, FiEdit2, FiCalendar, FiRefreshCw, FiSearch,
  FiUsers, FiBarChart2, FiDollarSign, FiHome, FiShield
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_URL;

const DashboardAccessManager = () => {
  const { user, token } = useAuth();
  const hospitalId = user?.hospital_id;
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [loading, setLoading] = useState(false);
  const [accessData, setAccessData] = useState([]);
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedDashboard, setSelectedDashboard] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterDashboard, setFilterDashboard] = useState('');
  const [summary, setSummary] = useState({});
  const [editingId, setEditingId] = useState(null);

  // Dashboard options
  const dashboardOptions = [
    { value: 'my_clinic_today', label: 'My Clinic Today', icon: FiHome },
    { value: 'patient_analytics', label: 'Patient Analytics', icon: FiUsers },
    { value: 'workforce_analytics', label: 'Workforce Analytics', icon: FiBarChart2 },
    { value: 'financial_billing', label: 'Financial & Billing Insights', icon: FiDollarSign },
  ];

  // Helper function for API calls with auth header
  const apiCall = async (endpoint, options = {}) => {
    const headers = {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();
    return data;
  };

  // Fetch roles
  const fetchRoles = async () => {
    try {
      const data = await apiCall(`/roles?hospital_id=${hospitalId}`);
      if (data.success && data.roles) {
        setRoles(data.roles);
      } else if (data.roles) {
        setRoles(data.roles);
      } else {
        setRoles([]);
      }
    } catch (error) {
      console.error('Error fetching roles:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch roles',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Fetch dashboard access
  const fetchAccessData = async () => {
    setLoading(true);
    try {
      let url = `/dashboard-access?hospital_id=${hospitalId}`;
      if (filterRole) url += `&role=${encodeURIComponent(filterRole)}`;
      if (filterDashboard) url += `&dashboard_name=${encodeURIComponent(filterDashboard)}`;

      const data = await apiCall(url);
      if (data.success) {
        setAccessData(data.data || []);
        setSummary(data.summary || {});
      }
    } catch (error) {
      console.error('Error fetching dashboard access:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch dashboard access data',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Create or update dashboard access
  const handleSubmit = async () => {
    if (!selectedRole || !selectedDashboard) {
      toast({
        title: 'Validation Error',
        description: 'Please select both role and dashboard',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);
    try {
      const payload = {
        hospital_id: parseInt(hospitalId),
        role: selectedRole,
        dashboard_name: selectedDashboard,
        valid_until: validUntil || null,
      };

      let data;
      if (editingId) {
        data = await apiCall(`/dashboard-access/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        data = await apiCall('/dashboard-access', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      if (data.success) {
        toast({
          title: editingId ? 'Updated' : 'Created',
          description: `Dashboard access ${editingId ? 'updated' : 'created'} successfully`,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        resetForm();
        fetchAccessData();
        onClose();
      } else {
        toast({
          title: 'Error',
          description: data.message || 'Failed to save dashboard access',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error('Error saving dashboard access:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to save dashboard access',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Delete dashboard access
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this access?')) return;

    setLoading(true);
    try {
      const data = await apiCall(`/dashboard-access/${id}`, {
        method: 'DELETE',
      });

      if (data.success) {
        toast({
          title: 'Deleted',
          description: 'Dashboard access deleted successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchAccessData();
      } else {
        toast({
          title: 'Error',
          description: data.message || 'Failed to delete dashboard access',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error('Error deleting dashboard access:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete dashboard access',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setSelectedRole('');
    setSelectedDashboard('');
    setValidUntil('');
    setEditingId(null);
  };

  // Open edit modal
  const handleEdit = (item) => {
    setEditingId(item.access_id);
    setSelectedRole(item.role);
    setSelectedDashboard(item.dashboard_name);
    setValidUntil(item.valid_until ? item.valid_until.split('T')[0] : '');
    onOpen();
  };

  // Get status badge (Flat EMR Style)
  const getStatusBadge = (status) => {
    let bg = '', color = '';
    switch (status) {
      case 'Valid':
        bg = '#f0fdf4'; color = '#166534'; break;
      case 'Expired':
        bg = '#fef2f2'; color = '#B91C1C'; break;
      case 'Never expires':
        bg = '#F0EEFE'; color = '#111111'; break;
      default:
        bg = '#f5f7fa'; color = '#5f6b7a'; break;
    }
    return (
      <Flex bg={bg} borderRadius="4px" px="8px" py="4px" display="inline-flex">
        <Text fontSize="13px" fontWeight="500" color={color}>{status}</Text>
      </Flex>
    );
  };

  // Get dashboard icon
  const getDashboardIcon = (dashboardName) => {
    const option = dashboardOptions.find(d => d.value === dashboardName);
    return option ? option.icon : FiBarChart2;
  };

  // Get dashboard label
  const getDashboardLabel = (dashboardName) => {
    const option = dashboardOptions.find(d => d.value === dashboardName);
    return option ? option.label : dashboardName;
  };

  useEffect(() => {
    if (hospitalId) {
      fetchRoles();
      fetchAccessData();
    }
  }, [hospitalId, filterRole, filterDashboard]);

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #EFEFEF">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FiShield size={16} color="#111111" /></Box>
              <Heading fontSize="18px" fontWeight="600" color="#161616">Dashboard Access Management</Heading>
            </Flex>
            <Text fontSize="13px" color="var(--hx-muted)">Configure which roles have access to different dashboards</Text>
          </Box>
          <HStack spacing="8px">
            <Button leftIcon={<FiRefreshCw size={12} />} variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" onClick={fetchAccessData} isLoading={loading} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }}>
              Refresh
            </Button>
            <Button leftIcon={<FiPlus size={12} />} bg="var(--hx-accent)" color="white" onClick={() => { resetForm(); onOpen(); }} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>
              Add Access
            </Button>
          </HStack>
        </Flex>

        {/* Summary Cards */}
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing="12px" mb="16px">
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Access</Text>
            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{summary.total_access || 0}</Text>
          </Box>
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Unique Roles</Text>
            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{summary.unique_roles || 0}</Text>
          </Box>
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Never Expires</Text>
            <Text fontSize="18px" fontWeight="700" color="#166534" mt="4px">{summary.never_expires || 0}</Text>
          </Box>
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #B91C1C" borderRadius="8px" p="14px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Expired</Text>
            <Text fontSize="18px" fontWeight="700" color="#B91C1C" mt="4px">{summary.expired || 0}</Text>
          </Box>
        </SimpleGrid>

        {/* Filters */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px" mb="16px">
          <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap="16px">
            <FormControl>
              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Filter by Role</FormLabel>
              <Select placeholder="All Roles" value={filterRole} onChange={(e) => setFilterRole(e.target.value)} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                {roles.map((role) => (
                  <option key={role.rid} value={role.role}>{role.role}</option>
                ))}
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Filter by Dashboard</FormLabel>
              <Select placeholder="All Dashboards" value={filterDashboard} onChange={(e) => setFilterDashboard(e.target.value)} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                {dashboardOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Box>

        {/* Table */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
          <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
            <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Configured Access Roles</Text>
          </Flex>
          
          {loading ? (
            <Flex justify="center" align="center" h="200px">
              <Spinner size="lg" color="#111111" />
            </Flex>
          ) : accessData.length === 0 ? (
            <Flex justify="center" align="center" h="250px" flexDirection="column">
              <FiSearch size={24} color="#b0b8c4" />
              <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No dashboard access configured yet</Text>
              <Button mt="12px" leftIcon={<FiPlus size={12} />} bg="var(--hx-accent)" color="white" onClick={() => { resetForm(); onOpen(); }} size="sm" h="28px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>
                Add First Access
              </Button>
            </Flex>
          ) : (
            <Box overflowX="auto">
              <Table variant="simple" size="sm">
                <Thead bg="#fafbfc">
                  <Tr>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Dashboard</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Role</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Status</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Valid Until</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Created At</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {accessData.map((item) => {
                    const DashboardIcon = getDashboardIcon(item.dashboard_name);
                    return (
                      <Tr key={item.access_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td>
                          <HStack spacing="8px">
                            <Flex w="28px" h="28px" bg="#F0EEFE" borderRadius="6px" align="center" justify="center">
                              <DashboardIcon size={12} color="#111111" />
                            </Flex>
                            <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">{getDashboardLabel(item.dashboard_name)}</Text>
                          </HStack>
                        </Td>
                        <Td>
                          <Flex bg="#f5f3ff" borderRadius="4px" px="8px" py="4px" display="inline-flex">
                            <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">{item.role}</Text>
                          </Flex>
                        </Td>
                        <Td>{getStatusBadge(item.status)}</Td>
                        <Td>
                          {item.valid_until_formatted ? (
                            <HStack spacing="6px">
                              <FiCalendar size={12} color="#b0b8c4" />
                              <Text fontSize="13px" color="var(--hx-ink-2)">{item.valid_until_formatted}</Text>
                              {item.days_until_expiry !== null && (
                                <Flex bg={item.days_until_expiry < 7 ? '#fef2f2' : '#f0fdf4'} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                  <Text fontSize="13px" fontWeight="500" color={item.days_until_expiry < 7 ? 'var(--hx-danger)' : 'var(--hxp-green-ink)'}>
                                    {item.days_until_expiry} days
                                  </Text>
                                </Flex>
                              )}
                            </HStack>
                          ) : (
                            <Text fontSize="13px" color="var(--hx-placeholder)">Never expires</Text>
                          )}
                        </Td>
                        <Td fontSize="13px" color="var(--hx-ink-2)">{new Date(item.created_at).toLocaleDateString()}</Td>
                        <Td>
                          <HStack spacing="2px" justify="flex-end">
                            <Tooltip label="Edit" placement="top">
                              <IconButton icon={<FiEdit2 size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#F0EEFE", color: "#111111" }} onClick={() => handleEdit(item)} aria-label="Edit" />
                            </Tooltip>
                            <Tooltip label="Delete" placement="top">
                              <IconButton icon={<FiTrash2 size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#fef2f2", color: "#B91C1C" }} onClick={() => handleDelete(item.access_id)} aria-label="Delete" />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>
          )}
        </Box>
      </Container>

      {/* Create/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
            <Text fontSize="14px" fontWeight="600" color="#161616">{editingId ? 'Edit Dashboard Access' : 'Add New Dashboard Access'}</Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody p="24px" bg="#F1F1F1">
            <VStack spacing="16px" align="stretch">
              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Select Role</FormLabel>
                <Select placeholder="Choose a role" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                  {roles.map((role) => (
                    <option key={role.rid} value={role.role}>{role.role}</option>
                  ))}
                </Select>
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Select Dashboard</FormLabel>
                <Select placeholder="Choose a dashboard" value={selectedDashboard} onChange={(e) => setSelectedDashboard(e.target.value)} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                  {dashboardOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Valid Until (Optional)</FormLabel>
                <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} min={new Date().toLocaleDateString("en-CA")} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                <Text fontSize="13px" color="var(--hx-placeholder)" mt="4px">Leave empty for never expires</Text>
              </FormControl>

              {selectedDashboard && selectedRole && (
                <Alert status="info" borderRadius="6px" bg="#F0EEFE" border="1px solid #bfdbfe" py="10px">
                  <AlertIcon color="#111111" />
                  <Box>
                    <AlertTitle fontSize="13px" color="var(--hx-ink)">Summary</AlertTitle>
                    <AlertDescription fontSize="13px" color="var(--hx-ink-2)">
                      Role <strong>{selectedRole}</strong> will have access to <strong>{getDashboardLabel(selectedDashboard)}</strong>
                      {validUntil ? ` until ${new Date(validUntil).toLocaleDateString()}` : ' indefinitely'}
                    </AlertDescription>
                  </Box>
                </Alert>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
            <Button variant="ghost" onClick={onClose} mr="8px" size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" color="var(--hx-ink-2)" _hover={{ bg: "var(--hx-surface-2)" }}>Cancel</Button>
            <Button bg="var(--hx-accent)" color="white" onClick={handleSubmit} isLoading={loading} loadingText="Saving..." size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>
              {editingId ? 'Update' : 'Create'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default DashboardAccessManager;