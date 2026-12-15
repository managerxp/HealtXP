import React, { useState, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Text,
  Card,
  CardBody,
  Container,
  Heading,
  Flex,
  Button,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Spinner,
  Alert,
  AlertIcon,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Avatar,
  Input,
  Select,
  Textarea,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  IconButton
} from '@chakra-ui/react';
import { 
  CalendarIcon, 
  CheckIcon, 
  CloseIcon, 
  ViewIcon, 
  SearchIcon,
  ChevronDownIcon,
  TimeIcon
} from '@chakra-ui/icons';

const BaseUrl = import.meta.env.VITE_API_URL;

const AdminLeaveManagement = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  
  const [leaves, setLeaves] = useState([]);
  const [filteredLeaves, setFilteredLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stats, setStats] = useState(null);
  useEffect(() => {
    fetchAllLeaves();
    fetchLeaveStats();
  }, []);

  useEffect(() => {
    filterLeaves();
  }, [leaves, searchTerm, departmentFilter, statusFilter]);

  const fetchAllLeaves = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(`${BaseUrl}/leaves?limit=500`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      
      if (data.success) {
        setLeaves(data.data);
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Error fetching leaves:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch leaves',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaveStats = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${BaseUrl}/leaves/upcoming`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      
      if (data.success) {
        // Calculate stats from leaves data
        const pendingCount = leaves.filter(leave => leave.status === 'pending').length;
        const approvedCount = leaves.filter(leave => leave.status === 'approved').length;
        const rejectedCount = leaves.filter(leave => leave.status === 'rejected').length;
        
        setStats({
          pending: pendingCount,
          approved: approvedCount,
          rejected: rejectedCount,
          total: leaves.length,
          upcoming: data.data.length
        });
      }
    } catch (error) {
      console.error('Error fetching leave stats:', error);
    }
  };


  const filterLeaves = () => {
    let filtered = leaves;

    if (searchTerm) {
      filtered = filtered.filter(leave => 
        leave.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        leave.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        leave.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
        leave.leave_type.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (departmentFilter) {
      filtered = filtered.filter(leave => leave.department === departmentFilter);
    }

    if (statusFilter) {
      filtered = filtered.filter(leave => leave.status === statusFilter);
    }

    setFilteredLeaves(filtered);
  };

  const handleViewDetails = (leave) => {
    setSelectedLeave(leave);
    onOpen();
  };

  const handleStatusUpdate = async (leaveId, status, adminNotes = '') => {
    setUpdating(true);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${BaseUrl}/leaves/${leaveId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: status,
          admin_notes: adminNotes
        })
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: `Leave application ${status} successfully`,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        
        fetchAllLeaves();
        fetchLeaveStats();
        onClose();
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Error updating leave status:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update leave status',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setUpdating(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'yellow',
      approved: 'green',
      rejected: 'red',
      cancelled: 'gray'
    };
    return colors[status] || 'gray';
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const calculateDuration = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const timeDiff = end.getTime() - start.getTime();
    return (timeDiff / (1000 * 3600 * 24)) + 1;
  };

  const getDepartments = () => {
    const departments = [...new Set(leaves.map(leave => leave.department))];
    return departments.filter(dept => dept);
  };

  const pendingLeaves = leaves.filter(leave => leave.status === 'pending');
  const approvedLeaves = leaves.filter(leave => leave.status === 'approved');
  const rejectedLeaves = leaves.filter(leave => leave.status === 'rejected');

  return (
    <Container maxW="8xl" py={8}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <VStack align="start" spacing={2}>
            <Heading size="lg" color="gray.700">
              Leave Management - Admin
            </Heading>
            <Text color="gray.600">
              Manage employee leave applications and approvals
            </Text>
          </VStack>
          <HStack spacing={3}>
            <Button
              leftIcon={<CalendarIcon />}
              colorScheme="blue"
              onClick={fetchAllLeaves}
            >
              Refresh
            </Button>
          </HStack>
        </Flex>

        {/* Statistics */}
        <Grid templateColumns="repeat(5, 1fr)" gap={6}>
          <StatCard 
            title="Pending" 
            value={pendingLeaves.length} 
            color="yellow.500"
            icon={<TimeIcon />}
          />
          <StatCard 
            title="Approved" 
            value={approvedLeaves.length} 
            color="green.500"
            icon={<CheckIcon />}
          />
          <StatCard 
            title="Rejected" 
            value={rejectedLeaves.length} 
            color="red.500"
            icon={<CloseIcon />}
          />
          <StatCard 
            title="Total" 
            value={leaves.length} 
            color="blue.500"
            icon={<CalendarIcon />}
          />
          <StatCard 
            title="Upcoming" 
            value={stats?.upcoming || 0} 
            color="purple.500"
            icon={<ViewIcon />}
          />
        </Grid>

        {/* Filters */}
        <Card>
          <CardBody>
            <Grid templateColumns="repeat(4, 1fr)" gap={4}>
              <Box>
                <Text fontSize="sm" fontWeight="medium" mb={2}>Search Employee</Text>
                <Input
                  placeholder="Search by name or department..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  size="sm"
                />
              </Box>
              <Box>
                <Text fontSize="sm" fontWeight="medium" mb={2}>Department</Text>
                <Select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  size="sm"
                  placeholder="All Departments"
                >
                  {getDepartments().map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </Select>
              </Box>
              <Box>
                <Text fontSize="sm" fontWeight="medium" mb={2}>Status</Text>
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  size="sm"
                  placeholder="All Status"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </Select>
              </Box>
              <Box>
                <Text fontSize="sm" fontWeight="medium" mb={2}>Actions</Text>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchTerm('');
                    setDepartmentFilter('');
                    setStatusFilter('');
                  }}
                >
                  Clear Filters
                </Button>
              </Box>
            </Grid>
          </CardBody>
        </Card>

        {/* Leave Applications */}
        <Card>
          <CardBody>
            <Tabs variant="enclosed">
              <TabList>
                <Tab>
                  Pending 
                  {pendingLeaves.length > 0 && (
                    <Badge ml={2} colorScheme="yellow">
                      {pendingLeaves.length}
                    </Badge>
                  )}
                </Tab>
                <Tab>Approved</Tab>
                <Tab>Rejected</Tab>
                <Tab>All Leaves</Tab>
              </TabList>

              <TabPanels>
                <TabPanel>
                  <LeaveTable 
                    leaves={filteredLeaves.filter(leave => leave.status === 'pending')}
                    onViewDetails={handleViewDetails}
                    onStatusUpdate={handleStatusUpdate}
                    loading={loading}
                    showActions={true}
                  />
                </TabPanel>
                <TabPanel>
                  <LeaveTable 
                    leaves={filteredLeaves.filter(leave => leave.status === 'approved')}
                    onViewDetails={handleViewDetails}
                    onStatusUpdate={handleStatusUpdate}
                    loading={loading}
                    showActions={false}
                  />
                </TabPanel>
                <TabPanel>
                  <LeaveTable 
                    leaves={filteredLeaves.filter(leave => leave.status === 'rejected')}
                    onViewDetails={handleViewDetails}
                    onStatusUpdate={handleStatusUpdate}
                    loading={loading}
                    showActions={false}
                  />
                </TabPanel>
                <TabPanel>
                  <LeaveTable 
                    leaves={filteredLeaves}
                    onViewDetails={handleViewDetails}
                    onStatusUpdate={handleStatusUpdate}
                    loading={loading}
                    showActions={true}
                  />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </CardBody>
        </Card>

        {/* Leave Details Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Leave Application Details</ModalHeader>
            <ModalCloseButton />
            {selectedLeave && (
              <ModalBody>
                <LeaveDetails 
                  leave={selectedLeave} 
                  onStatusUpdate={handleStatusUpdate}
                  updating={updating}
                />
              </ModalBody>
            )}
          </ModalContent>
        </Modal>
      </VStack>
    </Container>
  );
};

// Stat Card Component
const StatCard = ({ title, value, color, icon }) => (
  <div style={{ borderTop: "2px solid var(--hx-line)", padding: "10px 0 4px" }}>
    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--hx-muted)" }}>{title}</div>
    <div style={{ fontSize: "26px", fontWeight: 700, lineHeight: 1.2, color: "var(--hx-ink)", marginTop: "4px" }}>{value ?? "—"}</div>
  </div>
);

// Leave Table Component
const LeaveTable = ({ leaves, onViewDetails, onStatusUpdate, loading, showActions }) => {
  if (loading) {
    return (
      <Flex justify="center" align="center" py={8}>
        <Spinner size="xl" color="blue.500" />
      </Flex>
    );
  }

  if (leaves.length === 0) {
    return (
      <Box textAlign="center" py={8}>
        <CalendarIcon boxSize={8} color="gray.400" mb={3} />
        <Text color="gray.500">No leaves found</Text>
      </Box>
    );
  }

  return (
    <Box overflowX="auto">
      <Table variant="simple">
        <Thead>
          <Tr>
            <Th>Employee</Th>
            <Th>Department</Th>
            <Th>Leave Type</Th>
            <Th>Start Date</Th>
            <Th>End Date</Th>
            <Th>Duration</Th>
            <Th>Status</Th>
            <Th>Applied On</Th>
            {showActions && <Th>Actions</Th>}
          </Tr>
        </Thead>
        <Tbody>
          {leaves.map((leave) => (
            <Tr key={leave.leave_id} _hover={{ bg: 'gray.50' }}>
              <Td>
                <HStack>
                  <Avatar size="sm" name={`${leave.first_name} ${leave.last_name}`} />
                  <Box>
                    <Text fontWeight="medium">{leave.first_name} {leave.last_name}</Text>
                    <Text fontSize="sm" color="gray.600">{leave.designation}</Text>
                  </Box>
                </HStack>
              </Td>
              <Td>{leave.department}</Td>
              <Td>
                <Text textTransform="capitalize">
                  {leaveLabel(leave.leave_type)}
                </Text>
              </Td>
              <Td>{formatDate(leave.start_date)}</Td>
              <Td>{formatDate(leave.end_date)}</Td>
              <Td>{calculateDuration(leave.start_date, leave.end_date)} days</Td>
              <Td>
                <Badge colorScheme={getStatusColor(leave.status)} textTransform="capitalize">
                  {leave.status}
                </Badge>
              </Td>
              <Td>{formatDate(leave.created_at)}</Td>
              {showActions && (
                <Td>
                  <HStack spacing={2}>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<ViewIcon />}
                      onClick={() => onViewDetails(leave)}
                    >
                      View
                    </Button>
                    <Menu>
                      <MenuButton
                        as={IconButton}
                        size="sm"
                        icon={<ChevronDownIcon />}
                        variant="outline"
                      />
                      <MenuList>
                        <MenuItem
                          icon={<CheckIcon color="green.500" />}
                          onClick={() => onStatusUpdate(leave.leave_id, 'approved')}
                        >
                          Approve
                        </MenuItem>
                        <MenuItem
                          icon={<CloseIcon color="red.500" />}
                          onClick={() => onStatusUpdate(leave.leave_id, 'rejected')}
                        >
                          Reject
                        </MenuItem>
                      </MenuList>
                    </Menu>
                  </HStack>
                </Td>
              )}
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Box>
  );
};

// Leave Details Component
const LeaveDetails = ({ leave, onStatusUpdate, updating }) => {
  const [adminNotes, setAdminNotes] = useState('');

  return (
    <VStack spacing={4} align="stretch">
      {/* Employee Information */}
      <Card variant="outline">
        <CardBody>
          <Heading size="md" mb={4}>Employee Information</Heading>
          <Grid templateColumns="repeat(2, 1fr)" gap={4}>
            <Box>
              <Text fontSize="sm" color="gray.600">Name</Text>
              <Text fontWeight="medium">{leave.first_name} {leave.last_name}</Text>
            </Box>
            <Box>
              <Text fontSize="sm" color="gray.600">Department</Text>
              <Text fontWeight="medium">{leave.department}</Text>
            </Box>
            <Box>
              <Text fontSize="sm" color="gray.600">Designation</Text>
              <Text fontWeight="medium">{leave.designation}</Text>
            </Box>
            <Box>
              <Text fontSize="sm" color="gray.600">Employee ID</Text>
              <Text fontWeight="medium">{leave.employee_id}</Text>
            </Box>
          </Grid>
        </CardBody>
      </Card>

      {/* Leave Details */}
      <Card variant="outline">
        <CardBody>
          <Heading size="md" mb={4}>Leave Details</Heading>
          <Grid templateColumns="repeat(2, 1fr)" gap={4}>
            <Box>
              <Text fontSize="sm" color="gray.600">Leave Type</Text>
              <Text fontWeight="medium" textTransform="capitalize">
                {leaveLabel(leave.leave_type)}
              </Text>
            </Box>
            <Box>
              <Text fontSize="sm" color="gray.600">Duration</Text>
              <Text fontWeight="medium">
                {calculateDuration(leave.start_date, leave.end_date)} days
              </Text>
            </Box>
            <Box>
              <Text fontSize="sm" color="gray.600">Start Date</Text>
              <Text fontWeight="medium">{formatDate(leave.start_date)}</Text>
            </Box>
            <Box>
              <Text fontSize="sm" color="gray.600">End Date</Text>
              <Text fontWeight="medium">{formatDate(leave.end_date)}</Text>
            </Box>
            <Box gridColumn="span 2">
              <Text fontSize="sm" color="gray.600">Notes</Text>
              <Text fontWeight="medium">{leave.notes || 'No additional notes'}</Text>
            </Box>
          </Grid>
        </CardBody>
      </Card>

      {/* Admin Actions */}
      {leave.status === 'pending' && (
        <Card variant="outline">
          <CardBody>
            <Heading size="md" mb={4}>Admin Action</Heading>
            <VStack spacing={4}>
              <Textarea
                placeholder="Add notes for your decision (optional)"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                rows={3}
              />
              <HStack spacing={3} width="100%">
                <Button
                  flex={1}
                  colorScheme="green"
                  leftIcon={<CheckIcon />}
                  onClick={() => onStatusUpdate(leave.leave_id, 'approved', adminNotes)}
                  isLoading={updating}
                  loadingText="Approving..."
                >
                  Approve Leave
                </Button>
                <Button
                  flex={1}
                  colorScheme="red"
                  leftIcon={<CloseIcon />}
                  onClick={() => onStatusUpdate(leave.leave_id, 'rejected', adminNotes)}
                  isLoading={updating}
                  loadingText="Rejecting..."
                >
                  Reject Leave
                </Button>
              </HStack>
            </VStack>
          </CardBody>
        </Card>
      )}
    </VStack>
  );
};

const LEAVE_LABELS = {
  sick: "Sick Leave (SL)",
  earned: "Earned Leave (EL)",
  optional: "Optional Holiday (OH)",
  lop: "Loss of Pay (LOP)",
};
const leaveLabel = (type) => LEAVE_LABELS[type] || type.replace(/_/g, " ");

// Helper functions
const getStatusColor = (status) => {
  const colors = {
    pending: 'yellow',
    approved: 'green',
    rejected: 'red',
    cancelled: 'gray'
  };
  return colors[status] || 'gray';
};

const formatDate = (dateString) => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

const calculateDuration = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const timeDiff = end.getTime() - start.getTime();
  return (timeDiff / (1000 * 3600 * 24)) + 1;
};

export default AdminLeaveManagement;