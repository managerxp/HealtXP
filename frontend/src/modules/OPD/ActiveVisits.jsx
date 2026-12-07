import React, { useState, useEffect } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Button, Badge,
  Spinner, Flex, useToast, SimpleGrid, Table, Thead, Tbody, Tr, Th, Td,
  TableContainer, Input, InputGroup, InputLeftElement, Avatar, Tooltip,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, useDisclosure, FormControl, FormLabel, Textarea,
  Tabs, TabList, TabPanels, Tab, TabPanel, Select
} from '@chakra-ui/react';
import axios from 'axios';
import { 
  FiSearch, FiCalendar, FiUser, FiActivity, FiAlertTriangle, FiClock, 
  FiPrinter
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import OPDReceipt from '../opdCheckin/Receipt';

const BaseUrl = import.meta.env.VITE_API_URL;

const ActiveVisitsPage = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.id || user?.employee_id;
  const toast = useToast();

  const [visits, setVisits] = useState([]);
  const [filteredVisits, setFilteredVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [summary, setSummary] = useState({
    total_active_visits: 0,
    total_patients: 0,
    expiring_soon: 0,
    expires_today: 0,
  });
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptData, setReceiptData] = useState(null);

  // Today's Follow-ups State
  const [todayFollowUps, setTodayFollowUps] = useState([]);
  const [filteredFollowUps, setFilteredFollowUps] = useState([]);
  const [followUpsLoading, setFollowUpsLoading] = useState(false);
  const [followUpSearchTerm, setFollowUpSearchTerm] = useState('');
  const [followUpSummary, setFollowUpSummary] = useState({
    total_follow_ups: 0,
    unique_patients: 0,
    unique_doctors: 0,
    departments: []
  });

  // New state for slots and consultation
  const [doctorSlots, setDoctorSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [consultationPrice, setConsultationPrice] = useState(0);
  const [consultationServiceId, setConsultationServiceId] = useState(null);
  const [consultationServiceName, setConsultationServiceName] = useState('');
  const [paymentMode, setPaymentMode] = useState('cash');
  const [slotFetchError, setSlotFetchError] = useState(null);

  // Departments and Doctors State for Follow-up Doctor Selection
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedDoctorName, setSelectedDoctorName] = useState('');
  const [doctorsLoading, setDoctorsLoading] = useState(false);

  const { isOpen, onOpen, onClose } = useDisclosure();

  // Fetch Active Visits & Lists
  useEffect(() => {
    if (hospitalId) {
      fetchActiveVisits();
      fetchTodayFollowUps();
      fetchDepartmentsList();
      fetchDoctorsList();
    }
  }, [hospitalId]);

  // Filter visits to remove those that already have follow-ups today
  useEffect(() => {
    if (visits.length > 0 && todayFollowUps.length > 0) {
      const patientsWithFollowUps = new Set(
        todayFollowUps.map(f => f.patient_id)
      );
      
      const filtered = visits.filter(
        visit => !patientsWithFollowUps.has(visit.patient_id)
      );
      
      setFilteredVisits(filtered);
    } else if (visits.length > 0) {
      setFilteredVisits(visits);
    }
  }, [visits, todayFollowUps]);

  useEffect(() => {
    if (!searchTerm) {
      return;
    } else {
      const term = searchTerm.toLowerCase();
      setFilteredVisits(
        filteredVisits.filter(
          (v) =>
            v.umr_no?.toLowerCase().includes(term) ||
            v.visit_id?.toLowerCase().includes(term) ||
            v.patient_name?.toLowerCase().includes(term)
        )
      );
    }
  }, [searchTerm]);

  useEffect(() => {
    if (!followUpSearchTerm) {
      setFilteredFollowUps(todayFollowUps);
    } else {
      const term = followUpSearchTerm.toLowerCase();
      setFilteredFollowUps(
        todayFollowUps.filter(
          (f) =>
            f.umr_no?.toLowerCase().includes(term) ||
            f.visit_id?.toLowerCase().includes(term) ||
            f.patient_name?.toLowerCase().includes(term) ||
            f.doctor_name?.toLowerCase().includes(term)
        )
      );
    }
  }, [followUpSearchTerm, todayFollowUps]);

  const fetchActiveVisits = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${BaseUrl}/OPD-visits/active?hospital_id=${hospitalId}`
      );

      if (response.data.success) {
        setVisits(response.data.data);
        setSummary(response.data.summary);
      } else {
        throw new Error('Failed to fetch active visits');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch active visits',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchTodayFollowUps = async () => {
    setFollowUpsLoading(true);
    try {
      const response = await axios.get(
        `${BaseUrl}/follow-ups/today?hospital_id=${hospitalId}`
      );

      if (response.data.success) {
        setTodayFollowUps(response.data.data);
        setFilteredFollowUps(response.data.data);
        setFollowUpSummary(response.data.summary);
      } else {
        throw new Error('Failed to fetch today\'s follow-ups');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch today\'s follow-ups',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setFollowUpsLoading(false);
    }
  };

  const fetchDepartmentsList = async () => {
    try {
      const res = await axios.get(`${BaseUrl}/departments?hospital_id=${hospitalId}`);
      if (res.data?.departments) {
        setDepartments(res.data.departments);
      }
    } catch (err) {
      console.error('Error fetching departments:', err);
    }
  };

  const fetchDoctorsList = async () => {
    try {
      setDoctorsLoading(true);
      const res = await axios.get(`${BaseUrl}/employees/doctors/all?hospital_id=${hospitalId}`);
      if (res.data?.doctors) {
        setDoctors(res.data.doctors);
      }
    } catch (err) {
      console.error('Error fetching doctors:', err);
    } finally {
      setDoctorsLoading(false);
    }
  };

  const fetchDoctorSlots = async (empId) => {
    setSlotsLoading(true);
    setSlotFetchError(null);
    try {
      console.log(`Fetching slots for employee: ${empId}`);
      const response = await axios.get(
        `${BaseUrl}/doctor-shifts/slots/${empId}/today`
      );

      console.log('Slots response:', response.data);

      if (response.data.success) {
        // FIX: response.data.data is an array, get the first element
        const doctorData = response.data.data && response.data.data.length > 0 
          ? response.data.data[0] 
          : null;
        
        const slots = doctorData?.time_slots || [];
        console.log('Extracted slots:', slots);
        console.log('Available slots:', slots.filter(s => s.status === 'Available').length);
        
        setDoctorSlots(slots);
        
        // Auto-select first available slot
        const availableSlot = slots.find(s => s.status === 'Available');
        if (availableSlot) {
          setSelectedSlot(availableSlot);
          console.log('Auto-selected slot:', availableSlot);
        } else {
          setSelectedSlot(null);
          toast({
            title: 'No Slots Available',
            description: 'No available slots for today. Please try another day.',
            status: 'warning',
            duration: 3000,
            isClosable: true,
          });
        }
        return slots;
      } else {
        throw new Error(response.data.message || 'Failed to fetch doctor slots');
      }
    } catch (error) {
      console.error('Error fetching slots:', error);
      setSlotFetchError(error.message);
      setDoctorSlots([]);
      setSelectedSlot(null);
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch doctor slots',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return [];
    } finally {
      setSlotsLoading(false);
    }
  };

  const fetchConsultationPrice = async (empId) => {
    try {
      console.log(`Fetching consultation price for employee: ${empId}`);
      
      // First fetch consultations
      const consultationResponse = await axios.get(
        `${BaseUrl}/consultations?hospital_id=${hospitalId}`
      );

      console.log('Consultations response:', consultationResponse.data);

      if (consultationResponse.data.success) {
        // Find consultation for this employee
        const consultation = consultationResponse.data.data.find(
          c => c.emp_id === empId && c.is_active === true
        );

        if (consultation) {
          const price = parseFloat(consultation.price) || 0;
          setConsultationPrice(price);
          setConsultationServiceId(consultation.service_id);
          setConsultationServiceName(consultation.service_name || 'Consultation');
          console.log(`Found consultation: ${consultation.service_name} - ₹${price}`);
          return {
            price: price,
            service_id: consultation.service_id,
            service_name: consultation.service_name
          };
        }
      }

      // If not found in consultations, try revised-service-map
      const serviceResponse = await axios.get(
        `${BaseUrl}/revised-service-map?hospital_id=${hospitalId}`
      );

      console.log('Service map response:', serviceResponse.data);

      if (serviceResponse.data.count > 0) {
        const service = serviceResponse.data.data.find(
          s => s.service_type === 'Consultation'
        );
        if (service) {
          const price = parseFloat(service.price) || 0;
          setConsultationPrice(price);
          setConsultationServiceId(service.service_id);
          setConsultationServiceName(service.service_name || 'Consultation');
          console.log(`Found service: ${service.service_name} - ₹${price}`);
          return {
            price: price,
            service_id: service.service_id,
            service_name: service.service_name
          };
        }
      }

      // No consultation found
      setConsultationPrice(0);
      setConsultationServiceId(null);
      setConsultationServiceName('');
      console.log('No consultation price found for employee:', empId);
      return null;
    } catch (error) {
      console.error('Error fetching consultation price:', error);
      setConsultationPrice(0);
      setConsultationServiceId(null);
      setConsultationServiceName('');
      return null;
    }
  };

  const handleOpenFollowUp = async (visit) => {
    console.log('Opening follow-up for visit:', visit);
    setSelectedVisit(visit);
    setFollowUpNotes('');
    setSelectedSlot(null);
    setPaymentMode('cash');
    setDoctorSlots([]);
    setSlotFetchError(null);
    
    const prebookedAppt = visit.today_appointment;
    const isPrebooked = Boolean(prebookedAppt && prebookedAppt.status !== 'cancelled');

    if (isPrebooked) {
      // Pre-booked appointment exists for today!
      const doctorEmpId = prebookedAppt.doctor?.emp_id || prebookedAppt.emp_id;
      const deptName = prebookedAppt.doctor?.specialization || prebookedAppt.department || visit.preferred_departments?.[0]?.department_name || '';

      setSelectedDept(deptName);
      setSelectedDoctorId(doctorEmpId ? String(doctorEmpId) : '');
      
      const docFullName = prebookedAppt.doctor?.full_name 
        || (prebookedAppt.doctor?.first_name ? `Dr. ${prebookedAppt.doctor.first_name} ${prebookedAppt.doctor.last_name || ''}`.trim() : null);
      setSelectedDoctorName(docFullName || visit.created_by_name || 'N/A');

      if (prebookedAppt.slot) {
        setSelectedSlot(prebookedAppt.slot);
        setDoctorSlots([prebookedAppt.slot]);
      } else if (prebookedAppt.slot_id) {
        const slotObj = {
          slot_id: prebookedAppt.slot_id,
          slot_no: prebookedAppt.doctor_queue_no,
          start_time: '10:00:00',
          end_time: '10:15:00',
          status: 'Available'
        };
        setSelectedSlot(slotObj);
        setDoctorSlots([slotObj]);
      }

      // No consultation fee for pre-booked appointment
      setConsultationPrice(0);
      setConsultationServiceId(null);
      setConsultationServiceName('');
      setPaymentMode('prebooked');
    } else {
      // Walk-in follow-up
      const preferredDept = visit.preferred_departments?.[0];
      const doctorEmpId = preferredDept?.employee_id || visit.created_by;
      const deptName = preferredDept?.department_name || visit.department || '';

      setSelectedDept(deptName);
      setSelectedDoctorId(doctorEmpId ? String(doctorEmpId) : '');
      
      const docObj = doctors.find(d => String(d.employee_id) === String(doctorEmpId));
      const docName = docObj ? `${docObj.first_name || ''} ${docObj.last_name || ''}`.trim() : (visit.created_by_name || 'N/A');
      setSelectedDoctorName(docName);

      if (doctorEmpId) {
        // Fetch slots first
        const slots = await fetchDoctorSlots(doctorEmpId);
        
        // Then fetch consultation price
        await fetchConsultationPrice(doctorEmpId);
        
        console.log('Slots fetched:', slots.length);
        console.log('Available slots:', slots.filter(s => s.status === 'Available').length);
      } else {
        toast({
          title: 'Notice',
          description: 'Please select a doctor to load available slots',
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      }
    }
    
    onOpen();
  };

  const handleDepartmentChange = async (newDept) => {
    setSelectedDept(newDept);
    setSelectedSlot(null);
    setDoctorSlots([]);

    // Filter doctors by this department
    const deptDoctors = doctors.filter(d => !newDept || d.department === newDept);
    if (deptDoctors.length > 0) {
      const firstDoc = deptDoctors[0];
      const docId = String(firstDoc.employee_id);
      setSelectedDoctorId(docId);
      setSelectedDoctorName(`${firstDoc.first_name || ''} ${firstDoc.last_name || ''}`.trim());
      await fetchDoctorSlots(docId);
      await fetchConsultationPrice(docId);
    } else {
      setSelectedDoctorId('');
      setSelectedDoctorName('');
      setConsultationPrice(0);
    }
  };

  const handleDoctorChange = async (newDocId) => {
    setSelectedDoctorId(newDocId);
    setSelectedSlot(null);
    setDoctorSlots([]);

    const doc = doctors.find(d => String(d.employee_id) === String(newDocId));
    if (doc) {
      setSelectedDoctorName(`${doc.first_name || ''} ${doc.last_name || ''}`.trim());
      if (doc.department && doc.department !== selectedDept) {
        setSelectedDept(doc.department);
      }
      await fetchDoctorSlots(newDocId);
      await fetchConsultationPrice(newDocId);
    } else {
      setSelectedDoctorName('');
      setConsultationPrice(0);
    }
  };

  const handleCreateFollowUp = async () => {
    if (!selectedVisit) {
      toast({
        title: 'Error',
        description: 'No visit selected',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const prebookedAppt = selectedVisit.today_appointment;
    const isPrebooked = Boolean(prebookedAppt && prebookedAppt.status !== 'cancelled');

    if (!isPrebooked && !selectedDoctorId) {
      toast({
        title: 'Error',
        description: 'Please select a doctor',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!isPrebooked && !selectedSlot) {
      toast({
        title: 'Error',
        description: 'Please select a time slot',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setSubmitting(true);
    try {
      const doctorIdToUse = isPrebooked 
        ? (prebookedAppt.doctor?.emp_id || prebookedAppt.emp_id || selectedDoctorId) 
        : selectedDoctorId;

      const originalDept = selectedVisit.preferred_departments?.find(
        pd => String(pd.employee_id) === String(doctorIdToUse)
      );

      // Get consultation info only for walk-ins
      let consultationInfo = null;
      if (!isPrebooked) {
        consultationInfo = await fetchConsultationPrice(selectedDoctorId);
      }
      
      const payload = {
        patient_id: selectedVisit.patient_id,
        hospital_id: parseInt(hospitalId),
        visit_id: selectedVisit.visit_id,
        appointment_id: isPrebooked ? prebookedAppt.appointment_id : null,
        employee_id: parseInt(selectedDoctorId),
        department_name: selectedDept || originalDept?.department_name || 'General',
        preferred_department_id: originalDept ? originalDept.preferred_department_id : null,
        notes: followUpNotes || (isPrebooked ? 'Pre-booked appointment check-in & follow-up' : 'Follow-up visit scheduled'),
        slot_id: selectedSlot.slot_id || (isPrebooked ? prebookedAppt.slot_id : null),
        // Invoice details: empty if pre-booked to avoid duplicate billing
        services: (consultationInfo && !isPrebooked) ? [
          {
            service_id: consultationInfo.service_id,
            service_name: consultationInfo.service_name || 'Consultation',
            quantity: 1,
            unit_price: consultationInfo.price
          }
        ] : [],
        payment_mode: isPrebooked ? 'prebooked' : paymentMode,
        payment_reference: isPrebooked ? `PREBOOKED-${prebookedAppt.booking_number || prebookedAppt.appointment_id}` : `FOLLOWUP-${Date.now()}`
      };

      console.log('Follow-up payload:', payload);

      const response = await axios.post(`${BaseUrl}/follow-ups`, payload);

      if (response.data.success) {
        const followUpData = response.data.data;
        
        toast({
          title: 'Success',
          description: `Follow-up created successfully for ${selectedVisit.patient_name}. Seq No: ${followUpData.seq_number}`,
          status: 'success',
          duration: 5000,
          isClosable: true,
        });
        
        // Prepare receipt data
        const receiptInfo = {
          patient_name: selectedVisit.patient_name,
          age: selectedVisit.age || 'N/A',
          gender: selectedVisit.gender || 'N/A',
          umr_no: selectedVisit.umr_no || 'N/A',
          visit_id: selectedVisit.visit_id,
          visit_date: selectedVisit.visit_date || new Date(),
          doctor_name: selectedDoctorName || selectedVisit.created_by_name || 'N/A',
          department: selectedDept || originalDept?.department_name || 'N/A',
          chief_complaint: selectedVisit.cheif_complaint || 'N/A',
          total_amount: isPrebooked ? 0 : (consultationInfo?.price || 0),
          payment_mode: isPrebooked ? 'Pre-booked' : paymentMode,
          invoice_number: followUpData.invoice?.invoice_number || (isPrebooked ? 'Pre-booked (N/A)' : 'N/A'),
          qr_code_value: selectedVisit.qr_code_value || selectedVisit.visit_id,
          hospital_name: user?.hospital_name || 'VGi Hospital',
          hospital_address: user?.hospital_address || '123, Main Road, City - 600001',
          hospital_phone: user?.hospital_phone || '+91 1234567890',
          hospital_email: user?.hospital_email || 'info@vghospital.com',
          seq_number: followUpData.seq_number || null,
          valid_date: selectedVisit.valid_date ? new Date(selectedVisit.valid_date) : null,
          appointment: followUpData.appointment || prebookedAppt || null,
          slot_no: selectedSlot.slot_no || prebookedAppt?.slot?.slot_no || prebookedAppt?.doctor_queue_no,
          slot_time: selectedSlot.start_time && selectedSlot.end_time 
            ? `${selectedSlot.start_time.substring(0, 5)} - ${selectedSlot.end_time.substring(0, 5)}`
            : (prebookedAppt?.slot ? `${prebookedAppt.slot.start_time.substring(0, 5)} - ${prebookedAppt.slot.end_time.substring(0, 5)}` : 'N/A')
        };
        
        setReceiptData(receiptInfo);
        setShowReceipt(true);
        
        onClose();
        setSelectedVisit(null);
        setFollowUpNotes('');
        setSelectedSlot(null);
        setDoctorSlots([]);
        
        await fetchActiveVisits();
        await fetchTodayFollowUps();
      } else {
        throw new Error(response.data.message || 'Failed to create follow-up');
      }
    } catch (error) {
      console.error('Error creating follow-up:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || error.message || 'Failed to create follow-up',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintReceipt = (followUp) => {
    const receiptInfo = {
      patient_name: followUp.patient_name,
      age: followUp.age || 'N/A',
      gender: followUp.gender || 'N/A',
      umr_no: followUp.umr_no || 'N/A',
      visit_id: followUp.visit_id,
      visit_date: followUp.visit_date || new Date(),
      doctor_name: followUp.doctor_name || 'N/A',
      department: followUp.department_name || 'N/A',
      chief_complaint: followUp.cheif_complaint || 'N/A',
      total_amount: 0,
      payment_mode: 'N/A',
      invoice_number: 'N/A',
      qr_code_value: followUp.qr_code_value || followUp.visit_id,
      hospital_name: user?.hospital_name || 'VGi Hospital',
      hospital_address: user?.hospital_address || '123, Main Road, City - 600001',
      hospital_phone: user?.hospital_phone || '+91 1234567890',
      hospital_email: user?.hospital_email || 'info@vghospital.com',
      seq_number: followUp.seq_number || null,
      valid_date: followUp.valid_date ? new Date(followUp.valid_date) : null,
      appointment: followUp.appointment || null
    };
    
    setReceiptData(receiptInfo);
    setShowReceipt(true);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (visit) => {
    if (visit.expires_today) {
      return (
        <Flex bg="#fff7ed" borderRadius="4px" px="8px" py="4px" display="inline-flex">
          <Text fontSize="11px" fontWeight="500" color="#ea580c">Expires Today</Text>
        </Flex>
      );
    }
    if (visit.is_expiring_soon) {
      return (
        <Flex bg="#fffbeb" borderRadius="4px" px="8px" py="4px" display="inline-flex">
          <Text fontSize="11px" fontWeight="500" color="#d97706">Expiring Soon</Text>
        </Flex>
      );
    }
    return (
      <Flex bg="#f0fdf4" borderRadius="4px" px="8px" py="4px" display="inline-flex">
        <Text fontSize="11px" fontWeight="500" color="#0d9488">Active</Text>
      </Flex>
    );
  };

  const activeVisitsWithoutFollowUp = filteredVisits.length;
  const availableSlots = doctorSlots.filter(s => s.status === 'Available');

  if (loading && visits.length === 0) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F8FAFC">
        <VStack spacing={4}>
          <Spinner size="xl" color="#1a73e8" thickness="4px" />
          <Text color="#7f8c9b" fontSize="12px">Loading active visits...</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #e8ecf1">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FiActivity size={16} color="#1a73e8" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">OPD Visits</Heading>
              </Flex>
              <Text fontSize="12px" color="#7f8c9b">Monitor active visits and today's follow-ups</Text>
            </Box>
          </Flex>

          <Tabs variant="unstyled">
            <TabList bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="4px" gap="4px" mb="16px">
              <Tab
                borderRadius="6px"
                px="14px"
                py="7px"
                fontSize="12px"
                fontWeight="500"
                color="#5f6b7a"
                _selected={{ bg: "#1a73e8", color: "white" }}
                _hover={{ bg: "transparent", color: "#2c3e50" }}
                _selectedHover={{ bg: "#1557b0", color: "white" }}
                transition="all 0.15s ease"
              >
                <Flex align="center" gap="6px">
                  <FiActivity size={14} />
                  <Text>Active Visits</Text>
                  {activeVisitsWithoutFollowUp > 0 && (
                    <Badge bg="rgba(255,255,255,0.25)" color="white" fontSize="10px" px="2" py="0" borderRadius="full">
                      {activeVisitsWithoutFollowUp}
                    </Badge>
                  )}
                </Flex>
              </Tab>
              <Tab
                borderRadius="6px"
                px="14px"
                py="7px"
                fontSize="12px"
                fontWeight="500"
                color="#5f6b7a"
                _selected={{ bg: "#1a73e8", color: "white" }}
                _hover={{ bg: "transparent", color: "#2c3e50" }}
                _selectedHover={{ bg: "#1557b0", color: "white" }}
                transition="all 0.15s ease"
              >
                <Flex align="center" gap="6px">
                  <FiCalendar size={14} />
                  <Text>Today's Follow-ups</Text>
                  {todayFollowUps.length > 0 && (
                    <Badge bg="rgba(255,255,255,0.25)" color="white" fontSize="10px" px="2" py="0" borderRadius="full">
                      {todayFollowUps.length}
                    </Badge>
                  )}
                </Flex>
              </Tab>
            </TabList>

            <TabPanels>
              {/* Active Visits Tab */}
              <TabPanel p={0}>
                <VStack spacing="16px" align="stretch">
                  {/* Stats Cards */}
                  <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="8px">
                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #1a73e8" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Available Visits</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{activeVisitsWithoutFollowUp}</Text>
                        </Box>
                        <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FiActivity size={16} color="#1a73e8" /></Box>
                      </HStack>
                    </Box>

                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #0d9488" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Active</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{summary.total_active_visits}</Text>
                        </Box>
                        <Box bg="#f0fdf4" p="8px" borderRadius="6px"><FiUser size={16} color="#0d9488" /></Box>
                      </HStack>
                    </Box>

                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #d97706" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Expiring Soon</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{summary.expiring_soon}</Text>
                        </Box>
                        <Box bg="#fffbeb" p="8px" borderRadius="6px"><FiClock size={16} color="#d97706" /></Box>
                      </HStack>
                    </Box>

                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #dc2626" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Expires Today</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{summary.expires_today}</Text>
                        </Box>
                        <Box bg="#fef2f2" p="8px" borderRadius="6px"><FiAlertTriangle size={16} color="#dc2626" /></Box>
                      </HStack>
                    </Box>
                  </SimpleGrid>

                  {/* Search Bar */}
                  <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #e8ecf1" borderRadius="8px" px="14px" py="10px">
                    <FiSearch size={12} color="#b0b8c4" />
                    <Input
                      placeholder="Search by UMR No, Visit ID or Patient Name..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      variant="unstyled"
                      fontSize="12.5px"
                      color="#2c3e50"
                      _placeholder={{ color: "#b0b8c4" }}
                      flex="1"
                    />
                  </Flex>

                  {/* Table */}
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
                    <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
                      <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">Active Visits List</Text>
                      <Text fontSize="11px" color="#7f8c9b">{filteredVisits.length} records found</Text>
                    </Flex>

                    {filteredVisits.length === 0 ? (
                      <Flex justify="center" align="center" h="250px" flexDirection="column">
                        <FiActivity size={24} color="#b0b8c4" />
                        <Text fontSize="13px" color="#7f8c9b" fontWeight="500" mt="8px">
                          {todayFollowUps.length > 0 ? 'All active patients have follow-ups today' : 'No active visits found'}
                        </Text>
                        <Text fontSize="11px" color="#b0b8c4">
                          {todayFollowUps.length > 0 ? 'Check the "Today\'s Follow-ups" tab' : 'Try adjusting your search or check back later'}
                        </Text>
                      </Flex>
                    ) : (
                      <TableContainer>
                        <Table variant="simple" size="sm">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Patient Info</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Visit Details</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Valid Until</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Department</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Status</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Action</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {filteredVisits.map((visit) => (
                              <Tr key={visit.visit_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                                <Td>
                                  <HStack spacing="12px">
                                    <Avatar size="sm" name={visit.patient_name} bg="#e8f0fe" color="#1a73e8" />
                                    <Box>
                                      <Text fontSize="12px" fontWeight="600" color="#2c3e50">{visit.patient_name}</Text>
                                      <Text fontSize="11px" color="#b0b8c4">UMR: {visit.umr_no} • {visit.age}y, {visit.gender}</Text>
                                    </Box>
                                  </HStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing="4px">
                                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">{visit.visit_id}</Text>
                                    {visit.cheif_complaint && (
                                      <Text fontSize="11px" color="#7f8c9b" noOfLines={1}>CC: {visit.cheif_complaint}</Text>
                                    )}
                                    <HStack spacing="4px">
                                      <FiClock size={10} color="#b0b8c4" />
                                      <Text fontSize="11px" color="#b0b8c4">{formatDateTime(visit.visit_date)}</Text>
                                    </HStack>
                                  </VStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing="4px">
                                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">{formatDate(visit.valid_date)}</Text>
                                    <Text fontSize="11px" color={visit.days_remaining <= 3 ? '#ea580c' : '#b0b8c4'}>
                                      {visit.days_remaining > 0 ? `${visit.days_remaining} days remaining` : visit.days_remaining === 0 ? 'Expires today' : 'Expired'}
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                                    {visit.preferred_departments?.[0]?.department_name || 'N/A'}
                                  </Text>
                                  {visit.created_by_name && (
                                    <Text fontSize="11px" color="#b0b8c4">Dr. {visit.created_by_name}</Text>
                                  )}
                                </Td>
                                <Td>{getStatusBadge(visit)}</Td>
                                <Td textAlign="right">
                                  <Tooltip label="Schedule Follow-up" placement="top">
                                    <Button
                                      leftIcon={<FiCalendar size={12} />}
                                      size="sm"
                                      h="28px"
                                      px="10px"
                                      bg="#1a73e8"
                                      color="white"
                                      borderRadius="6px"
                                      fontSize="11px"
                                      fontWeight="500"
                                      _hover={{ bg: "#1557b0" }}
                                      onClick={() => handleOpenFollowUp(visit)}
                                    >
                                      Follow Up
                                    </Button>
                                  </Tooltip>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </TableContainer>
                    )}
                  </Box>
                </VStack>
              </TabPanel>

              {/* Today's Follow-ups Tab */}
              <TabPanel p={0}>
                <VStack spacing="16px" align="stretch">
                  {/* Stats Cards for Follow-ups */}
                  <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="8px">
                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #7c3aed" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Follow-ups</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{followUpSummary.total_follow_ups}</Text>
                        </Box>
                        <Box bg="#f5f3ff" p="8px" borderRadius="6px"><FiCalendar size={16} color="#7c3aed" /></Box>
                      </HStack>
                    </Box>

                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #0d9488" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Unique Patients</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{followUpSummary.unique_patients}</Text>
                        </Box>
                        <Box bg="#f0fdf4" p="8px" borderRadius="6px"><FiUser size={16} color="#0d9488" /></Box>
                      </HStack>
                    </Box>

                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #1a73e8" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Unique Doctors</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{followUpSummary.unique_doctors}</Text>
                        </Box>
                        <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FiUser size={16} color="#1a73e8" /></Box>
                      </HStack>
                    </Box>

                    <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #d97706" borderRadius="8px" p="14px">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Departments</Text>
                          <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{followUpSummary.departments?.length || 0}</Text>
                        </Box>
                        <Box bg="#fffbeb" p="8px" borderRadius="6px"><FiActivity size={16} color="#d97706" /></Box>
                      </HStack>
                    </Box>
                  </SimpleGrid>

                  {/* Search Bar for Follow-ups */}
                  <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #e8ecf1" borderRadius="8px" px="14px" py="10px">
                    <FiSearch size={12} color="#b0b8c4" />
                    <Input
                      placeholder="Search by UMR No, Visit ID, Patient or Doctor Name..."
                      value={followUpSearchTerm}
                      onChange={(e) => setFollowUpSearchTerm(e.target.value)}
                      variant="unstyled"
                      fontSize="12.5px"
                      color="#2c3e50"
                      _placeholder={{ color: "#b0b8c4" }}
                      flex="1"
                    />
                  </Flex>

                  {/* Follow-ups Table */}
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
                    <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
                      <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">Today's Follow-ups</Text>
                      <Text fontSize="11px" color="#7f8c9b">{filteredFollowUps.length} records found</Text>
                    </Flex>

                    {followUpsLoading ? (
                      <Flex justify="center" align="center" h="250px" flexDirection="column">
                        <Spinner size="xl" color="#1a73e8" thickness="4px" />
                        <Text mt="16px" fontSize="12px" color="#7f8c9b">Loading follow-ups...</Text>
                      </Flex>
                    ) : filteredFollowUps.length === 0 ? (
                      <Flex justify="center" align="center" h="250px" flexDirection="column">
                        <FiCalendar size={24} color="#b0b8c4" />
                        <Text fontSize="13px" color="#7f8c9b" fontWeight="500" mt="8px">No follow-ups today</Text>
                        <Text fontSize="11px" color="#b0b8c4">Follow-ups scheduled for today will appear here</Text>
                      </Flex>
                    ) : (
                      <TableContainer>
                        <Table variant="simple" size="sm">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Patient Info</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Visit Details</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Doctor</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Seq No</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Time</Th>
                              <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Action</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {filteredFollowUps.map((followUp) => (
                              <Tr key={followUp.follow_up_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                                <Td>
                                  <HStack spacing="12px">
                                    <Avatar size="sm" name={followUp.patient_name} bg="#f5f3ff" color="#7c3aed" />
                                    <Box>
                                      <Text fontSize="12px" fontWeight="600" color="#2c3e50">{followUp.patient_name}</Text>
                                      <Text fontSize="11px" color="#b0b8c4">UMR: {followUp.umr_no} • {followUp.age}y, {followUp.gender}</Text>
                                    </Box>
                                  </HStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing="2px">
                                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">{followUp.visit_id}</Text>
                                    {followUp.cheif_complaint && (
                                      <Text fontSize="11px" color="#7f8c9b" noOfLines={1}>CC: {followUp.cheif_complaint}</Text>
                                    )}
                                  </VStack>
                                </Td>
                                <Td>
                                  <Text fontSize="12px" fontWeight="500" color="#2c3e50">{followUp.doctor_name || 'N/A'}</Text>
                                  <Text fontSize="11px" color="#b0b8c4">{followUp.department_name || 'N/A'}</Text>
                                </Td>
                                <Td>
                                  {followUp.seq_number ? (
                                    <Badge colorScheme="purple" fontSize="11px" px="2" py="1">
                                      {followUp.seq_number}
                                    </Badge>
                                  ) : (
                                    <Text fontSize="11px" color="#b0b8c4">—</Text>
                                  )}
                                </Td>
                                <Td>
                                  <Text fontSize="11px" color="#7f8c9b">{formatDateTime(followUp.created_at)}</Text>
                                </Td>
                                <Td textAlign="right">
                                  <Tooltip label="Print Receipt" placement="top">
                                    <Button
                                      leftIcon={<FiPrinter size={12} />}
                                      size="sm"
                                      h="28px"
                                      px="10px"
                                      bg="#0d9488"
                                      color="white"
                                      borderRadius="6px"
                                      fontSize="11px"
                                      fontWeight="500"
                                      _hover={{ bg: "#0f766e" }}
                                      onClick={() => handlePrintReceipt(followUp)}
                                    >
                                      Print
                                    </Button>
                                  </Tooltip>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </TableContainer>
                    )}
                  </Box>
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </VStack>
      </Container>

      {/* Follow-up Modal with Slot Selection */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <Flex align="center" gap="8px">
              <FiCalendar size={16} color="#1a73e8" />
              <Box>
                <Text fontSize="14px" fontWeight="600" color="#2c3e50">Schedule Follow-up</Text>
                <Text fontSize="12px" color="#7f8c9b" mt="2px">
                  {selectedVisit?.patient_name} • Visit: {selectedVisit?.visit_id}
                </Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody bg="#F8FAFC" py="20px">
            <VStack spacing="16px" align="stretch">
              {/* Patient and Visit Info Card */}
              <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="12px">
                <SimpleGrid columns={{ base: 1, sm: 3 }} spacing="8px">
                  <Box>
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Patient</Text>
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedVisit?.patient_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">UMR</Text>
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedVisit?.umr_no}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Visit ID</Text>
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedVisit?.visit_id}</Text>
                  </Box>
                </SimpleGrid>
              </Box>

              {/* Pre-booked Appointment Card vs Walk-in Selector */}
              {selectedVisit?.today_appointment && selectedVisit.today_appointment.status !== 'cancelled' ? (
                <Box bg="#eff6ff" border="1px solid #93c5fd" borderRadius="8px" p="14px">
                  <Flex align="center" gap="8px" mb="8px">
                    <Badge colorScheme="blue" fontSize="10px" px="2" py="1" borderRadius="4px">
                      PRE-BOOKED APPOINTMENT
                    </Badge>
                    <Text fontSize="12px" fontWeight="600" color="#1e40af">
                      Booking: {selectedVisit.today_appointment.booking_number}
                    </Text>
                  </Flex>
                  <SimpleGrid columns={{ base: 1, sm: 2 }} spacing="8px" mt="6px">
                    <Box>
                      <Text fontSize="10px" color="#64748b" textTransform="uppercase" fontWeight="600">Doctor</Text>
                      <Text fontSize="13px" fontWeight="600" color="#1e293b">
                        Dr. {selectedVisit.today_appointment.doctor?.full_name || selectedVisit.today_appointment.doctor?.first_name}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#64748b" textTransform="uppercase" fontWeight="600">Department</Text>
                      <Text fontSize="13px" fontWeight="500" color="#1e293b">
                        {selectedVisit.today_appointment.doctor?.specialization || selectedVisit.today_appointment.department || 'General'}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#64748b" textTransform="uppercase" fontWeight="600">Time Slot</Text>
                      <Text fontSize="13px" fontWeight="600" color="#1d4ed8">
                        Slot #{selectedVisit.today_appointment.slot?.slot_no || selectedVisit.today_appointment.doctor_queue_no} 
                        {selectedVisit.today_appointment.slot?.start_time && ` (${selectedVisit.today_appointment.slot.start_time.substring(0, 5)} - ${selectedVisit.today_appointment.slot.end_time.substring(0, 5)})`}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#64748b" textTransform="uppercase" fontWeight="600">Status</Text>
                      <Badge colorScheme="purple" fontSize="11px">
                        {selectedVisit.today_appointment.status}
                      </Badge>
                    </Box>
                  </SimpleGrid>
                  <Text fontSize="11px" color="#2563eb" mt="10px" fontWeight="500">
                    ✓ Slot is already reserved. No additional billing or invoice will be generated.
                  </Text>
                </Box>
              ) : (
                <>
                  {/* Department and Doctor Selection */}
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                    <FormControl>
                      <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
                        Department
                      </FormLabel>
                      <Select
                        value={selectedDept}
                        onChange={(e) => handleDepartmentChange(e.target.value)}
                        bg="white"
                        borderColor="#e8ecf1"
                        borderRadius="6px"
                        fontSize="12px"
                        size="sm"
                      >
                        <option value="">All Departments</option>
                        {departments.map((dept) => (
                          <option key={dept.dept_id || dept.department} value={dept.department}>
                            {dept.department}
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
                        Doctor
                      </FormLabel>
                      <Select
                        value={selectedDoctorId}
                        onChange={(e) => handleDoctorChange(e.target.value)}
                        bg="white"
                        borderColor="#e8ecf1"
                        borderRadius="6px"
                        fontSize="12px"
                        size="sm"
                        placeholder={doctorsLoading ? "Loading doctors..." : "Select Doctor"}
                      >
                        {doctors
                          .filter((d) => !selectedDept || d.department === selectedDept)
                          .map((doc) => (
                            <option key={doc.employee_id} value={doc.employee_id}>
                              Dr. {doc.first_name} {doc.last_name} {doc.department ? `(${doc.department})` : ''}
                            </option>
                          ))}
                      </Select>
                    </FormControl>
                  </SimpleGrid>

                  {/* Consultation Price Display */}
                  {consultationPrice > 0 && (
                    <Box bg="#f0fdf4" border="1px solid #86efac" borderRadius="6px" p="10px">
                      <Flex justify="space-between" align="center">
                        <Text fontSize="12px" fontWeight="500" color="#166534">Consultation Fee</Text>
                        <Text fontSize="14px" fontWeight="700" color="#166534">₹{consultationPrice.toFixed(2)}</Text>
                      </Flex>
                    </Box>
                  )}

                  {/* Slot Selection */}
                  <FormControl>
                    <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
                      Select Time Slot
                    </FormLabel>
                    {slotsLoading ? (
                      <Flex justify="center" py="4">
                        <Spinner size="sm" color="#1a73e8" />
                      </Flex>
                    ) : slotFetchError ? (
                      <Box bg="#fef2f2" border="1px solid #fca5a5" borderRadius="6px" p="10px">
                        <Text fontSize="12px" color="#dc2626">{slotFetchError}</Text>
                      </Box>
                    ) : doctorSlots.length > 0 ? (
                      <>
                        <Text fontSize="12px" color="#7f8c9b" mb="2">
                          Available Slots: {availableSlots.length} of {doctorSlots.length}
                        </Text>
                        <SimpleGrid columns={{ base: 2, md: 4 }} spacing="8px">
                          {doctorSlots.map((slot) => {
                            const isAvailable = slot.status === 'Available';
                            const isSelected = selectedSlot?.slot_id === slot.slot_id;
                            return (
                              <Button
                                key={slot.slot_id}
                                size="sm"
                                h="40px"
                                variant={isSelected ? 'solid' : 'outline'}
                                colorScheme={isAvailable ? 'blue' : 'gray'}
                                isDisabled={!isAvailable}
                                bg={isSelected ? '#1a73e8' : 'white'}
                                color={isSelected ? 'white' : isAvailable ? '#2c3e50' : '#b0b8c4'}
                                borderColor={isSelected ? '#1a73e8' : '#e8ecf1'}
                                _hover={{
                                  bg: isAvailable ? (isSelected ? '#1557b0' : '#f5f7fa') : 'white',
                                }}
                                onClick={() => isAvailable && setSelectedSlot(slot)}
                              >
                                <VStack spacing={0} align="center">
                                  <Text fontSize="11px" fontWeight="600">
                                    Slot {slot.slot_no}
                                  </Text>
                                  <Text fontSize="10px" color={isSelected ? 'white' : '#7f8c9b'}>
                                    {slot.start_time?.substring(0, 5)} - {slot.end_time?.substring(0, 5)}
                                  </Text>
                                  {!isAvailable && (
                                    <Badge colorScheme="red" fontSize="8px" mt="1">
                                      Booked
                                    </Badge>
                                  )}
                                </VStack>
                              </Button>
                            );
                          })}
                        </SimpleGrid>
                        {selectedSlot && (
                          <Text fontSize="11px" color="#1a73e8" mt="2">
                            Selected: Slot {selectedSlot.slot_no} ({selectedSlot.start_time?.substring(0, 5)} - {selectedSlot.end_time?.substring(0, 5)})
                          </Text>
                        )}
                      </>
                    ) : (
                      <Box bg="#fffbeb" border="1px solid #fcd34d" borderRadius="6px" p="10px">
                        <Text fontSize="12px" color="#d97706">No slots available for today</Text>
                      </Box>
                    )}
                  </FormControl>

                  {/* Payment Mode */}
                  <FormControl>
                    <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
                      Payment Mode
                    </FormLabel>
                    <Select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      bg="white"
                      borderColor="#e8ecf1"
                      borderRadius="6px"
                      fontSize="12px"
                      size="sm"
                    >
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="upi">UPI</option>
                      <option value="insurance">Insurance</option>
                    </Select>
                  </FormControl>
                </>
              )}

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Notes (Optional)</FormLabel>
                <Textarea
                  value={followUpNotes}
                  onChange={(e) => setFollowUpNotes(e.target.value)}
                  placeholder="Add follow-up notes..."
                  size="sm"
                  bg="white"
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="12px"
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                  rows={3}
                />
              </FormControl>

              <Flex bg="#e8f0fe" borderRadius="6px" p="10px" border="1px solid #bfdbfe">
                <Text fontSize="11px" color="#5f6b7a">
                  <strong>Note:</strong> {selectedVisit?.today_appointment && selectedVisit.today_appointment.status !== 'cancelled' ? (
                    <>Pre-booked appointment will be checked-in and assigned OPD Queue <strong>#{selectedVisit.today_appointment.slot?.slot_no || selectedVisit.today_appointment.doctor_queue_no}</strong>. No additional fee required.</>
                  ) : (
                    <>Follow-up will be linked to this visit. A consultation fee of <strong>₹{consultationPrice.toFixed(2)}</strong> will be charged. The patient will be checked-in automatically.</>
                  )}
                </Text>
              </Flex>
            </VStack>
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #e8ecf1" py="12px">
            <Button variant="ghost" onClick={onClose} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
              Cancel
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              onClick={handleCreateFollowUp}
              isLoading={submitting}
              loadingText={selectedVisit?.today_appointment && selectedVisit.today_appointment.status !== 'cancelled' ? "Checking in..." : "Creating..."}
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              ml="8px"
              isDisabled={(!selectedVisit?.today_appointment && (!selectedSlot || slotsLoading)) || submitting}
              _hover={{ bg: "#1557b0" }}
            >
              {selectedVisit?.today_appointment && selectedVisit.today_appointment.status !== 'cancelled' ? 'Confirm Check-in' : 'Create Follow-up'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Receipt Modal */}
      <Modal isOpen={showReceipt} onClose={() => setShowReceipt(false)} size="full">
        <ModalOverlay />
        <ModalContent maxW="100%" m={0} borderRadius="0">
          <ModalBody p={4}>
            <OPDReceipt
              data={receiptData}
              onClose={() => setShowReceipt(false)}
            />
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default ActiveVisitsPage;