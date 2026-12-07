import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Heading,
  Text,
  Button,
  Badge,
  Card,
  CardBody,
  CardHeader,
  SimpleGrid,
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Flex,
  Spinner,
  useToast,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Divider,
  Icon,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
} from '@chakra-ui/react';
import { RepeatIcon, AddIcon, CheckCircleIcon, ArrowForwardIcon } from '@chakra-ui/icons';
import {
  FaHeartbeat,
  FaBed,
  FaExchangeAlt,
  FaRoute,
  FaPills,
  FaClipboardList,
} from 'react-icons/fa';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { otBookingAPI, otPostopAPI } from '../../utils/api';
import {
  CARD_BOX,
  TH_STYLE,
  BTN_OUTLINE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const RECOVERY_STATUS_COLORS = {
  'Awaiting Recovery': 'orange',
  'In Recovery': 'blue',
  'Under Observation': 'purple',
  'Ready for Transfer': 'teal',
  Transferred: 'green',
};

const JOURNEY_STAGE_COLORS = {
  PREPARATION: 'purple',
  OT_ENTRY: 'orange',
  SURGERY: 'red',
  RECOVERY: 'blue',
  TRANSFER: 'green',
};

const toLocalDatetimeInput = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const nowDatetimeInput = () => toLocalDatetimeInput(new Date());

const OtPostopRecovery = () => {
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const currentUserId = employeeId || user?.id || null;
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [employees, setEmployees] = useState([]);

  const [selectedScheduleId, setSelectedScheduleId] = useState(() => {
    const qp = searchParams.get('schedule_id');
    return qp ? parseInt(qp, 10) : null;
  });
  const [workspace, setWorkspace] = useState(null);
  const [wsLoading, setWsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [admitForm, setAdmitForm] = useState({
    recovery_ward_id: '',
    recovery_room_id: '',
    recovery_bed_id: '',
    recovery_location_text: 'PACU / Recovery Room',
    arrival_time: '',
    responsible_staff_id: '',
    handover_summary: '',
  });

  const [obsForm, setObsForm] = useState({
    observed_at: '',
    consciousness_level: 'Alert & Oriented',
    pain_score: '',
    temperature: '',
    bp_systolic: '',
    bp_diastolic: '',
    pulse_rate: '',
    respiratory_rate: '',
    spo2: '',
    anaesthesia_recovery_status: 'Reversing',
    aldrete_score: '',
    clinical_observations: '',
    recovery_notes: '',
    medications_administered: [],
  });

  const [medDraft, setMedDraft] = useState({ medicine_name: '', dosage: '', route: 'IV', notes: '' });

  const [transferForm, setTransferForm] = useState({
    to_ward_id: '',
    to_room_id: '',
    to_bed_id: '',
    to_location_text: '',
    transfer_time: '',
    transfer_reason: '',
    responsible_staff_id: '',
    handover_notes: '',
  });

  const loadQueueAndEmployees = useCallback(async () => {
    setQueueLoading(true);
    try {
      const [qRes, lRes] = await Promise.all([
        otPostopAPI.getQueue({
          hospital_id: hospitalId,
          recovery_status: statusFilter || undefined,
          search: searchTerm || undefined,
        }),
        otBookingAPI.getLookups({ hospital_id: hospitalId }),
      ]);
      const list = qRes.data?.data || [];
      setQueue(list);
      setEmployees(lRes.data?.data?.employees || []);
      if (!selectedScheduleId && list.length > 0) {
        setSelectedScheduleId(list[0].schedule_id);
      }
    } catch (err) {
      toast({
        title: 'Failed to load Post-Op queue',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setQueueLoading(false);
    }
  }, [hospitalId, statusFilter, searchTerm, selectedScheduleId, toast]);

  const loadWorkspace = useCallback(
    async (scheduleId) => {
      if (!scheduleId) {
        setWorkspace(null);
        return;
      }
      setWsLoading(true);
      try {
        const res = await otPostopAPI.getWorkspace(scheduleId, hospitalId);
        const ws = res.data?.data;
        setWorkspace(ws);
        const rec = ws.recovery || {};
        const ctx = ws.booking_context || {};

        setAdmitForm({
          recovery_ward_id: rec.recovery_ward_id ? String(rec.recovery_ward_id) : '',
          recovery_room_id: rec.recovery_room_id ? String(rec.recovery_room_id) : '',
          recovery_bed_id: rec.recovery_bed_id ? String(rec.recovery_bed_id) : '',
          recovery_location_text: rec.recovery_location_text || ctx.post_op_destination || 'PACU / Recovery Room',
          arrival_time: toLocalDatetimeInput(rec.arrival_time) || nowDatetimeInput(),
          responsible_staff_id: String(rec.responsible_staff_id || currentUserId || ''),
          handover_summary: rec.handover_summary || '',
        });

        setTransferForm((prev) => ({
          ...prev,
          transfer_time: nowDatetimeInput(),
          responsible_staff_id: String(rec.responsible_staff_id || currentUserId || ''),
        }));
      } catch (err) {
        toast({
          title: 'Failed to load Recovery workspace',
          description: err.response?.data?.message || err.message,
          status: 'error',
          duration: 4000,
        });
      } finally {
        setWsLoading(false);
      }
    },
    [hospitalId, currentUserId, toast]
  );

  useEffect(() => {
    loadQueueAndEmployees();
  }, [loadQueueAndEmployees]);

  useEffect(() => {
    if (selectedScheduleId) {
      loadWorkspace(selectedScheduleId);
      setSearchParams({ schedule_id: String(selectedScheduleId) });
    }
  }, [selectedScheduleId, loadWorkspace, setSearchParams]);

  const ctx = workspace?.booking_context || {};
  const rec = workspace?.recovery || null;
  const currentStatus = rec?.recovery_status || 'Awaiting Recovery';
  const isTransferred = currentStatus === 'Transferred';
  const availableBeds = (workspace?.locations?.beds || []).filter((b) => b.status === 'Available');
  const wards = workspace?.locations?.wards || [];
  const rooms = workspace?.locations?.rooms || [];

  const handleAdmitToRecovery = async () => {
    setSaving(true);
    try {
      await otPostopAPI.admitToRecovery(selectedScheduleId, {
        hospital_id: hospitalId,
        ...admitForm,
      });
      toast({ title: 'Patient admitted to Recovery/PACU', status: 'success', duration: 3000 });
      await Promise.all([loadWorkspace(selectedScheduleId), loadQueueAndEmployees()]);
    } catch (err) {
      toast({
        title: 'Recovery admission failed',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4500,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddMedToObs = () => {
    if (!medDraft.medicine_name.trim()) return;
    setObsForm((prev) => ({
      ...prev,
      medications_administered: [...prev.medications_administered, { ...medDraft }],
    }));
    setMedDraft({ medicine_name: '', dosage: '', route: 'IV', notes: '' });
  };

  const handleLogObservation = async () => {
    setSaving(true);
    try {
      await otPostopAPI.addObservation(selectedScheduleId, {
        hospital_id: hospitalId,
        ...obsForm,
        observed_at: obsForm.observed_at || new Date().toISOString(),
      });
      setObsForm({
        observed_at: '',
        consciousness_level: 'Alert & Oriented',
        pain_score: '',
        temperature: '',
        bp_systolic: '',
        bp_diastolic: '',
        pulse_rate: '',
        respiratory_rate: '',
        spo2: '',
        anaesthesia_recovery_status: 'Reversing',
        aldrete_score: '',
        clinical_observations: '',
        recovery_notes: '',
        medications_administered: [],
      });
      toast({
        title: 'Recovery Observation Logged',
        description: ctx.admission_id
          ? 'Mirrored vitals/medications into existing IPD clinical charts.'
          : 'Saved to Post-Op Recovery log.',
        status: 'success',
        duration: 3000,
      });
      await Promise.all([loadWorkspace(selectedScheduleId), loadQueueAndEmployees()]);
    } catch (err) {
      toast({
        title: 'Could not log observation',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusTransition = async (nextStatus) => {
    setSaving(true);
    try {
      await otPostopAPI.updateStatus(selectedScheduleId, {
        hospital_id: hospitalId,
        recovery_status: nextStatus,
      });
      toast({ title: `Recovery status updated to ${nextStatus}`, status: 'success', duration: 2500 });
      await Promise.all([loadWorkspace(selectedScheduleId), loadQueueAndEmployees()]);
    } catch (err) {
      toast({
        title: 'Status update blocked',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4500,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExecuteTransfer = async () => {
    setSaving(true);
    try {
      await otPostopAPI.transferPatient(selectedScheduleId, {
        hospital_id: hospitalId,
        ...transferForm,
      });
      toast({
        title: 'Authorized Patient Transfer Completed',
        description: 'Patient location, handover log, and journey timeline updated.',
        status: 'success',
        duration: 4000,
      });
      await Promise.all([loadWorkspace(selectedScheduleId), loadQueueAndEmployees()]);
    } catch (err) {
      toast({
        title: 'Patient Transfer Blocked',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header */}
        <SurgeryPageHeader
          title="Post-Operative Recovery & Patient Transfer"
          count={queue.length}
          subtitle="PACU Recovery Admission, Serial Vitals & Anaesthesia Recovery Monitoring, Ward/ICU Bed Transfer & End-to-End Surgical Journey"
          rightContent={
            <Button
              leftIcon={<RepeatIcon boxSize={3} />}
              {...BTN_OUTLINE}
              onClick={() => {
                loadQueueAndEmployees();
                if (selectedScheduleId) loadWorkspace(selectedScheduleId);
              }}
            >
              Refresh
            </Button>
          }
        />

        <Grid templateColumns={{ base: '1fr', lg: '340px 1fr' }} gap={5} alignItems="start">
          {/* Left Queue */}
          <GridItem>
            <Card {...CARD_BOX}>
              <CardHeader pb={2}>
                <Heading size="xs" color="#2c3e50" textTransform="uppercase" letterSpacing="0.04em" mb={2}>
                  Post-Surgery Recovery Queue
                </Heading>
                <VStack spacing={2} align="stretch">
                  <Input
                    size="sm"
                    placeholder="Search patient, UMR, surgery..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  <Select
                    size="sm"
                    placeholder="All Recovery Statuses"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {['Awaiting Recovery', 'In Recovery', 'Under Observation', 'Ready for Transfer', 'Transferred'].map(
                      (st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      )
                    )}
                  </Select>
                </VStack>
              </CardHeader>
              <CardBody pt={2} maxH="72vh" overflowY="auto">
                {queueLoading ? (
                  <Flex justify="center" py={8}>
                    <Spinner color="blue.500" />
                  </Flex>
                ) : queue.length === 0 ? (
                  <Alert status="info" borderRadius="md" fontSize="sm">
                    <AlertIcon />
                    No completed surgeries awaiting or in recovery yet.
                  </Alert>
                ) : (
                  <VStack spacing={2.5} align="stretch">
                    {queue.map((item) => {
                      const active = Number(selectedScheduleId) === Number(item.schedule_id);
                      const st = item.recovery_status || 'Awaiting Recovery';
                      return (
                        <Box
                          key={item.schedule_id}
                          p={3}
                          borderRadius="md"
                          borderWidth="1px"
                          borderColor={active ? 'blue.500' : 'gray.200'}
                          bg={active ? 'blue.50' : 'white'}
                          cursor="pointer"
                          onClick={() => setSelectedScheduleId(item.schedule_id)}
                        >
                          <Flex justify="space-between" align="center" mb={1}>
                            <Text fontWeight="bold" fontSize="sm" noOfLines={1}>
                              {item.patient_name}
                            </Text>
                            <Badge colorScheme={RECOVERY_STATUS_COLORS[st] || 'gray'} fontSize="xs">
                              {st}
                            </Badge>
                          </Flex>
                          <Text fontSize="xs" color="gray.600">
                            UMR: {item.umr_no} | {item.surgery_name}
                          </Text>
                          <Text fontSize="xs" color="gray.500" mt={0.5}>
                            {item.transferred_to_location
                              ? `Transferred -> ${item.transferred_to_location}`
                              : item.recovery_location_text || `Planned: ${item.post_op_destination || 'PACU'}`}
                          </Text>
                        </Box>
                      );
                    })}
                  </VStack>
                )}
              </CardBody>
            </Card>
          </GridItem>

          {/* Right Workspace */}
          <GridItem>
            {wsLoading ? (
              <Card {...CARD_BOX} p={12}>
                <Flex justify="center" align="center" direction="column" gap={3}>
                  <Spinner size="md" color="#1a73e8" />
                  <Text color="#7f8c9b" fontSize="13px">Loading Post-Op Recovery & Patient Journey...</Text>
                </Flex>
              </Card>
            ) : !workspace ? (
              <Card {...CARD_BOX} p={8}>
                <Alert status="info" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <AlertTitle>No Post-Op Case Selected</AlertTitle>
                    <AlertDescription>
                      Select a completed surgical case from the queue to manage recovery admission, clinical monitoring, patient transfer, and view the complete surgical journey.
                    </AlertDescription>
                  </Box>
                </Alert>
              </Card>
            ) : (
              <VStack spacing={4} align="stretch">
                {/* Summary Header */}
                <Card {...CARD_BOX} borderLeft="3px solid #0d9488">
                  <CardBody>
                    <Flex justify="space-between" wrap="wrap" gap={3} align="center" mb={3}>
                      <HStack spacing={2} wrap="wrap">
                        <Heading size="md" color="#2c3e50">{ctx.patient_name}</Heading>
                        <Badge colorScheme="purple">{ctx.umr_no}</Badge>
                        <Badge colorScheme={RECOVERY_STATUS_COLORS[currentStatus] || 'gray'} fontSize="sm" px={2} py={0.5}>
                          {currentStatus}
                        </Badge>
                      </HStack>
                      <HStack spacing={2} wrap="wrap">
                        {currentStatus === 'In Recovery' && (
                          <Button
                            size="xs"
                            colorScheme="purple"
                            isLoading={saving}
                            onClick={() => handleStatusTransition('Under Observation')}
                          >
                            Mark Under Observation
                          </Button>
                        )}
                        {['In Recovery', 'Under Observation'].includes(currentStatus) && (
                          <Button
                            size="xs"
                            colorScheme="teal"
                            leftIcon={<CheckCircleIcon />}
                            isLoading={saving}
                            onClick={() => handleStatusTransition('Ready for Transfer')}
                          >
                            Clear Ready for Transfer
                          </Button>
                        )}
                      </HStack>
                    </Flex>
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} fontSize="xs" bg="gray.50" p={3} borderRadius="md">
                      <Box>
                        <Text color="gray.500">Completed Surgery</Text>
                        <Text fontWeight="semibold">
                          {ctx.surgery_name} ({ctx.surgery_outcome || 'Completed'})
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500">From OT Room</Text>
                        <Text fontWeight="semibold">
                          {ctx.ot_room_name || 'OT'} ({ctx.ot_room_code || '-'})
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500">Current IPD Bed / Admission</Text>
                        <Text fontWeight="semibold">
                          {ctx.current_admission
                            ? `${ctx.current_admission.admission_number} (Bed ${ctx.current_admission.bed_number || 'Unassigned'})`
                            : 'OPD / Non-IPD Case'}
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500">Recovery Location</Text>
                        <Text fontWeight="semibold">{rec?.recovery_location_text || ctx.post_op_destination || 'PACU'}</Text>
                      </Box>
                    </SimpleGrid>
                    {ctx.post_op_instructions && (
                      <Alert status="warning" mt={3} borderRadius="md" py={2} fontSize="xs">
                        <AlertIcon />
                        <Box>
                          <b>Surgeon Post-Op Instructions:</b> {ctx.post_op_instructions}
                        </Box>
                      </Alert>
                    )}
                  </CardBody>
                </Card>

                {/* Tabs */}
                <Card {...CARD_BOX}>
                  <CardBody p={3}>
                    <Tabs colorScheme="blue" variant="enclosed">
                      <TabList bg="#fafbfc" borderBottom="1px solid #e8ecf1" overflowX="auto">
                        <Tab fontSize="sm">
                          <Icon as={FaBed} mr={2} /> Recovery Admission
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaHeartbeat} mr={2} /> Monitoring ({workspace.observations?.length || 0})
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaExchangeAlt} mr={2} /> Patient Transfer
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaRoute} mr={2} /> Complete Patient Journey ({workspace.patient_journey?.length || 0})
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaClipboardList} mr={2} /> Audit ({workspace.audit_logs?.length || 0})
                        </Tab>
                      </TabList>

                      <TabPanels>
                        {/* TAB 1: RECOVERY ADMISSION */}
                        <TabPanel>
                          <VStack spacing={4} align="stretch">
                            <Heading size="sm" color="teal.700">
                              1. PACU / Post-Operative Recovery Admission
                            </Heading>
                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs">Recovery Ward (Existing Master)</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isTransferred}
                                  placeholder="Select Ward (Optional)"
                                  value={admitForm.recovery_ward_id}
                                  onChange={(e) => setAdmitForm({ ...admitForm, recovery_ward_id: e.target.value })}
                                >
                                  {wards.map((w) => (
                                    <option key={w.ward_id} value={w.ward_id}>
                                      {w.ward_name} ({w.ward_code || w.floor_name})
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Recovery Room / Bay (Existing Master)</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isTransferred}
                                  placeholder="Select Room (Optional)"
                                  value={admitForm.recovery_room_id}
                                  onChange={(e) => setAdmitForm({ ...admitForm, recovery_room_id: e.target.value })}
                                >
                                  {rooms.map((r) => (
                                    <option key={r.room_id} value={r.room_id}>
                                      {r.room_name} ({r.room_code}) — {r.room_type}
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Recovery Location Label</FormLabel>
                                <Input
                                  size="sm"
                                  isDisabled={isTransferred}
                                  value={admitForm.recovery_location_text}
                                  onChange={(e) =>
                                    setAdmitForm({ ...admitForm, recovery_location_text: e.target.value })
                                  }
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">PACU Arrival Time</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    type="datetime-local"
                                    isDisabled={isTransferred}
                                    value={admitForm.arrival_time}
                                    onChange={(e) => setAdmitForm({ ...admitForm, arrival_time: e.target.value })}
                                  />
                                  {!isTransferred && (
                                    <Button
                                      size="sm"
                                      onClick={() => setAdmitForm({ ...admitForm, arrival_time: nowDatetimeInput() })}
                                    >
                                      Now
                                    </Button>
                                  )}
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Responsible Recovery Staff</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isTransferred}
                                  placeholder="Select Nurse / Clinician"
                                  value={admitForm.responsible_staff_id}
                                  onChange={(e) => setAdmitForm({ ...admitForm, responsible_staff_id: e.target.value })}
                                >
                                  {employees.map((emp) => (
                                    <option key={emp.employee_id} value={emp.employee_id}>
                                      {emp.first_name} {emp.last_name} ({emp.role || emp.designation})
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                            </SimpleGrid>
                            <FormControl>
                              <FormLabel fontSize="xs">OT-to-PACU Handover Summary</FormLabel>
                              <Textarea
                                size="sm"
                                rows={2}
                                isDisabled={isTransferred}
                                placeholder="Airway status, IV access, drains, dressing intactness, intra-op fluids..."
                                value={admitForm.handover_summary}
                                onChange={(e) => setAdmitForm({ ...admitForm, handover_summary: e.target.value })}
                              />
                            </FormControl>
                            {!isTransferred && (
                              <Flex justify="flex-end">
                                <Button
                                  size="sm"
                                  colorScheme="teal"
                                  isLoading={saving}
                                  onClick={handleAdmitToRecovery}
                                >
                                  {currentStatus === 'Awaiting Recovery'
                                    ? 'Record Recovery Arrival & Admit'
                                    : 'Update Recovery Admission'}
                                </Button>
                              </Flex>
                            )}
                          </VStack>
                        </TabPanel>

                        {/* TAB 2: RECOVERY MONITORING */}
                        <TabPanel>
                          <VStack spacing={5} align="stretch">
                            {currentStatus === 'Awaiting Recovery' && (
                              <Alert status="warning" borderRadius="md" fontSize="xs">
                                <AlertIcon />
                                Record patient arrival in Recovery Admission before logging PACU monitoring entries.
                              </Alert>
                            )}

                            {currentStatus !== 'Awaiting Recovery' && !isTransferred && (
                              <Box p={4} borderWidth="1px" borderRadius="md" bg="gray.50">
                                <Heading size="xs" color="teal.700" mb={3}>
                                  Log Structured Recovery Monitoring Observation {ctx.admission_id ? '(Auto-mirrors Vitals & Meds to IPD Charts)' : ''}
                                </Heading>
                                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={3}>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Consciousness Level</FormLabel>
                                    <Select
                                      size="sm"
                                      bg="white"
                                      value={obsForm.consciousness_level}
                                      onChange={(e) =>
                                        setObsForm({ ...obsForm, consciousness_level: e.target.value })
                                      }
                                    >
                                      {['Alert & Oriented', 'Drowsy / Arousable', 'Sedated', 'Agitated', 'Unresponsive'].map(
                                        (c) => (
                                          <option key={c} value={c}>
                                            {c}
                                          </option>
                                        )
                                      )}
                                    </Select>
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Anaesthesia Recovery</FormLabel>
                                    <Select
                                      size="sm"
                                      bg="white"
                                      value={obsForm.anaesthesia_recovery_status}
                                      onChange={(e) =>
                                        setObsForm({ ...obsForm, anaesthesia_recovery_status: e.target.value })
                                      }
                                    >
                                      {['Fully Recovered', 'Reversing', 'Prolonged Block', 'Airway Support Required'].map(
                                        (a) => (
                                          <option key={a} value={a}>
                                            {a}
                                          </option>
                                        )
                                      )}
                                    </Select>
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Pain Score (0–10)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      min={0}
                                      max={10}
                                      value={obsForm.pain_score}
                                      onChange={(e) => setObsForm({ ...obsForm, pain_score: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Aldrete Score (0–10)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      min={0}
                                      max={10}
                                      value={obsForm.aldrete_score}
                                      onChange={(e) => setObsForm({ ...obsForm, aldrete_score: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">BP Systolic (mmHg)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      value={obsForm.bp_systolic}
                                      onChange={(e) => setObsForm({ ...obsForm, bp_systolic: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">BP Diastolic (mmHg)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      value={obsForm.bp_diastolic}
                                      onChange={(e) => setObsForm({ ...obsForm, bp_diastolic: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Pulse Rate (bpm)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      value={obsForm.pulse_rate}
                                      onChange={(e) => setObsForm({ ...obsForm, pulse_rate: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">SpO2 (%)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      step="0.1"
                                      value={obsForm.spo2}
                                      onChange={(e) => setObsForm({ ...obsForm, spo2: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Resp. Rate (/min)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      value={obsForm.respiratory_rate}
                                      onChange={(e) => setObsForm({ ...obsForm, respiratory_rate: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Temperature (°C)</FormLabel>
                                    <Input
                                      size="sm"
                                      bg="white"
                                      type="number"
                                      step="0.1"
                                      value={obsForm.temperature}
                                      onChange={(e) => setObsForm({ ...obsForm, temperature: e.target.value })}
                                    />
                                  </FormControl>
                                </SimpleGrid>

                                {/* Medications Administered Builder */}
                                <Box bg="white" p={2.5} borderRadius="md" borderWidth="1px" mb={3}>
                                  <Text fontSize="xs" fontWeight="bold" mb={2}>
                                    <Icon as={FaPills} mr={1} /> Medications Administered in Recovery
                                  </Text>
                                  <HStack spacing={2} mb={2} wrap="wrap">
                                    <Input
                                      size="xs"
                                      w="200px"
                                      placeholder="Medication Name"
                                      value={medDraft.medicine_name}
                                      onChange={(e) => setMedDraft({ ...medDraft, medicine_name: e.target.value })}
                                    />
                                    <Input
                                      size="xs"
                                      w="110px"
                                      placeholder="Dosage"
                                      value={medDraft.dosage}
                                      onChange={(e) => setMedDraft({ ...medDraft, dosage: e.target.value })}
                                    />
                                    <Select
                                      size="xs"
                                      w="100px"
                                      value={medDraft.route}
                                      onChange={(e) => setMedDraft({ ...medDraft, route: e.target.value })}
                                    >
                                      {['IV', 'IM', 'Oral', 'Subcutaneous', 'Nebulized', 'Topical'].map((rt) => (
                                        <option key={rt} value={rt}>
                                          {rt}
                                        </option>
                                      ))}
                                    </Select>
                                    <Input
                                      size="xs"
                                      flex={1}
                                      placeholder="Remarks"
                                      value={medDraft.notes}
                                      onChange={(e) => setMedDraft({ ...medDraft, notes: e.target.value })}
                                    />
                                    <Button size="xs" leftIcon={<AddIcon />} onClick={handleAddMedToObs}>
                                      Add Drug
                                    </Button>
                                  </HStack>
                                  <HStack spacing={2} wrap="wrap">
                                    {obsForm.medications_administered.map((m, idx) => (
                                      <Badge key={idx} colorScheme="purple">
                                        {m.medicine_name} {m.dosage} ({m.route})
                                      </Badge>
                                    ))}
                                  </HStack>
                                </Box>

                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3} mb={3}>
                                  <Textarea
                                    size="sm"
                                    bg="white"
                                    rows={2}
                                    placeholder="Clinical observations (wound site, drain output, airway, shivering...)"
                                    value={obsForm.clinical_observations}
                                    onChange={(e) =>
                                      setObsForm({ ...obsForm, clinical_observations: e.target.value })
                                    }
                                  />
                                  <Textarea
                                    size="sm"
                                    bg="white"
                                    rows={2}
                                    placeholder="Recovery nursing notes..."
                                    value={obsForm.recovery_notes}
                                    onChange={(e) => setObsForm({ ...obsForm, recovery_notes: e.target.value })}
                                  />
                                </SimpleGrid>

                                <Flex justify="flex-end">
                                  <Button
                                    size="sm"
                                    colorScheme="blue"
                                    isLoading={saving}
                                    onClick={handleLogObservation}
                                  >
                                    Save Recovery Observation
                                  </Button>
                                </Flex>
                              </Box>
                            )}

                            {/* Recorded Recovery Observations */}
                            <Table size="xs" variant="simple">
                              <Thead bg="#fafbfc">
                                <Tr>
                                  <Th {...TH_STYLE}>Time</Th>
                                  <Th {...TH_STYLE}>Consciousness &amp; Recovery</Th>
                                  <Th {...TH_STYLE}>Vitals (BP / HR / SpO2 / Temp)</Th>
                                  <Th {...TH_STYLE}>Pain / Aldrete</Th>
                                  <Th {...TH_STYLE}>Meds &amp; Notes</Th>
                                  <Th {...TH_STYLE}>Recorded By</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {(workspace.observations || []).length === 0 ? (
                                  <Tr>
                                    <Td colSpan={6} textAlign="center" py={4} color="gray.500">
                                      No PACU monitoring observations documented yet.
                                    </Td>
                                  </Tr>
                                ) : (
                                  workspace.observations.map((o) => (
                                    <Tr key={o.observation_id}>
                                      <Td>{new Date(o.observed_at).toLocaleString()}</Td>
                                      <Td>
                                        <Text fontWeight="semibold">{o.consciousness_level}</Text>
                                        <Text color="gray.500">{o.anaesthesia_recovery_status}</Text>
                                      </Td>
                                      <Td>
                                        BP {o.bp_systolic || '-'}/{o.bp_diastolic || '-'} • HR {o.pulse_rate || '-'} • SpO2 {o.spo2 ?? '-'}% • {o.temperature ?? '-'}°C
                                        {o.ipd_vital_id && (
                                          <Badge ml={1} colorScheme="blue" fontSize="2xs">
                                            IPD Vital #{o.ipd_vital_id}
                                          </Badge>
                                        )}
                                      </Td>
                                      <Td>
                                        Pain: {o.pain_score ?? '-'}/10 | Aldrete: {o.aldrete_score ?? '-'}/10
                                      </Td>
                                      <Td maxW="240px" whiteSpace="normal">
                                        {Array.isArray(o.medications_administered) && o.medications_administered.length > 0 && (
                                          <Text color="purple.700" fontWeight="medium">
                                            Meds: {o.medications_administered.map((m) => `${m.medicine_name} ${m.dosage}`).join(', ')}
                                          </Text>
                                        )}
                                        <Text>{o.clinical_observations || o.recovery_notes}</Text>
                                      </Td>
                                      <Td>{o.recorded_by_name || '-'}</Td>
                                    </Tr>
                                  ))
                                )}
                              </Tbody>
                            </Table>
                          </VStack>
                        </TabPanel>

                        {/* TAB 3: PATIENT TRANSFER */}
                        <TabPanel>
                          <VStack spacing={4} align="stretch">
                            <Heading size="sm" color="teal.700">
                              3. Authorized Post-Op Patient Transfer (Existing Hospital Wards, Rooms & IPD Beds)
                            </Heading>
                            {isTransferred ? (
                              <Alert status="success" borderRadius="md">
                                <AlertIcon />
                                Patient has completed Post-Operative transfer to{' '}
                                <b>{workspace.transfers?.[0]?.to_location_text}</b>.
                              </Alert>
                            ) : (
                              <VStack spacing={4} align="stretch" p={4} borderWidth="1px" borderRadius="md">
                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Target IPD Bed (Existing Available Beds)</FormLabel>
                                    <Select
                                      size="sm"
                                      placeholder="Select Available Bed (Executes IPD Bed Transfer)"
                                      value={transferForm.to_bed_id}
                                      onChange={(e) => setTransferForm({ ...transferForm, to_bed_id: e.target.value })}
                                    >
                                      {availableBeds.map((b) => (
                                        <option key={b.bed_id} value={b.bed_id}>
                                          Bed {b.bed_number} — {b.ward_name || b.ward_code} ({b.bed_type})
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Target Ward (Existing Master)</FormLabel>
                                    <Select
                                      size="sm"
                                      placeholder="Select Ward (ICU / Surgical Ward)"
                                      value={transferForm.to_ward_id}
                                      onChange={(e) => setTransferForm({ ...transferForm, to_ward_id: e.target.value })}
                                    >
                                      {wards.map((w) => (
                                        <option key={w.ward_id} value={w.ward_id}>
                                          {w.ward_name} ({w.floor_name})
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Target Room (Existing Master)</FormLabel>
                                    <Select
                                      size="sm"
                                      placeholder="Select Care Room (Optional)"
                                      value={transferForm.to_room_id}
                                      onChange={(e) => setTransferForm({ ...transferForm, to_room_id: e.target.value })}
                                    >
                                      {rooms.map((r) => (
                                        <option key={r.room_id} value={r.room_id}>
                                          {r.room_name} ({r.room_code}) — {r.room_type}
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Destination Care Location Label (Override/Detail)</FormLabel>
                                    <Input
                                      size="sm"
                                      placeholder="Auto-filled from selected Bed/Ward/Room or specify ICU Unit"
                                      value={transferForm.to_location_text}
                                      onChange={(e) =>
                                        setTransferForm({ ...transferForm, to_location_text: e.target.value })
                                      }
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Transfer Date & Time</FormLabel>
                                    <Input
                                      size="sm"
                                      type="datetime-local"
                                      value={transferForm.transfer_time}
                                      onChange={(e) =>
                                        setTransferForm({ ...transferForm, transfer_time: e.target.value })
                                      }
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Responsible Staff (Receiving / Escort)</FormLabel>
                                    <Select
                                      size="sm"
                                      placeholder="Select Responsible Staff"
                                      value={transferForm.responsible_staff_id}
                                      onChange={(e) =>
                                        setTransferForm({ ...transferForm, responsible_staff_id: e.target.value })
                                      }
                                    >
                                      {employees.map((emp) => (
                                        <option key={emp.employee_id} value={emp.employee_id}>
                                          {emp.first_name} {emp.last_name} ({emp.role || emp.designation})
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                </SimpleGrid>

                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                  <FormControl isRequired>
                                    <FormLabel fontSize="xs">Transfer Reason</FormLabel>
                                    <Input
                                      size="sm"
                                      placeholder="e.g., Hemodynamically stable post-PACU, shifted to Surgical Ward / SICU"
                                      value={transferForm.transfer_reason}
                                      onChange={(e) =>
                                        setTransferForm({ ...transferForm, transfer_reason: e.target.value })
                                      }
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Handover Notes (SBAR)</FormLabel>
                                    <Input
                                      size="sm"
                                      placeholder="IV lines, analgesia schedule, drain charting, vitals stable..."
                                      value={transferForm.handover_notes}
                                      onChange={(e) =>
                                        setTransferForm({ ...transferForm, handover_notes: e.target.value })
                                      }
                                    />
                                  </FormControl>
                                </SimpleGrid>

                                <Flex justify="flex-end">
                                  <Button
                                    size="sm"
                                    colorScheme="green"
                                    leftIcon={<ArrowForwardIcon />}
                                    isLoading={saving}
                                    onClick={handleExecuteTransfer}
                                  >
                                    Authorize & Complete Patient Transfer
                                  </Button>
                                </Flex>
                              </VStack>
                            )}

                            {/* Transfer Records */}
                            {(workspace.transfers || []).length > 0 && (
                              <Table size="xs" variant="simple">
                                <Thead bg="#fafbfc">
                                  <Tr>
                                    <Th {...TH_STYLE}>Time</Th>
                                    <Th {...TH_STYLE}>From Location</Th>
                                    <Th {...TH_STYLE}>To Location</Th>
                                    <Th {...TH_STYLE}>Reason &amp; Handover</Th>
                                    <Th {...TH_STYLE}>Staff / Authorized By</Th>
                                    <Th {...TH_STYLE}>Status</Th>
                                  </Tr>
                                </Thead>
                                <Tbody>
                                  {workspace.transfers.map((t) => (
                                    <Tr key={t.transfer_record_id}>
                                      <Td>{new Date(t.transfer_time).toLocaleString()}</Td>
                                      <Td>{t.from_location_text}</Td>
                                      <Td fontWeight="semibold">
                                        {t.to_location_text}{' '}
                                        {t.ipd_bed_transfer_id && (
                                          <Badge colorScheme="blue" fontSize="2xs">
                                            IPD Transfer #{t.ipd_bed_transfer_id}
                                          </Badge>
                                        )}
                                      </Td>
                                      <Td>
                                        <Text>{t.transfer_reason}</Text>
                                        {t.handover_notes && <Text color="gray.500">{t.handover_notes}</Text>}
                                      </Td>
                                      <Td>
                                        {t.responsible_staff_name} / Auth: {t.authorized_by_name}
                                      </Td>
                                      <Td>
                                        <Badge colorScheme="green">{t.transfer_status}</Badge>
                                      </Td>
                                    </Tr>
                                  ))}
                                </Tbody>
                              </Table>
                            )}
                          </VStack>
                        </TabPanel>

                        {/* TAB 4: COMPLETE PATIENT JOURNEY */}
                        <TabPanel>
                          <VStack spacing={3} align="stretch">
                            <Heading size="sm" color="blue.800" mb={1}>
                              End-to-End Surgical Patient Journey
                            </Heading>
                            <Text fontSize="xs" color="gray.600" mb={2}>
                              Chronological trail: Patient Preparation → OT Entry → Surgery → Recovery → Transfer
                            </Text>
                            <Divider />
                            {(workspace.patient_journey || []).map((ev, idx) => (
                              <Flex
                                key={idx}
                                p={3}
                                borderRadius="md"
                                borderWidth="1px"
                                borderLeftWidth="4px"
                                borderLeftColor={`${JOURNEY_STAGE_COLORS[ev.stage] || 'gray'}.500`}
                                bg="white"
                                justify="space-between"
                                align="start"
                                gap={3}
                              >
                                <Box>
                                  <HStack spacing={2} mb={1}>
                                    <Badge colorScheme={JOURNEY_STAGE_COLORS[ev.stage] || 'gray'} fontSize="2xs">
                                      {ev.stage.replace('_', ' ')}
                                    </Badge>
                                    <Text fontWeight="bold" fontSize="sm">
                                      {ev.title}
                                    </Text>
                                    {ev.status && (
                                      <Badge variant="outline" fontSize="2xs">
                                        {ev.status}
                                      </Badge>
                                    )}
                                  </HStack>
                                  <Text fontSize="xs" color="gray.700">
                                    {ev.detail}
                                  </Text>
                                  {ev.actor && (
                                    <Text fontSize="xs" color="gray.500" mt={0.5}>
                                      Clinician / Staff: {ev.actor}
                                    </Text>
                                  )}
                                </Box>
                                <Text fontSize="xs" color="gray.500" whiteSpace="nowrap">
                                  {ev.timestamp ? new Date(ev.timestamp).toLocaleString() : '-'}
                                </Text>
                              </Flex>
                            ))}
                          </VStack>
                        </TabPanel>

                        {/* TAB 5: AUDIT LOG */}
                        <TabPanel>
                          <Table size="xs" variant="simple">
                            <Thead bg="#fafbfc">
                              <Tr>
                                <Th {...TH_STYLE}>Timestamp</Th>
                                <Th {...TH_STYLE}>Entity</Th>
                                <Th {...TH_STYLE}>Action</Th>
                                <Th {...TH_STYLE}>Details</Th>
                                <Th {...TH_STYLE}>Performed By</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {(workspace.audit_logs || []).map((log) => (
                                <Tr key={log.audit_id}>
                                  <Td>{new Date(log.performed_at).toLocaleString()}</Td>
                                  <Td>
                                    <Badge fontSize="xs">{log.entity_type}</Badge>
                                  </Td>
                                  <Td fontWeight="semibold">{log.action}</Td>
                                  <Td maxW="360px" whiteSpace="normal">
                                    {log.reason || JSON.stringify(log.new_values || {})}
                                  </Td>
                                  <Td>{log.performed_by_name || `Staff #${log.performed_by || '-'}`}</Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </TabPanel>
                      </TabPanels>
                    </Tabs>
                  </CardBody>
                </Card>
              </VStack>
            )}
          </GridItem>
        </Grid>
      </VStack>
    </Box>
  );
};

export default OtPostopRecovery;
