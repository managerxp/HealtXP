import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Card,
  CardHeader,
  CardBody,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Badge,
  Button,
  VStack,
  HStack,
  Flex,
  Icon,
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
  Textarea,
  Radio,
  RadioGroup,
  Stack,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Spinner,
  useToast,
  Divider,
  Tag,
  Select,
  SimpleGrid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Wrap,
  WrapItem,
  CloseButton,
  InputGroup,
  InputLeftElement,
} from '@chakra-ui/react';
import {
  Search,
  User,
  Stethoscope,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  Plus,
  ArrowRight,
  FileText,
  Users,
  List,
  RefreshCw,
} from 'lucide-react';

const BaseUrl = import .meta.env.VITE_API_URL;

// Follow-up Check-in Component
const FollowUpCheckInTab = ({ 
  followUpPatients, 
  followUpLoading, 
  onCheckIn,
  isPatientCheckedIn 
}) => {
  const getFollowUpPatientName = (patient) => {
    if (patient.first_name && patient.last_name) {
      return `${patient.first_name} ${patient.last_name}`;
    }
    if (patient.patient_name) {
      return patient.patient_name;
    }
    return 'Unknown Patient';
  };

  const getAvatarUrl = (photoUrl, name) => {
    if (photoUrl && !photoUrl.includes('null')) {
      return `${API_ORIGIN}${photoUrl}`;
    }
    return null;
  };

  const getFollowUpDate = (patient) => {
    if (!patient.follow_up_date) return 'N/A';
    const date = new Date(patient.follow_up_date);
    return date.toLocaleDateString();
  };

  const getFollowUpReason = (patient) => {
    return patient.notes || patient.chief_complaint || 'Routine follow-up consultation';
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return 'N/A';
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  };

  const getGenderDisplay = (gender) => {
    if (!gender) return 'N/A';
    return gender.charAt(0).toUpperCase() + gender.slice(1);
  };

  if (followUpLoading) {
    return (
      <Box py={12} textAlign="center">
        <Spinner size="lg" color="purple.500" thickness="3px" mb={4} />
        <Text color="gray.600" fontSize="lg">Loading follow-up patients...</Text>
      </Box>
    );
  }

  return (
    <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
      <CardHeader>
        <VStack align="start" spacing={2}>
          <Heading size="md" color="gray.800">Follow-up Visits</Heading>
          <Text color="gray.600" fontSize="sm">
            Patients returning for follow-up consultations after previous visits
          </Text>
        </VStack>
      </CardHeader>
      <CardBody p={0}>
        <Box overflowX="auto">
          <Table variant="simple">
            <Thead bg="gray.50">
              <Tr>
                <Th color="gray.600" fontWeight="600">Patient Info</Th>
                <Th color="gray.600" fontWeight="600">Follow-up Date</Th>
                <Th color="gray.600" fontWeight="600">Follow-up Reason</Th>
                <Th color="gray.600" fontWeight="600">Medical Details</Th>
                <Th color="gray.600" fontWeight="600">Status</Th>
                <Th color="gray.600" fontWeight="600">Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {followUpPatients.map((patient) => (
                <Tr key={patient.follow_up_id} _hover={{ bg: 'gray.50' }}>
                  <Td>
                    <HStack spacing={3}>
                      <Avatar 
                        size="sm" 
                        name={getFollowUpPatientName(patient)}
                        src={getAvatarUrl(patient.photo_url, getFollowUpPatientName(patient))}
                        bg="purple.500"
                      />
                      <Box>
                        <Text fontWeight="500" color="gray.800">
                          {getFollowUpPatientName(patient)}
                        </Text>
                        <Text fontSize="sm" color="gray.600">
                          ID: {patient.patient_id}
                        </Text>
                        <Text fontSize="sm" color="gray.500">
                          Age: {calculateAge(patient.date_of_birth)}, {getGenderDisplay(patient.gender)}
                        </Text>
                        <Badge colorScheme="purple" variant="subtle" fontSize="sm">
                          Follow-up
                        </Badge>
                      </Box>
                    </HStack>
                  </Td>
                  <Td>
                    <VStack align="start" spacing={1}>
                      <Text fontSize="sm" fontWeight="500">
                        {getFollowUpDate(patient)}
                      </Text>
                      <Text fontSize="sm" color="gray.500">
                        Scheduled
                      </Text>
                    </VStack>
                  </Td>
                  <Td>
                    <Text fontSize="sm" maxW="200px">
                      {getFollowUpReason(patient)}
                    </Text>
                  </Td>
                  <Td>
                    <VStack align="start" spacing={1}>
                      <Text fontSize="sm">
                        <strong>Case Sheet:</strong> #{patient.casesheet_id || 'N/A'}
                      </Text>
                      <Text fontSize="sm">
                        <strong>Type:</strong> {patient.check_in_type || 'OPD'}
                      </Text>
                      {patient.medications && (
                        <Text fontSize="sm" color="gray.600" fontStyle="italic">
                          Meds: {patient.medications}
                        </Text>
                      )}
                    </VStack>
                  </Td>
                  <Td>
                    <Badge 
                      colorScheme={
                        patient.status === 'confirmed' ? 'purple' : 
                        patient.status === 'completed' ? 'green' : 'gray'
                      }
                      variant="subtle"
                      fontSize="sm"
                      px={2}
                      py={1}
                      textTransform="capitalize"
                    >
                      {patient.status || 'scheduled'}
                    </Badge>
                  </Td>
                  <Td>
                    {!isPatientCheckedIn(patient.patient_id) ? (
                      <Button
                        size="sm"
                        colorScheme="purple"
                        leftIcon={<RefreshCw size={16} />}
                        onClick={() => onCheckIn(patient)}
                        isDisabled={patient.status === 'completed'}
                      >
                        {patient.status === 'confirmed' ? 'Check In' : 'Schedule Check-in'}
                      </Button>
                    ) : (
                      <Badge colorScheme="green" variant="solid">
                        Already Checked In
                      </Badge>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
          
          {followUpPatients.length === 0 && (
            <Box py={12} textAlign="center">
              <Icon as={RefreshCw} size={48} color="gray.300" mb={4} />
              <Text color="gray.500" fontSize="lg">No follow-up patients</Text>
              <Text color="gray.400" fontSize="sm">
                Patients with scheduled follow-up visits will appear here
              </Text>
            </Box>
          )}
        </Box>
      </CardBody>
    </Card>
  );
};

// Main Component
const PatientCheckInPage = () => {
  const [patients, setPatients] = useState([]);
  const [filteredPatients, setFilteredPatients] = useState([]);
  const [checkedInPatients, setCheckedInPatients] = useState([]);
  const [followUpPatients, setFollowUpPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkInLoading, setCheckInLoading] = useState(true);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [referralRequired, setReferralRequired] = useState('no');
  const [referralType, setReferralType] = useState('external');
  const [referralData, setReferralData] = useState({
    referring_hospital_name: '',
    referring_physician_name: '',
    physician_phone_number: '',
    physician_email: '',
    reason_for_referral: '',
    additional_notes: '',
    priority: 'routine',
    is_same_hospital: false,
    emp_id: ''
  });
  const [internalReferrals, setInternalReferrals] = useState([]);
  const [currentInternalReferral, setCurrentInternalReferral] = useState({
    department: '',
    emp_id: '',
    doctor_name: '',
    notes: ''
  });
  const [preferredDepartments, setPreferredDepartments] = useState([]);
  const [currentPreferredDepartment, setCurrentPreferredDepartment] = useState({
    department: '',
    emp_id: '',
    doctor_name: '',
    priority: 'routine',
    notes: ''
  });
  const [checkInNotes, setCheckInNotes] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();

  useEffect(() => {
    fetchPatients();
    fetchCheckedInPatients();
    fetchAppointments();
    fetchDepartments();
    fetchFollowUpPatients();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredPatients(patients);
    } else {
      const query = searchQuery.toLowerCase().trim();
      const filtered = patients.filter(patient => {
        const patientName = `${patient.first_name} ${patient.last_name}`.toLowerCase();
        const patientId = patient.patient_id?.toString().toLowerCase() || '';
        
        return (
          patientName.includes(query) ||
          patientId.includes(query)
        );
      });
      setFilteredPatients(filtered);
    }
  }, [patients, searchQuery]);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BaseUrl}/patients`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch patients');
      }
      
      const data = await response.json();
      console.log('Patients data:', data);
      
      if (data.success) {
        setPatients(data.data || data.patients || []);
        setFilteredPatients(data.data || data.patients || []);
      } else if (data.patients) {
        setPatients(data.patients);
        setFilteredPatients(data.patients);
      }
      
    } catch (error) {
      console.error('Error fetching patients:', error);
      toast({
        title: 'Error',
        description: 'Failed to load patients',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchCheckedInPatients = async () => {
    try {
      setCheckInLoading(true);
      const response = await fetch(`${BaseUrl}/check-in/opd`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch checked-in patients');
      }
      
      const data = await response.json();
      console.log('Checked-in patients:', data);
      
      if (data.check_ins) {
        setCheckedInPatients(data.check_ins || []);
      } else if (Array.isArray(data)) {
        setCheckedInPatients(data);
      }
    } catch (error) {
      console.error('Error fetching checked-in patients:', error);
      toast({
        title: 'Error',
        description: 'Failed to load checked-in patients',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setCheckInLoading(false);
    }
  };

  const fetchFollowUpPatients = async () => {
    try {
      setFollowUpLoading(true);
      const response = await fetch(`${BaseUrl}/follow-ups/opd`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch follow-up patients');
      }
      
      const data = await response.json();
      console.log('Follow-up patients:', data);
      
      if (data.success && data.data) {
        setFollowUpPatients(data.data || []);
      } else if (Array.isArray(data)) {
        setFollowUpPatients(data);
      } else {
        setFollowUpPatients([]);
      }
    } catch (error) {
      console.error('Error fetching follow-up patients:', error);
      toast({
        title: 'Error',
        description: 'Failed to load follow-up patients',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setFollowUpPatients([]);
    } finally {
      setFollowUpLoading(false);
    }
  };

  const fetchAppointments = async () => {
    try {
      setAppointmentsLoading(true);
      const response = await fetch(`${BaseUrl}/appointments`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch appointments');
      }
      
      const data = await response.json();
      console.log('Appointments data:', data);
      
      if (data.success && data.data) {
        const transformedAppointments = data.data.map(appointment => ({
          appointment_id: appointment.appointment_id,
          patient_id: appointment.patient_id,
          emp_id: appointment.emp_id,
          patient_first_name: appointment.patient?.first_name || 'Unknown',
          patient_last_name: appointment.patient?.last_name || '',
          patient_phone: appointment.patient?.phone || 'N/A',
          patient_email: appointment.patient?.email || 'N/A',
          doctor_first_name: appointment.doctor?.first_name || 'Unknown',
          doctor_last_name: appointment.doctor?.last_name || 'Doctor',
          department: appointment.doctor?.specialization || 'General',
          department_name: appointment.doctor?.specialization || 'General',
          purpose: appointment.notes || 'Regular Consultation',
          appointment_date: appointment.created_at,
          status: appointment.status
        }));
        
        setAppointments(transformedAppointments);
      } else if (Array.isArray(data)) {
        setAppointments(data);
      } else {
        setAppointments([]);
      }
    } catch (error) {
      console.error('Error fetching appointments:', error);
      toast({
        title: 'Error',
        description: 'Failed to load appointments',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setAppointments([]);
    } finally {
      setAppointmentsLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      setDepartmentsLoading(true);
      const response = await fetch(`${BaseUrl}/departments`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch departments');
      }
      
      const data = await response.json();
      
      if (data.departments) {
        setDepartments(data.departments || []);
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
      toast({
        title: 'Error',
        description: 'Failed to load departments',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setDepartmentsLoading(false);
    }
  };

  const fetchDoctorsByDepartment = async (department) => {
    try {
      setDoctorsLoading(true);
      const response = await fetch(`${BaseUrl}/employees/doctors/all`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch doctors');
      }
      
      const data = await response.json();
      
      if (data.doctors) {
        const filteredDoctors = data.doctors.filter(doctor => 
          doctor.department === department
        );
        setDoctors(filteredDoctors);
      }
    } catch (error) {
      console.error('Error fetching doctors:', error);
      toast({
        title: 'Error',
        description: 'Failed to load doctors',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setDoctorsLoading(false);
    }
  };

  const getCheckedInPatientIds = () => {
    return checkedInPatients.map(checkIn => checkIn.patient_id);
  };

  const isPatientCheckedIn = (patientId) => {
    const checkedInIds = getCheckedInPatientIds();
    return checkedInIds.includes(patientId);
  };

  const getPendingCheckIns = () => {
    const regularPatients = filteredPatients.filter(patient => 
      !isPatientCheckedIn(patient.patient_id)
    );

    const appointmentPatients = appointments
      .filter(appointment => !isPatientCheckedIn(appointment.patient_id))
      .map(appointment => ({
        ...appointment,
        is_appointment: true,
        first_name: appointment.patient_first_name,
        last_name: appointment.patient_last_name,
        phone_number: appointment.patient_phone,
        email_id: appointment.patient_email,
        patient_id: appointment.patient_id,
        photo_url: appointment.patient_photo_url || null,
        age: appointment.patient_age || 'N/A',
        gender: appointment.patient_gender || 'N/A'
      }));

    const combined = [...regularPatients, ...appointmentPatients];
    
    const uniquePatients = combined.reduce((acc, current) => {
      const exists = acc.find(item => item.patient_id === current.patient_id);
      if (!exists) {
        return acc.concat([current]);
      }
      return acc;
    }, []);

    return uniquePatients;
  };

  const getAppointmentDetailsForPatient = (patientId) => {
    return appointments.find(appt => appt.patient_id === patientId) || null;
  };

  const getPendingAppointments = () => {
    return appointments.filter(appointment => 
      !isPatientCheckedIn(appointment.patient_id)
    );
  };

  const getAvatarUrl = (photoUrl, name) => {
    if (photoUrl && !photoUrl.includes('null')) {
      return `${API_ORIGIN}${photoUrl}`;
    }
    return null;
  };

  const getPatientFullName = (patient) => {
    if (patient.first_name && patient.last_name) {
      return `${patient.first_name} ${patient.last_name}`;
    }
    if (patient.full_name) {
      return patient.full_name;
    }
    if (patient.patient_first_name && patient.patient_last_name) {
      return `${patient.patient_first_name} ${patient.patient_last_name}`;
    }
    return 'Unknown Patient';
  };

  const getAppointmentPatientName = (appointment) => {
    if (appointment.patient_first_name && appointment.patient_last_name) {
      return `${appointment.patient_first_name} ${appointment.patient_last_name}`;
    }
    if (appointment.patient?.first_name && appointment.patient?.last_name) {
      return `${appointment.patient.first_name} ${appointment.patient.last_name}`;
    }
    if (appointment.patient_name) {
      return appointment.patient_name;
    }
    return 'Unknown Patient';
  };

  const getAppointmentDoctorName = (appointment) => {
    if (appointment.doctor_first_name && appointment.doctor_last_name) {
      return `Dr. ${appointment.doctor_first_name} ${appointment.doctor_last_name}`;
    }
    if (appointment.doctor?.first_name && appointment.doctor?.last_name) {
      return `Dr. ${appointment.doctor.first_name} ${appointment.doctor.last_name}`;
    }
    if (appointment.doctor_name) {
      return appointment.doctor_name;
    }
    return 'Unknown Doctor';
  };

  const getAppointmentDetailsDisplay = (patient) => {
    if (patient.is_appointment) {
      return {
        doctor: `Dr. ${patient.doctor_first_name} ${patient.doctor_last_name}`,
        department: patient.department_name || patient.department,
        purpose: patient.purpose || 'Regular Consultation'
      };
    }
    
    const appointment = getAppointmentDetailsForPatient(patient.patient_id);
    if (appointment) {
      return {
        doctor: getAppointmentDoctorName(appointment),
        department: appointment.department_name || appointment.department,
        purpose: appointment.purpose || 'Regular Consultation'
      };
    }
    
    return null;
  };

  const handleCheckIn = (patient) => {
    if (isPatientCheckedIn(patient.patient_id)) {
      toast({
        title: 'Already Checked In',
        description: 'This patient is already checked in',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    
    setSelectedPatient(patient);
    setSelectedAppointment(null);
    setReferralRequired('no');
    setReferralType('external');
    setReferralData({
      referring_hospital_name: '',
      referring_physician_name: '',
      physician_phone_number: '',
      physician_email: '',
      reason_for_referral: '',
      additional_notes: '',
      priority: 'routine',
      is_same_hospital: false,
      emp_id: ''
    });
    setInternalReferrals([]);
    setCurrentInternalReferral({
      department: '',
      emp_id: '',
      doctor_name: '',
      notes: ''
    });
    setPreferredDepartments([]);
    setCurrentPreferredDepartment({
      department: '',
      emp_id: '',
      doctor_name: '',
      priority: 'routine',
      notes: ''
    });
    setCheckInNotes('');
    onOpen();
  };

  const handleAppointmentCheckIn = (appointment) => {
    if (isPatientCheckedIn(appointment.patient_id)) {
      toast({
        title: 'Already Checked In',
        description: 'This patient is already checked in',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    
    setSelectedAppointment(appointment);
    setSelectedPatient({
      patient_id: appointment.patient_id,
      first_name: appointment.patient_first_name,
      last_name: appointment.patient_last_name,
      phone_number: appointment.patient_phone,
      email_id: appointment.patient_email,
      age: appointment.patient_age || 'N/A',
      gender: appointment.patient_gender || 'N/A',
      blood_group: appointment.patient_blood_group || 'N/A',
      allergies: appointment.patient_allergies || 'None reported',
      emergency_contact_name: appointment.emergency_contact_name || 'N/A',
      emergency_contact_no: appointment.emergency_contact_no || 'N/A'
    });
    
    const appointmentPreferredDepartment = {
      department: appointment.department_name || appointment.department,
      emp_id: appointment.emp_id,
      doctor_name: getAppointmentDoctorName(appointment),
      priority: 'routine',
      notes: `Appointment with ${getAppointmentDoctorName(appointment)} in ${appointment.department_name || appointment.department}`
    };

    setPreferredDepartments([appointmentPreferredDepartment]);
    setReferralRequired('no');
    setReferralType('external');
    setReferralData({
      referring_hospital_name: '',
      referring_physician_name: '',
      physician_phone_number: '',
      physician_email: '',
      reason_for_referral: '',
      additional_notes: '',
      priority: 'routine',
      is_same_hospital: false,
      emp_id: ''
    });
    setInternalReferrals([]);
    setCheckInNotes('');
    onOpen();
  };

  const handleFollowUpCheckIn = (patient) => {
    if (isPatientCheckedIn(patient.patient_id)) {
      toast({
        title: 'Already Checked In',
        description: 'This patient is already checked in',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    
    setSelectedPatient({
      patient_id: patient.patient_id,
      first_name: patient.first_name,
      last_name: patient.last_name,
      date_of_birth: patient.date_of_birth,
      gender: patient.gender,
      phone_number: patient.phone || 'N/A',
      email_id: patient.email || 'N/A',
      blood_group: patient.blood_group || 'N/A',
      allergies: patient.allergies || 'None reported'
    });
    
    setSelectedAppointment(null);
    setReferralRequired('no');
    setReferralType('external');
    setReferralData({
      referring_hospital_name: '',
      referring_physician_name: '',
      physician_phone_number: '',
      physician_email: '',
      reason_for_referral: '',
      additional_notes: '',
      priority: 'routine',
      is_same_hospital: false,
      emp_id: ''
    });
    setInternalReferrals([]);
    setCurrentInternalReferral({
      department: '',
      emp_id: '',
      doctor_name: '',
      notes: ''
    });
    setPreferredDepartments([]);
    setCurrentPreferredDepartment({
      department: '',
      emp_id: '',
      doctor_name: '',
      priority: 'routine',
      notes: ''
    });
    setCheckInNotes(`Follow-up visit: ${patient.notes || patient.chief_complaint || 'Routine follow-up consultation'}`);
    onOpen();
  };

  const handleReferralTypeChange = (type) => {
    setReferralType(type);
    setReferralData(prev => ({
      ...prev,
      is_same_hospital: type === 'internal'
    }));
    setInternalReferrals([]);
  };

  const handleInternalDepartmentChange = async (department) => {
    setCurrentInternalReferral(prev => ({
      ...prev,
      department: department,
      emp_id: '',
      doctor_name: ''
    }));
    
    if (department) {
      await fetchDoctorsByDepartment(department);
    }
  };

  const handlePreferredDepartmentChange = async (department) => {
    setCurrentPreferredDepartment(prev => ({
      ...prev,
      department: department,
      emp_id: '',
      doctor_name: ''
    }));
    
    if (department) {
      await fetchDoctorsByDepartment(department);
    }
  };

  const handleInternalDoctorSelect = (empId, doctorName) => {
    setCurrentInternalReferral(prev => ({
      ...prev,
      emp_id: empId,
      doctor_name: doctorName
    }));
  };

  const handlePreferredDoctorSelect = (empId, doctorName) => {
    setCurrentPreferredDepartment(prev => ({
      ...prev,
      emp_id: empId,
      doctor_name: doctorName
    }));
  };

  const addInternalReferral = () => {
    if (!currentInternalReferral.department || !currentInternalReferral.emp_id) {
      toast({
        title: 'Incomplete Information',
        description: 'Please select both department and doctor',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const newReferral = {
      id: Date.now(),
      department: currentInternalReferral.department,
      emp_id: currentInternalReferral.emp_id,
      doctor_name: currentInternalReferral.doctor_name,
      notes: currentInternalReferral.notes
    };

    setInternalReferrals(prev => [...prev, newReferral]);
    setCurrentInternalReferral({
      department: '',
      emp_id: '',
      doctor_name: '',
      notes: ''
    });
    setDoctors([]);
  };

  const removeInternalReferral = (id) => {
    setInternalReferrals(prev => prev.filter(ref => ref.id !== id));
  };

  const addPreferredDepartment = () => {
    if (!currentPreferredDepartment.department || !currentPreferredDepartment.emp_id) {
      toast({
        title: 'Incomplete Information',
        description: 'Please select both department and doctor',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const newDepartment = {
      id: Date.now(),
      department: currentPreferredDepartment.department,
      emp_id: currentPreferredDepartment.emp_id,
      doctor_name: currentPreferredDepartment.doctor_name,
      priority: currentPreferredDepartment.priority,
      notes: currentPreferredDepartment.notes
    };

    setPreferredDepartments(prev => [...prev, newDepartment]);
    setCurrentPreferredDepartment({
      department: '',
      emp_id: '',
      doctor_name: '',
      priority: 'routine',
      notes: ''
    });
    setDoctors([]);
  };

  const removePreferredDepartment = (id) => {
    setPreferredDepartments(prev => prev.filter(dept => dept.id !== id));
  };

  const handleCheckInSubmit = async () => {
    try {
      setCheckingIn(true);

      const preferredDepartmentsForStorage = preferredDepartments.map(dept => ({
        department: dept.department,
        emp_id: dept.emp_id,
        doctor_name: dept.doctor_name,
        priority: dept.priority,
        notes: dept.notes
      }));

      const checkInPayload = {
        patient_id: selectedPatient.patient_id,
        notes: checkInNotes,
        check_in_type: 'OPD',
        preferred_departments: preferredDepartmentsForStorage
      };

      if (selectedAppointment) {
        checkInPayload.appointment_id = selectedAppointment.appointment_id;
      }

      const checkInResponse = await fetch(`${API_ORIGIN}/api/check-in/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(checkInPayload),
      });

      if (!checkInResponse.ok) {
        const errorData = await checkInResponse.json();
        throw new Error(errorData.error || 'Failed to create check-in');
      }

      const checkInResult = await checkInResponse.json();
      console.log('Check-in successful:', checkInResult);

      if (referralRequired === 'yes') {
        if (referralType === 'external') {
          const referralPayload = {
            patient_id: selectedPatient.patient_id,
            is_same_hospital: false,
            ...referralData
          };

          const referralResponse = await fetch(`${API_ORIGIN}/api/referrals/create`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(referralPayload),
          });

          if (!referralResponse.ok) {
            const errorData = await referralResponse.json();
            throw new Error(errorData.error || 'Failed to create referral');
          }
        } else {
          for (const referral of internalReferrals) {
            const referralPayload = {
              patient_id: selectedPatient.patient_id,
              is_same_hospital: true,
              referring_physician_name: referral.doctor_name,
              preferred_department: referral.department,
              reason_for_referral: referral.notes || 'Internal referral',
              priority: 'routine',
              emp_id: referral.emp_id
            };

            const referralResponse = await fetch(`${API_ORIGIN}/api/referrals/create`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(referralPayload),
            });

            if (!referralResponse.ok) {
              const errorData = await referralResponse.json();
              throw new Error(errorData.error || `Failed to create referral to ${referral.department}`);
            }
          }
        }
      }

      toast({
        title: 'Check-in Successful',
        description: `Patient checked in ${preferredDepartments.length > 0 ? `with ${preferredDepartments.length} preferred department${preferredDepartments.length > 1 ? 's' : ''}` : ''}${referralRequired === 'yes' ? ` and ${referralType} referral` : ''} successfully`,
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      
      await fetchCheckedInPatients();
      await fetchPatients();
      await fetchAppointments();
      await fetchFollowUpPatients();
      onClose();
      
    } catch (error) {
      console.error('Error during check-in:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to complete check-in',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setCheckingIn(false);
    }
  };

  const getCheckInTime = (checkIn) => {
    if (!checkIn.check_in_time) return 'N/A';
    const date = new Date(checkIn.check_in_time);
    return date.toLocaleString();
  };

  const getCheckedInPatientName = (checkIn) => {
    if (checkIn.patient_first_name && checkIn.patient_last_name) {
      return `${checkIn.patient_first_name} ${checkIn.patient_last_name}`;
    }
    if (checkIn.patient_name) {
      return checkIn.patient_name;
    }
    return 'Unknown Patient';
  };

  const getAppointmentTime = (appointment) => {
    if (!appointment.appointment_date) return 'N/A';
    const date = new Date(appointment.appointment_date);
    return date.toLocaleString();
  };

  const pendingCheckIns = getPendingCheckIns();
  const pendingAppointments = getPendingAppointments();

  const isReferralFormValid = () => {
    if (referralRequired !== 'yes') return true;
    
    if (referralType === 'external') {
      return referralData.referring_physician_name && 
             referralData.physician_phone_number && 
             referralData.reason_for_referral;
    } else {
      return internalReferrals.length > 0;
    }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  if (loading) {
    return (
      <Box minH="100vh" bg="white" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text color="gray.600" fontSize="lg">Loading patients...</Text>
        </VStack>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg="gray.50">
      <Box bg="white" borderBottom="1px solid" borderColor="gray.200" py={6}>
        <Container maxW="7xl">
          <VStack align="start" spacing={2}>
            <Heading size="xl" color="gray.800">Patient Check-In</Heading>
            <Text color="gray.600">Manage patient arrivals and referral information</Text>
          </VStack>
        </Container>
      </Box>

      <Container maxW="7xl" py={8}>
        <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
          <CardBody>
            <Flex justify="space-between" align="center">
              <SimpleGrid columns={4} spacing={6} width="100%">
                <VStack align="start" spacing={1}>
                  <Text fontSize="sm" color="gray.600">Pending Check-ins</Text>
                  <Heading size="lg" color="gray.800">{pendingCheckIns.length} Patients</Heading>
                </VStack>
                <VStack align="start" spacing={1}>
                  <Text fontSize="sm" color="gray.600">Today's Appointments</Text>
                  <Heading size="lg" color="orange.600">{pendingAppointments.length} Appointments</Heading>
                </VStack>
                <VStack align="start" spacing={1}>
                  <Text fontSize="sm" color="gray.600">Follow-up Visits</Text>
                  <Heading size="lg" color="purple.600">{followUpPatients.length} Patients</Heading>
                </VStack>
                <VStack align="start" spacing={1}>
                  <Text fontSize="sm" color="gray.600">Checked-in Today</Text>
                  <Heading size="lg" color="green.600">{checkedInPatients.length} Patients</Heading>
                </VStack>
              </SimpleGrid>
            </Flex>
          </CardBody>
        </Card>

        <Tabs variant="enclosed" colorScheme="blue">
          <TabList>
            <Tab>
              <HStack spacing={2}>
                <Icon as={List} size={16} />
                <Text>Pending Check-ins</Text>
                {pendingCheckIns.length > 0 && (
                  <Badge colorScheme="blue" variant="solid" borderRadius="full" fontSize="sm">
                    {pendingCheckIns.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
            <Tab>
              <HStack spacing={2}>
                <Icon as={Calendar} size={16} />
                <Text>Appointments</Text>
                {pendingAppointments.length > 0 && (
                  <Badge colorScheme="orange" variant="solid" borderRadius="full" fontSize="sm">
                    {pendingAppointments.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
            <Tab>
              <HStack spacing={2}>
                <Icon as={RefreshCw} size={16} />
                <Text>Follow-up Check-in</Text>
                {followUpPatients.length > 0 && (
                  <Badge colorScheme="purple" variant="solid" borderRadius="full" fontSize="sm">
                    {followUpPatients.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
            <Tab>
              <HStack spacing={2}>
                <Icon as={Users} size={16} />
                <Text>Checked-in Patients</Text>
                {checkedInPatients.length > 0 && (
                  <Badge colorScheme="green" variant="solid" borderRadius="full" fontSize="sm">
                    {checkedInPatients.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
          </TabList>

          <TabPanels>
            {/* Pending Check-ins Tab */}
            <TabPanel p={0} pt={4}>
              <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
                <CardHeader>
                  <VStack align="start" spacing={4}>
                    <Heading size="md" color="gray.800">Pending Check-ins</Heading>
                    
                    <InputGroup maxW="400px">
                      <InputLeftElement pointerEvents="none">
                        <Icon as={Search} color="gray.400" />
                      </InputLeftElement>
                      <Input
                        placeholder="Search by patient name or ID..."
                        value={searchQuery}
                        onChange={handleSearchChange}
                        bg="white"
                      />
                    </InputGroup>
                    
                    {searchQuery && (
                      <HStack>
                        <Text fontSize="sm" color="gray.600">
                          Showing {pendingCheckIns.length} results for "{searchQuery}"
                        </Text>
                        <Button size="sm" variant="ghost" onClick={clearSearch}>
                          Clear
                        </Button>
                      </HStack>
                    )}
                  </VStack>
                </CardHeader>
                <CardBody p={0}>
                  <Box overflowX="auto">
                    <Table variant="simple">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th color="gray.600" fontWeight="600">Patient Info</Th>
                          <Th color="gray.600" fontWeight="600">Contact Information</Th>
                          <Th color="gray.600" fontWeight="600">Appointment Details</Th>
                          <Th color="gray.600" fontWeight="600">Type</Th>
                          <Th color="gray.600" fontWeight="600">Status</Th>
                          <Th color="gray.600" fontWeight="600">Action</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {pendingCheckIns.map((patient) => {
                          const appointmentDetails = getAppointmentDetailsDisplay(patient);
                          const hasAppointment = patient.is_appointment || appointmentDetails;
                          
                          return (
                            <Tr key={patient.patient_id} _hover={{ bg: 'gray.50' }}>
                              <Td>
                                <HStack spacing={3}>
                                  <Avatar 
                                    size="sm" 
                                    name={getPatientFullName(patient)}
                                    src={getAvatarUrl(patient.photo_url, getPatientFullName(patient))}
                                    bg="blue.500"
                                  />
                                  <Box>
                                    <Text fontWeight="500" color="gray.800">
                                      {getPatientFullName(patient)}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                      ID: {patient.patient_id}
                                    </Text>
                                    {hasAppointment && (
                                      <Badge colorScheme="orange" variant="subtle" fontSize="sm">
                                        Has Appointment
                                      </Badge>
                                    )}
                                  </Box>
                                </HStack>
                              </Td>
                              <Td>
                                <VStack align="start" spacing={1}>
                                  <Text fontSize="sm">
                                    <strong>Phone:</strong> {patient.phone_number || 'N/A'}
                                  </Text>
                                  <Text fontSize="sm">
                                    <strong>Email:</strong> {patient.email_id || 'N/A'}
                                  </Text>
                                </VStack>
                              </Td>
                              <Td>
                                {hasAppointment ? (
                                  <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" fontWeight="500">
                                      {appointmentDetails?.doctor || 'Unknown Doctor'}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                      {appointmentDetails?.department || 'General'}
                                    </Text>
                                    <Text fontSize="sm" color="gray.500">
                                      {appointmentDetails?.purpose || 'Regular Consultation'}
                                    </Text>
                                  </VStack>
                                ) : (
                                  <Text fontSize="sm" color="gray.400" fontStyle="italic">
                                    No appointment
                                  </Text>
                                )}
                              </Td>
                              <Td>
                                {hasAppointment ? (
                                  <Badge colorScheme="orange" variant="solid">
                                    Appointment
                                  </Badge>
                                ) : (
                                  <Badge colorScheme="blue" variant="solid">
                                    Walk-in
                                  </Badge>
                                )}
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme="blue"
                                  variant="subtle"
                                  fontSize="sm"
                                  px={2}
                                  py={1}
                                >
                                  Not Checked In
                                </Badge>
                              </Td>
                              <Td>
                                <Button
                                  size="sm"
                                  colorScheme="green"
                                  leftIcon={<CheckCircle size={16} />}
                                  onClick={() => hasAppointment ? 
                                    handleAppointmentCheckIn(patient.is_appointment ? patient : getAppointmentDetailsForPatient(patient.patient_id)) : 
                                    handleCheckIn(patient)
                                  }
                                >
                                  Check In
                                </Button>
                              </Td>
                            </Tr>
                          );
                        })}
                      </Tbody>
                    </Table>
                    
                    {pendingCheckIns.length === 0 && (
                      <Box py={12} textAlign="center">
                        {searchQuery ? (
                          <>
                            <Icon as={Search} size={48} color="gray.300" mb={4} />
                            <Text color="gray.500" fontSize="lg">No patients found</Text>
                            <Text color="gray.400" fontSize="sm">
                              No patients match your search for "{searchQuery}"
                            </Text>
                            <Button mt={2} variant="ghost" onClick={clearSearch}>
                              Clear search
                            </Button>
                          </>
                        ) : (
                          <>
                            <Icon as={CheckCircle} size={48} color="gray.300" mb={4} />
                            <Text color="gray.500" fontSize="lg">No pending check-ins</Text>
                            <Text color="gray.400" fontSize="sm">All patients are checked in or no patients available</Text>
                          </>
                        )}
                      </Box>
                    )}
                  </Box>
                </CardBody>
              </Card>
            </TabPanel>

            {/* Appointments Tab */}
            <TabPanel p={0} pt={4}>
              <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
                <CardHeader>
                  <Heading size="md" color="gray.800">Today's Appointments</Heading>
                </CardHeader>
                <CardBody p={0}>
                  <Box overflowX="auto">
                    {appointmentsLoading ? (
                      <Box py={12} textAlign="center">
                        <Spinner size="lg" color="blue.500" thickness="3px" mb={4} />
                        <Text color="gray.600" fontSize="lg">Loading appointments...</Text>
                      </Box>
                    ) : (
                      <>
                        <Table variant="simple">
                          <Thead bg="gray.50">
                            <Tr>
                              <Th color="gray.600" fontWeight="600">Patient Info</Th>
                              <Th color="gray.600" fontWeight="600">Appointment Details</Th>
                              <Th color="gray.600" fontWeight="600">Doctor & Department</Th>
                              <Th color="gray.600" fontWeight="600">Appointment Time</Th>
                              <Th color="gray.600" fontWeight="600">Status</Th>
                              <Th color="gray.600" fontWeight="600">Action</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {pendingAppointments.map((appointment) => (
                              <Tr key={appointment.appointment_id} _hover={{ bg: 'gray.50' }}>
                                <Td>
                                  <HStack spacing={3}>
                                    <Avatar 
                                      size="sm" 
                                      name={getAppointmentPatientName(appointment)}
                                      bg="blue.500"
                                    />
                                    <Box>
                                      <Text fontWeight="500" color="gray.800">
                                        {getAppointmentPatientName(appointment)}
                                      </Text>
                                      <Text fontSize="sm" color="gray.600">
                                        ID: {appointment.patient_id}
                                      </Text>
                                    </Box>
                                  </HStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" color="blue.600" fontWeight="700">
                                      {appointment.booking_number || `#${appointment.appointment_id}`}
                                    </Text>
                                    <Text fontSize="sm">
                                      <strong>Purpose:</strong> {appointment.purpose || 'Regular Consultation'}
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" fontWeight="500">
                                      {getAppointmentDoctorName(appointment)}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                      {appointment.department_name || appointment.department}
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" fontWeight="500">
                                      {getAppointmentTime(appointment)}
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Badge 
                                    colorScheme="orange"
                                    variant="subtle"
                                    fontSize="sm"
                                    px={2}
                                    py={1}
                                  >
                                    Scheduled
                                  </Badge>
                                </Td>
                                <Td>
                                  <Button
                                    size="sm"
                                    colorScheme="green"
                                    leftIcon={<CheckCircle size={16} />}
                                    onClick={() => handleAppointmentCheckIn(appointment)}
                                  >
                                    Check In
                                  </Button>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                        
                        {pendingAppointments.length === 0 && (
                          <Box py={12} textAlign="center">
                            <Icon as={Calendar} size={48} color="gray.300" mb={4} />
                            <Text color="gray.500" fontSize="lg">No appointments for today</Text>
                            <Text color="gray.400" fontSize="sm">Appointments will appear here when scheduled</Text>
                          </Box>
                        )}
                      </>
                    )}
                  </Box>
                </CardBody>
              </Card>
            </TabPanel>

            {/* Follow-up Check-in Tab */}
            <TabPanel p={0} pt={4}>
              <FollowUpCheckInTab
                followUpPatients={followUpPatients}
                followUpLoading={followUpLoading}
                onCheckIn={handleFollowUpCheckIn}
                isPatientCheckedIn={isPatientCheckedIn}
              />
            </TabPanel>

            {/* Checked-in Patients Tab */}
            <TabPanel p={0} pt={4}>
              <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
                <CardHeader>
                  <Heading size="md" color="gray.800">Checked-in Patients</Heading>
                </CardHeader>
                <CardBody p={0}>
                  <Box overflowX="auto">
                    {checkInLoading ? (
                      <Box py={12} textAlign="center">
                        <Spinner size="lg" color="blue.500" thickness="3px" mb={4} />
                        <Text color="gray.600" fontSize="lg">Loading checked-in patients...</Text>
                      </Box>
                    ) : (
                      <>
                        <Table variant="simple">
                          <Thead bg="gray.50">
                            <Tr>
                              <Th color="gray.600" fontWeight="600">Patient Info</Th>
                              <Th color="gray.600" fontWeight="600">Check-in Details</Th>
                              <Th color="gray.600" fontWeight="600">Check-in Time</Th>
                              <Th color="gray.600" fontWeight="600">Check-in Notes</Th>
                              <Th color="gray.600" fontWeight="600">Case Sheet ID</Th>
                              <Th color="gray.600" fontWeight="600">Status</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {checkedInPatients.map((checkIn) => (
                              <Tr key={checkIn.check_in_id} _hover={{ bg: 'gray.50' }}>
                                <Td>
                                  <HStack spacing={3}>
                                    <Avatar 
                                      size="sm" 
                                      name={getCheckedInPatientName(checkIn)}
                                      bg="blue.500"
                                    />
                                    <Box>
                                      <Text fontWeight="500" color="gray.800">
                                        {getCheckedInPatientName(checkIn)}
                                      </Text>
                                      <Text fontSize="sm" color="gray.600">
                                        ID: {checkIn.patient_id}
                                      </Text>
                                    </Box>
                                  </HStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Text fontSize="sm">
                                      <strong>Check-in ID:</strong> #{checkIn.check_in_id}
                                    </Text>
                                    {checkIn.appointment_id && (
                                      <Text fontSize="sm" color="blue.600" fontWeight="700">
                                        {checkIn.booking_number || `#${checkIn.appointment_id}`}
                                      </Text>
                                    )}
                                  </VStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" fontWeight="500">
                                      {getCheckInTime(checkIn)}
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Text fontSize="sm" maxW="200px" noOfLines={2}>
                                    {checkIn.notes || 'No notes provided'}
                                  </Text>
                                </Td>
                                <Td>
                                  <Badge colorScheme="purple" variant="subtle">
                                    #{checkIn.case_sheet_id || checkIn.casesheet_id || 'N/A'}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge 
                                    colorScheme="green"
                                    variant="subtle"
                                    fontSize="sm"
                                    px={2}
                                    py={1}
                                  >
                                    Checked In
                                  </Badge>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                        
                        {checkedInPatients.length === 0 && (
                          <Box py={12} textAlign="center">
                            <Icon as={Users} size={48} color="gray.300" mb={4} />
                            <Text color="gray.500" fontSize="lg">No checked-in patients</Text>
                            <Text color="gray.400" fontSize="sm">Patients will appear here after check-in</Text>
                          </Box>
                        )}
                      </>
                    )}
                  </Box>
                </CardBody>
              </Card>
            </TabPanel>
          </TabPanels>
        </Tabs>

        {/* Check-in Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader borderBottom="1px solid" borderColor="gray.200">
              <Heading size="md">
                {selectedAppointment ? 'Appointment Check-In' : 
                 selectedPatient?.follow_up ? 'Follow-up Check-In' : 'Patient Check-In'}
              </Heading>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py={6}>
              {selectedPatient && (
                <VStack spacing={6} align="stretch">
                  <SimpleGrid columns={2} spacing={6}>
                    <Box>
                      <Text fontSize="sm" color="gray.600" mb={2}>Patient Information</Text>
                      <HStack spacing={3}>
                        <Avatar 
                          size="md" 
                          name={getPatientFullName(selectedPatient)}
                          src={getAvatarUrl(selectedPatient.photo_url, getPatientFullName(selectedPatient))}
                          bg="blue.500"
                        />
                        <Box>
                          <Text fontWeight="500">{getPatientFullName(selectedPatient)}</Text>
                          <Text fontSize="sm" color="gray.600">
                            Patient ID: {selectedPatient.patient_id}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            Age: {selectedPatient.age || 'N/A'}, Gender: {selectedPatient.gender || 'N/A'}
                          </Text>
                        </Box>
                      </HStack>
                    </Box>
                    
                    <Box>
                      <Text fontSize="sm" color="gray.600" mb={2}>Contact Information</Text>
                      <VStack align="start" spacing={1}>
                        <Text fontSize="sm">
                          <strong>Phone:</strong> {selectedPatient.phone_number || 'N/A'}
                        </Text>
                        <Text fontSize="sm">
                          <strong>Email:</strong> {selectedPatient.email_id || 'N/A'}
                        </Text>
                        <Text fontSize="sm">
                          <strong>Emergency Contact:</strong> {selectedPatient.emergency_contact_name || 'N/A'} ({selectedPatient.emergency_contact_no || 'N/A'})
                        </Text>
                      </VStack>
                    </Box>
                  </SimpleGrid>

                  {selectedAppointment && (
                    <>
                      <Divider />
                      <Box p={4} bg="orange.50" borderRadius="md" border="1px solid" borderColor="orange.200">
                        <HStack spacing={2} mb={2}>
                          <Icon as={Calendar} color="orange.500" />
                          <Text fontWeight="600" color="orange.700">Appointment Information</Text>
                        </HStack>
                        <SimpleGrid columns={2} spacing={4}>
                          <Box>
                            <Text fontSize="sm" fontWeight="500">Booking No.</Text>
                            <Text fontSize="sm" color="blue.600" fontWeight="700">
                              {selectedAppointment.booking_number || `#${selectedAppointment.appointment_id}`}
                            </Text>
                          </Box>
                          <Box>
                            <Text fontSize="sm" fontWeight="500">Doctor</Text>
                            <Text fontSize="sm" color="gray.600">{getAppointmentDoctorName(selectedAppointment)}</Text>
                          </Box>
                          <Box>
                            <Text fontSize="sm" fontWeight="500">Department</Text>
                            <Text fontSize="sm" color="gray.600">{selectedAppointment.department_name || selectedAppointment.department}</Text>
                          </Box>
                          <Box>
                            <Text fontSize="sm" fontWeight="500">Purpose</Text>
                            <Text fontSize="sm" color="gray.600">{selectedAppointment.purpose || 'Regular Consultation'}</Text>
                          </Box>
                        </SimpleGrid>
                      </Box>
                    </>
                  )}

                  <Divider />

                  <Box p={4} bg="gray.50" borderRadius="md">
                    <Text fontSize="sm" color="gray.600" mb={2}>Medical Information</Text>
                    <SimpleGrid columns={2} spacing={4}>
                      <Box>
                        <Text fontSize="sm" fontWeight="500">Blood Group</Text>
                        <Text fontSize="sm" color="gray.600">
                          {selectedPatient.blood_group || 'Not specified'}
                        </Text>
                      </Box>
                      <Box>
                        <Text fontSize="sm" fontWeight="500">Allergies</Text>
                        <Text fontSize="sm" color="gray.600">
                          {selectedPatient.allergies || 'None reported'}
                        </Text>
                      </Box>
                    </SimpleGrid>
                  </Box>

                  <Divider />

                  {!selectedAppointment && (
                    <Box 
                      p={4} 
                      border="2px solid" 
                      borderColor="purple.200" 
                      borderRadius="md" 
                      bg="purple.50"
                    >
                      <HStack spacing={2} mb={4}>
                        <Icon as={Stethoscope} color="purple.500" />
                        <Text fontWeight="600" color="purple.700">Preferred Departments</Text>
                      </HStack>
                      
                      <Text fontSize="sm" color="gray.600" mb={3}>
                        Add departments and doctors you'd like to refer this patient to
                      </Text>
                      
                      <Box p={4} bg="white" borderRadius="md" border="1px solid" borderColor="gray.200">
                        <SimpleGrid columns={2} spacing={4}>
                          <FormControl isRequired>
                            <FormLabel fontSize="sm">Department</FormLabel>
                            <Select
                              value={currentPreferredDepartment.department}
                              onChange={(e) => handlePreferredDepartmentChange(e.target.value)}
                              bg="white"
                              placeholder="Select department"
                            >
                              {departmentsLoading ? (
                                <option>Loading departments...</option>
                              ) : (
                                departments
                                  .filter(dept => dept.is_active)
                                  .map(dept => (
                                    <option key={dept.dept_id} value={dept.department}>
                                      {dept.department}
                                    </option>
                                  ))
                              )}
                            </Select>
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel fontSize="sm">Doctor</FormLabel>
                            <Select
                              value={currentPreferredDepartment.emp_id}
                              onChange={(e) => {
                                const selectedDoctor = doctors.find(doc => doc.employee_id.toString() === e.target.value);
                                handlePreferredDoctorSelect(e.target.value, `Dr. ${selectedDoctor?.first_name} ${selectedDoctor?.last_name}`);
                              }}
                              bg="white"
                              placeholder="Select doctor"
                              isDisabled={!currentPreferredDepartment.department}
                            >
                              {doctorsLoading ? (
                                <option>Loading doctors...</option>
                              ) : (
                                doctors.map(doctor => (
                                  <option key={doctor.employee_id} value={doctor.employee_id}>
                                    Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                                  </option>
                                ))
                              )}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm">Priority</FormLabel>
                            <Select
                              value={currentPreferredDepartment.priority}
                              onChange={(e) => setCurrentPreferredDepartment(prev => ({
                                ...prev,
                                priority: e.target.value
                              }))}
                              bg="white"
                            >
                              <option value="routine">Routine</option>
                              <option value="urgent">Urgent</option>
                              <option value="emergency">Emergency</option>
                            </Select>
                          </FormControl>

                          <FormControl gridColumn="1 / -1">
                            <FormLabel fontSize="sm">Notes</FormLabel>
                            <Textarea
                              value={currentPreferredDepartment.notes}
                              onChange={(e) => setCurrentPreferredDepartment(prev => ({
                                ...prev,
                                notes: e.target.value
                              }))}
                              placeholder="Notes for this department referral..."
                              rows={2}
                              bg="white"
                            />
                          </FormControl>
                        </SimpleGrid>
                        
                        <Button
                          mt={3}
                          colorScheme="purple"
                          size="sm"
                          onClick={addPreferredDepartment}
                          isDisabled={!currentPreferredDepartment.department || !currentPreferredDepartment.emp_id}
                        >
                          Add Preferred Department
                        </Button>
                      </Box>

                      {preferredDepartments.length > 0 && (
                        <Box mt={4}>
                          <Text fontWeight="600" mb={2} color="gray.700">
                            Added Preferred Departments ({preferredDepartments.length})
                          </Text>
                          <Wrap spacing={3}>
                            {preferredDepartments.map((dept) => (
                              <WrapItem key={dept.id}>
                                <Badge
                                  colorScheme="purple"
                                  variant="subtle"
                                  fontSize="sm"
                                  px={3}
                                  py={2}
                                  borderRadius="md"
                                >
                                  <HStack spacing={2}>
                                    <Box>
                                      <Text fontWeight="600">{dept.department}</Text>
                                      <Text fontSize="sm">{dept.doctor_name}</Text>
                                      <Text fontSize="sm" textTransform="capitalize">
                                        {dept.priority} priority
                                      </Text>
                                    </Box>
                                    <CloseButton 
                                      size="sm" 
                                      onClick={() => removePreferredDepartment(dept.id)}
                                    />
                                  </HStack>
                                </Badge>
                              </WrapItem>
                            ))}
                          </Wrap>
                        </Box>
                      )}
                    </Box>
                  )}

                  {selectedAppointment && preferredDepartments.length > 0 && (
                    <Box 
                      p={4} 
                      border="2px solid" 
                      borderColor="green.200" 
                      borderRadius="md" 
                      bg="green.50"
                    >
                      <HStack spacing={2} mb={4}>
                        <Icon as={Stethoscope} color="green.500" />
                        <Text fontWeight="600" color="green.700">Preferred Department (From Appointment)</Text>
                      </HStack>
                      
                      <Wrap spacing={3}>
                        {preferredDepartments.map((dept) => (
                          <WrapItem key={dept.id}>
                            <Badge
                              colorScheme="green"
                              variant="subtle"
                              fontSize="sm"
                              px={3}
                              py={2}
                              borderRadius="md"
                            >
                              <HStack spacing={2}>
                                <Box>
                                  <Text fontWeight="600">{dept.department}</Text>
                                  <Text fontSize="sm">{dept.doctor_name}</Text>
                                  <Text fontSize="sm">Appointment Booking</Text>
                                </Box>
                              </HStack>
                            </Badge>
                          </WrapItem>
                        ))}
                      </Wrap>
                    </Box>
                  )}

                  <Divider />

                  <FormControl>
                    <FormLabel fontWeight="600" color="gray.700">
                      Do you have any referrals?
                    </FormLabel>
                    <RadioGroup value={referralRequired} onChange={setReferralRequired}>
                      <Stack direction="row" spacing={4}>
                        <Radio value="no">No</Radio>
                        <Radio value="yes">Yes</Radio>
                      </Stack>
                    </RadioGroup>
                  </FormControl>

                  {referralRequired === 'yes' && (
                    <Box 
                      p={4} 
                      border="2px solid" 
                      borderColor="blue.200" 
                      borderRadius="md" 
                      bg="blue.50"
                    >
                      <HStack spacing={2} mb={4}>
                        <Icon as={FileText} color="blue.500" />
                        <Text fontWeight="600" color="blue.700">Referral Information</Text>
                      </HStack>
                      
                      <FormControl mb={4}>
                        <FormLabel fontSize="sm" fontWeight="600">Referral Type</FormLabel>
                        <RadioGroup value={referralType} onChange={handleReferralTypeChange}>
                          <Stack direction="row" spacing={4}>
                            <Radio value="external">External Hospital</Radio>
                            <Radio value="internal">Same Hospital</Radio>
                          </Stack>
                        </RadioGroup>
                      </FormControl>

                      {referralType === 'external' && (
                        <SimpleGrid columns={2} spacing={4}>
                          <FormControl isRequired>
                            <FormLabel fontSize="sm">Referring Physician Name</FormLabel>
                            <Input
                              value={referralData.referring_physician_name}
                              onChange={(e) => setReferralData(prev => ({
                                ...prev,
                                referring_physician_name: e.target.value
                              }))}
                              placeholder="Doctor name"
                              bg="white"
                            />
                          </FormControl>
                          
                          <FormControl>
                            <FormLabel fontSize="sm">Hospital/Clinic Name</FormLabel>
                            <Input
                              value={referralData.referring_hospital_name}
                              onChange={(e) => setReferralData(prev => ({
                                ...prev,
                                referring_hospital_name: e.target.value
                              }))}
                              placeholder="City General Hospital"
                              bg="white"
                            />
                          </FormControl>
                          
                          <FormControl isRequired>
                            <FormLabel fontSize="sm">Physician Phone Number</FormLabel>
                            <Input
                              value={referralData.physician_phone_number}
                              onChange={(e) => setReferralData(prev => ({
                                ...prev,
                                physician_phone_number: e.target.value
                              }))}
                              placeholder="+1 (555) 123-4567"
                              bg="white"
                            />
                          </FormControl>
                          
                          <FormControl>
                            <FormLabel fontSize="sm">Physician Email</FormLabel>
                            <Input
                              value={referralData.physician_email}
                              onChange={(e) => setReferralData(prev => ({
                                ...prev,
                                physician_email: e.target.value
                              }))}
                              placeholder="doctor@hospital.com"
                              bg="white"
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm">Priority</FormLabel>
                            <Select
                              value={referralData.priority}
                              onChange={(e) => setReferralData(prev => ({
                                ...prev,
                                priority: e.target.value
                              }))}
                              bg="white"
                            >
                              <option value="routine">Routine</option>
                              <option value="urgent">Urgent</option>
                              <option value="emergency">Emergency</option>
                            </Select>
                          </FormControl>
                          
                          <FormControl gridColumn="1 / -1" isRequired>
                            <FormLabel fontSize="sm">Reason for Referral</FormLabel>
                            <Textarea
                              value={referralData.reason_for_referral}
                              onChange={(e) => setReferralData(prev => ({
                                ...prev,
                                reason_for_referral: e.target.value
                              }))}
                              placeholder="Please describe the reason for referral..."
                              rows={3}
                              bg="white"
                            />
                          </FormControl>
                          
                          <FormControl gridColumn="1 / -1">
                            <FormLabel fontSize="sm">Additional Notes</FormLabel>
                            <Textarea
                              value={referralData.additional_notes}
                              onChange={(e) => setReferralData(prev => ({
                                ...prev,
                                additional_notes: e.target.value
                              }))}
                              placeholder="Any additional information or notes..."
                              rows={2}
                              bg="white"
                            />
                          </FormControl>
                        </SimpleGrid>
                      )}

                      {referralType === 'internal' && (
                        <VStack spacing={4} align="stretch">
                          <Box p={4} bg="white" borderRadius="md" border="1px solid" borderColor="gray.200">
                            <Text fontWeight="600" mb={3} color="gray.700">Add Internal Referral</Text>
                            <SimpleGrid columns={2} spacing={4}>
                              <FormControl isRequired>
                                <FormLabel fontSize="sm">Department</FormLabel>
                                <Select
                                  value={currentInternalReferral.department}
                                  onChange={(e) => handleInternalDepartmentChange(e.target.value)}
                                  bg="white"
                                  placeholder="Select department"
                                >
                                  {departmentsLoading ? (
                                    <option>Loading departments...</option>
                                  ) : (
                                    departments
                                      .filter(dept => dept.is_active)
                                      .map(dept => (
                                        <option key={dept.dept_id} value={dept.department}>
                                          {dept.department}
                                        </option>
                                      ))
                                  )}
                                </Select>
                              </FormControl>

                              <FormControl isRequired>
                                <FormLabel fontSize="sm">Doctor</FormLabel>
                                <Select
                                  value={currentInternalReferral.emp_id}
                                  onChange={(e) => {
                                    const selectedDoctor = doctors.find(doc => doc.employee_id.toString() === e.target.value);
                                    handleInternalDoctorSelect(e.target.value, `Dr. ${selectedDoctor?.first_name} ${selectedDoctor?.last_name}`);
                                  }}
                                  bg="white"
                                  placeholder="Select doctor"
                                  isDisabled={!currentInternalReferral.department}
                                >
                                  {doctorsLoading ? (
                                    <option>Loading doctors...</option>
                                  ) : (
                                    doctors.map(doctor => (
                                      <option key={doctor.employee_id} value={doctor.employee_id}>
                                        Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                                      </option>
                                    ))
                                  )}
                                </Select>
                              </FormControl>

                              <FormControl gridColumn="1 / -1">
                                <FormLabel fontSize="sm">Referral Notes</FormLabel>
                                <Textarea
                                  value={currentInternalReferral.notes}
                                  onChange={(e) => setCurrentInternalReferral(prev => ({
                                    ...prev,
                                    notes: e.target.value
                                  }))}
                                  placeholder="Notes for this referral..."
                                  rows={2}
                                  bg="white"
                                />
                              </FormControl>
                            </SimpleGrid>
                            
                            <Button
                              mt={3}
                              colorScheme="blue"
                              size="sm"
                              onClick={addInternalReferral}
                              isDisabled={!currentInternalReferral.department || !currentInternalReferral.emp_id}
                            >
                              Add Referral
                            </Button>
                          </Box>

                          {internalReferrals.length > 0 && (
                            <Box>
                              <Text fontWeight="600" mb={2} color="gray.700">
                                Added Referrals ({internalReferrals.length})
                              </Text>
                              <Wrap spacing={3}>
                                {internalReferrals.map((referral) => (
                                  <WrapItem key={referral.id}>
                                    <Badge
                                      colorScheme="green"
                                      variant="subtle"
                                      fontSize="sm"
                                      px={3}
                                      py={2}
                                      borderRadius="md"
                                    >
                                      <HStack spacing={2}>
                                        <Box>
                                          <Text fontWeight="600">{referral.department}</Text>
                                          <Text fontSize="sm">{referral.doctor_name}</Text>
                                        </Box>
                                        <CloseButton 
                                          size="sm" 
                                          onClick={() => removeInternalReferral(referral.id)}
                                        />
                                      </HStack>
                                    </Badge>
                                  </WrapItem>
                                ))}
                              </Wrap>
                            </Box>
                          )}
                        </VStack>
                      )}
                    </Box>
                  )}

                  <FormControl>
                    <FormLabel fontWeight="600" color="gray.700">
                      Check-in Notes
                    </FormLabel>
                    <Textarea
                      value={checkInNotes}
                      onChange={(e) => setCheckInNotes(e.target.value)}
                      placeholder="Enter any additional notes for this check-in..."
                      rows={3}
                      bg="white"
                    />
                  </FormControl>

                  <Alert status="info" borderRadius="md">
                    <AlertIcon />
                    <Box>
                      <AlertTitle>Check-in Summary</AlertTitle>
                      <AlertDescription>
                        {selectedAppointment 
                          ? `Appointment check-in with ${getAppointmentDoctorName(selectedAppointment)}`
                          : preferredDepartments.length > 0 
                            ? `Patient will be checked in with ${preferredDepartments.length} preferred department${preferredDepartments.length > 1 ? 's' : ''}`
                            : 'Patient will be checked in as a regular visit'
                        }
                        {referralRequired === 'yes' 
                          ? ` and ${referralType} referral${referralType === 'internal' && internalReferrals.length > 1 ? 's' : ''}`
                          : ''
                        }
                      </AlertDescription>
                    </Box>
                  </Alert>
                </VStack>
              )}
            </ModalBody>
            <ModalFooter borderTop="1px solid" borderColor="gray.200">
              <Button variant="outline" mr={3} onClick={onClose}>
                Cancel
              </Button>
              <Button 
                colorScheme="green" 
                onClick={handleCheckInSubmit}
                isLoading={checkingIn}
                loadingText="Checking In..."
                leftIcon={<ArrowRight size={16} />}
                isDisabled={!isReferralFormValid()}
              >
                Complete Check-in
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default PatientCheckInPage;