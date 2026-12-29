import PatientRecord from "../../components/PatientRecord";
import "../OPD/outpatient.css";
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, VStack, HStack, Text, Heading, SimpleGrid, Divider, Spinner,
  Alert, AlertIcon, Container, Flex, Icon, Input, Button, Avatar,
  Tooltip, useToast, Fade, Skeleton, Stack
} from '@chakra-ui/react';
import {
  FiSearch, FiClock, FiArrowUp, FiFileText, FiActivity, FiX,
  FiChevronRight, FiUser, FiAlertCircle
} from 'react-icons/fi';
import { FaUserInjured, FaStethoscope, FaNotesMedical, FaHospital } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;


// --- Helper Functions ---
const formatTime = (dateString) => {
  if (!dateString) return '';
  try {
    return new Date(dateString).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  } catch { return ''; }
};

const formatDateTime = (dateString) => {
  if (!dateString) return 'N/A';
  try {
    return new Date(dateString).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  } catch { return 'Invalid date'; }
};

const getAvatarColor = (name) => {
  if (!name) return '#6B6B75';
  const colors = ['#111111', '#166534', '#4A3FD1', '#0891b2', '#4f46e5', '#db2777'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
};

// --- Main Component ---
const OPDConsultationPage = () => {
  const [visits, setVisits] = useState([]);
  const [filteredVisits, setFilteredVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('queue');
  const { user, employeeId, isAuthenticated, loading: authLoading } = useAuth();
  const toast = useToast();

  const hospital_id = user?.hospital_id;
  const roles = String(user?.role || '').toLowerCase();
  const seesAll = !roles.includes('doctor') && (user?.is_admin === true || roles.includes('admin'));

  useEffect(() => {
    if (isAuthenticated && employeeId) {
      fetchVisitsByDoctor(employeeId);
    }
  }, [isAuthenticated, employeeId]);

  useEffect(() => {
    filterAndSort();
  }, [searchTerm, visits, sortBy]);

  const fetchVisitsByDoctor = async (empId) => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const get = (url) => fetch(`${BaseUrl}${url}`, { headers: { 'Authorization': `Bearer ${token}` } });
      // an admin who is not a doctor sees every doctor's queue
      // ponytail: one request per doctor; give the server an "all doctors" query if a hospital has dozens
      const doctors = seesAll ? (await (await get('/doctor-board')).json()).data : [{ id: empId }];
      const answers = await Promise.all(doctors.map(async ({ id, name }) => {
        const response = await get(`/preferred-departments/preferred-employee/${id}?hospital_id=${hospital_id}`);
        if (response.status === 404) return [];
        if (!response.ok) throw new Error(`Server error: ${response.status}`);
        return ((await response.json()).data || []).map((v) => ({ ...v, doctor: seesAll ? name : '' }));
      }));
      const data = { success: true, data: answers.flat() };

      if (data.success) {
        const transformedData = (data.data || []).map(item => ({
          visit_id: item.visit.visit_id,
          doctor: item.doctor,
          patient_id: item.patient.patient_id,
          first_name: item.patient.first_name,
          last_name: item.patient.last_name,
          full_name: item.patient.full_name,
          age: item.patient.age,
          gender: item.patient.gender,
          umr_no: item.visit.umr_no,
          visit_date: item.visit.visit_date,
          visit_type: item.visit.visit_type,
          cheif_complaint: item.visit.cheif_complaint,
          pre_diagnosis: item.visit.pre_diagnosis,
          diagnosis: item.visit.diagnosis,
          nurse_notes: item.visit.nurse_notes || [],
          doctor_notes: item.visit.doctor_notes,
          qr_code_value: item.visit.qr_code_value,
          flow_mode: item.visit.flow_mode,
          queue_stage: item.visit.queue_stage,
          nurse_queue_no: item.visit.nurse_queue_no,
          doctor_queue_no: item.visit.doctor_queue_no,
          nurse_completed_at: item.visit.nurse_completed_at,
          created_at: item.visit.created_at,
          updated_at: item.visit.updated_at,
          preferred_department_id: item.preferred_department?.preferred_department_id,
          department_name: item.preferred_department?.department_name,
          employee_name: item.preferred_department?.employee_name,
          employee_designation: item.preferred_department?.employee_designation,
          employee_specialization: item.preferred_department?.employee_specialization,
          created_by_name: item.created_by_employee?.full_name,
        }));

        setVisits(transformedData);
        setFilteredVisits(transformedData);
      } else {
        const msg = (data.message || '').toLowerCase();
        if (msg.includes('not found') || msg.includes('no data') || msg.includes('no record') || msg.includes('empty')) {
          setVisits([]);
          setFilteredVisits([]);
        } else {
          setError(data.message || 'Failed to fetch visits');
          toast({
            title: 'Error',
            description: data.message,
            status: 'error',
            duration: 4000,
            isClosable: true,
            position: 'top'
          });
        }
      }
    } catch (err) {
      setError(err.message);
      toast({
        title: 'Connection Error',
        description: err.message,
        status: 'error',
        duration: 4000,
        isClosable: true,
        position: 'top'
      });
    } finally {
      setLoading(false);
    }
  };

  const filterAndSort = useCallback(() => {
    let result = [...visits];

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(item =>
        (item.full_name || '').toLowerCase().includes(q) ||
        (item.patient_id?.toString().includes(q)) ||
        (item.visit_id?.toString().includes(q)) ||
        (item.umr_no || '').toLowerCase().includes(q) ||
        (item.cheif_complaint || '').toLowerCase().includes(q) ||
        (item.department_name || '').toLowerCase().includes(q)
      );
    }

    if (sortBy === 'queue') {
      result.sort((a, b) => {
        const qa = a.doctor_queue_no ?? 999999;
        const qb = b.doctor_queue_no ?? 999999;
        if (qa !== qb) return qa - qb;
        return new Date(a.created_at) - new Date(b.created_at);
      });
    } else if (sortBy === 'time') {
      result.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (sortBy === 'name') {
      result.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));
    } else if (sortBy === 'visit_type') {
      result.sort((a, b) => (a.visit_type || '').localeCompare(b.visit_type || ''));
    }

    setFilteredVisits(result);
  }, [searchTerm, visits, sortBy]);

  const getStats = () => {
    const s = { total: visits.length, new: 0, followup: 0, with_notes: 0 };
    visits.forEach(item => {
      if (item.visit_type === 'new') s.new++;
      else if (item.visit_type === 'followup') s.followup++;
      if (item.nurse_notes?.length > 0) s.with_notes++;
    });
    return s;
  };

  const refreshData = () => { if (employeeId) fetchVisitsByDoctor(employeeId); };

  if (authLoading) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="var(--hx-muted)" fontSize="13px">Verifying credentials...</Text>
        </VStack>
      </Flex>
    );
  }

  if (!isAuthenticated) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <Alert status="warning" borderRadius="8px" maxW="md" border="1px solid #fef3c7" bg="#fffbeb">
          <AlertIcon color="#92400E" />
          <Text fontSize="14px" color="var(--hx-ink-2)">Please log in to access consultations</Text>
        </Alert>
      </Flex>
    );
  }

  const stats = getStats();
  const doctorName = user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Doctor';

  return (
    <Box className="opd-page">
      {/* ===== HEADER ===== */}
      <Box className="opd-header" 
        bg="white" 
        borderBottom="1px solid #EFEFEF" 
        py="20px" 
        px="24px"
         
         
        
      >
        <Container maxW="container.xxl" px={0}>
          <Flex justify="space-between" align="center" mb="16px">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Heading as="h1" fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
                  OPD Consultation Queue
                </Heading>
                <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{visits.length}</Text>
                </Flex>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)">{seesAll ? 'All doctors. Choose a patient to see them.' : `Welcome back, Dr. ${doctorName}. Manage your pending consultations below.`}</Text>
            </Box>
            <Button 
              variant="outline" 
              size="sm" 
              h="32px" 
              px="14px" 
              borderRadius="6px" 
              fontSize="13px" 
              fontWeight="500" 
              borderColor="#111111" 
              color="#111111"
              _hover={{ bg: "#f5f7fa" }}
              onClick={refreshData}
              isLoading={loading}
              leftIcon={<Icon as={FiArrowUp} size={12} />}
            >
              Refresh Queue
            </Button>
          </Flex>

          {/* Search Bar */}
          <Flex gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px">
            <Text fontSize="13px" color="var(--hx-placeholder)">⌕</Text>
            <Input
              placeholder="Search by Name, UMR, Visit ID, or Complaint..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              variant="unstyled"
              fontSize="14px"
              color="#161616"
              _placeholder={{ color: "#b0b8c4" }}
              flex="1"
            />
            {searchTerm && (
              <Box as="button" w="16px" h="16px" borderRadius="4px" bg="var(--hx-line-soft)" color="var(--hx-muted)" fontSize="13px" fontWeight="700" display="flex" alignItems="center" justifyContent="center" cursor="pointer" border="none" onClick={() => setSearchTerm("")} _hover={{ bg: "var(--hx-line)" }}>
                ×
              </Box>
            )}
            <Box w="1px" h="20px" bg="#EFEFEF" />
            <Text fontSize="13px" color="var(--hx-muted)" whiteSpace="nowrap">{filteredVisits.length} of {visits.length}</Text>
          </Flex>
        </Container>
      </Box>

      {/* ===== MAIN CONTENT ===== */}
      <Container maxW="none" px={0} py={4}>
        <VStack spacing={5} align="stretch">

          {/* Stats & Sorting Bar */}
          {!loading && !error && visits.length > 0 && (
            <Fade in>
              <Flex justify="space-between" align="center" gap="12px" wrap="wrap">
                <HStack spacing="12px">
                  <MiniStat icon={FiUser} label="Total" value={stats.total} color="#5f6b7a" />
                  <MiniStat icon={FiActivity} label="New" value={stats.new} color="#111111" />
                  <MiniStat icon={FiClock} label="Follow-up" value={stats.followup} color="#4A3FD1" />
                  <MiniStat icon={FaNotesMedical} label="With Notes" value={stats.with_notes} color="#166534" />
                </HStack>
                
                <HStack spacing="8px">
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">Sort by:</Text>
                  <SortButton active={sortBy === 'queue'} onClick={() => setSortBy('queue')}>Queue #</SortButton>
                  <SortButton active={sortBy === 'time'} onClick={() => setSortBy('time')}>Time</SortButton>
                  <SortButton active={sortBy === 'name'} onClick={() => setSortBy('name')}>Name</SortButton>
                  <SortButton active={sortBy === 'visit_type'} onClick={() => setSortBy('visit_type')}>Type</SortButton>
                </HStack>
              </Flex>
            </Fade>
          )}

          {/* Error State */}
          {error && (
            <Alert status="error" borderRadius="8px" bg="#fff5f5" border="1px solid #fed7d7">
              <AlertIcon color="#B91C1C" />
              <Text fontSize="14px" color="var(--hx-ink-2)">{error}</Text>
              <Button ml="auto" size="sm" h="28px" px="12px" variant="outline" borderColor="var(--hx-danger)" color="var(--hx-danger)" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-danger-soft)" }} onClick={refreshData}>Retry</Button>
            </Alert>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <VStack spacing="12px" align="stretch">
              {[1, 2, 3, 4].map(i => (
                <Box key={i} bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
                  <Flex gap="12px" align="center">
                    <Skeleton borderRadius="6px" boxSize="40px" />
                    <Skeleton borderRadius="full" boxSize="40px" />
                    <Stack flex="1" spacing="6px">
                      <Skeleton height="12px" width="40%" borderRadius="4px" />
                      <Skeleton height="10px" width="60%" borderRadius="4px" />
                    </Stack>
                  </Flex>
                </Box>
              ))}
            </VStack>
          )}

          {/* Patient Queue */}
          {!loading && filteredVisits.length > 0 && (
            <VStack spacing="12px" align="stretch">
              {filteredVisits.map((item, index) => (
                <VisitCard key={item.visit_id} item={item} index={index} total={filteredVisits.length} />
              ))}
            </VStack>
          )}

          {/* Empty States */}
          {!loading && filteredVisits.length === 0 && (
            <Flex direction="column" align="center" justify="center" py="80px" bg="white" border="1px solid #EFEFEF" borderRadius="8px">
              <Box w="48px" h="48px" borderRadius="12px" bg="#f5f7fa" border="1px solid #EFEFEF" display="flex" alignItems="center" justifyContent="center" mb="12px">
                <Icon as={searchTerm ? FiSearch : FaUserInjured} boxSize={5} color="#b0b8c4" />
              </Box>
              <Text fontSize="13px" fontWeight="500" color="#5f6b7a" mb="4px">
                {searchTerm ? 'No patients match your search' : 'No patients in queue'}
              </Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" maxW="300px" textAlign="center">
                {searchTerm
                  ? `No results for "${searchTerm}". Try a different name, UMR, or Visit ID.`
                  : 'Patients assigned to you will appear here once they are checked in.'
                }
              </Text>
              {searchTerm && (
                <Button mt="16px" size="sm" h="32px" px="14px" variant="outline" borderColor="var(--hx-accent)" color="var(--hx-ink)" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-surface-2)" }} onClick={() => setSearchTerm('')}>
                  Clear Search
                </Button>
              )}
            </Flex>
          )}
        </VStack>
      </Container>
    </Box>
  );
};

// --- Mini Stat Chip ---
const MiniStat = ({ icon, label, value, color }) => (
  <HStack spacing="8px" bg="white" px="12px" py="8px" borderRadius="6px" border="1px solid #EFEFEF" flexShrink="0">
    <Icon as={icon} size={12} color={color} />
    <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">{label}</Text>
    <Text fontSize="13px" color={color} fontWeight="700">{value}</Text>
  </HStack>
);

// --- Sort Button ---
const SortButton = ({ children, active, onClick }) => (
  <Button
    size="sm"
    h="28px"
    px="10px"
    variant={active ? 'solid' : 'outline'}
    bg={active ? '#111111' : 'white'}
    color={active ? 'white' : '#5f6b7a'}
    borderColor={active ? '#111111' : '#EFEFEF'}
    borderRadius="6px"
    fontWeight="500"
    fontSize="13px"
    _hover={active ? { bg: '#262629' } : { bg: '#f8f9fb' }}
    onClick={onClick}
  >
    {children}
  </Button>
);

// --- Visit Card ---
const VisitCard = ({ item, index }) => {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const patientName = item.full_name || `${item.first_name || ''} ${item.last_name || ''}`.trim();
  const avatarColor = getAvatarColor(patientName);
  const hasNotes = item.nurse_notes?.length > 0;
  const latestNote = hasNotes ? item.nurse_notes[item.nurse_notes.length - 1] : null;

  return (
    <Fade in>
      <Box
        bg="white"
        borderRadius="8px"
        border="1px solid #EFEFEF"
        overflow="hidden"
        transition="border-color 0.2s ease"
        _hover={{
          borderColor: '#d0d5dd',
          cursor: 'pointer'
        }}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {/* Main Row */}
        <Flex align="center" p="16px" gap="12px">
          {item.doctor_queue_no ? (
            <Flex
              bg="#111111"
              color="white"
              borderRadius="8px"
              px="9px"
              py="5px"
              align="center"
              justify="center"
              flexShrink="0"
              minW="44px"
            >
              <Text fontSize="13px" fontWeight="700">
                D-{String(item.doctor_queue_no).padStart(2, '0')}
              </Text>
            </Flex>
          ) : (
            <Text fontSize="13px" fontWeight="600" color="var(--hx-placeholder)" w="28px" flexShrink="0">#{index + 1}</Text>
          )}
          
          <Avatar
            name={patientName}
            bg={avatarColor}
            color="white"
            size="sm"
            fontWeight="700"
            fontSize="13px"
            flexShrink="0"
          />

          <Box order={1}><PatientRecord patientId={item.patient_id} size="xs" /></Box>
          <Box flex="1" minW={0}>
            <Flex align="center" gap="8px" mb="4px" flexWrap="wrap">
              <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)" noOfLines={1}>
                {patientName}
              </Text>
              <Flex 
                bg={item.visit_type === 'new' ? '#F0EEFE' : '#f5f3ff'} 
                borderRadius="4px" 
                px="6px" 
                py="2px" 
                align="center"
              >
                <Text fontSize="13px" fontWeight="600" color={item.visit_type === 'new' ? 'var(--hx-ink)' : 'var(--hx-accent-ink)'}>
                  {item.visit_type?.toUpperCase() || 'NEW'}
                </Text>
              </Flex>
              <Flex 
                bg="#e6f6f4" 
                borderRadius="4px" 
                px="6px" 
                py="2px" 
                align="center"
              >
                <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                  UMR: {item.umr_no || 'N/A'}
                </Text>
              </Flex>
              {item.flow_mode && (
                <Flex
                  bg={item.flow_mode === 'direct_to_doctor' ? '#F0EEFE' : '#EAF9E7'}
                  borderRadius="4px"
                  px="6px"
                  py="2px"
                  align="center"
                >
                  <Text fontSize="13px" fontWeight="600" color={item.flow_mode === 'direct_to_doctor' ? 'var(--hx-accent-ink)' : 'var(--hxp-green-ink)'}>
                    {item.flow_mode === 'direct_to_doctor' ? 'Direct to Doctor' : 'Nurse Triage Done'}
                  </Text>
                </Flex>
              )}
            </Flex>

            <HStack spacing="6px" fontSize="13px" color="var(--hx-muted)" flexWrap="wrap">
              <Text fontWeight="500">ID: {item.visit_id}</Text>
              <Text color="#d0d5dd">•</Text>
              <Text>{item.age || '—'} yrs, {item.gender || '—'}</Text>
              <Text color="#d0d5dd">•</Text>
              <Text>{item.doctor ? `Dr ${item.doctor}` : item.department_name || 'General'}</Text>
            </HStack>

            <Text fontSize="13px" color="var(--hx-ink-2)" mt="6px" noOfLines={1}>
              <Text as="span" fontWeight="600" color="#6B6B75">CC: </Text>
              {item.cheif_complaint || 'No complaint recorded'}
            </Text>
          </Box>

          {/* Right Side Meta */}
          <VStack spacing="4px" align="flex-end" flexShrink="0">
            <HStack spacing="4px">
              <Icon as={FiClock} size={10} color="#b0b8c4" />
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500" whiteSpace="nowrap">
                {formatTime(item.created_at)}
              </Text>
            </HStack>
            {hasNotes && (
              <HStack spacing="4px">
                <Icon as={FaNotesMedical} size={10} color="#111111" />
                <Text fontSize="13px" color="var(--hx-ink)" fontWeight="600">
                  {item.nurse_notes.length} Note{item.nurse_notes.length > 1 ? 's' : ''}
                </Text>
              </HStack>
            )}
            <Icon
              as={FiChevronRight}
              size={14}
              color="#b0b8c4"
              transition="transform 0.2s"
              transform={isExpanded ? 'rotate(90deg)' : 'rotate(0deg)'}
              mt="4px"
            />
          </VStack>
        </Flex>

        {/* Expanded Section */}
        {isExpanded && (
          <Fade in>
            <Box
              bg="#fafbfc"
              borderTop="1px solid #EFEFEF"
              px="20px"
              py="16px"
              onClick={(e) => e.stopPropagation()}
            >
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing="16px" mb="16px">
                <InfoBlock label="Visit ID" value={`#${item.visit_id}`} />
                <InfoBlock label="UMR No" value={item.umr_no || 'N/A'} />
                <InfoBlock label="QR Code" value={item.qr_code_value || 'N/A'} />
                <InfoBlock label="Created By" value={item.created_by_name || 'N/A'} />
              </SimpleGrid>

              {item.pre_diagnosis && (
                <Box mb="12px">
                  <Text fontSize="13px" color="var(--hx-muted)" mb="4px" fontWeight="600">Pre-Diagnosis</Text>
                  <Text fontSize="13px" color="var(--hx-ink)" bg="white" p="8px" borderRadius="6px" border="1px solid var(--hx-line-soft)">{item.pre_diagnosis}</Text>
                </Box>
              )}

              {item.diagnosis && (
                <Box mb="12px">
                  <Text fontSize="13px" color="var(--hx-muted)" mb="4px" fontWeight="600">Diagnosis</Text>
                  <Text fontSize="13px" color="var(--hx-ink)" bg="white" p="8px" borderRadius="6px" border="1px solid var(--hx-line-soft)">{item.diagnosis}</Text>
                </Box>
              )}

              {latestNote && (
                <Box
                  bg="white"
                  border="1px solid #EFEFEF"
                  borderRadius="6px"
                  p="12px"
                  mb="16px"
                >
                  <Flex align="center" gap="8px" mb="8px">
                    <Icon as={FaNotesMedical} size={12} color="#111111" />
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                      Latest Nurse Note
                    </Text>
                    <Text fontSize="13px" color="var(--hx-placeholder)" ml="auto">
                      {formatDateTime(latestNote.timestamp)}
                    </Text>
                  </Flex>
                  <Text fontSize="13px" color="var(--hx-ink-2)" lineHeight="1.4">
                    {latestNote.text}
                  </Text>
                </Box>
              )}

              {hasNotes && item.nurse_notes.length > 1 && (
                <Box mb="16px">
                  <Text fontSize="13px" color="var(--hx-muted)" mb="8px" fontWeight="600">
                    Previous Notes ({item.nurse_notes.length - 1})
                  </Text>
                  <VStack align="stretch" spacing="8px" maxH="140px" overflowY="auto" pr="4px">
                    {item.nurse_notes.slice(0, -1).map((note, i) => (
                      <HStack key={i} spacing="8px" bg="white" p="8px" borderRadius="6px" border="1px solid #EFEFEF" align="start">
                        <Box w="4px" h="4px" borderRadius="50%" bg="#b0b8c4" flexShrink="0" mt="4px" />
                        <Text fontSize="13px" color="var(--hx-ink-2)" flex="1" noOfLines={2}>{note.text}</Text>
                        <Text fontSize="13px" color="var(--hx-placeholder)" flexShrink="0" whiteSpace="nowrap">
                          {formatDateTime(note.timestamp)}
                        </Text>
                      </HStack>
                    ))}
                  </VStack>
                </Box>
              )}

              <Flex justify="flex-end" gap="8px" pt="8px" borderTop="1px solid #EFEFEF">
                <Button
                  size="sm"
                  h="32px"
                  px="14px"
                  variant="outline"
                  borderColor="#EFEFEF"
                  color="#5f6b7a"
                  borderRadius="6px"
                  fontSize="13px"
                  fontWeight="500"
                  _hover={{ bg: '#f8f9fb' }}
                  leftIcon={<Icon as={FiFileText} size={12} />}
                  onClick={() => navigate(`/investigation-reports/${item.visit_id}`)}
                >
                  View Reports
                </Button>
                <Button
                  size="sm"
                  h="32px"
                  px="16px"
                  bg="#111111"
                  color="white"
                  borderRadius="6px"
                  fontSize="13px"
                  fontWeight="500"
                  _hover={{ bg: '#262629' }}
                  leftIcon={<Icon as={FaStethoscope} size={12} />}
                  onClick={() => navigate(`/OPD-start-examination/${item.visit_id}`)}
                >
                  Start Consultation
                </Button>
              </Flex>
            </Box>
          </Fade>
        )}
      </Box>
    </Fade>
  );
};

// --- Info Block ---
const InfoBlock = ({ label, value }) => (
  <Box>
    <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">
      {label}
    </Text>
    <Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">
      {value}
    </Text>
  </Box>
);

export default OPDConsultationPage;