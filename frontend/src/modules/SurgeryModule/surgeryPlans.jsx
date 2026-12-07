// src/modules/SurgeryModule/surgeryPlans.jsx
import React, { useState, useEffect } from 'react';
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  FormControl,
  FormLabel,
  FormHelperText,
  Input,
  Select,
  Textarea,
  VStack,
  Box,
  Text,
  Heading,
  Badge,
  Alert,
  AlertIcon,
  SimpleGrid,
  useToast,
  IconButton,
  Flex,
  Spinner,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Stat,
  StatLabel,
  StatNumber,
  StatGroup,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Container,
  AlertTitle,
  AlertDescription  
} from '@chakra-ui/react';
import { AddIcon, DeleteIcon, CheckCircleIcon, WarningIcon, TimeIcon, CalendarIcon } from '@chakra-ui/icons';
import axios from 'axios';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import { CARD_BOX, SurgeryPageHeader } from './surgeryUiTheme';

const API_BASE_URL = import.meta.env.VITE_API_URL;

// Main Surgery Scheduler Component
const SurgeryScheduler = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const toast = useToast();

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/surgery-clearance/orders/grouped`);
      if (response.data.success) {
        setOrders(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch surgery orders',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const getClearanceStatusColor = (status) => {
    switch (status) {
      case 'Cleared': return 'green';
      case 'Not Cleared': return 'red';
      case 'Pending': return 'yellow';
      default: return 'gray';
    }
  };

  const getClearanceStatusIcon = (status) => {
    switch (status) {
      case 'Cleared': return CheckCircleIcon;
      case 'Not Cleared': return WarningIcon;
      default: return TimeIcon;
    }
  };

  const handleScheduleClick = (order) => {
    setSelectedOrder(order);
    setShowScheduleForm(true);
  };

  const handleScheduleComplete = () => {
    setShowScheduleForm(false);
    setSelectedOrder(null);
    toast({
      title: 'Success',
      description: 'Surgery scheduled successfully',
      status: 'success',
      duration: 5000,
      isClosable: true,
    });
    fetchOrders();
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" h="100vh">
        <Spinner size="xl" color="brand.500" />
      </Flex>
    );
  }

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header */}
        <SurgeryPageHeader
          title="Surgery Management"
          count={orders.length}
          subtitle="Review patient clearances and schedule surgeries"
        />

        {/* Statistics */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px">
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Total Orders</Text>
            <Text fontSize="22px" fontWeight="700" color="#1a73e8" mt={1}>{orders.length}</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Fully Cleared</Text>
            <Text fontSize="22px" fontWeight="700" color="#27ae60" mt={1}>
              {orders.filter(order => order.clearances?.every(c => c.clearance_status === 'Cleared')).length}
            </Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Pending Clearances</Text>
            <Text fontSize="22px" fontWeight="700" color="#d97706" mt={1}>
              {orders.filter(order => order.clearances?.some(c => c.clearance_status !== 'Cleared')).length}
            </Text>
          </Box>
        </SimpleGrid>

      {/* Orders Accordion */}
      <Accordion allowMultiple>
        {orders.map((order) => {
          const allCleared = order.clearances?.every(c => c.clearance_status === 'Cleared');
          
          return (
            <AccordionItem
              key={order.order_id}
              bg="white"
              mb={4}
              borderRadius="lg"
              border="1px solid"
              borderColor="gray.200"
              overflow="hidden"
            >
              <AccordionButton _hover={{ bg: 'gray.50' }} py={4} px={6}>
                <Box flex="1" textAlign="left">
                  <Flex align="center" justify="space-between" wrap="wrap" gap={3}>
                    <Box>
                      <Heading size="md" color="gray.800">
                        {order.patient_first_name} {order.patient_last_name}
                      </Heading>
                      <Text fontSize="sm" color="gray.600" mt={1}>
                        Order #{order.order_id} • {order.surgery_name}
                      </Text>
                    </Box>
                    <Flex align="center" gap={3}>
                      <Badge
                        colorScheme={order.surgery_type === 'Major' ? 'purple' : 'blue'}
                        fontSize="sm"
                        px={2}
                        py={1}
                        borderRadius="md"
                      >
                        {order.surgery_type}
                      </Badge>
                      <Badge
                        colorScheme={allCleared ? 'green' : 'yellow'}
                        fontSize="sm"
                        px={2}
                        py={1}
                        borderRadius="md"
                      >
                        {allCleared ? 'Ready for Surgery' : 'Pending Clearances'}
                      </Badge>
                      <AccordionIcon />
                    </Flex>
                  </Flex>
                </Box>
              </AccordionButton>

              <AccordionPanel pb={4} px={6}>
                <Tabs variant="soft-rounded" colorScheme="brand">
                  <TabList mb={4}>
                    <Tab>Clearances</Tab>
                    <Tab>Schedule Surgery</Tab>
                  </TabList>

                  <TabPanels>
                    <TabPanel px={0}>
                      <Box>
                        <Text fontWeight="semibold" mb={3} color="gray.700">
                          Patient Clearances:
                        </Text>
                        {order.clearances?.map((clearance) => (
                          <Flex
                            key={clearance.clearance_id}
                            p={4}
                            bg={clearance.clearance_status === 'Cleared' ? 'green.50' : 'red.50'}
                            borderRadius="md"
                            mb={3}
                            align="flex-start"
                            gap={3}
                          >
                            <IconButton
                              icon={React.createElement(getClearanceStatusIcon(clearance.clearance_status))}
                              color={clearance.clearance_status === 'Cleared' ? 'green.500' : 'red.500'}
                              variant="ghost"
                              size="sm"
                              aria-label="Status"
                            />
                            <Box flex="1">
                              <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
                                <Text fontWeight="semibold" color="gray.800">
                                  {clearance.clearance_type}
                                </Text>
                                <Badge
                                  colorScheme={getClearanceStatusColor(clearance.clearance_status)}
                                  fontSize="xs"
                                >
                                  {clearance.clearance_status}
                                </Badge>
                              </Flex>
                              {clearance.remarks && (
                                <Text fontSize="sm" color="gray.600" mt={1}>
                                  {clearance.remarks}
                                </Text>
                              )}
                              <Flex gap={3} mt={2} fontSize="xs" color="gray.500">
                                <Text>Created by: {clearance.created_by}</Text>
                                <Text>Updated by: {clearance.updated_by}</Text>
                              </Flex>
                            </Box>
                          </Flex>
                        ))}
                      </Box>
                    </TabPanel>

                    <TabPanel px={0}>
                      {allCleared ? (
                        <Box>
                          <Alert status="success" mb={4} borderRadius="md">
                            <AlertIcon />
                            <Box flex="1">
                              <AlertTitle>Ready for Scheduling!</AlertTitle>
                              <AlertDescription display="block">
                                All clearances have been obtained. You can now schedule the surgery.
                              </AlertDescription>
                            </Box>
                          </Alert>
                          <Button
                            colorScheme="brand"
                            size="lg"
                            leftIcon={<CalendarIcon />}
                            onClick={() => handleScheduleClick(order)}
                            w="full"
                          >
                            Schedule Surgery
                          </Button>
                        </Box>
                      ) : (
                        <Alert status="warning" borderRadius="md">
                          <AlertIcon />
                          <Box flex="1">
                            <AlertTitle>Clearances Required</AlertTitle>
                            <AlertDescription display="block">
                              Please ensure all clearances are marked as "Cleared" before scheduling surgery.
                            </AlertDescription>
                          </Box>
                        </Alert>
                      )}
                    </TabPanel>
                  </TabPanels>
                </Tabs>
              </AccordionPanel>
            </AccordionItem>
          );
        })}
      </Accordion>

      {orders.length === 0 && !loading && (
        <Box textAlign="center" py={12}>
          <Text color="gray.500">No surgery orders found</Text>
        </Box>
      )}

      {/* Schedule Form Modal */}
      {showScheduleForm && selectedOrder && (
        <SurgeryScheduleForm
          order={selectedOrder}
          onClose={() => setShowScheduleForm(false)}
          onSuccess={handleScheduleComplete}
        />
      )}
      </VStack>
    </Box>
  );
};

// Surgery Schedule Form Component
const SurgeryScheduleForm = ({ order, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [surgeries, setSurgeries] = useState([]);
  const toast = useToast();

  // Form state with safe default values - auto-populate surgery_id from order
  const [formData, setFormData] = useState({
    order_id: order?.order_id || null,
    patient_id: order?.patient_id || null,
    surgery_id: order?.surgery_id ? String(order.surgery_id) : '',
    planned_surgery_date: new Date(),
    estimated_duration_minutes: 60,
    pre_op_instructions: '',
    post_op_instructions: '',
    complexity_level: 'Medium',
    room_id: '',
    scheduled_start_time: new Date(),
    scheduled_end_time: new Date(new Date().getTime() + 60 * 60 * 1000),
    team_members: [],
    created_by: 1,
  });

  const [teamMember, setTeamMember] = useState({
    employee_id: '',
    is_primary: false,
    notes: '',
  });

  useEffect(() => {
    if (!order) {
      toast({
        title: 'Error',
        description: 'Order data is missing',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      onClose();
      return;
    }
    
    // Auto-set complexity level based on surgery type
    const complexityLevel = order?.surgery_type === 'Major' ? 'High' : order?.surgery_type === 'Minor' ? 'Low' : 'Medium';
    setFormData(prev => ({
      ...prev,
      complexity_level: complexityLevel
    }));
    
    fetchMasterData();
  }, [order]);

  const fetchMasterData = async () => {
    try {
      // Mock data for development if API endpoints don't exist
      setRooms([
        // { room_id: 1, room_name: 'OT-1', room_type: 'General Surgery' },
        // { room_id: 2, room_name: 'OT-2', room_type: 'Cardiac Surgery' },
        // { room_id: 3, room_name: 'OT-3', room_type: 'Orthopedic Surgery' },
      ]);

      setDepartments([
        // { dept_id: 1, department: 'Surgery' },
        // { dept_id: 2, department: 'Anesthesia' },
        // { dept_id: 3, department: 'Nursing' },
      ]);

      setSurgeries([
        // { surgery_id: 1, surgery_name: 'Hernia Repair', surgery_type: 'Minor' },
        // { surgery_id: 2, surgery_name: 'Appendectomy', surgery_type: 'Minor' },
        // { surgery_id: 3, surgery_name: 'Knee Replacement', surgery_type: 'Major' },
        // { surgery_id: 4, surgery_name: 'Heart Bypass', surgery_type: 'Major' },
      ]);

      // Try to fetch real data if available
      try {
        const roomsRes = await axios.get(`${API_BASE_URL}/rooms-master/operation-theater`);
        if (Array.isArray(roomsRes.data)) {
          setRooms(roomsRes.data);
        } else if (roomsRes.data.success) {
          setRooms(roomsRes.data.data);
        }
      } catch (e) { console.log('Using mock rooms data'); }

      try {
        const departmentsRes = await axios.get(`${API_BASE_URL}/departments`);
        if (departmentsRes.data.departments && Array.isArray(departmentsRes.data.departments)) {
          setDepartments(departmentsRes.data.departments);
        } else if (Array.isArray(departmentsRes.data)) {
          setDepartments(departmentsRes.data);
        }
      } catch (e) { console.log('Using mock departments data'); }

      try {
        const surgeryRes = await axios.get(`${API_BASE_URL}/surgery-master`);
        if (surgeryRes.data.success) setSurgeries(surgeryRes.data.data);
      } catch (e) { console.log('Using mock surgeries data'); }

    } catch (error) {
      console.error('Error fetching master data:', error);
    }
  };

  // Fetch employees based on selected department
  const handleDepartmentChange = async (e) => {
    const department = e.target.value;
    setSelectedDepartment(department);
    setEmployees([]);
    setTeamMember({ ...teamMember, employee_id: '' });

    if (!department) return;

    setLoadingEmployees(true);
    try {
      const employeesRes = await axios.get(`${API_BASE_URL}/employees/department/list?department=${department}`);
      if (employeesRes.data.success) {
        setEmployees(employeesRes.data.data);
      }
    } catch (error) {
      console.error('Error fetching employees:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch employees for this department',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleStartTimeChange = (date) => {
    setFormData(prev => ({ ...prev, scheduled_start_time: date }));
    const endTime = new Date(date.getTime() + formData.estimated_duration_minutes * 60 * 1000);
    setFormData(prev => ({ ...prev, scheduled_end_time: endTime }));
  };

  const handleDurationChange = (value) => {
    const duration = parseInt(value) || 0;
    setFormData(prev => ({ ...prev, estimated_duration_minutes: duration }));
    const endTime = new Date(formData.scheduled_start_time.getTime() + duration * 60 * 1000);
    setFormData(prev => ({ ...prev, scheduled_end_time: endTime }));
  };

  const addTeamMember = () => {
    if (!teamMember.employee_id) {
      toast({
        title: 'Error',
        description: 'Please select a team member',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const selectedEmployee = employees.find(emp => emp.employee_id === parseInt(teamMember.employee_id));
    
    setFormData(prev => ({
      ...prev,
      team_members: [...prev.team_members, {
        employee_id: parseInt(teamMember.employee_id),
        employee_name: selectedEmployee?.full_name || selectedEmployee?.name || 'Unknown',
        role: selectedEmployee?.designation || selectedEmployee?.role || 'Staff',
        department: selectedDepartment,
        is_primary: teamMember.is_primary,
        notes: teamMember.notes,
      }]
    }));

    setTeamMember({
      employee_id: '',
      is_primary: false,
      notes: '',
    });
  };

  const removeTeamMember = (index) => {
    setFormData(prev => ({
      ...prev,
      team_members: prev.team_members.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async () => {
    if (!formData.surgery_id) {
      toast({ title: 'Validation Error', description: 'Please select a surgery', status: 'error', duration: 3000 });
      return;
    }
    if (!formData.room_id) {
      toast({ title: 'Validation Error', description: 'Please select an operating room', status: 'error', duration: 3000 });
      return;
    }
    if (formData.team_members.length === 0) {
      toast({ title: 'Validation Error', description: 'Please add at least one team member', status: 'error', duration: 3000 });
      return;
    }

    const hasPrimary = formData.team_members.some(member => member.is_primary);
    if (!hasPrimary) {
      toast({ title: 'Validation Error', description: 'Please designate a primary surgeon', status: 'error', duration: 3000 });
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...formData,
        team_members: formData.team_members.map(({ employee_id, is_primary, notes }) => ({
          employee_id, is_primary, notes
        })),
      };

      const response = await axios.post(`${API_BASE_URL}/surgery-plans`, payload);
      
      if (response.data.success) {
        toast({ title: 'Success', description: 'Surgery scheduled successfully!', status: 'success', duration: 5000 });
        onSuccess();
      }
    } catch (error) {
      console.error('Error scheduling surgery:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to schedule surgery',
        status: 'error',
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  if (!order) return null;

  return (
    <Modal isOpen={true} onClose={onClose} size="xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent maxW="900px">
        <ModalHeader bg="brand.500" color="white" borderTopRadius="md">
          Schedule Surgery
          <Text fontSize="sm" fontWeight="normal" mt={1}>
            Patient: {order.patient_first_name} {order.patient_last_name}
          </Text>
        </ModalHeader>
        <ModalCloseButton color="white" />
        
        <ModalBody py={6}>
          <VStack spacing={6} align="stretch">
            {/* Surgery Details */}
            <Box>
              <Heading size="sm" mb={4} color="gray.700">Surgery Details</Heading>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <FormControl isRequired>
                  <FormLabel>Surgery Type</FormLabel>
                  <Select 
                    name="surgery_id" 
                    value={formData.surgery_id} 
                    onChange={handleInputChange} 
                    placeholder="Select surgery"
                    isDisabled={!!formData.surgery_id}
                  >
                    {surgeries.map(surgery => (
                      <option key={surgery.surgery_id} value={surgery.surgery_id}>
                        {surgery.surgery_name} - {surgery.surgery_type}
                      </option>
                    ))}
                  </Select>
                  {formData.surgery_id && (
                    <FormHelperText>Auto-selected from surgery order</FormHelperText>
                  )}
                </FormControl>

                <FormControl>
                  <FormLabel>Complexity Level</FormLabel>
                  <Select name="complexity_level" value={formData.complexity_level} onChange={handleInputChange}>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Estimated Duration (minutes)</FormLabel>
                  <Input
                    type="number"
                    name="estimated_duration_minutes"
                    value={formData.estimated_duration_minutes}
                    onChange={(e) => handleDurationChange(e.target.value)}
                    min={15}
                    max={480}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Planned Surgery Date</FormLabel>
                  <DatePicker
                    selected={formData.planned_surgery_date}
                    onChange={(date) => setFormData(prev => ({ ...prev, planned_surgery_date: date }))}
                    showTimeSelect
                    dateFormat="MMMM d, yyyy h:mm aa"
                    timeFormat="HH:mm"
                    timeIntervals={15}
                    className="chakra-input"
                  />
                </FormControl>
              </SimpleGrid>
            </Box>

            {/* Schedule Details */}
            <Box>
              <Heading size="sm" mb={4} color="gray.700">Schedule Details</Heading>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <FormControl isRequired>
                  <FormLabel>Operating Room</FormLabel>
                  <Select name="room_id" value={formData.room_id} onChange={handleInputChange} placeholder="Select room">
                    {rooms.map(room => (
                      <option key={room.room_id} value={room.room_id}>
                        {room.room_name} - {room.room_type || 'Operating Room'}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Scheduled Start Time</FormLabel>
                  <DatePicker
                    selected={formData.scheduled_start_time}
                    onChange={handleStartTimeChange}
                    showTimeSelect
                    dateFormat="MMMM d, yyyy h:mm aa"
                    timeFormat="HH:mm"
                    timeIntervals={15}
                    className="chakra-input"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Scheduled End Time (Auto-calculated)</FormLabel>
                  <DatePicker
                    selected={formData.scheduled_end_time}
                    onChange={() => {}}
                    showTimeSelect
                    dateFormat="MMMM d, yyyy h:mm aa"
                    timeFormat="HH:mm"
                    disabled
                    className="chakra-input"
                  />
                  <FormHelperText>Based on duration</FormHelperText>
                </FormControl>
              </SimpleGrid>
            </Box>

            {/* Instructions */}
            <Box>
              <Heading size="sm" mb={4} color="gray.700">Instructions</Heading>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <FormControl>
                  <FormLabel>Pre-Op Instructions</FormLabel>
                  <Textarea
                    name="pre_op_instructions"
                    value={formData.pre_op_instructions}
                    onChange={handleInputChange}
                    rows={3}
                    placeholder="Enter pre-operative instructions..."
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Post-Op Instructions</FormLabel>
                  <Textarea
                    name="post_op_instructions"
                    value={formData.post_op_instructions}
                    onChange={handleInputChange}
                    rows={3}
                    placeholder="Enter post-operative instructions..."
                  />
                </FormControl>
              </SimpleGrid>
            </Box>

            {/* Team Members */}
            <Box>
              <Heading size="sm" mb={4} color="gray.700">Surgical Team</Heading>
              
              <SimpleGrid columns={{ base: 1, md: 4 }} spacing={3} mb={4}>
                <FormControl>
                  <FormLabel>Department</FormLabel>
                  <Select
                    placeholder="Select department"
                    value={selectedDepartment}
                    onChange={handleDepartmentChange}
                  >
                    {departments.map(dept => (
                      <option key={dept.dept_id} value={dept.department}>
                        {dept.department}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isDisabled={!selectedDepartment}>
                  <FormLabel>Team Member</FormLabel>
                  <Select
                    placeholder={selectedDepartment ? "Select team member" : "Select department first"}
                    value={teamMember.employee_id}
                    onChange={(e) => setTeamMember({ ...teamMember, employee_id: e.target.value })}
                    isDisabled={!selectedDepartment || loadingEmployees}
                  >
                    {employees.map(emp => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.full_name || emp.name} - {emp.designation || emp.role}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <Select
                  value={teamMember.is_primary}
                  onChange={(e) => setTeamMember({ ...teamMember, is_primary: e.target.value === 'true' })}
                >
                  <option value="false">Assistant</option>
                  <option value="true">Primary Surgeon</option>
                </Select>

                <Input
                  placeholder="Notes (optional)"
                  value={teamMember.notes}
                  onChange={(e) => setTeamMember({ ...teamMember, notes: e.target.value })}
                />

                <IconButton
                  icon={<AddIcon />}
                  onClick={addTeamMember}
                  colorScheme="brand"
                  aria-label="Add team member"
                />
              </SimpleGrid>

              {formData.team_members.length > 0 && (
                <Box borderWidth="1px" borderRadius="md" p={3} bg="gray.50">
                  <Text fontWeight="semibold" mb={2} fontSize="sm">
                    Team Members ({formData.team_members.length})
                  </Text>
                  {formData.team_members.map((member, index) => (
                    <Flex key={index} justify="space-between" align="center" p={2} bg={member.is_primary ? 'blue.50' : 'white'} borderRadius="md" mb={2}>
                      <Box>
                        <Text fontWeight="medium">{member.employee_name}</Text>
                        <Flex gap={2} mt={1}>
                          <Badge colorScheme={member.is_primary ? 'blue' : 'gray'}>{member.is_primary ? 'Primary' : 'Assistant'}</Badge>
                          <Badge colorScheme="purple" fontSize="xs">{member.department}</Badge>
                          <Badge colorScheme="teal" fontSize="xs">{member.role}</Badge>
                        </Flex>
                        {member.notes && <Text fontSize="xs" color="gray.600" mt={1}>{member.notes}</Text>}
                      </Box>
                      <IconButton icon={<DeleteIcon />} size="sm" onClick={() => removeTeamMember(index)} colorScheme="red" variant="ghost" />
                    </Flex>
                  ))}
                </Box>
              )}
            </Box>

            <Alert status="info" borderRadius="md">
              <AlertIcon />
              <Text fontSize="sm">Please ensure all team members are available during the scheduled time. At least one primary surgeon must be assigned.</Text>
            </Alert>
          </VStack>
        </ModalBody>

        <ModalFooter>
          <Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
          <Button colorScheme="brand" onClick={handleSubmit} isLoading={loading} loadingText="Scheduling...">
            Schedule Surgery
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default SurgeryScheduler;