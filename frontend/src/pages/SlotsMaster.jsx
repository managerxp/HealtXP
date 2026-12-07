import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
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
  useDisclosure,
  useToast,
  Stack,
  HStack,
  Text,
  Badge,
  Checkbox,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useColorModeValue,
  Alert,
  AlertIcon,
  VStack,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  IconButton,
  SimpleGrid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
} from '@chakra-ui/react';
import { AddIcon, DeleteIcon, ChevronDownIcon, ChevronRightIcon, TimeIcon, LockIcon, UnlockIcon, EditIcon } from '@chakra-ui/icons';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL ;

const MasterData = () => {
  const [slots, setSlots] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [filteredDoctors, setFilteredDoctors] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [timeExceedError, setTimeExceedError] = useState('');
  const [expandedSlots, setExpandedSlots] = useState([]);
  const [slotTimeFields, setSlotTimeFields] = useState([]);
  const [timeOverlapError, setTimeOverlapError] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);
  const toast = useToast();

  // Modal states
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const { isOpen: isReserveOpen, onOpen: onReserveOpen, onClose: onReserveClose } = useDisclosure();
  const [deleteId, setDeleteId] = useState(null);
  const [selectedSlotForReservation, setSelectedSlotForReservation] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    emp_id: '',
    date: '',
    start_time: '',
    end_time: '',
    total_slots: 1,
    reserved_slots: 0
  });

  // Slot types
  const slotTypes = [
    { value: 'OPD', label: 'OPD Consultation' },
    { value: 'ROUNDS', label: 'Ward Rounds' },
    { value: 'INPATIENT', label: 'Inpatient Care' },
    { value: 'OTT', label: 'Operation Theater Time' },
    { value: 'EMERGENCY', label: 'Emergency' },
    { value: 'OTHER', label: 'Other' }
  ];

  // Fetch all slots
  const fetchSlots = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${API_BASE_URL}/slots`);
      setSlots(Array.isArray(response.data.data) ? response.data.data : []);
    } catch (error) {
      toast({
        title: 'Error fetching slots',
        description: error.response?.data?.message || 'Failed to fetch slots',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setSlots([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch departments
  const fetchDepartments = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/departments`);
      console.log('Departments API response:', response.data);
      const departmentsData = response.data.departments || [];
      setDepartments(Array.isArray(departmentsData) ? departmentsData : []);
    } catch (error) {
      console.error('Error fetching departments:', error);
      toast({
        title: 'Error fetching departments',
        description: error.response?.data?.message || 'Failed to fetch departments',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setDepartments([]);
    }
  };

  // Fetch all doctors
  const fetchAllDoctors = async () => {
    try {
      setIsLoadingDoctors(true);
      const response = await axios.get(`${API_BASE_URL}/employees/doctors/all`);
      console.log('Doctors API response:', response.data);
      const doctorsData = response.data.doctors || [];
      setDoctors(Array.isArray(doctorsData) ? doctorsData : []);
    } catch (error) {
      console.error('Error fetching doctors:', error);
      toast({
        title: 'Error fetching doctors',
        description: error.response?.data?.message || 'Failed to fetch doctors',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setDoctors([]);
    } finally {
      setIsLoadingDoctors(false);
    }
  };

  // Filter doctors by department
  const filterDoctorsByDepartment = (departmentName) => {
    if (!departmentName) {
      setFilteredDoctors([]);
      return;
    }

    const filtered = doctors.filter(doctor => 
      doctor.department && doctor.department.toLowerCase() === departmentName.toLowerCase()
    );
    setFilteredDoctors(filtered);
  };

  // Get department name by ID
  const getDepartmentNameById = (deptId) => {
    const department = departments.find(dept => dept.dept_id === parseInt(deptId));
    return department ? department.department : '';
  };

  // Fetch doctor's shift details
  const fetchDoctorShiftDetails = async (doctorId, selectedDate) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/shifts/doctor-shift-details`);
      const shifts = response.data.doctor_shift_details || [];
      
      const selectedDateObj = selectedDate ? new Date(selectedDate) : new Date();
      const formattedSelectedDate = selectedDateObj.toISOString().split('T')[0];
      
      const doctorShift = shifts.find(shift => 
        shift.employee_id === parseInt(doctorId) && 
        shift.date.startsWith(formattedSelectedDate)
      );

      if (doctorShift) {
        setFormData(prev => ({
          ...prev,
          start_time: formatTimeForInput(doctorShift.shift_start) || '',
          end_time: formatTimeForInput(doctorShift.shift_end) || ''
        }));
      } else {
        setFormData(prev => ({
          ...prev,
          start_time: '09:00',
          end_time: '17:00'
        }));
      }
    } catch (error) {
      console.error('Error fetching doctor shift details:', error);
      setFormData(prev => ({
        ...prev,
        start_time: '09:00',
        end_time: '17:00'
      }));
    }
  };

  // Helper function to format time for input field (HH:MM)
  const formatTimeForInput = (timeString) => {
    if (!timeString) return '';
    return timeString.split(':').slice(0, 2).join(':');
  };

  // Initialize slot time fields when total_slots changes
  useEffect(() => {
    if (formData.total_slots > 0) {
      const newSlotTimeFields = [];
      const availableTime = calculateAvailableTime();
      
      for (let i = 0; i < formData.total_slots; i++) {
        if (slotTimeFields[i]) {
          newSlotTimeFields.push(slotTimeFields[i]);
        } else {
          // Calculate default start and end times based on equal division of available time
          const slotDuration = availableTime / formData.total_slots;
          const slotStartMinutes = i * slotDuration;
          const slotEndMinutes = (i + 1) * slotDuration;
          
          const startTime = calculateTimeFromMinutes(slotStartMinutes);
          const endTime = calculateTimeFromMinutes(slotEndMinutes);

          newSlotTimeFields.push({
            slot_number: i + 1,
            start_time: startTime,
            end_time: endTime,
            slot_type: 'OPD',
            is_reserved: false
          });
        }
      }
      setSlotTimeFields(newSlotTimeFields.slice(0, formData.total_slots));
    }
  }, [formData.total_slots, formData.start_time, formData.end_time]);

  // Calculate available time in minutes
  const calculateAvailableTime = () => {
    const { start_time, end_time } = formData;
    if (!start_time || !end_time) return 0;

    const [startHours, startMinutes] = start_time.split(':').map(Number);
    const [endHours, endMinutes] = end_time.split(':').map(Number);
    
    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;
    
    return Math.max(0, endTotalMinutes - startTotalMinutes);
  };

  // Calculate time from minutes
  const calculateTimeFromMinutes = (totalMinutes) => {
    const { start_time } = formData;
    if (!start_time) return '';

    const [startHours, startMinutes] = start_time.split(':').map(Number);
    const startTotalMinutes = startHours * 60 + startMinutes;
    
    const finalMinutes = startTotalMinutes + totalMinutes;
    const hours = Math.floor(finalMinutes / 60);
    const minutes = finalMinutes % 60;
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  // Update reserved_slots count when individual slot reservations change
  useEffect(() => {
    const reservedCount = slotTimeFields.filter(slot => slot.is_reserved).length;
    setFormData(prev => ({
      ...prev,
      reserved_slots: reservedCount
    }));
  }, [slotTimeFields]);

  // Validate time slots for overlaps and ordering
  const validateTimeSlots = () => {
    const { start_time, end_time } = formData;
    
    if (!start_time || !end_time) {
      return { isValid: false, error: 'Start and end time are required' };
    }

    // Convert main times to minutes for calculation
    const [startHours, startMinutes] = start_time.split(':').map(Number);
    const [endHours, endMinutes] = end_time.split(':').map(Number);
    
    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;
    
    const availableTime = endTotalMinutes - startTotalMinutes;
    
    if (availableTime <= 0) {
      return { isValid: false, error: 'End time must be after start time' };
    }

    // Validate individual slots
    let previousEndTime = startTotalMinutes;
    const errors = [];

    for (let i = 0; i < slotTimeFields.length; i++) {
      const slot = slotTimeFields[i];
      
      if (!slot.start_time || !slot.end_time) {
        errors.push(`Slot ${i + 1}: Both start and end time are required`);
        continue;
      }

      const [slotStartHours, slotStartMinutes] = slot.start_time.split(':').map(Number);
      const [slotEndHours, slotEndMinutes] = slot.end_time.split(':').map(Number);
      
      const slotStartTotal = slotStartHours * 60 + slotStartMinutes;
      const slotEndTotal = slotEndHours * 60 + slotEndMinutes;

      // Check if slot is within main time range
      if (slotStartTotal < startTotalMinutes || slotEndTotal > endTotalMinutes) {
        errors.push(`Slot ${i + 1}: Time must be within ${start_time} - ${end_time}`);
      }

      // Check if end time is after start time
      if (slotEndTotal <= slotStartTotal) {
        errors.push(`Slot ${i + 1}: End time must be after start time`);
      }

      // Check for overlaps with previous slots
      if (slotStartTotal < previousEndTime) {
        errors.push(`Slot ${i + 1}: Overlaps with previous slot`);
      }

      previousEndTime = slotEndTotal;
    }

    if (errors.length > 0) {
      return { isValid: false, error: errors.join(', ') };
    }

    return { isValid: true, error: '' };
  };

  useEffect(() => {
    fetchSlots();
    fetchDepartments();
    fetchAllDoctors();
  }, []);

  // Filter doctors when department changes
  useEffect(() => {
    if (selectedDepartment) {
      const departmentName = getDepartmentNameById(selectedDepartment);
      filterDoctorsByDepartment(departmentName);
    } else {
      setFilteredDoctors([]);
      setSelectedDoctor('');
      setFormData(prev => ({ ...prev, emp_id: '' }));
    }
  }, [selectedDepartment, doctors]);

  useEffect(() => {
    if (formData.emp_id && formData.date) {
      fetchDoctorShiftDetails(formData.emp_id, formData.date);
    }
  }, [formData.emp_id, formData.date]);

  // Validate time whenever form data or slot times change
  useEffect(() => {
    const validation = validateTimeSlots();
    setTimeExceedError(validation.error);
    setTimeOverlapError(validation.error);
  }, [formData.start_time, formData.end_time, slotTimeFields]);

  const handleDepartmentChange = (e) => {
    const departmentId = e.target.value;
    setSelectedDepartment(departmentId);
    setSelectedDoctor('');
    setFormData(prev => ({
      ...prev,
      emp_id: ''
    }));
  };

  const handleDoctorChange = (e) => {
    const emp_id = e.target.value;
    setSelectedDoctor(emp_id);
    setFormData(prev => ({
      ...prev,
      emp_id
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'total_slots' || name === 'reserved_slots' 
        ? parseInt(value) 
        : value
    }));
  };

  const handleSlotTimeChange = (index, field, value) => {
    const updatedSlots = [...slotTimeFields];
    updatedSlots[index] = {
      ...updatedSlots[index],
      [field]: value
    };

    setSlotTimeFields(updatedSlots);
  };

  const handleSlotTypeChange = (index, slotType) => {
    const updatedSlots = [...slotTimeFields];
    updatedSlots[index] = {
      ...updatedSlots[index],
      slot_type: slotType
    };
    setSlotTimeFields(updatedSlots);
  };

  // Toggle reserved status for a specific slot
  const toggleSlotReserved = (index) => {
    const updatedSlots = [...slotTimeFields];
    updatedSlots[index].is_reserved = !updatedSlots[index].is_reserved;
    setSlotTimeFields(updatedSlots);
  };

  const handleDateChange = (e) => {
    const date = e.target.value;
    setSelectedDate(date);
    setFormData(prev => ({
      ...prev,
      date
    }));
  };

  // Open modal for editing an existing slot
  const handleEdit = (slot) => {
    setIsEditMode(true);
    setEditingSlotId(slot.slot_id);
    
    // Parse time_slots if it's a string
    const timeSlots = typeof slot.time_slots === 'string' 
      ? JSON.parse(slot.time_slots) 
      : slot.time_slots;

    // Set form data
    setFormData({
      emp_id: slot.emp_id,
      date: new Date(slot.date).toISOString().split('T')[0],
      start_time: formatTimeForInput(timeSlots[0]?.start_time) || '09:00',
      end_time: formatTimeForInput(timeSlots[timeSlots.length - 1]?.end_time) || '17:00',
      total_slots: slot.total_slots,
      reserved_slots: slot.reserved_slots
    });

    // Set selected doctor and date
    setSelectedDoctor(slot.emp_id);
    setSelectedDate(new Date(slot.date).toISOString().split('T')[0]);

    // For editing, we need to find the department of the doctor
    const doctor = doctors.find(d => d.employee_id === parseInt(slot.emp_id));
    if (doctor && doctor.department) {
      // Find the department ID by department name
      const department = departments.find(dept => 
        dept.department.toLowerCase() === doctor.department.toLowerCase()
      );
      if (department) {
        setSelectedDepartment(department.dept_id.toString());
      }
    }

    // Set slot time fields
    const formattedSlotTimes = timeSlots.map(slot => ({
      slot_number: slot.slot_number,
      start_time: formatTimeForInput(slot.start_time),
      end_time: formatTimeForInput(slot.end_time),
      slot_type: slot.slot_type || 'OPD',
      is_reserved: slot.is_reserved || false
    }));

    setSlotTimeFields(formattedSlotTimes);
    onOpen();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate time slots
    const validation = validateTimeSlots();
    if (!validation.isValid) {
      toast({
        title: 'Validation Error',
        description: validation.error,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
      return;
    }

    try {
      // Prepare data for backend with individual time slots
      const slotData = {
        emp_id: formData.emp_id,
        date: formData.date,
        start_time: formData.start_time + ':00',
        end_time: formData.end_time + ':00',
        total_slots: formData.total_slots,
        reserved_slots: formData.reserved_slots || 0,
        time_slots: slotTimeFields.map((slot, index) => ({
          slot_number: index + 1,
          start_time: slot.start_time + ':00',
          end_time: slot.end_time + ':00',
          slot_type: slot.slot_type || 'OPD',
          is_available: true,
          is_reserved: slot.is_reserved || false
        }))
      };

      console.log('Sending slot data:', slotData);

      if (isEditMode) {
        // Update existing slot
        await axios.put(`${API_BASE_URL}/slots/update/${editingSlotId}`, slotData);
        toast({
          title: 'Slot updated successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      } else {
        // Create new slot
        await axios.post(`${API_BASE_URL}/slots/slots`, slotData);
        toast({
          title: 'Slots created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      }
      
      onClose();
      fetchSlots();
      resetForm();
    } catch (error) {
      console.error('Error saving slots:', error);
      toast({
        title: isEditMode ? 'Error updating slot' : 'Error creating slots',
        description: error.response?.data?.message || `Failed to ${isEditMode ? 'update' : 'create'} slots`,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDelete = (id) => {
    setDeleteId(id);
    onDeleteOpen();
  };

  const confirmDelete = async () => {
    try {
      await axios.delete(`${API_BASE_URL}/slots/slots/delete/${deleteId}`);
      toast({
        title: 'Slot deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      fetchSlots();
    } catch (error) {
      toast({
        title: 'Error deleting slot',
        description: error.response?.data?.message || 'Failed to delete slot',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      onDeleteClose();
      setDeleteId(null);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedSlots.length === 0) {
      toast({
        title: 'No slots selected',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      await axios.post(`${API_BASE_URL}/slots/slots/bulk-delete`, {
        slot_ids: selectedSlots
      });
      toast({
        title: 'Slots deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      setSelectedSlots([]);
      fetchSlots();
    } catch (error) {
      toast({
        title: 'Error deleting slots',
        description: error.response?.data?.message || 'Failed to delete slots',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Reserve a specific time slot
  const reserveTimeSlot = async (slotId, slotNumber) => {
    try {
      await axios.patch(`${API_BASE_URL}/slots/slots/${slotId}/reserve-time-slot`, {
        slot_number: slotNumber
      });
      toast({
        title: 'Time slot reserved successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      fetchSlots();
    } catch (error) {
      toast({
        title: 'Error reserving time slot',
        description: error.response?.data?.message || 'Failed to reserve time slot',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Release a specific time slot
  const releaseTimeSlot = async (slotId, slotNumber) => {
    try {
      await axios.patch(`${API_BASE_URL}/slots/slots/${slotId}/release-time-slot`, {
        slot_number: slotNumber
      });
      toast({
        title: 'Time slot released successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      fetchSlots();
    } catch (error) {
      toast({
        title: 'Error releasing time slot',
        description: error.response?.data?.message || 'Failed to release time slot',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Book a specific time slot
  const bookTimeSlot = async (slotId, slotNumber) => {
    try {
      await axios.patch(`${API_BASE_URL}/slots/${slotId}/book-time-slot`, {
        slot_number: slotNumber
      });
      toast({
        title: 'Time slot booked successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      fetchSlots();
    } catch (error) {
      toast({
        title: 'Error booking time slot',
        description: error.response?.data?.message || 'Failed to book time slot',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Open reservation modal for a specific slot
  const openReservationModal = (slot) => {
    setSelectedSlotForReservation(slot);
    onReserveOpen();
  };

  const resetForm = () => {
    setFormData({
      emp_id: '',
      date: '',
      start_time: '',
      end_time: '',
      total_slots: 1,
      reserved_slots: 0
    });
    setSelectedDepartment('');
    setSelectedDoctor('');
    setSelectedDate('');
    setTimeExceedError('');
    setSlotTimeFields([]);
    setTimeOverlapError('');
    setIsEditMode(false);
    setEditingSlotId(null);
  };

  const toggleSlotSelection = (id) => {
    setSelectedSlots(prev =>
      prev.includes(id)
        ? prev.filter(slotId => slotId !== id)
        : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedSlots.length === slots.length) {
      setSelectedSlots([]);
    } else {
      setSelectedSlots(slots.map(slot => slot.slot_id));
    }
  };

  const toggleSlotExpansion = (slotId) => {
    setExpandedSlots(prev =>
      prev.includes(slotId)
        ? prev.filter(id => id !== slotId)
        : [...prev, slotId]
    );
  };

  const getDoctorName = (emp_id) => {
    const doctor = doctors.find(d => d.employee_id === parseInt(emp_id));
    return doctor ? `${doctor.first_name} ${doctor.last_name}` : 'Unknown Doctor';
  };

  const getDoctorSpecialization = (emp_id) => {
    const doctor = doctors.find(d => d.employee_id === parseInt(emp_id));
    return doctor ? doctor.specialization : '';
  };

  const getDoctorDepartment = (emp_id) => {
    const doctor = doctors.find(d => d.employee_id === parseInt(emp_id));
    return doctor ? doctor.department : 'Unknown Department';
  };

  const getAvailabilityBadge = (slot) => {
    const available = slot.available_slots || (slot.total_slots - (slot.reserved_slots || 0));
    if (available === 0) {
      return <Badge colorScheme="red">Fully Booked</Badge>;
    } else if (available < slot.total_slots) {
      return <Badge colorScheme="orange">{available} Available</Badge>;
    } else {
      return <Badge colorScheme="green">All Available</Badge>;
    }
  };

  const formatTime = (timeString) => {
    if (!timeString) return '';
    return timeString.split(':').slice(0, 2).join(':');
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Get first and last time slots for display
  const getTimeRange = (slot) => {
    if (!slot.time_slots || !Array.isArray(slot.time_slots) || slot.time_slots.length === 0) {
      return { first: 'N/A', last: 'N/A' };
    }
    
    const firstSlot = slot.time_slots[0];
    const lastSlot = slot.time_slots[slot.time_slots.length - 1];
    
    return {
      first: formatTime(firstSlot.start_time),
      last: formatTime(lastSlot.end_time)
    };
  };

  const getSlotTypeBadge = (slotType) => {
    const colors = {
      'OPD': 'blue',
      'ROUNDS': 'green',
      'INPATIENT': 'orange',
      'OTT': 'purple',
      'EMERGENCY': 'red',
      'OTHER': 'gray'
    };
    
    return colors[slotType] || 'gray';
  };

  const bgColor = useColorModeValue('white', 'gray.800');

  return (
    <Container maxW="container.xl" py={8}>
      <Box bg={bgColor} p={6} borderRadius="lg" boxShadow="md">
        <HStack justify="space-between" mb={6}>
          <Heading as="h1" size="lg">Appointment Slots Management</Heading>
          <Button
            leftIcon={<AddIcon />}
            colorScheme="blue"
            onClick={() => {
              resetForm();
              onOpen();
            }}
          >
            Create Slots
          </Button>
        </HStack>

        {selectedSlots.length > 0 && (
          <Box mb={4} p={3} bg="blue.50" borderRadius="md">
            <HStack justify="space-between">
              <Text>{selectedSlots.length} slot configuration(s) selected</Text>
              <Button
                size="sm"
                colorScheme="red"
                leftIcon={<DeleteIcon />}
                onClick={handleBulkDelete}
              >
                Delete Selected
              </Button>
            </HStack>
          </Box>
        )}

        <Box overflowX="auto">
          <Table variant="simple">
            <Thead>
              <Tr>
                <Th>
                  <Checkbox
                    isChecked={selectedSlots.length === slots.length && slots.length > 0}
                    isIndeterminate={selectedSlots.length > 0 && selectedSlots.length < slots.length}
                    onChange={toggleSelectAll}
                  />
                </Th>
                <Th></Th>
                <Th>Doctor</Th>
                <Th>Specialization</Th>
                <Th>Department</Th>
                <Th>Date</Th>
                <Th>Time Range</Th>
                <Th>Total Slots</Th>
                <Th>Reserved</Th>
                <Th>Available</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {slots.map((slot) => {
                const timeRange = getTimeRange(slot);
                const isExpanded = expandedSlots.includes(slot.slot_id);
                const availableSlots = slot.available_slots || (slot.total_slots - (slot.reserved_slots || 0));
                
                return (
                  <React.Fragment key={slot.slot_id}>
                    <Tr>
                      <Td>
                        <Checkbox
                          isChecked={selectedSlots.includes(slot.slot_id)}
                          onChange={() => toggleSlotSelection(slot.slot_id)}
                        />
                      </Td>
                      <Td>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleSlotExpansion(slot.slot_id)}
                        >
                          {isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
                        </Button>
                      </Td>
                      <Td>{getDoctorName(slot.emp_id)}</Td>
                      <Td>{getDoctorSpecialization(slot.emp_id)}</Td>
                      <Td>{getDoctorDepartment(slot.emp_id)}</Td>
                      <Td>{formatDate(slot.date)}</Td>
                      <Td>{timeRange.first} - {timeRange.last}</Td>
                      <Td>{slot.total_slots}</Td>
                      <Td>{slot.reserved_slots || 0}</Td>
                      <Td>{availableSlots}</Td>
                      <Td>{getAvailabilityBadge(slot)}</Td>
                      <Td>
                        <HStack spacing={2}>
                          <Button
                            size="sm"
                            colorScheme="teal"
                            leftIcon={<EditIcon />}
                            onClick={() => handleEdit(slot)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            colorScheme="purple"
                            leftIcon={<LockIcon />}
                            onClick={() => openReservationModal(slot)}
                          >
                            Manage
                          </Button>
                          <Button
                            size="sm"
                            colorScheme="red"
                            leftIcon={<DeleteIcon />}
                            onClick={() => handleDelete(slot.slot_id)}
                          >
                            Delete
                          </Button>
                        </HStack>
                      </Td>
                    </Tr>
                    
                    {isExpanded && slot.time_slots && Array.isArray(slot.time_slots) && (
                      <Tr>
                        <Td colSpan={13}>
                          <Box p={4} bg="gray.50" borderRadius="md">
                            <Text fontWeight="bold" mb={2}>Individual Time Slots:</Text>
                            <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                              {slot.time_slots.map((timeSlot, index) => (
                                <Box 
                                  key={index} 
                                  p={3} 
                                  border="1px" 
                                  borderColor={
                                    timeSlot.is_reserved ? "purple.200" : 
                                    !timeSlot.is_available ? "red.200" : "green.200"
                                  } 
                                  borderRadius="md"
                                  bg={
                                    timeSlot.is_reserved ? "purple.50" : 
                                    !timeSlot.is_available ? "red.50" : "green.50"
                                  }
                                >
                                  <HStack justify="space-between">
                                    <VStack align="start" spacing={1}>
                                      <Text fontWeight="bold">
                                        Slot {timeSlot.slot_number}
                                      </Text>
                                      <Text fontSize="sm">
                                        {formatTime(timeSlot.start_time)} - {formatTime(timeSlot.end_time)}
                                      </Text>
                                      <HStack>
                                        <Badge 
                                          colorScheme={
                                            timeSlot.is_reserved ? "purple" : 
                                            !timeSlot.is_available ? "red" : "green"
                                          }
                                        >
                                          {timeSlot.is_reserved ? "Reserved" : 
                                           !timeSlot.is_available ? "Booked" : "Available"}
                                        </Badge>
                                        <Badge colorScheme={getSlotTypeBadge(timeSlot.slot_type)}>
                                          {timeSlot.slot_type || 'OPD'}
                                        </Badge>
                                      </HStack>
                                    </VStack>
                                    <HStack>
                                      {timeSlot.is_available && !timeSlot.is_reserved && (
                                        <Button
                                          size="xs"
                                          colorScheme="purple"
                                          leftIcon={<LockIcon />}
                                          onClick={() => reserveTimeSlot(slot.slot_id, timeSlot.slot_number)}
                                        >
                                          Reserve
                                        </Button>
                                      )}
                                      {timeSlot.is_reserved && (
                                        <Button
                                          size="xs"
                                          colorScheme="orange"
                                          leftIcon={<UnlockIcon />}
                                          onClick={() => releaseTimeSlot(slot.slot_id, timeSlot.slot_number)}
                                        >
                                          Release
                                        </Button>
                                      )}
                                      {timeSlot.is_available && !timeSlot.is_reserved && (
                                        <Button
                                          size="xs"
                                          colorScheme="blue"
                                          onClick={() => bookTimeSlot(slot.slot_id, timeSlot.slot_number)}
                                        >
                                          Book
                                        </Button>
                                      )}
                                    </HStack>
                                  </HStack>
                                </Box>
                              ))}
                            </SimpleGrid>
                          </Box>
                        </Td>
                      </Tr>
                    )}
                  </React.Fragment>
                );
              })}
            </Tbody>
          </Table>
        </Box>

        {slots.length === 0 && !isLoading && (
          <Box textAlign="center" py={10}>
            <Text color="gray.500">No slots found. Create slots to get started.</Text>
          </Box>
        )}

        {/* Create/Edit Slots Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              {isEditMode ? 'Edit Appointment Slots' : 'Create Appointment Slots'}
            </ModalHeader>
            <ModalCloseButton />
            <form onSubmit={handleSubmit}>
              <ModalBody maxH="70vh" overflowY="auto">
                <Tabs variant="enclosed">
                  <TabList>
                    <Tab>Basic Information</Tab>
                    <Tab>Time Slots Configuration</Tab>
                  </TabList>
                  <TabPanels>
                    <TabPanel>
                      <Stack spacing={4}>
                        <FormControl isRequired>
                          <FormLabel>Department</FormLabel>
                          <Select
                            value={selectedDepartment}
                            onChange={handleDepartmentChange}
                            placeholder="Select department"
                            isDisabled={isEditMode}
                          >
                            {departments.map((dept) => (
                              <option key={dept.dept_id} value={dept.dept_id}>
                                {dept.department}
                              </option>
                            ))}
                          </Select>
                          {isEditMode && (
                            <Text fontSize="sm" color="gray.600" mt={1}>
                              Department cannot be changed when editing slots
                            </Text>
                          )}
                        </FormControl>

                        <FormControl isRequired>
                          <FormLabel>Doctor</FormLabel>
                          <Select
                            name="emp_id"
                            value={selectedDoctor}
                            onChange={handleDoctorChange}
                            placeholder={isLoadingDoctors ? "Loading doctors..." : "Select doctor"}
                            isDisabled={!selectedDepartment || isLoadingDoctors || isEditMode}
                          >
                            {filteredDoctors.map((doctor) => (
                              <option key={doctor.employee_id} value={doctor.employee_id}>
                                {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                              </option>
                            ))}
                          </Select>
                          {!selectedDepartment && (
                            <Text fontSize="sm" color="gray.600" mt={1}>
                              Please select a department first
                            </Text>
                          )}
                          {selectedDepartment && filteredDoctors.length === 0 && !isLoadingDoctors && (
                            <Text fontSize="sm" color="orange.600" mt={1}>
                              No doctors found in this department
                            </Text>
                          )}
                          {isEditMode && (
                            <Text fontSize="sm" color="gray.600" mt={1}>
                              Doctor cannot be changed when editing slots
                            </Text>
                          )}
                        </FormControl>

                        <FormControl isRequired>
                          <FormLabel>Date</FormLabel>
                          <Input
                            type="date"
                            name="date"
                            value={selectedDate}
                            onChange={handleDateChange}
                            min={new Date().toISOString().split('T')[0]}
                            isDisabled={isEditMode}
                          />
                          {isEditMode && (
                            <Text fontSize="sm" color="gray.600" mt={1}>
                              Date cannot be changed when editing slots
                            </Text>
                          )}
                        </FormControl>

                        <HStack>
                          <FormControl isRequired>
                            <FormLabel>Overall Start Time</FormLabel>
                            <Input
                              type="time"
                              name="start_time"
                              value={formData.start_time}
                              onChange={handleInputChange}
                            />
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel>Overall End Time</FormLabel>
                            <Input
                              type="time"
                              name="end_time"
                              value={formData.end_time}
                              onChange={handleInputChange}
                            />
                          </FormControl>
                        </HStack>

                        <HStack>
                          <FormControl isRequired>
                            <FormLabel>Total Slots</FormLabel>
                            <Input
                              type="number"
                              name="total_slots"
                              value={formData.total_slots}
                              onChange={handleInputChange}
                              min={1}
                              max={50}
                            />
                          </FormControl>
                          <FormControl>
                            <FormLabel>Reserved Slots</FormLabel>
                            <Input
                              type="number"
                              name="reserved_slots"
                              value={formData.reserved_slots}
                              onChange={handleInputChange}
                              min={0}
                              max={formData.total_slots}
                              placeholder="Number of slots to reserve"
                              readOnly
                              bg="gray.50"
                            />
                            <Text fontSize="sm" color="gray.600" mt={1}>
                              {formData.reserved_slots} out of {formData.total_slots} slots are reserved
                            </Text>
                            <Text fontSize="sm" color="blue.600" mt={1}>
                              💡 Click the lock icons below to reserve specific slots
                            </Text>
                          </FormControl>
                        </HStack>
                      </Stack>
                    </TabPanel>
                    
                    <TabPanel>
                      {/* Individual Slot Time Assignment with Reserved Toggle and Slot Type */}
                      {formData.total_slots > 0 && (
                        <Box>
                          <Text fontWeight="bold" mb={3}>
                            Configure Individual Time Slots ({formData.total_slots} slots)
                            {formData.reserved_slots > 0 && (
                              <Badge colorScheme="purple" ml={2}>
                                {formData.reserved_slots} Reserved
                              </Badge>
                            )}
                          </Text>
                          <VStack spacing={3} align="stretch" maxH="400px" overflowY="auto">
                            {slotTimeFields.map((slot, index) => (
                              <Box 
                                key={index} 
                                p={3} 
                                border="1px" 
                                borderColor={slot.is_reserved ? "purple.200" : "gray.200"} 
                                borderRadius="md"
                                bg={slot.is_reserved ? "purple.50" : "transparent"}
                                position="relative"
                              >
                                <HStack spacing={3} align="center">
                                  <Button
                                    size="sm"
                                    colorScheme={slot.is_reserved ? "purple" : "gray"}
                                    variant={slot.is_reserved ? "solid" : "outline"}
                                    onClick={() => toggleSlotReserved(index)}
                                    title={slot.is_reserved ? "Mark as available" : "Mark as reserved"}
                                    flexShrink={0}
                                  >
                                    {slot.is_reserved ? <LockIcon /> : <UnlockIcon />}
                                  </Button>
                                  
                                  <Text minW="80px" fontWeight="medium" flexShrink={0}>
                                    Slot {index + 1}
                                  </Text>
                                  
                                  <FormControl isRequired>
                                    <FormLabel fontSize="sm">Start Time</FormLabel>
                                    <Input
                                      type="time"
                                      value={slot.start_time || ''}
                                      onChange={(e) => handleSlotTimeChange(index, 'start_time', e.target.value)}
                                      size="sm"
                                    />
                                  </FormControl>
                                  
                                  <FormControl isRequired>
                                    <FormLabel fontSize="sm">End Time</FormLabel>
                                    <Input
                                      type="time"
                                      value={slot.end_time || ''}
                                      onChange={(e) => handleSlotTimeChange(index, 'end_time', e.target.value)}
                                      size="sm"
                                    />
                                  </FormControl>

                                  <FormControl>
                                    <FormLabel fontSize="sm">Slot Type</FormLabel>
                                    <Select
                                      size="sm"
                                      value={slot.slot_type || 'OPD'}
                                      onChange={(e) => handleSlotTypeChange(index, e.target.value)}
                                    >
                                      {slotTypes.map(type => (
                                        <option key={type.value} value={type.value}>
                                          {type.label}
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                </HStack>
                                
                                {slot.is_reserved && (
                                  <Badge 
                                    colorScheme="purple" 
                                    position="absolute" 
                                    top={2} 
                                    right={2}
                                    fontSize="xs"
                                  >
                                    Reserved
                                  </Badge>
                                )}
                              </Box>
                            ))}
                          </VStack>
                          
                          {formData.reserved_slots > 0 && (
                            <Alert status="info" borderRadius="md" mt={3}>
                              <AlertIcon />
                              <Text fontSize="sm">
                                {formData.reserved_slots} slot(s) are marked as reserved. These slots will not be available for regular bookings.
                              </Text>
                            </Alert>
                          )}
                        </Box>
                      )}
                    </TabPanel>
                  </TabPanels>
                </Tabs>

                {timeOverlapError && (
                  <Alert status="error" borderRadius="md" mt={4}>
                    <AlertIcon />
                    <VStack align="start" spacing={1}>
                      {timeOverlapError.split(', ').map((error, index) => (
                        <Text key={index} fontSize="sm">{error}</Text>
                      ))}
                    </VStack>
                  </Alert>
                )}

                {formData.start_time && formData.end_time && slotTimeFields.length > 0 && !timeOverlapError && (
                  <Alert status="success" borderRadius="md" mt={4}>
                    <AlertIcon />
                    <VStack align="start" spacing={1}>
                      <Text>
                        All time slots are properly configured! Total duration covered: {
                          slotTimeFields.length > 0 ? 
                          `${formatTime(slotTimeFields[0].start_time)} - ${formatTime(slotTimeFields[slotTimeFields.length - 1].end_time)}` 
                          : 'N/A'
                        }
                      </Text>
                      {formData.reserved_slots > 0 && (
                        <Text fontSize="sm">
                          {formData.reserved_slots} slot(s) will be reserved for special appointments.
                        </Text>
                      )}
                    </VStack>
                  </Alert>
                )}
              </ModalBody>

              <ModalFooter>
                <Button variant="outline" mr={3} onClick={onClose}>
                  Cancel
                </Button>
                <Button 
                  colorScheme="blue" 
                  type="submit"
                  isDisabled={!!timeOverlapError || !selectedDepartment || !selectedDoctor}
                >
                  {isEditMode ? 'Update Slots' : 'Create Slots'}
                </Button>
              </ModalFooter>
            </form>
          </ModalContent>
        </Modal>

        {/* Delete Confirmation Dialog */}
        <AlertDialog
          isOpen={isDeleteOpen}
          onClose={onDeleteClose}
        >
          <AlertDialogOverlay>
            <AlertDialogContent>
              <AlertDialogHeader fontSize="lg" fontWeight="bold">
                Delete Slot Configuration
              </AlertDialogHeader>

              <AlertDialogBody>
                Are you sure you want to delete this slot configuration? This will delete all associated time slots. This action cannot be undone.
              </AlertDialogBody>

              <AlertDialogFooter>
                <Button onClick={onDeleteClose}>
                  Cancel
                </Button>
                <Button colorScheme="red" onClick={confirmDelete} ml={3}>
                  Delete
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialogOverlay>
        </AlertDialog>

        {/* Reservation Management Modal */}
        <Modal isOpen={isReserveOpen} onClose={onReserveClose} size="xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Manage Time Slots</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              {selectedSlotForReservation && (
                <Box>
                  <Text fontWeight="bold" mb={4}>
                    {getDoctorName(selectedSlotForReservation.emp_id)} - {formatDate(selectedSlotForReservation.date)}
                  </Text>
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                    {selectedSlotForReservation.time_slots && selectedSlotForReservation.time_slots.map((timeSlot, index) => (
                      <Box 
                        key={index} 
                        p={3} 
                        border="1px" 
                        borderColor={
                          timeSlot.is_reserved ? "purple.200" : 
                          !timeSlot.is_available ? "red.200" : "green.200"
                        } 
                        borderRadius="md"
                        bg={
                          timeSlot.is_reserved ? "purple.50" : 
                          !timeSlot.is_available ? "red.50" : "green.50"
                        }
                      >
                        <HStack justify="space-between">
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="bold">Slot {timeSlot.slot_number}</Text>
                            <Text fontSize="sm">
                              {formatTime(timeSlot.start_time)} - {formatTime(timeSlot.end_time)}
                            </Text>
                            <HStack>
                              <Badge 
                                colorScheme={
                                  timeSlot.is_reserved ? "purple" : 
                                  !timeSlot.is_available ? "red" : "green"
                                }
                              >
                                {timeSlot.is_reserved ? "Reserved" : 
                                 !timeSlot.is_available ? "Booked" : "Available"}
                              </Badge>
                              <Badge colorScheme={getSlotTypeBadge(timeSlot.slot_type)}>
                                {timeSlot.slot_type || 'OPD'}
                              </Badge>
                            </HStack>
                          </VStack>
                          <HStack>
                            {timeSlot.is_available && !timeSlot.is_reserved && (
                              <Button
                                size="sm"
                                colorScheme="purple"
                                leftIcon={<LockIcon />}
                                onClick={() => {
                                  reserveTimeSlot(selectedSlotForReservation.slot_id, timeSlot.slot_number);
                                  onReserveClose();
                                }}
                              >
                                Reserve
                              </Button>
                            )}
                            {timeSlot.is_reserved && (
                              <Button
                                size="sm"
                                colorScheme="orange"
                                leftIcon={<UnlockIcon />}
                                onClick={() => {
                                  releaseTimeSlot(selectedSlotForReservation.slot_id, timeSlot.slot_number);
                                  onReserveClose();
                                }}
                              >
                                Release
                              </Button>
                            )}
                            {timeSlot.is_available && !timeSlot.is_reserved && (
                              <Button
                                size="sm"
                                colorScheme="blue"
                                onClick={() => {
                                  bookTimeSlot(selectedSlotForReservation.slot_id, timeSlot.slot_number);
                                  onReserveClose();
                                }}
                              >
                                Book
                              </Button>
                            )}
                          </HStack>
                        </HStack>
                      </Box>
                    ))}
                  </SimpleGrid>
                </Box>
              )}
            </ModalBody>
            <ModalFooter>
              <Button onClick={onReserveClose}>Close</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Box>
    </Container>
  );
};

export default MasterData;