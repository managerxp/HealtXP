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
  Checkbox,
  Switch,
  Flex,
  Spinner,
  useToast,
  useDisclosure,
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
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Progress,
} from '@chakra-ui/react';
import {
  RepeatIcon,
  AddIcon,
  CheckCircleIcon,
  WarningIcon,
  ExternalLinkIcon,
} from '@chakra-ui/icons';
import {
  FaUserCheck,
  FaNotesMedical,
  FaFileSignature,
  FaFlask,
  FaClipboardList,
  FaHistory,
  FaShieldAlt,
} from 'react-icons/fa';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { otBookingAPI, otPreopAPI } from '../../utils/api';
import {
  SurgeryPageHeader,
  BTN_PRIMARY,
  BTN_OUTLINE,
  CARD_BOX,
} from './surgeryUiTheme';

const READINESS_COLORS = {
  Pending: 'gray',
  'In Progress': 'blue',
  Ready: 'green',
  'Not Ready': 'red',
  'Requires Review': 'orange',
};

const CONSENT_TYPES = ['Surgical', 'Anaesthesia', 'Procedure-Specific'];

const OtPreopManagement = () => {
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id;
  const userRole = String(user?.role || '').toLowerCase();
  const canAuthorizeEmergency =
    Boolean(user?.is_admin) ||
    ['admin', 'doctor', 'surgeon', 'anesthetist', 'anaesthetist'].some((r) => userRole.includes(r));

  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueSearch, setQueueSearch] = useState('');
  const [queueReadinessFilter, setQueueReadinessFilter] = useState('');

  const [selectedScheduleId, setSelectedScheduleId] = useState(
    () => searchParams.get('scheduleId') || ''
  );
  const [workspace, setWorkspace] = useState(null);
  const [wsLoading, setWsLoading] = useState(false);
  const [employees, setEmployees] = useState([]);

  const [saving, setSaving] = useState(false);

  // Assessment Form state
  const [assessForm, setAssessForm] = useState({
    medical_history: '',
    clinical_conditions: {
      diabetes: false,
      hypertension: false,
      cardiac: false,
      pulmonary: false,
      renal: false,
      hepatic: false,
      other: '',
    },
    allergies: '',
    relevant_medications_text: '',
    vitals_snapshot: { bp: '', hr: '', rr: '', temp: '', spo2: '', weight_kg: '', blood_sugar: '' },
    previous_anaesthesia_history: '',
    asa_grade: '',
    risk_assessment: '',
    risk_notes: '',
    fasting_status: '',
    npo_since: '',
    surgical_site: '',
    site_marked: false,
    readiness_status: 'Pending',
  });

  // Consent Modal / Inline state
  const [consentForm, setConsentForm] = useState({
    consent_type: 'Surgical',
    consent_status: 'Obtained',
    consented_at: '',
    responsible_clinician_id: '',
    emr_document_id: '',
    remarks: '',
    file: null,
  });

  // Emergency Exception modal
  const { isOpen: isEmergOpen, onOpen: onEmergOpen, onClose: onEmergClose } = useDisclosure();
  const [emergReason, setEmergReason] = useState('');

  // Configurable Checklist Modal
  const { isOpen: isCfgOpen, onOpen: onCfgOpen, onClose: onCfgClose } = useDisclosure();
  const [checklistConfig, setChecklistConfig] = useState([]);
  const [newCfgItem, setNewCfgItem] = useState({
    item_label: '',
    category: 'Verification',
    is_mandatory: true,
  });

  const loadQueue = useCallback(async () => {
    if (!hospitalId) return;
    setQueueLoading(true);
    try {
      const params = { hospital_id: hospitalId };
      if (queueSearch.trim()) params.search = queueSearch.trim();
      if (queueReadinessFilter) params.readiness_status = queueReadinessFilter;

      const [qRes, lkRes] = await Promise.all([
        otPreopAPI.getQueue(params),
        otBookingAPI.getLookups(hospitalId),
      ]);
      if (qRes.data?.success) setQueue(qRes.data.data || []);
      if (lkRes.data?.success) setEmployees(lkRes.data.data?.employees || []);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to load pre-op queue',
        status: 'error',
        duration: 3000,
      });
    } finally {
      setQueueLoading(false);
    }
  }, [hospitalId, queueSearch, queueReadinessFilter, toast]);

  const loadWorkspace = useCallback(
    async (scheduleId) => {
      if (!hospitalId || !scheduleId) return;
      setWsLoading(true);
      try {
        const res = await otPreopAPI.getWorkspace(scheduleId, hospitalId);
        if (res.data?.success) {
          const ws = res.data.data;
          setWorkspace(ws);

          const a = ws.assessment;
          const existingFitness = ws.existing_clinical?.fitness_clearances?.[0];
          const latestVitals =
            ws.existing_clinical?.pre_surgery_vitals?.[0] ||
            ws.existing_clinical?.ipd_vitals?.[0] ||
            ws.existing_clinical?.opd_vitals?.[0];

          setAssessForm({
            medical_history: a?.medical_history || ws.existing_clinical?.diagnosis_notes || '',
            clinical_conditions: a?.clinical_conditions || {
              diabetes: Boolean(existingFitness?.dibetic_status),
              hypertension: Boolean(existingFitness?.hypertension_status),
              cardiac: Boolean(existingFitness?.cardiac_issues),
              pulmonary: Boolean(existingFitness?.pulmonary_issues),
              renal: Boolean(existingFitness?.renal_issues),
              hepatic: Boolean(existingFitness?.hepatic_issues),
              other: '',
            },
            allergies: a?.allergies ?? ws.existing_clinical?.patient_allergies ?? '',
            relevant_medications_text: Array.isArray(a?.relevant_medications)
              ? a.relevant_medications.join('\n')
              : a?.relevant_medications || '',
            vitals_snapshot: a?.vitals_snapshot && Object.keys(a.vitals_snapshot).length > 0
              ? a.vitals_snapshot
              : {
                  bp:
                    existingFitness?.blood_pressure ||
                    (latestVitals?.blood_pressure_systolic
                      ? `${latestVitals.blood_pressure_systolic}/${latestVitals.blood_pressure_diastolic || ''}`
                      : ''),
                  hr: existingFitness?.heart_rate || latestVitals?.pulse_rate || latestVitals?.heart_rate || '',
                  rr: existingFitness?.respiratory_rate || latestVitals?.respiratory_rate || '',
                  temp: existingFitness?.temperature || latestVitals?.temperature || '',
                  spo2: existingFitness?.spo2 || latestVitals?.spo2 || '',
                  weight_kg: existingFitness?.weight_kg || latestVitals?.weight || latestVitals?.weight_kg || '',
                  blood_sugar: existingFitness?.blood_sugar_level || latestVitals?.blood_glucose || '',
                },
            previous_anaesthesia_history: a?.previous_anaesthesia_history || '',
            asa_grade: a?.asa_grade || '',
            risk_assessment: a?.risk_assessment || '',
            risk_notes: a?.risk_notes || existingFitness?.recommendations || '',
            fasting_status: a?.fasting_status || '',
            npo_since: a?.npo_since ? new Date(a.npo_since).toISOString().slice(0, 16) : '',
            surgical_site: a?.surgical_site || '',
            site_marked: Boolean(a?.site_marked),
            readiness_status: a?.readiness_status || 'Pending',
          });
        }
      } catch (error) {
        toast({
          title: 'Workspace Load Failed',
          description: error.response?.data?.message || 'Could not load Pre-Op details',
          status: 'error',
          duration: 3000,
        });
      } finally {
        setWsLoading(false);
      }
    },
    [hospitalId, toast]
  );

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    if (selectedScheduleId) {
      loadWorkspace(selectedScheduleId);
    }
  }, [selectedScheduleId, loadWorkspace]);

  const handleSelectBooking = (sid) => {
    setSelectedScheduleId(String(sid));
    setSearchParams({ scheduleId: String(sid) });
  };

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    if (!selectedScheduleId) return;
    setSaving(true);
    try {
      const medsArr = assessForm.relevant_medications_text
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await otPreopAPI.saveAssessment(selectedScheduleId, {
        hospital_id: hospitalId,
        fitness_clearance_id: workspace?.existing_clinical?.fitness_clearances?.[0]?.clearance_id || null,
        medical_history: assessForm.medical_history,
        clinical_conditions: assessForm.clinical_conditions,
        allergies: assessForm.allergies,
        relevant_medications: medsArr,
        vitals_snapshot: assessForm.vitals_snapshot,
        previous_anaesthesia_history: assessForm.previous_anaesthesia_history,
        asa_grade: assessForm.asa_grade,
        risk_assessment: assessForm.risk_assessment,
        risk_notes: assessForm.risk_notes,
        fasting_status: assessForm.fasting_status,
        npo_since: assessForm.npo_since || null,
        surgical_site: assessForm.surgical_site,
        site_marked: assessForm.site_marked,
        readiness_status: assessForm.readiness_status,
      });
      if (res.data?.success) {
        toast({ title: 'Assessment Saved', status: 'success', duration: 2500 });
        await Promise.all([loadWorkspace(selectedScheduleId), loadQueue()]);
      }
    } catch (error) {
      toast({
        title: 'Save Blocked',
        description: error.response?.data?.message || 'Failed to save assessment',
        status: 'error',
        duration: 4500,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConsent = async (e) => {
    e.preventDefault();
    if (!selectedScheduleId) return;
    setSaving(true);
    try {
      let payload;
      if (consentForm.file) {
        const fd = new FormData();
        fd.append('hospital_id', hospitalId);
        fd.append('consent_type', consentForm.consent_type);
        fd.append('consent_status', consentForm.consent_status);
        if (consentForm.consented_at) fd.append('consented_at', consentForm.consented_at);
        if (consentForm.responsible_clinician_id) {
          fd.append('responsible_clinician_id', consentForm.responsible_clinician_id);
        }
        if (consentForm.remarks) fd.append('remarks', consentForm.remarks);
        fd.append('file', consentForm.file);
        payload = fd;
      } else {
        payload = {
          hospital_id: hospitalId,
          consent_type: consentForm.consent_type,
          consent_status: consentForm.consent_status,
          consented_at: consentForm.consented_at || null,
          responsible_clinician_id: consentForm.responsible_clinician_id || employeeId || null,
          emr_document_id: consentForm.emr_document_id || null,
          remarks: consentForm.remarks || null,
        };
      }

      const res = await otPreopAPI.saveConsent(selectedScheduleId, payload);
      if (res.data?.success) {
        toast({ title: 'Consent Recorded', status: 'success', duration: 2500 });
        setConsentForm({ ...consentForm, file: null, remarks: '', emr_document_id: '' });
        await Promise.all([loadWorkspace(selectedScheduleId), loadQueue()]);
      }
    } catch (error) {
      toast({
        title: 'Consent Error',
        description: error.response?.data?.message || 'Failed to save consent',
        status: 'error',
        duration: 3500,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReviewInvestigation = async (orderSource, sourceOrderId, reviewStatus) => {
    try {
      const res = await otPreopAPI.reviewInvestigation(selectedScheduleId, {
        hospital_id: hospitalId,
        order_source: orderSource,
        source_order_id: sourceOrderId,
        review_status: reviewStatus,
      });
      if (res.data?.success) {
        toast({ title: 'Review Updated', status: 'success', duration: 2000 });
        loadWorkspace(selectedScheduleId);
      }
    } catch (error) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to review order', status: 'error' });
    }
  };

  const handleChecklistToggle = async (configId, status) => {
    try {
      const res = await otPreopAPI.updateChecklistItem(selectedScheduleId, configId, {
        hospital_id: hospitalId,
        status,
      });
      if (res.data?.success) {
        toast({ title: 'Checklist Updated', status: 'success', duration: 1800 });
        await Promise.all([loadWorkspace(selectedScheduleId), loadQueue()]);
      }
    } catch (error) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to update checklist', status: 'error' });
    }
  };

  const handleAuthorizeEmergency = async () => {
    if (!emergReason.trim() || emergReason.trim().length < 5) {
      toast({ title: 'Justification Required', description: 'Enter documented clinical justification.', status: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const res = await otPreopAPI.authorizeEmergencyOverride(selectedScheduleId, {
        hospital_id: hospitalId,
        reason: emergReason.trim(),
      });
      if (res.data?.success) {
        toast({ title: 'Emergency Exception Authorized', status: 'warning', duration: 3500 });
        setEmergReason('');
        onEmergClose();
        await Promise.all([loadWorkspace(selectedScheduleId), loadQueue()]);
      }
    } catch (error) {
      toast({
        title: 'Authorization Failed',
        description: error.response?.data?.message || 'Not authorized',
        status: 'error',
        duration: 3500,
      });
    } finally {
      setSaving(false);
    }
  };

  const openChecklistConfigurator = async () => {
    onCfgOpen();
    const res = await otPreopAPI.getChecklistConfig(hospitalId);
    if (res.data?.success) setChecklistConfig(res.data.data || []);
  };

  const handleAddChecklistConfig = async () => {
    if (!newCfgItem.item_label.trim()) return;
    const res = await otPreopAPI.createChecklistConfigItem({
      hospital_id: hospitalId,
      ...newCfgItem,
    });
    if (res.data?.success) {
      setNewCfgItem({ item_label: '', category: 'Verification', is_mandatory: true });
      const r2 = await otPreopAPI.getChecklistConfig(hospitalId);
      if (r2.data?.success) setChecklistConfig(r2.data.data || []);
      if (selectedScheduleId) loadWorkspace(selectedScheduleId);
    }
  };

  const handleToggleConfigActive = async (cfg) => {
    await otPreopAPI.updateChecklistConfigItem(cfg.config_id, {
      hospital_id: hospitalId,
      is_active: !cfg.is_active,
    });
    const r2 = await otPreopAPI.getChecklistConfig(hospitalId);
    if (r2.data?.success) setChecklistConfig(r2.data.data || []);
    if (selectedScheduleId) loadWorkspace(selectedScheduleId);
  };

  const pv = workspace?.patient_verification;
  const rs = workspace?.readiness_summary;

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        <SurgeryPageHeader
          title="Pre-Operative Preparation"
          count={queue.length}
          subtitle="Clinical verification, assessment, consent tracking, investigation review, and mandatory OT safety checklist"
          rightContent={
            <HStack spacing="8px">
              <Button {...BTN_OUTLINE} leftIcon={<RepeatIcon fontSize="10px" />} onClick={loadQueue} isLoading={queueLoading}>
                Refresh Queue
              </Button>
              <Button {...BTN_PRIMARY} onClick={openChecklistConfigurator}>
                Configure Checklist
              </Button>
            </HStack>
          }
        />

        <Grid templateColumns={{ base: '1fr', lg: '340px 1fr' }} gap="16px" alignItems="start">
          {/* LEFT QUEUE PANEL */}
          <GridItem>
            <Card {...CARD_BOX}>
                <CardHeader py={3} borderBottom="1px solid" borderColor="gray.100">
                  <Text fontWeight="bold" fontSize="sm" color="gray.700" mb={2}>
                    Scheduled Surgeries ({queue.length})
                  </Text>
                  <VStack spacing={2}>
                    <Input
                      size="xs"
                      bg="white"
                      placeholder="Search patient, UMR, surgery..."
                      value={queueSearch}
                      onChange={(e) => setQueueSearch(e.target.value)}
                    />
                    <Select
                      size="xs"
                      bg="white"
                      placeholder="All Readiness Statuses"
                      value={queueReadinessFilter}
                      onChange={(e) => setQueueReadinessFilter(e.target.value)}
                    >
                      {['Pending', 'In Progress', 'Ready', 'Not Ready', 'Requires Review'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </Select>
                  </VStack>
                </CardHeader>
                <CardBody p={2} maxH="75vh" overflowY="auto">
                  {queueLoading ? (
                    <Flex justify="center" py={8}><Spinner size="md" /></Flex>
                  ) : queue.length === 0 ? (
                    <Box py={8} textAlign="center" fontSize="xs" color="gray.500">
                      No active scheduled surgeries found.
                    </Box>
                  ) : (
                    <VStack spacing={2} align="stretch">
                      {queue.map((item) => {
                        const isSel = String(item.schedule_id) === String(selectedScheduleId);
                        return (
                          <Box
                            key={item.schedule_id}
                            p={3}
                            borderRadius="md"
                            border="1px solid"
                            borderColor={isSel ? 'teal.500' : 'gray.200'}
                            bg={isSel ? 'teal.50' : 'white'}
                            cursor="pointer"
                            _hover={{ borderColor: 'teal.400' }}
                            onClick={() => handleSelectBooking(item.schedule_id)}
                          >
                            <Flex justify="space-between" align="center" mb={1}>
                              <Badge colorScheme={READINESS_COLORS[item.readiness_status] || 'gray'} fontSize="2xs">
                                {item.readiness_status}
                              </Badge>
                              <Text fontSize="2xs" color="gray.500">
                                Checklist: {item.completed_mandatory}/{item.total_mandatory}
                              </Text>
                            </Flex>
                            <Text fontSize="xs" fontWeight="bold" color="gray.800" noOfLines={1}>
                              {item.patient_name} ({item.umr_no || `ID:${item.patient_id}`})
                            </Text>
                            <Text fontSize="xs" color="teal.700" fontWeight="medium" noOfLines={1}>
                              {item.surgery_name}
                            </Text>
                            <Text fontSize="2xs" color="gray.500">
                              {item.room_name} · {new Date(item.scheduled_start_time).toLocaleString()}
                            </Text>
                            {item.emergency_override && (
                              <Badge mt={1} colorScheme="red" fontSize="2xs">Emergency Exception Authorized</Badge>
                            )}
                          </Box>
                        );
                      })}
                    </VStack>
                  )}
                </CardBody>
              </Card>
            </GridItem>

            {/* RIGHT WORKSPACE PANEL */}
            <GridItem>
              {!selectedScheduleId ? (
                <Card boxShadow="sm"><CardBody py={16} textAlign="center"><Text color="gray.500" fontSize="sm">Select a scheduled surgery from the left queue to begin Pre-Operative preparation.</Text></CardBody></Card>
              ) : wsLoading || !workspace ? (
                <Flex justify="center" py={20}><Spinner size="xl" color="teal.500" /></Flex>
              ) : (
                <VStack spacing={4} align="stretch">
                  {/* 1. Patient Verification Banner */}
                  <Card boxShadow="sm" borderTop="4px solid" borderTopColor={rs?.can_proceed_to_ot ? 'green.500' : 'orange.400'}>
                    <CardBody py={4}>
                      <Flex justify="space-between" align="start" flexWrap="wrap" gap={3} mb={3}>
                        <Box>
                          <HStack spacing={2}>
                            <Heading size="md" color="gray.800">{pv.patient_name}</Heading>
                            <Badge colorScheme="blue">UMR: {pv.umr_no || pv.patient_id}</Badge>
                            <Badge colorScheme={READINESS_COLORS[rs?.readiness_status] || 'gray'} fontSize="xs">
                              Readiness: {rs?.readiness_status}
                            </Badge>
                            {rs?.has_emergency_override && <Badge colorScheme="red">Emergency Override Active</Badge>}
                          </HStack>
                          <Text fontSize="xs" color="gray.600" mt={1}>
                            {pv.age}y · {pv.gender} · Blood Group: {pv.blood_group || 'Unknown'} · Encounter: {pv.encounter_type || 'Order'}
                            {pv.admission_number ? ` (Adm #${pv.admission_number}${pv.bed_number ? `, Bed ${pv.bed_number}` : ''})` : ''}
                            {pv.visit_id ? ` (Visit ${pv.visit_id})` : ''}
                          </Text>
                        </Box>

                        <Box textAlign="right">
                          <Text fontSize="xs" fontWeight="bold" color="gray.700">
                            Safety Checklist: {rs?.mandatory_completed}/{rs?.mandatory_total} Mandatory
                          </Text>
                          <Progress
                            mt={1}
                            size="xs"
                            w="160px"
                            borderRadius="full"
                            colorScheme={rs?.checklist_complete ? 'green' : 'orange'}
                            value={rs?.mandatory_total ? (rs.mandatory_completed / rs.mandatory_total) * 100 : 0}
                          />
                        </Box>
                      </Flex>

                      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} fontSize="xs" bg="gray.50" p={3} borderRadius="md">
                        <Box>
                          <Text color="gray.500">Scheduled Surgery</Text>
                          <Text fontWeight="bold" color="teal.800">{pv.surgery_name} {pv.surgery_code ? `(${pv.surgery_code})` : ''}</Text>
                        </Box>
                        <Box>
                          <Text color="gray.500">OT Room</Text>
                          <Text fontWeight="semibold">{pv.room_name} ({pv.room_code}) · {pv.ot_type}</Text>
                        </Box>
                        <Box>
                          <Text color="gray.500">Surgeon &amp; Anaesthetist</Text>
                          <Text fontWeight="semibold">Dr. {pv.primary_surgeon_name || 'N/A'}</Text>
                          {pv.anesthetist_name?.trim() && <Text color="gray.600">Anes: Dr. {pv.anesthetist_name}</Text>}
                        </Box>
                        <Box>
                          <Text color="gray.500">Scheduled Date &amp; Time</Text>
                          <Text fontWeight="semibold">{new Date(pv.scheduled_start_time).toLocaleString()}</Text>
                          <Badge colorScheme="purple" fontSize="2xs">{pv.schedule_status}</Badge>
                        </Box>
                      </SimpleGrid>

                      {!rs?.can_proceed_to_ot && (
                        <Alert status="warning" mt={3} borderRadius="md" fontSize="xs">
                          <AlertIcon />
                          <Box flex="1">
                            <AlertTitle fontSize="xs">Incomplete Mandatory Safety Requirements</AlertTitle>
                            <AlertDescription>
                              Missing: {rs?.incomplete_mandatory_items?.map((i) => i.item_label).join(', ')}
                            </AlertDescription>
                          </Box>
                          {canAuthorizeEmergency && (
                            <Button size="xs" colorScheme="red" variant="outline" leftIcon={<Icon as={FaShieldAlt} />} onClick={onEmergOpen}>
                              Emergency Exception
                            </Button>
                          )}
                        </Alert>
                      )}
                    </CardBody>
                  </Card>

                  {/* Workspace Tabs */}
                  <Tabs colorScheme="blue" variant="enclosed" bg="white" border="1px solid #e8ecf1" borderRadius="8px">
                    <TabList bg="#fafbfc" borderBottom="1px solid #e8ecf1" flexWrap="wrap">
                      <Tab fontSize="xs" fontWeight="semibold"><HStack><Icon as={FaClipboardList} /><Text>Checklist &amp; Readiness</Text></HStack></Tab>
                      <Tab fontSize="xs" fontWeight="semibold"><HStack><Icon as={FaNotesMedical} /><Text>Assessment &amp; Clinical</Text></HStack></Tab>
                      <Tab fontSize="xs" fontWeight="semibold"><HStack><Icon as={FaFileSignature} /><Text>Consents ({workspace.consents?.length || 0})</Text></HStack></Tab>
                      <Tab fontSize="xs" fontWeight="semibold"><HStack><Icon as={FaFlask} /><Text>Investigations ({(workspace.investigations?.lab_orders?.length || 0) + (workspace.investigations?.radiology_orders?.length || 0)})</Text></HStack></Tab>
                      <Tab fontSize="xs" fontWeight="semibold"><HStack><Icon as={FaHistory} /><Text>Audit Log ({workspace.audit_logs?.length || 0})</Text></HStack></Tab>
                    </TabList>

                    <TabPanels p={5}>
                      {/* TAB 1: CONFIGURABLE SAFETY CHECKLIST */}
                      <TabPanel p={0}>
                        <VStack spacing={4} align="stretch">
                          {rs?.has_emergency_override && (
                            <Alert status="error" borderRadius="md" fontSize="xs">
                              <AlertIcon />
                              <Box>
                                <AlertTitle fontSize="xs">Emergency Exception Active</AlertTitle>
                                <AlertDescription>
                                  Justification: {workspace.assessment?.emergency_override_reason} (Authorized by {workspace.assessment?.emergency_authorized_by_name})
                                </AlertDescription>
                              </Box>
                            </Alert>
                          )}

                          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflowX="auto">
                            <Table size="sm" variant="simple">
                              <Thead bg="#fafbfc">
                                <Tr>
                                  <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Checklist Item</Th>
                                  <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Category</Th>
                                  <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Status</Th>
                                  <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Verified By &amp; Time</Th>
                                  <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Quick Action</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {(workspace.checklist || []).map((item) => (
                                  <Tr key={item.config_id}>
                                    <Td fontSize="xs" fontWeight="medium">
                                      {item.item_label}
                                      {item.is_mandatory && <Badge ml={2} colorScheme="red" fontSize="2xs">Mandatory</Badge>}
                                    </Td>
                                    <Td fontSize="xs">{item.category}</Td>
                                    <Td>
                                      <Badge
                                        colorScheme={
                                          item.status === 'Completed'
                                            ? 'green'
                                            : item.status === 'Not Applicable'
                                            ? 'blue'
                                            : item.status === 'Flagged'
                                            ? 'red'
                                            : 'gray'
                                        }
                                        fontSize="2xs"
                                      >
                                        {item.status}
                                      </Badge>
                                    </Td>
                                    <Td fontSize="2xs" color="gray.600">
                                      {item.verified_by_name ? `${item.verified_by_name} · ${new Date(item.verified_at).toLocaleString()}` : 'Pending'}
                                    </Td>
                                    <Td>
                                      <Select
                                        size="xs"
                                        w="135px"
                                        value={item.status}
                                        onChange={(e) => handleChecklistToggle(item.config_id, e.target.value)}
                                      >
                                        <option value="Pending">Pending</option>
                                        <option value="Completed">Completed</option>
                                        <option value="Not Applicable">Not Applicable</option>
                                        <option value="Flagged">Flagged</option>
                                      </Select>
                                    </Td>
                                  </Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </Box>
                        </VStack>
                      </TabPanel>

                      {/* TAB 2: PRE-OP ASSESSMENT & CLINICAL REUSE */}
                      <TabPanel p={0}>
                        <form onSubmit={handleSaveAssessment}>
                          <VStack spacing={4} align="stretch">
                            {/* Reused Existing Clinical Summary */}
                            <Box p={3} bg="blue.50" borderRadius="md" border="1px solid" borderColor="blue.200" fontSize="xs">
                              <Text fontWeight="bold" color="blue.800" mb={1}>
                                Reused Patient Clinical Records (Read-Only Reference)
                              </Text>
                              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={2} color="blue.900">
                                <Text><strong>Recorded Allergies:</strong> {workspace.existing_clinical?.patient_allergies || 'None noted'}</Text>
                                <Text><strong>Fitness Clearances:</strong> {workspace.existing_clinical?.fitness_clearances?.length || 0} record(s)</Text>
                                <Text><strong>Prior Vitals:</strong> {(workspace.existing_clinical?.ipd_vitals?.length || 0) + (workspace.existing_clinical?.opd_vitals?.length || 0) + (workspace.existing_clinical?.pre_surgery_vitals?.length || 0)} entry(s)</Text>
                              </SimpleGrid>
                            </Box>

                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Medical History &amp; Comorbidities Notes</FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={2}
                                  value={assessForm.medical_history}
                                  onChange={(e) => setAssessForm({ ...assessForm, medical_history: e.target.value })}
                                />
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Existing Clinical Conditions</FormLabel>
                                <SimpleGrid columns={3} spacing={2} p={2} bg="gray.50" borderRadius="md" border="1px solid" borderColor="gray.200">
                                  {['diabetes', 'hypertension', 'cardiac', 'pulmonary', 'renal', 'hepatic'].map((k) => (
                                    <Checkbox
                                      key={k}
                                      size="sm"
                                      isChecked={Boolean(assessForm.clinical_conditions[k])}
                                      onChange={(e) =>
                                        setAssessForm({
                                          ...assessForm,
                                          clinical_conditions: { ...assessForm.clinical_conditions, [k]: e.target.checked },
                                        })
                                      }
                                    >
                                      <Text fontSize="xs" textTransform="capitalize">{k}</Text>
                                    </Checkbox>
                                  ))}
                                </SimpleGrid>
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Allergies</FormLabel>
                                <Input
                                  size="sm"
                                  placeholder="Drugs, latex, food allergies or NKDA"
                                  value={assessForm.allergies}
                                  onChange={(e) => setAssessForm({ ...assessForm, allergies: e.target.value })}
                                />
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Relevant Medications (One per line)</FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={2}
                                  placeholder="Anticoagulants, insulin, beta-blockers..."
                                  value={assessForm.relevant_medications_text}
                                  onChange={(e) => setAssessForm({ ...assessForm, relevant_medications_text: e.target.value })}
                                />
                              </FormControl>
                            </SimpleGrid>

                            <Box p={3} bg="gray.50" borderRadius="md" border="1px solid" borderColor="gray.200">
                              <Text fontSize="xs" fontWeight="bold" mb={2}>Vital Signs Snapshot</Text>
                              <SimpleGrid columns={{ base: 2, md: 6 }} spacing={2}>
                                {[
                                  ['bp', 'BP (mmHg)'],
                                  ['hr', 'HR (bpm)'],
                                  ['rr', 'RR (/min)'],
                                  ['temp', 'Temp (°C)'],
                                  ['spo2', 'SpO2 (%)'],
                                  ['blood_sugar', 'Glucose'],
                                ].map(([field, label]) => (
                                  <FormControl key={field}>
                                    <FormLabel fontSize="2xs" mb={0.5}>{label}</FormLabel>
                                    <Input
                                      size="xs"
                                      bg="white"
                                      value={assessForm.vitals_snapshot[field] || ''}
                                      onChange={(e) =>
                                        setAssessForm({
                                          ...assessForm,
                                          vitals_snapshot: { ...assessForm.vitals_snapshot, [field]: e.target.value },
                                        })
                                      }
                                    />
                                  </FormControl>
                                ))}
                              </SimpleGrid>
                            </Box>

                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Previous Anaesthesia History</FormLabel>
                                <Input
                                  size="sm"
                                  value={assessForm.previous_anaesthesia_history}
                                  onChange={(e) => setAssessForm({ ...assessForm, previous_anaesthesia_history: e.target.value })}
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">ASA Grade</FormLabel>
                                <Select
                                  size="sm"
                                  placeholder="Select ASA..."
                                  value={assessForm.asa_grade}
                                  onChange={(e) => setAssessForm({ ...assessForm, asa_grade: e.target.value })}
                                >
                                  {['ASA I', 'ASA II', 'ASA III', 'ASA IV', 'ASA V', 'ASA E'].map((g) => (
                                    <option key={g} value={g}>{g}</option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Risk Assessment</FormLabel>
                                <Select
                                  size="sm"
                                  placeholder="Select risk..."
                                  value={assessForm.risk_assessment}
                                  onChange={(e) => setAssessForm({ ...assessForm, risk_assessment: e.target.value })}
                                >
                                  {['Low', 'Moderate', 'High', 'Critical'].map((r) => (
                                    <option key={r} value={r}>{r}</option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Fasting Status (NPO)</FormLabel>
                                <Input
                                  size="sm"
                                  placeholder="e.g., NPO for solids 8h / liquids 2h"
                                  value={assessForm.fasting_status}
                                  onChange={(e) => setAssessForm({ ...assessForm, fasting_status: e.target.value })}
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Surgical Site &amp; Marking</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    placeholder="Site / Laterality"
                                    value={assessForm.surgical_site}
                                    onChange={(e) => setAssessForm({ ...assessForm, surgical_site: e.target.value })}
                                  />
                                  <Checkbox
                                    size="sm"
                                    isChecked={assessForm.site_marked}
                                    onChange={(e) => setAssessForm({ ...assessForm, site_marked: e.target.checked })}
                                  >
                                    <Text fontSize="xs" whiteSpace="nowrap">Marked</Text>
                                  </Checkbox>
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold">Overall Readiness Status</FormLabel>
                                <Select
                                  size="sm"
                                  value={assessForm.readiness_status}
                                  onChange={(e) => setAssessForm({ ...assessForm, readiness_status: e.target.value })}
                                >
                                  {['Pending', 'In Progress', 'Ready', 'Not Ready', 'Requires Review'].map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                  ))}
                                </Select>
                              </FormControl>
                            </SimpleGrid>

                            <Flex justify="flex-end">
                              <Button type="submit" colorScheme="teal" size="sm" isLoading={saving}>
                                Save Pre-Op Assessment &amp; Readiness
                              </Button>
                            </Flex>
                          </VStack>
                        </form>
                      </TabPanel>

                      {/* TAB 3: CONSENT MANAGEMENT (EMR DOCUMENT LINKAGE) */}
                      <TabPanel p={0}>
                        <VStack spacing={4} align="stretch">
                          <form onSubmit={handleSaveConsent}>
                            <Card variant="outline" bg="gray.50">
                              <CardBody>
                                <Text fontSize="xs" fontWeight="bold" mb={3}>Record / Update Consent (Linked with EMR Documents)</Text>
                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                                  <FormControl isRequired>
                                    <FormLabel fontSize="xs">Consent Type</FormLabel>
                                    <Select
                                      size="sm"
                                      bg="white"
                                      value={consentForm.consent_type}
                                      onChange={(e) => setConsentForm({ ...consentForm, consent_type: e.target.value })}
                                    >
                                      {CONSENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                                    </Select>
                                  </FormControl>
                                  <FormControl isRequired>
                                    <FormLabel fontSize="xs">Consent Status</FormLabel>
                                    <Select
                                      size="sm"
                                      bg="white"
                                      value={consentForm.consent_status}
                                      onChange={(e) => setConsentForm({ ...consentForm, consent_status: e.target.value })}
                                    >
                                      {['Pending', 'Obtained', 'Verified', 'Declined', 'Revoked'].map((st) => (
                                        <option key={st} value={st}>{st}</option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Responsible Clinician</FormLabel>
                                    <Select
                                      size="sm"
                                      bg="white"
                                      placeholder="Current user / select clinician..."
                                      value={consentForm.responsible_clinician_id}
                                      onChange={(e) => setConsentForm({ ...consentForm, responsible_clinician_id: e.target.value })}
                                    >
                                      {employees.map((e) => (
                                        <option key={e.employee_id} value={e.employee_id}>
                                          {e.first_name} {e.last_name} ({e.role})
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Consent Date &amp; Time</FormLabel>
                                    <Input
                                      type="datetime-local"
                                      size="sm"
                                      bg="white"
                                      value={consentForm.consented_at}
                                      onChange={(e) => setConsentForm({ ...consentForm, consented_at: e.target.value })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Upload Signed Consent (PDF/Image)</FormLabel>
                                    <Input
                                      type="file"
                                      size="sm"
                                      bg="white"
                                      accept=".pdf,image/jpeg,image/png,image/gif"
                                      onChange={(e) => setConsentForm({ ...consentForm, file: e.target.files?.[0] || null })}
                                    />
                                  </FormControl>
                                  <FormControl>
                                    <FormLabel fontSize="xs">Or Link Existing EMR Document</FormLabel>
                                    <Select
                                      size="sm"
                                      bg="white"
                                      placeholder="Optional existing EMR doc..."
                                      value={consentForm.emr_document_id}
                                      onChange={(e) => setConsentForm({ ...consentForm, emr_document_id: e.target.value })}
                                    >
                                      {(workspace.existing_clinical?.emr_documents || []).map((d) => (
                                        <option key={d.doc_id} value={d.doc_id}>
                                          Doc #{d.doc_id}: {d.doc_type}
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>
                                </SimpleGrid>
                                <Flex justify="space-between" align="center" mt={3} gap={3}>
                                  <Input
                                    size="sm"
                                    bg="white"
                                    placeholder="Remarks (witness, guardian, specific risks explained)..."
                                    value={consentForm.remarks}
                                    onChange={(e) => setConsentForm({ ...consentForm, remarks: e.target.value })}
                                  />
                                  <Button type="submit" size="sm" colorScheme="teal" px={6} isLoading={saving}>
                                    Save Consent
                                  </Button>
                                </Flex>
                              </CardBody>
                            </Card>
                          </form>

                          <Table size="sm" variant="simple">
                            <Thead bg="gray.50">
                              <Tr>
                                <Th>Consent Type</Th>
                                <Th>Status</Th>
                                <Th>Consented At</Th>
                                <Th>Clinician</Th>
                                <Th>EMR Document</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {CONSENT_TYPES.map((type) => {
                                const rec = (workspace.consents || []).find((c) => c.consent_type === type);
                                return (
                                  <Tr key={type}>
                                    <Td fontSize="xs" fontWeight="semibold">{type}</Td>
                                    <Td>
                                      <Badge colorScheme={rec?.consent_status === 'Verified' || rec?.consent_status === 'Obtained' ? 'green' : 'gray'} fontSize="2xs">
                                        {rec?.consent_status || 'Pending'}
                                      </Badge>
                                    </Td>
                                    <Td fontSize="xs">{rec?.consented_at ? new Date(rec.consented_at).toLocaleString() : '—'}</Td>
                                    <Td fontSize="xs">{rec?.clinician_name?.trim() || '—'}</Td>
                                    <Td fontSize="xs">
                                      {rec?.document_url ? (
                                        <Button
                                          as="a"
                                          href={`${(import.meta.env.VITE_API_URL || '').replace('/api', '')}${rec.document_url}`}
                                          target="_blank"
                                          size="xs"
                                          variant="link"
                                          rightIcon={<ExternalLinkIcon />}
                                        >
                                          View EMR Doc #{rec.emr_document_id}
                                        </Button>
                                      ) : '—'}
                                    </Td>
                                  </Tr>
                                );
                              })}
                            </Tbody>
                          </Table>
                        </VStack>
                      </TabPanel>

                      {/* TAB 4: INVESTIGATION REVIEW */}
                      <TabPanel p={0}>
                        <VStack spacing={4} align="stretch">
                          <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                            <Box bg="gray.50" px={4} py={2} borderBottom="1px solid" borderColor="gray.200">
                              <Text fontWeight="bold" fontSize="xs" color="gray.700">
                                Existing Laboratory Orders &amp; Results (Read-Only Orders, Pre-Op Readiness Review)
                              </Text>
                            </Box>
                            {(workspace.investigations?.lab_orders || []).length === 0 ? (
                              <Box p={4} fontSize="xs" color="gray.500">No existing laboratory orders for this patient.</Box>
                            ) : (
                              <Table size="sm">
                                <Thead><Tr><Th>Test</Th><Th>Order Status</Th><Th>Verified Result</Th><Th>Pre-Op Review</Th></Tr></Thead>
                                <Tbody>
                                  {workspace.investigations.lab_orders.map((lab) => (
                                    <Tr key={lab.order_id}>
                                      <Td fontSize="xs" fontWeight="semibold">{lab.test_name}</Td>
                                      <Td><Badge fontSize="2xs">{lab.status}</Badge></Td>
                                      <Td fontSize="xs">{lab.interpretation_status || (lab.is_interpretation_done ? 'Entered' : 'Pending')}</Td>
                                      <Td>
                                        <Select
                                          size="xs"
                                          w="175px"
                                          value={lab.review_status || 'Pending'}
                                          onChange={(e) => handleReviewInvestigation('LAB', lab.order_id, e.target.value)}
                                        >
                                          <option value="Pending">Pending</option>
                                          <option value="Reviewed - Clear">Reviewed - Clear</option>
                                          <option value="Requires Follow-up">Requires Follow-up</option>
                                          <option value="Abnormal - Escalated">Abnormal - Escalated</option>
                                        </Select>
                                      </Td>
                                    </Tr>
                                  ))}
                                </Tbody>
                              </Table>
                            )}
                          </Box>

                          <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                            <Box bg="gray.50" px={4} py={2} borderBottom="1px solid" borderColor="gray.200">
                              <Text fontWeight="bold" fontSize="xs" color="gray.700">
                                Existing Radiology Orders &amp; Interpretations
                              </Text>
                            </Box>
                            {(workspace.investigations?.radiology_orders || []).length === 0 ? (
                              <Box p={4} fontSize="xs" color="gray.500">No existing radiology orders for this patient.</Box>
                            ) : (
                              <Table size="sm">
                                <Thead><Tr><Th>Scan / Modality</Th><Th>Order Status</Th><Th>Interpretation</Th><Th>Pre-Op Review</Th></Tr></Thead>
                                <Tbody>
                                  {workspace.investigations.radiology_orders.map((rad) => (
                                    <Tr key={rad.order_id}>
                                      <Td fontSize="xs" fontWeight="semibold">{rad.radiology_name} ({rad.modality})</Td>
                                      <Td><Badge fontSize="2xs">{rad.order_status}</Badge></Td>
                                      <Td fontSize="xs">{rad.interpretation_status || 'Pending'}</Td>
                                      <Td>
                                        <Select
                                          size="xs"
                                          w="175px"
                                          value={rad.review_status || 'Pending'}
                                          onChange={(e) => handleReviewInvestigation('RADIOLOGY', rad.order_id, e.target.value)}
                                        >
                                          <option value="Pending">Pending</option>
                                          <option value="Reviewed - Clear">Reviewed - Clear</option>
                                          <option value="Requires Follow-up">Requires Follow-up</option>
                                          <option value="Abnormal - Escalated">Abnormal - Escalated</option>
                                        </Select>
                                      </Td>
                                    </Tr>
                                  ))}
                                </Tbody>
                              </Table>
                            )}
                          </Box>
                        </VStack>
                      </TabPanel>

                      {/* TAB 5: AUDIT TRAIL */}
                      <TabPanel p={0}>
                        <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflowX="auto">
                          <Table size="sm">
                            <Thead bg="gray.50">
                              <Tr><Th>Timestamp</Th><Th>Action</Th><Th>Entity</Th><Th>User</Th><Th>Details / Reason</Th></Tr>
                            </Thead>
                            <Tbody>
                              {(workspace.audit_logs || []).length === 0 ? (
                                <Tr><Td colSpan={5} textAlign="center" py={6} fontSize="xs" color="gray.500">No audit records yet.</Td></Tr>
                              ) : (
                                workspace.audit_logs.map((a) => (
                                  <Tr key={a.audit_id}>
                                    <Td fontSize="2xs">{new Date(a.performed_at).toLocaleString()}</Td>
                                    <Td><Badge fontSize="2xs" colorScheme="purple">{a.action}</Badge></Td>
                                    <Td fontSize="xs">{a.entity_type}</Td>
                                    <Td fontSize="xs">{a.performed_by_name?.trim() || `User #${a.performed_by || 'N/A'}`}</Td>
                                    <Td fontSize="2xs">{a.reason || JSON.stringify(a.new_values)}</Td>
                                  </Tr>
                                ))
                              )}
                            </Tbody>
                          </Table>
                        </Box>
                      </TabPanel>
                    </TabPanels>
                  </Tabs>
                </VStack>
              )}
            </GridItem>
          </Grid>
        </VStack>

        {/* Controlled Emergency Exception Modal */}
        <Modal isOpen={isEmergOpen} onClose={onEmergClose}>
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="red.600" color="white" borderTopRadius="md">
              Authorize Emergency Checklist Exception
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              <VStack spacing={3} align="stretch">
                <Alert status="warning" fontSize="xs" borderRadius="md">
                  <AlertIcon />
                  This records an audited emergency exception allowing surgery to proceed without full mandatory checklist completion.
                </Alert>
                <FormControl isRequired>
                  <FormLabel fontSize="xs" fontWeight="bold">Documented Clinical Justification</FormLabel>
                  <Textarea
                    size="sm"
                    rows={3}
                    placeholder="Document emergency life/limb threat and clinical authorization rationale..."
                    value={emergReason}
                    onChange={(e) => setEmergReason(e.target.value)}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" mr={3} size="sm" onClick={onEmergClose}>Cancel</Button>
              <Button colorScheme="red" size="sm" onClick={handleAuthorizeEmergency} isLoading={saving}>
                Authorize &amp; Audit Exception
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Configurable Checklist Items Modal */}
        <Modal isOpen={isCfgOpen} onClose={onCfgClose} size="xl">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="purple.600" color="white" borderTopRadius="md">
              Configure Pre-Operative Safety Checklist
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              <VStack spacing={4} align="stretch">
                <HStack>
                  <Input
                    size="sm"
                    placeholder="New checklist item label..."
                    value={newCfgItem.item_label}
                    onChange={(e) => setNewCfgItem({ ...newCfgItem, item_label: e.target.value })}
                  />
                  <Select
                    size="sm"
                    w="150px"
                    value={newCfgItem.category}
                    onChange={(e) => setNewCfgItem({ ...newCfgItem, category: e.target.value })}
                  >
                    {['Verification', 'Consent', 'Diagnostics', 'Clinical', 'Preparation', 'Anaesthesia'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </Select>
                  <Checkbox
                    size="sm"
                    isChecked={newCfgItem.is_mandatory}
                    onChange={(e) => setNewCfgItem({ ...newCfgItem, is_mandatory: e.target.checked })}
                  >
                    <Text fontSize="xs">Mandatory</Text>
                  </Checkbox>
                  <Button size="sm" leftIcon={<AddIcon />} colorScheme="purple" onClick={handleAddChecklistConfig}>
                    Add
                  </Button>
                </HStack>
                <Divider />
                <Table size="sm">
                  <Thead><Tr><Th>Label</Th><Th>Category</Th><Th>Mandatory</Th><Th>Active</Th></Tr></Thead>
                  <Tbody>
                    {checklistConfig.map((c) => (
                      <Tr key={c.config_id}>
                        <Td fontSize="xs">{c.item_label}</Td>
                        <Td fontSize="xs">{c.category}</Td>
                        <Td><Badge colorScheme={c.is_mandatory ? 'red' : 'blue'} fontSize="2xs">{c.is_mandatory ? 'Yes' : 'No'}</Badge></Td>
                        <Td>
                          <Switch size="sm" isChecked={c.is_active} onChange={() => handleToggleConfigActive(c)} />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </VStack>
            </ModalBody>
            <ModalFooter><Button size="sm" onClick={onCfgClose}>Done</Button></ModalFooter>
          </ModalContent>
        </Modal>
    </Box>
  );
};

export default OtPreopManagement;
