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
  Progress,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
} from '@chakra-ui/react';
import {
  RepeatIcon,
  AddIcon,
  CheckCircleIcon,
  LockIcon,
  DeleteIcon,
} from '@chakra-ui/icons';
import {
  FaDoorOpen,
  FaClipboardCheck,
  FaSyringe,
  FaProcedures,
  FaBoxes,
  FaHistory,
  FaFileSignature,
} from 'react-icons/fa';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { otBookingAPI, otIntraopAPI } from '../../utils/api';
import {
  CARD_BOX,
  TH_STYLE,
  BTN_OUTLINE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const ANAESTHESIA_TYPES = [
  'General Anaesthesia (GA)',
  'Spinal Anaesthesia',
  'Epidural Anaesthesia',
  'Combined Spinal-Epidural (CSE)',
  'Regional Nerve Block',
  'Local Anaesthesia',
  'Monitored Anaesthesia Care (MAC)',
  'Total Intravenous Anaesthesia (TIVA)',
];

const POST_OP_DESTINATIONS = [
  'PACU / Recovery Room',
  'Surgical ICU (SICU)',
  'Intensive Care Unit (ICU)',
  'High Dependency Unit (HDU)',
  'IPD Ward',
  'Day Care Recovery',
  'Mortuary',
];

const toLocalDatetimeInput = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const nowDatetimeInput = () => toLocalDatetimeInput(new Date());

const PHASE_LABELS = {
  SIGN_IN: 'Phase 1: Sign In (Before Anaesthesia Induction)',
  TIME_OUT: 'Phase 2: Time Out (Before Skin Incision)',
  SIGN_OUT: 'Phase 3: Sign Out (Before Patient Leaves OT)',
};

const OtIntraopManagement = () => {
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const currentUserId = employeeId || user?.id || null;
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Queue & lookups
  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(true);
  const [statusTab, setStatusTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [otRooms, setOtRooms] = useState([]);
  const [employees, setEmployees] = useState([]);

  // Workspace state
  const [selectedScheduleId, setSelectedScheduleId] = useState(() => {
    const qp = searchParams.get('schedule_id');
    return qp ? parseInt(qp, 10) : null;
  });
  const [workspace, setWorkspace] = useState(null);
  const [wsLoading, setWsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Forms
  const [entryForm, setEntryForm] = useState({
    patient_arrived: true,
    patient_arrival_time: '',
    ot_entry_time: '',
    identity_verified: false,
    procedure_verified: false,
    room_id: '',
    entry_responsible_staff_id: '',
    entry_notes: '',
  });

  const [anesForm, setAnesForm] = useState({
    anaesthesia_type: '',
    anaesthetist_id: '',
    anaesthesia_start_time: '',
    anaesthesia_end_time: '',
    asa_grade: '',
    airway_management: '',
    induction_agents: '',
    monitoring_details: {
      ecg: true,
      spo2: true,
      nibp_ibp: true,
      etco2: false,
      temperature: false,
      iv_fluids_ml: '',
      urine_output_ml: '',
      blood_loss_ml: '',
    },
    intraop_vitals_log: [],
    clinical_observations: '',
    anaesthesia_notes: '',
    anaesthesia_signed_off: false,
  });

  const [newVitalRow, setNewVitalRow] = useState({
    time: '',
    bp: '',
    hr: '',
    spo2: '',
    etco2: '',
    notes: '',
  });

  const [execForm, setExecForm] = useState({
    actual_surgery_start_time: '',
    actual_surgery_end_time: '',
    surgeon_id: '',
    assistant_surgeon_id: '',
    supporting_staff: [],
    procedure_performed: '',
    operative_findings: '',
    surgical_notes: '',
    complications: '',
    had_complications: false,
    blood_loss_ml: '',
    specimen_sent: false,
    specimen_details: '',
    outcome: 'Successful',
    patient_status: 'Stable',
    post_op_instructions: '',
    post_op_destination: 'PACU / Recovery Room',
    surgeon_signed_off: false,
    anaesthesia_signed_off: false,
  });

  const [staffDraft, setStaffDraft] = useState({ employee_id: '', role_label: 'Scrub Nurse' });

  // Resource selection drafts (Equipment & Consumables/Implants)
  const [assetDraft, setAssetDraft] = useState({
    assetKey: '',
    remarks: '',
  });
  const [stockDraft, setStockDraft] = useState({
    stock_id: '',
    record_type: 'CONSUMABLE',
    quantity: 1,
    is_implant: false,
    implant_details: '',
    serial_number: '',
    remarks: '',
  });

  // Return modal state
  const returnModal = useDisclosure();
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState('');

  const loadLookupsAndQueue = useCallback(async () => {
    setQueueLoading(true);
    try {
      const [qRes, lRes] = await Promise.all([
        otIntraopAPI.getQueue({
          hospital_id: hospitalId,
          status_tab: statusTab,
          room_id: roomFilter || undefined,
          search: searchTerm || undefined,
        }),
        otBookingAPI.getLookups({ hospital_id: hospitalId }),
      ]);
      const list = qRes.data?.data || [];
      setQueue(list);
      setOtRooms(lRes.data?.data?.ot_rooms || []);
      setEmployees(lRes.data?.data?.employees || []);

      if (!selectedScheduleId && list.length > 0) {
        setSelectedScheduleId(list[0].schedule_id);
      }
    } catch (err) {
      toast({
        title: 'Failed to load Intra-Op queue',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setQueueLoading(false);
    }
  }, [hospitalId, statusTab, roomFilter, searchTerm, selectedScheduleId, toast]);

  const loadWorkspace = useCallback(
    async (scheduleId) => {
      if (!scheduleId) {
        setWorkspace(null);
        return;
      }
      setWsLoading(true);
      try {
        const res = await otIntraopAPI.getWorkspace(scheduleId, hospitalId);
        const ws = res.data?.data;
        setWorkspace(ws);
        const ctx = ws.booking_context || {};
        const rec = ws.intraop_record || {};
        const an = ws.anaesthesia || {};

        setEntryForm({
          patient_arrived: rec.patient_arrived ?? true,
          patient_arrival_time: toLocalDatetimeInput(rec.patient_arrival_time),
          ot_entry_time: toLocalDatetimeInput(rec.ot_entry_time),
          identity_verified: Boolean(rec.identity_verified),
          procedure_verified: Boolean(rec.procedure_verified),
          room_id: String(rec.room_id || ctx.room_id || ''),
          entry_responsible_staff_id: String(rec.entry_responsible_staff_id || currentUserId || ''),
          entry_notes: rec.entry_notes || '',
        });

        setAnesForm({
          anaesthesia_type: an.anaesthesia_type || '',
          anaesthetist_id: String(an.anaesthetist_id || ctx.anesthetist_id || ''),
          anaesthesia_start_time: toLocalDatetimeInput(an.anaesthesia_start_time),
          anaesthesia_end_time: toLocalDatetimeInput(an.anaesthesia_end_time),
          asa_grade: an.asa_grade || '',
          airway_management: an.airway_management || '',
          induction_agents: an.induction_agents || '',
          monitoring_details: {
            ecg: true,
            spo2: true,
            nibp_ibp: true,
            etco2: false,
            temperature: false,
            iv_fluids_ml: '',
            urine_output_ml: '',
            blood_loss_ml: '',
            ...(an.monitoring_details || {}),
          },
          intraop_vitals_log: Array.isArray(an.intraop_vitals_log) ? an.intraop_vitals_log : [],
          clinical_observations: an.clinical_observations || '',
          anaesthesia_notes: an.anaesthesia_notes || '',
          anaesthesia_signed_off: Boolean(rec.anaesthesia_signed_off),
        });

        setExecForm({
          actual_surgery_start_time: toLocalDatetimeInput(rec.actual_surgery_start_time || ctx.actual_start_time),
          actual_surgery_end_time: toLocalDatetimeInput(rec.actual_surgery_end_time || ctx.actual_end_time),
          surgeon_id: String(rec.surgeon_id || ctx.primary_surgeon_id || ''),
          assistant_surgeon_id: String(rec.assistant_surgeon_id || ''),
          supporting_staff: Array.isArray(rec.supporting_staff) ? rec.supporting_staff : [],
          procedure_performed: rec.procedure_performed || ctx.surgery_name || '',
          operative_findings: rec.operative_findings || '',
          surgical_notes: rec.surgical_notes || '',
          complications: rec.complications || '',
          had_complications: Boolean(rec.had_complications),
          blood_loss_ml: rec.blood_loss_ml ?? '',
          specimen_sent: Boolean(rec.specimen_sent),
          specimen_details: rec.specimen_details || '',
          outcome: rec.outcome || 'Successful',
          patient_status: rec.patient_status || 'Stable',
          post_op_instructions: rec.post_op_instructions || '',
          post_op_destination: rec.post_op_destination || 'PACU / Recovery Room',
          surgeon_signed_off: Boolean(rec.surgeon_signed_off),
          anaesthesia_signed_off: Boolean(rec.anaesthesia_signed_off),
        });
      } catch (err) {
        toast({
          title: 'Failed to load surgery workspace',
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
    loadLookupsAndQueue();
  }, [loadLookupsAndQueue]);

  useEffect(() => {
    if (selectedScheduleId) {
      loadWorkspace(selectedScheduleId);
      setSearchParams({ schedule_id: String(selectedScheduleId) });
    }
  }, [selectedScheduleId, loadWorkspace, setSearchParams]);

  const isLocked = Boolean(workspace?.intraop_record?.is_finalized);
  const ctx = workspace?.booking_context || {};
  const whoData = workspace?.safety_checklist || { items: [], phases: {} };

  const handleSaveEntry = async () => {
    if (!selectedScheduleId) return;
    setSaving(true);
    try {
      await otIntraopAPI.saveOtEntry(selectedScheduleId, {
        hospital_id: hospitalId,
        ...entryForm,
        room_id: entryForm.room_id ? parseInt(entryForm.room_id, 10) : null,
        entry_responsible_staff_id: entryForm.entry_responsible_staff_id
          ? parseInt(entryForm.entry_responsible_staff_id, 10)
          : null,
      });
      toast({ title: 'OT Patient Entry documented', status: 'success', duration: 2500 });
      await Promise.all([loadWorkspace(selectedScheduleId), loadLookupsAndQueue()]);
    } catch (err) {
      toast({
        title: 'Cannot record OT Entry',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 5500,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChecklistChange = async (item, nextStatus) => {
    if (isLocked) return;
    try {
      await otIntraopAPI.updateChecklistItem(selectedScheduleId, item.config_id, {
        hospital_id: hospitalId,
        status: nextStatus,
        notes: item.notes || '',
      });
      await Promise.all([loadWorkspace(selectedScheduleId), loadLookupsAndQueue()]);
    } catch (err) {
      toast({
        title: 'Checklist update failed',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 3000,
      });
    }
  };

  const handleAddVitalRow = () => {
    if (!newVitalRow.bp && !newVitalRow.hr && !newVitalRow.spo2) {
      toast({ title: 'Enter at least one vital value', status: 'warning', duration: 2000 });
      return;
    }
    const stamped = {
      ...newVitalRow,
      time: newVitalRow.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setAnesForm((prev) => ({
      ...prev,
      intraop_vitals_log: [...prev.intraop_vitals_log, stamped],
    }));
    setNewVitalRow({ time: '', bp: '', hr: '', spo2: '', etco2: '', notes: '' });
  };

  const handleSaveAnaesthesia = async () => {
    setSaving(true);
    try {
      await otIntraopAPI.saveAnaesthesia(selectedScheduleId, {
        hospital_id: hospitalId,
        ...anesForm,
      });
      toast({ title: 'Anaesthesia record saved', status: 'success', duration: 2500 });
      await Promise.all([loadWorkspace(selectedScheduleId), loadLookupsAndQueue()]);
    } catch (err) {
      toast({
        title: 'Failed to save anaesthesia documentation',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddStaffMember = () => {
    if (!staffDraft.employee_id) return;
    const emp = employees.find((e) => Number(e.employee_id) === Number(staffDraft.employee_id));
    if (!emp) return;
    setExecForm((prev) => ({
      ...prev,
      supporting_staff: [
        ...prev.supporting_staff,
        {
          employee_id: emp.employee_id,
          name: `${emp.first_name} ${emp.last_name}`,
          role_label: staffDraft.role_label || emp.role || 'Supporting Staff',
        },
      ],
    }));
    setStaffDraft({ employee_id: '', role_label: 'Scrub Nurse' });
  };

  const handleSaveExecution = async () => {
    setSaving(true);
    try {
      await otIntraopAPI.saveExecution(selectedScheduleId, {
        hospital_id: hospitalId,
        ...execForm,
      });
      toast({ title: 'Surgery execution notes saved', status: 'success', duration: 2500 });
      await Promise.all([loadWorkspace(selectedScheduleId), loadLookupsAndQueue()]);
    } catch (err) {
      toast({
        title: 'Failed to save execution notes',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddAssetEquipment = async () => {
    if (!assetDraft.assetKey) return;
    const assets = workspace?.hospital_assets || [];
    const chosen = assets.find((a) => `${a.source}:${a.asset_id}` === assetDraft.assetKey);
    if (!chosen) return;
    setSaving(true);
    try {
      await otIntraopAPI.addResourceSelection(selectedScheduleId, {
        hospital_id: hospitalId,
        record_type: 'EQUIPMENT',
        source_type: chosen.source === 'biomedical' ? 'BIOMEDICAL_ASSET' : 'STORE_ASSET',
        store_asset_id: chosen.source === 'store' ? chosen.asset_id : null,
        biomedical_asset_id: chosen.source === 'biomedical' ? chosen.asset_id : null,
        item_id: chosen.item_id || null,
        item_name: chosen.asset_name,
        item_code: chosen.asset_code,
        serial_number: chosen.serial_number || null,
        batch_no: chosen.batch_no || null,
        quantity: 1,
        remarks: assetDraft.remarks || `Allocated: ${chosen.current_location_display}`,
      });
      setAssetDraft({ assetKey: '', remarks: '' });
      toast({ title: 'OT Equipment linked to surgery', status: 'success', duration: 2500 });
      await loadWorkspace(selectedScheduleId);
    } catch (err) {
      toast({ title: 'Error', description: err.response?.data?.message || err.message, status: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddConsumableDraft = async () => {
    const batch = (workspace?.available_inventory_batches || []).find(
      (b) => Number(b.stock_id) === Number(stockDraft.stock_id)
    );
    if (!batch) {
      toast({ title: 'Select an inventory stock batch first', status: 'warning', duration: 2500 });
      return;
    }
    setSaving(true);
    try {
      await otIntraopAPI.addResourceSelection(selectedScheduleId, {
        hospital_id: hospitalId,
        record_type: stockDraft.is_implant ? 'IMPLANT' : stockDraft.record_type,
        source_type: 'INVENTORY_STOCK',
        stock_id: batch.stock_id,
        store_id: batch.store_id,
        item_id: batch.item_id,
        item_varient_id: batch.item_varient_id,
        item_name: `${batch.item_name}${batch.varient_name ? ` (${batch.varient_name})` : ''}`,
        item_code: batch.item_code || null,
        quantity: Number(stockDraft.quantity) || 1,
        batch_no: batch.batch_no,
        expiry_date: batch.expiry_date || null,
        is_implant: Boolean(stockDraft.is_implant || stockDraft.record_type === 'IMPLANT'),
        implant_details: stockDraft.implant_details || null,
        serial_number: stockDraft.serial_number || null,
        remarks: stockDraft.remarks || null,
      });
      setStockDraft({
        stock_id: '',
        record_type: 'CONSUMABLE',
        quantity: 1,
        is_implant: false,
        implant_details: '',
        serial_number: '',
        remarks: '',
      });
      toast({
        title: 'Item added as Selected (Draft)',
        description: 'Stock was NOT reduced yet. Click "Record Stock Consumption" when actually used.',
        status: 'info',
        duration: 4000,
      });
      await loadWorkspace(selectedScheduleId);
    } catch (err) {
      toast({ title: 'Error', description: err.response?.data?.message || err.message, status: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleConsumeStock = async (usageId) => {
    setSaving(true);
    try {
      await otIntraopAPI.consumeStock(selectedScheduleId, usageId, { hospital_id: hospitalId });
      toast({
        title: 'Stock Consumption Recorded',
        description: 'Inventory stock decremented & ledger movement logged.',
        status: 'success',
        duration: 3000,
      });
      await loadWorkspace(selectedScheduleId);
    } catch (err) {
      toast({
        title: 'Stock Consumption Failed',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4500,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveDraft = async (usageId) => {
    setSaving(true);
    try {
      await otIntraopAPI.removeSelection(selectedScheduleId, usageId, hospitalId);
      toast({ title: 'Draft selection removed (stock unaffected)', status: 'success', duration: 2000 });
      await loadWorkspace(selectedScheduleId);
    } catch (err) {
      toast({ title: 'Error', description: err.response?.data?.message || err.message, status: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleReturnStockSubmit = async () => {
    if (!returnTarget) return;
    setSaving(true);
    try {
      await otIntraopAPI.returnStock(selectedScheduleId, returnTarget.usage_id, {
        hospital_id: hospitalId,
        reason: returnReason || 'Unused OT item returned in good condition',
      });
      returnModal.onClose();
      setReturnReason('');
      setReturnTarget(null);
      toast({ title: 'Stock returned cleanly', status: 'success', duration: 3000 });
      await loadWorkspace(selectedScheduleId);
    } catch (err) {
      toast({ title: 'Return failed', description: err.response?.data?.message || err.message, status: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleFinalizeSurgery = async () => {
    setSaving(true);
    try {
      // Save latest execution fields first, then authorize finalization lock
      await otIntraopAPI.saveExecution(selectedScheduleId, {
        hospital_id: hospitalId,
        ...execForm,
      });
      await otIntraopAPI.finalizeSurgery(selectedScheduleId, {
        hospital_id: hospitalId,
        actual_surgery_start_time: execForm.actual_surgery_start_time,
        actual_surgery_end_time: execForm.actual_surgery_end_time,
        procedure_performed: execForm.procedure_performed,
        outcome: execForm.outcome,
        patient_status: execForm.patient_status,
        post_op_instructions: execForm.post_op_instructions,
        post_op_destination: execForm.post_op_destination,
        surgeon_signed_off: execForm.surgeon_signed_off,
        anaesthesia_signed_off: execForm.anaesthesia_signed_off,
      });
      toast({
        title: 'Surgery Finalized & Locked',
        description: 'Clinical documentation signed off and preserved as a historical record.',
        status: 'success',
        duration: 4500,
      });
      await Promise.all([loadWorkspace(selectedScheduleId), loadLookupsAndQueue()]);
    } catch (err) {
      toast({
        title: 'Finalization Blocked',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 6000,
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
          title="Intra-Operative Surgery Management"
          count={queue.length}
          subtitle="OT Entry, WHO Safety Checklist (Sign In / Time Out / Sign Out), Anaesthesia, Operative Notes, Traceable Consumables & Authorized Sign-Off"
          rightContent={
            <Button
              leftIcon={<RepeatIcon boxSize={3} />}
              {...BTN_OUTLINE}
              onClick={() => {
                loadLookupsAndQueue();
                if (selectedScheduleId) loadWorkspace(selectedScheduleId);
              }}
            >
              Refresh
            </Button>
          }
        />

        <Grid templateColumns={{ base: '1fr', lg: '340px 1fr' }} gap={5} alignItems="start">
          {/* Left Case Queue Sidebar */}
          <GridItem>
            <Card {...CARD_BOX}>
              <CardHeader pb={2}>
                <Heading size="xs" color="#2c3e50" textTransform="uppercase" letterSpacing="0.04em" mb={2}>
                  OT Cases & History
                </Heading>
                <VStack spacing={2} align="stretch">
                  <HStack spacing={1}>
                    {[
                      { key: 'all', label: 'All' },
                      { key: 'active', label: 'Active' },
                      { key: 'completed', label: 'Completed' },
                    ].map((t) => (
                      <Button
                        key={t.key}
                        size="xs"
                        flex={1}
                        colorScheme={statusTab === t.key ? 'blue' : 'gray'}
                        variant={statusTab === t.key ? 'solid' : 'outline'}
                        onClick={() => setStatusTab(t.key)}
                      >
                        {t.label}
                      </Button>
                    ))}
                  </HStack>
                  <Input
                    size="sm"
                    placeholder="Search patient, UMR, surgery..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  <Select
                    size="sm"
                    placeholder="All OT Rooms"
                    value={roomFilter}
                    onChange={(e) => setRoomFilter(e.target.value)}
                  >
                    {otRooms.map((r) => (
                      <option key={r.room_id} value={r.room_id}>
                        {r.room_name} ({r.room_code})
                      </option>
                    ))}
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
                    No booked or completed surgeries found for this filter.
                  </Alert>
                ) : (
                  <VStack spacing={2.5} align="stretch">
                    {queue.map((item) => {
                      const active = Number(selectedScheduleId) === Number(item.schedule_id);
                      const statusColor =
                        item.schedule_status === 'Completed'
                          ? 'green'
                          : item.schedule_status === 'In Progress'
                          ? 'orange'
                          : 'blue';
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
                          _hover={{ borderColor: 'blue.300' }}
                        >
                          <Flex justify="space-between" align="center" mb={1}>
                            <Text fontWeight="bold" fontSize="sm" noOfLines={1}>
                              {item.patient_name}
                            </Text>
                            <HStack spacing={1}>
                              {item.is_finalized && <LockIcon boxSize={3} color="green.600" />}
                              <Badge colorScheme={statusColor} fontSize="xs">
                                {item.schedule_status}
                              </Badge>
                            </HStack>
                          </Flex>
                          <Text fontSize="xs" color="gray.600">
                            UMR: {item.umr_no} | {item.surgery_name}
                          </Text>
                          <Text fontSize="xs" color="gray.500" mt={0.5}>
                            {item.room_name || 'OT Unassigned'} • WHO: {item.completed_mandatory_who}/{item.total_mandatory}
                          </Text>
                        </Box>
                      );
                    })}
                  </VStack>
                )}
              </CardBody>
            </Card>
          </GridItem>

          {/* Right Intra-Operative Clinical Workspace */}
          <GridItem>
            {wsLoading ? (
              <Card {...CARD_BOX} p={12}>
                <Flex justify="center" align="center" direction="column" gap={3}>
                  <Spinner size="md" color="#1a73e8" />
                  <Text color="#7f8c9b" fontSize="13px">Loading Intra-Operative clinical record...</Text>
                </Flex>
              </Card>
            ) : !workspace ? (
              <Card {...CARD_BOX} p={8}>
                <Alert status="info" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <AlertTitle>No Surgery Selected</AlertTitle>
                    <AlertDescription>
                      Select a scheduled, active, or completed surgery case from the left queue to open its Intra-Operative clinical record.
                    </AlertDescription>
                  </Box>
                </Alert>
              </Card>
            ) : (
              <VStack spacing={4} align="stretch">
                {/* Immutability / Historical Banner */}
                {isLocked && (
                  <Alert status="success" borderRadius="lg" variant="left-accent">
                    <AlertIcon as={LockIcon} />
                    <Box>
                      <AlertTitle>Finalized Historical Operation Record (Read-Only)</AlertTitle>
                      <AlertDescription fontSize="sm">
                        Finalized by {workspace.intraop_record?.finalized_by_name || 'Authorized Clinician'} on{' '}
                        {new Date(workspace.intraop_record?.finalized_at).toLocaleString()}. Outcome:{' '}
                        <b>{workspace.intraop_record?.outcome}</b> • Destination:{' '}
                        <b>{workspace.intraop_record?.post_op_destination}</b>.
                      </AlertDescription>
                    </Box>
                  </Alert>
                )}

                {/* Patient & Booking Linkage Banner */}
                <Card {...CARD_BOX} borderLeft="3px solid #1a73e8">
                  <CardBody>
                    <Flex justify="space-between" wrap="wrap" gap={3} align="center" mb={3}>
                      <HStack spacing={2} wrap="wrap">
                        <Heading size="md" color="#2c3e50">
                          {ctx.patient_name}
                        </Heading>
                        <Badge colorScheme="purple">{ctx.umr_no}</Badge>
                        {ctx.is_emergency && <Badge colorScheme="red">EMERGENCY</Badge>}
                        <Badge colorScheme={ctx.schedule_status === 'Completed' ? 'green' : 'blue'}>
                          {ctx.schedule_status}
                        </Badge>
                      </HStack>
                      <HStack spacing={2}>
                        <Badge
                          colorScheme={workspace.preop_summary?.can_proceed_to_ot ? 'green' : 'orange'}
                          px={2}
                          py={1}
                        >
                          Pre-Op Gate:{' '}
                          {workspace.preop_summary?.can_proceed_routine
                            ? 'Cleared'
                            : workspace.preop_summary?.has_emergency_override
                            ? 'Emergency Override'
                            : 'Pending Mandatory Pre-Op'}
                        </Badge>
                      </HStack>
                    </Flex>
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} fontSize="xs" bg="gray.50" p={3} borderRadius="md">
                      <Box>
                        <Text color="gray.500">Procedure & Specialty</Text>
                        <Text fontWeight="semibold">
                          {ctx.surgery_name} ({ctx.surgery_code || 'N/A'})
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500">OT Room & Status</Text>
                        <Text fontWeight="semibold">
                          {ctx.room_name || 'Unassigned'} ({ctx.room_operational_status})
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500">Primary Surgeon & Anaesthetist</Text>
                        <Text fontWeight="semibold">
                          {ctx.primary_surgeon_name || 'Unassigned'} / {ctx.anesthetist_name || 'N/A'}
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500">Patient Demographics</Text>
                        <Text fontWeight="semibold">
                          {ctx.age || '-'} yrs • {ctx.gender || '-'} • Blood: {ctx.blood_group || 'Unknown'}
                        </Text>
                      </Box>
                    </SimpleGrid>
                  </CardBody>
                </Card>

                {/* Clinical Workflow Tabs */}
                <Card {...CARD_BOX}>
                  <CardBody p={3}>
                    <Tabs colorScheme="blue" variant="enclosed">
                      <TabList bg="#fafbfc" borderBottom="1px solid #e8ecf1" overflowX="auto">
                        <Tab fontSize="sm">
                          <Icon as={FaDoorOpen} mr={2} /> OT Entry
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaClipboardCheck} mr={2} /> WHO Checklist
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaSyringe} mr={2} /> Anaesthesia
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaProcedures} mr={2} /> Execution & Sign-Off
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaBoxes} mr={2} /> Equipment & Stock
                        </Tab>
                        <Tab fontSize="sm">
                          <Icon as={FaHistory} mr={2} /> Audit ({workspace.audit_logs?.length || 0})
                        </Tab>
                      </TabList>

                      <TabPanels>
                        {/* TAB 1: OT PATIENT ENTRY */}
                        <TabPanel>
                          <VStack spacing={4} align="stretch">
                            <Heading size="sm" color="blue.700">
                              1. Operating Theatre Patient Arrival & Verification
                            </Heading>
                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs">Patient Arrival Time</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    type="datetime-local"
                                    isDisabled={isLocked}
                                    value={entryForm.patient_arrival_time}
                                    onChange={(e) => setEntryForm({ ...entryForm, patient_arrival_time: e.target.value })}
                                  />
                                  {!isLocked && (
                                    <Button
                                      size="sm"
                                      onClick={() => setEntryForm({ ...entryForm, patient_arrival_time: nowDatetimeInput() })}
                                    >
                                      Now
                                    </Button>
                                  )}
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">OT Entry Time</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    type="datetime-local"
                                    isDisabled={isLocked}
                                    value={entryForm.ot_entry_time}
                                    onChange={(e) => setEntryForm({ ...entryForm, ot_entry_time: e.target.value })}
                                  />
                                  {!isLocked && (
                                    <Button
                                      size="sm"
                                      onClick={() => setEntryForm({ ...entryForm, ot_entry_time: nowDatetimeInput() })}
                                    >
                                      Now
                                    </Button>
                                  )}
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Operating Room</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  value={entryForm.room_id}
                                  onChange={(e) => setEntryForm({ ...entryForm, room_id: e.target.value })}
                                >
                                  <option value="">Select OT Room</option>
                                  {otRooms.map((r) => (
                                    <option key={r.room_id} value={r.room_id}>
                                      {r.room_name} ({r.room_code})
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                            </SimpleGrid>

                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                              <Checkbox
                                isDisabled={isLocked}
                                isChecked={entryForm.patient_arrived}
                                onChange={(e) => setEntryForm({ ...entryForm, patient_arrived: e.target.checked })}
                              >
                                Patient Arrived in OT Holding / Theatre
                              </Checkbox>
                              <Checkbox
                                isDisabled={isLocked}
                                isChecked={entryForm.identity_verified}
                                onChange={(e) => setEntryForm({ ...entryForm, identity_verified: e.target.checked })}
                              >
                                Patient Identity Verified (Name & UMR)
                              </Checkbox>
                              <Checkbox
                                isDisabled={isLocked}
                                isChecked={entryForm.procedure_verified}
                                onChange={(e) => setEntryForm({ ...entryForm, procedure_verified: e.target.checked })}
                              >
                                Scheduled Procedure & Site Verified
                              </Checkbox>
                            </SimpleGrid>

                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs">Responsible Staff (OT Receiving Nurse / Tech)</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  value={entryForm.entry_responsible_staff_id}
                                  onChange={(e) =>
                                    setEntryForm({ ...entryForm, entry_responsible_staff_id: e.target.value })
                                  }
                                >
                                  <option value="">Select Staff</option>
                                  {employees.map((emp) => (
                                    <option key={emp.employee_id} value={emp.employee_id}>
                                      {emp.first_name} {emp.last_name} ({emp.role || emp.designation || 'Staff'})
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Receiving Notes</FormLabel>
                                <Input
                                  size="sm"
                                  isDisabled={isLocked}
                                  placeholder="Wristband, pre-op IV line, holding bay observations..."
                                  value={entryForm.entry_notes}
                                  onChange={(e) => setEntryForm({ ...entryForm, entry_notes: e.target.value })}
                                />
                              </FormControl>
                            </SimpleGrid>

                            {!isLocked && (
                              <Flex justify="flex-end">
                                <Button
                                  colorScheme="blue"
                                  size="sm"
                                  isLoading={saving}
                                  onClick={handleSaveEntry}
                                >
                                  Save OT Entry & Start Active OT Case
                                </Button>
                              </Flex>
                            )}
                          </VStack>
                        </TabPanel>

                        {/* TAB 2: WHO 3-PHASE SURGICAL SAFETY CHECKLIST */}
                        <TabPanel>
                          <VStack spacing={5} align="stretch">
                            {['SIGN_IN', 'TIME_OUT', 'SIGN_OUT'].map((phaseKey) => {
                              const phSummary = whoData.phases?.[phaseKey] || {
                                mandatory_completed: 0,
                                mandatory_total: 0,
                                is_complete: false,
                              };
                              const phItems = (whoData.items || []).filter((i) => i.phase === phaseKey);
                              return (
                                <Box key={phaseKey} borderWidth="1px" borderRadius="md" p={4}>
                                  <Flex justify="space-between" align="center" mb={3}>
                                    <HStack>
                                      <Heading size="xs" color="blue.800">
                                        {PHASE_LABELS[phaseKey]}
                                      </Heading>
                                      <Badge colorScheme={phSummary.is_complete ? 'green' : 'orange'}>
                                        {phSummary.mandatory_completed}/{phSummary.mandatory_total} Mandatory
                                      </Badge>
                                    </HStack>
                                    <Progress
                                      w="120px"
                                      size="sm"
                                      borderRadius="full"
                                      colorScheme={phSummary.is_complete ? 'green' : 'blue'}
                                      value={
                                        phSummary.mandatory_total > 0
                                          ? (phSummary.mandatory_completed / phSummary.mandatory_total) * 100
                                          : 100
                                      }
                                    />
                                  </Flex>
                                  <Table size="sm" variant="simple">
                                    <Thead bg="#fafbfc">
                                      <Tr>
                                        <Th {...TH_STYLE}>Safety Check Item</Th>
                                        <Th {...TH_STYLE} w="160px">Status</Th>
                                        <Th {...TH_STYLE}>Verified By &amp; Time</Th>
                                      </Tr>
                                    </Thead>
                                    <Tbody>
                                      {phItems.map((it) => (
                                        <Tr key={it.config_id}>
                                          <Td fontSize="xs">
                                            {it.item_label}{' '}
                                            {it.is_mandatory && (
                                              <Badge ml={1} size="xs" colorScheme="red" variant="subtle">
                                                Required
                                              </Badge>
                                            )}
                                          </Td>
                                          <Td>
                                            <Select
                                              size="xs"
                                              isDisabled={isLocked}
                                              value={it.status}
                                              onChange={(e) => handleChecklistChange(it, e.target.value)}
                                            >
                                              <option value="Pending">Pending</option>
                                              <option value="Completed">Completed</option>
                                              <option value="Not Applicable">Not Applicable</option>
                                              <option value="Flagged">Flagged</option>
                                            </Select>
                                          </Td>
                                          <Td fontSize="xs" color="gray.600">
                                            {it.completed_by_name
                                              ? `${it.completed_by_name} (${new Date(it.completed_at).toLocaleTimeString()})`
                                              : 'Pending'}
                                          </Td>
                                        </Tr>
                                      ))}
                                    </Tbody>
                                  </Table>
                                </Box>
                              );
                            })}
                          </VStack>
                        </TabPanel>

                        {/* TAB 3: ANAESTHESIA DOCUMENTATION */}
                        <TabPanel>
                          <VStack spacing={4} align="stretch">
                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs">Anaesthesia Type</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  placeholder="Select Anaesthesia Type"
                                  value={anesForm.anaesthesia_type}
                                  onChange={(e) => setAnesForm({ ...anesForm, anaesthesia_type: e.target.value })}
                                >
                                  {ANAESTHESIA_TYPES.map((t) => (
                                    <option key={t} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Anaesthetist</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  placeholder="Select Anaesthetist"
                                  value={anesForm.anaesthetist_id}
                                  onChange={(e) => setAnesForm({ ...anesForm, anaesthetist_id: e.target.value })}
                                >
                                  {employees.map((emp) => (
                                    <option key={emp.employee_id} value={emp.employee_id}>
                                      {emp.first_name} {emp.last_name} ({emp.specialization || emp.role})
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">ASA Physical Status Grade</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  placeholder="Select ASA"
                                  value={anesForm.asa_grade}
                                  onChange={(e) => setAnesForm({ ...anesForm, asa_grade: e.target.value })}
                                >
                                  {['ASA I', 'ASA II', 'ASA III', 'ASA IV', 'ASA V', 'ASA E'].map((g) => (
                                    <option key={g} value={g}>
                                      {g}
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Anaesthesia Start Time</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    type="datetime-local"
                                    isDisabled={isLocked}
                                    value={anesForm.anaesthesia_start_time}
                                    onChange={(e) =>
                                      setAnesForm({ ...anesForm, anaesthesia_start_time: e.target.value })
                                    }
                                  />
                                  {!isLocked && (
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        setAnesForm({ ...anesForm, anaesthesia_start_time: nowDatetimeInput() })
                                      }
                                    >
                                      Now
                                    </Button>
                                  )}
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Anaesthesia End Time</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    type="datetime-local"
                                    isDisabled={isLocked}
                                    value={anesForm.anaesthesia_end_time}
                                    onChange={(e) =>
                                      setAnesForm({ ...anesForm, anaesthesia_end_time: e.target.value })
                                    }
                                  />
                                  {!isLocked && (
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        setAnesForm({ ...anesForm, anaesthesia_end_time: nowDatetimeInput() })
                                      }
                                    >
                                      Now
                                    </Button>
                                  )}
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Airway Management</FormLabel>
                                <Input
                                  size="sm"
                                  isDisabled={isLocked}
                                  placeholder="e.g., ETT 7.5mm cuffed / LMA / Face mask"
                                  value={anesForm.airway_management}
                                  onChange={(e) => setAnesForm({ ...anesForm, airway_management: e.target.value })}
                                />
                              </FormControl>
                            </SimpleGrid>

                            <FormControl>
                              <FormLabel fontSize="xs">Induction & Maintenance Agents / Medications</FormLabel>
                              <Input
                                size="sm"
                                isDisabled={isLocked}
                                placeholder="e.g., Propofol, Fentanyl, Vecuronium, Sevoflurane / Bupivacaine 0.5%..."
                                value={anesForm.induction_agents}
                                onChange={(e) => setAnesForm({ ...anesForm, induction_agents: e.target.value })}
                              />
                            </FormControl>

                            <Box p={3} bg="gray.50" borderRadius="md">
                              <Text fontWeight="bold" fontSize="xs" mb={2}>
                                Standard Monitoring & Intra-Op Fluid Balance
                              </Text>
                              <HStack spacing={5} wrap="wrap" mb={3}>
                                {[
                                  ['ecg', 'ECG'],
                                  ['spo2', 'SpO2'],
                                  ['nibp_ibp', 'NIBP / IBP'],
                                  ['etco2', 'EtCO2'],
                                  ['temperature', 'Temperature'],
                                ].map(([k, lbl]) => (
                                  <Checkbox
                                    key={k}
                                    size="sm"
                                    isDisabled={isLocked}
                                    isChecked={Boolean(anesForm.monitoring_details[k])}
                                    onChange={(e) =>
                                      setAnesForm({
                                        ...anesForm,
                                        monitoring_details: {
                                          ...anesForm.monitoring_details,
                                          [k]: e.target.checked,
                                        },
                                      })
                                    }
                                  >
                                    {lbl}
                                  </Checkbox>
                                ))}
                              </HStack>
                              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                                <Input
                                  size="xs"
                                  bg="white"
                                  isDisabled={isLocked}
                                  placeholder="IV Fluids Infused (ml)"
                                  value={anesForm.monitoring_details.iv_fluids_ml}
                                  onChange={(e) =>
                                    setAnesForm({
                                      ...anesForm,
                                      monitoring_details: {
                                        ...anesForm.monitoring_details,
                                        iv_fluids_ml: e.target.value,
                                      },
                                    })
                                  }
                                />
                                <Input
                                  size="xs"
                                  bg="white"
                                  isDisabled={isLocked}
                                  placeholder="Urine Output (ml)"
                                  value={anesForm.monitoring_details.urine_output_ml}
                                  onChange={(e) =>
                                    setAnesForm({
                                      ...anesForm,
                                      monitoring_details: {
                                        ...anesForm.monitoring_details,
                                        urine_output_ml: e.target.value,
                                      },
                                    })
                                  }
                                />
                                <Input
                                  size="xs"
                                  bg="white"
                                  isDisabled={isLocked}
                                  placeholder="Blood Loss Est. (ml)"
                                  value={anesForm.monitoring_details.blood_loss_ml}
                                  onChange={(e) =>
                                    setAnesForm({
                                      ...anesForm,
                                      monitoring_details: {
                                        ...anesForm.monitoring_details,
                                        blood_loss_ml: e.target.value,
                                      },
                                    })
                                  }
                                />
                              </SimpleGrid>
                            </Box>

                            {/* Intra-Op Serial Vitals Log */}
                            <Box borderWidth="1px" borderRadius="md" p={3}>
                              <Text fontWeight="bold" fontSize="xs" mb={2}>
                                Intra-Op Vitals Monitoring Log
                              </Text>
                              {!isLocked && (
                                <HStack spacing={2} mb={2} wrap="wrap">
                                  <Input
                                    size="xs"
                                    w="90px"
                                    placeholder="Time"
                                    value={newVitalRow.time}
                                    onChange={(e) => setNewVitalRow({ ...newVitalRow, time: e.target.value })}
                                  />
                                  <Input
                                    size="xs"
                                    w="95px"
                                    placeholder="BP (mmHg)"
                                    value={newVitalRow.bp}
                                    onChange={(e) => setNewVitalRow({ ...newVitalRow, bp: e.target.value })}
                                  />
                                  <Input
                                    size="xs"
                                    w="80px"
                                    placeholder="HR (bpm)"
                                    value={newVitalRow.hr}
                                    onChange={(e) => setNewVitalRow({ ...newVitalRow, hr: e.target.value })}
                                  />
                                  <Input
                                    size="xs"
                                    w="80px"
                                    placeholder="SpO2 %"
                                    value={newVitalRow.spo2}
                                    onChange={(e) => setNewVitalRow({ ...newVitalRow, spo2: e.target.value })}
                                  />
                                  <Input
                                    size="xs"
                                    w="80px"
                                    placeholder="EtCO2"
                                    value={newVitalRow.etco2}
                                    onChange={(e) => setNewVitalRow({ ...newVitalRow, etco2: e.target.value })}
                                  />
                                  <Input
                                    size="xs"
                                    flex={1}
                                    placeholder="Observation / Medication"
                                    value={newVitalRow.notes}
                                    onChange={(e) => setNewVitalRow({ ...newVitalRow, notes: e.target.value })}
                                  />
                                  <Button size="xs" leftIcon={<AddIcon />} colorScheme="teal" onClick={handleAddVitalRow}>
                                    Log Vital
                                  </Button>
                                </HStack>
                              )}
                              {anesForm.intraop_vitals_log.length > 0 && (
                                <Table size="xs">
                                  <Thead bg="#fafbfc">
                                    <Tr>
                                      <Th {...TH_STYLE}>Time</Th>
                                      <Th {...TH_STYLE}>BP</Th>
                                      <Th {...TH_STYLE}>HR</Th>
                                      <Th {...TH_STYLE}>SpO2</Th>
                                      <Th {...TH_STYLE}>EtCO2</Th>
                                      <Th {...TH_STYLE}>Notes</Th>
                                    </Tr>
                                  </Thead>
                                  <Tbody>
                                    {anesForm.intraop_vitals_log.map((v, idx) => (
                                      <Tr key={idx}>
                                        <Td>{v.time}</Td>
                                        <Td>{v.bp}</Td>
                                        <Td>{v.hr}</Td>
                                        <Td>{v.spo2}</Td>
                                        <Td>{v.etco2}</Td>
                                        <Td>{v.notes}</Td>
                                      </Tr>
                                    ))}
                                  </Tbody>
                                </Table>
                              )}
                            </Box>

                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs">Relevant Clinical Observations</FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={2}
                                  isDisabled={isLocked}
                                  value={anesForm.clinical_observations}
                                  onChange={(e) =>
                                    setAnesForm({ ...anesForm, clinical_observations: e.target.value })
                                  }
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Anaesthesia Notes</FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={2}
                                  isDisabled={isLocked}
                                  value={anesForm.anaesthesia_notes}
                                  onChange={(e) => setAnesForm({ ...anesForm, anaesthesia_notes: e.target.value })}
                                />
                              </FormControl>
                            </SimpleGrid>

                            <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
                              <Checkbox
                                isDisabled={isLocked}
                                isChecked={anesForm.anaesthesia_signed_off}
                                onChange={(e) =>
                                  setAnesForm({ ...anesForm, anaesthesia_signed_off: e.target.checked })
                                }
                              >
                                Anaesthetist Recovery / Reversal Sign-Off
                              </Checkbox>
                              {!isLocked && (
                                <Button size="sm" colorScheme="blue" isLoading={saving} onClick={handleSaveAnaesthesia}>
                                  Save Anaesthesia Documentation
                                </Button>
                              )}
                            </Flex>
                          </VStack>
                        </TabPanel>

                        {/* TAB 4: SURGERY EXECUTION & AUTHORIZED COMPLETION */}
                        <TabPanel>
                          <VStack spacing={4} align="stretch">
                            <SimpleGrid columns={{ base: 1, md: 4 }} spacing={3}>
                              <FormControl>
                                <FormLabel fontSize="xs">Actual Surgery Start</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    type="datetime-local"
                                    isDisabled={isLocked}
                                    value={execForm.actual_surgery_start_time}
                                    onChange={(e) =>
                                      setExecForm({ ...execForm, actual_surgery_start_time: e.target.value })
                                    }
                                  />
                                  {!isLocked && (
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        setExecForm({ ...execForm, actual_surgery_start_time: nowDatetimeInput() })
                                      }
                                    >
                                      Now
                                    </Button>
                                  )}
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Actual Surgery End</FormLabel>
                                <HStack>
                                  <Input
                                    size="sm"
                                    type="datetime-local"
                                    isDisabled={isLocked}
                                    value={execForm.actual_surgery_end_time}
                                    onChange={(e) =>
                                      setExecForm({ ...execForm, actual_surgery_end_time: e.target.value })
                                    }
                                  />
                                  {!isLocked && (
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        setExecForm({ ...execForm, actual_surgery_end_time: nowDatetimeInput() })
                                      }
                                    >
                                      Now
                                    </Button>
                                  )}
                                </HStack>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Operating Surgeon</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  placeholder="Select Surgeon"
                                  value={execForm.surgeon_id}
                                  onChange={(e) => setExecForm({ ...execForm, surgeon_id: e.target.value })}
                                >
                                  {employees.map((emp) => (
                                    <option key={emp.employee_id} value={emp.employee_id}>
                                      {emp.first_name} {emp.last_name}
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Assistant Surgeon</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  placeholder="None / Select Assistant"
                                  value={execForm.assistant_surgeon_id}
                                  onChange={(e) =>
                                    setExecForm({ ...execForm, assistant_surgeon_id: e.target.value })
                                  }
                                >
                                  {employees.map((emp) => (
                                    <option key={emp.employee_id} value={emp.employee_id}>
                                      {emp.first_name} {emp.last_name}
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                            </SimpleGrid>

                            {/* Supporting OT Staff */}
                            <Box p={3} borderWidth="1px" borderRadius="md">
                              <Text fontWeight="bold" fontSize="xs" mb={2}>
                                Intra-Op Supporting Team (Scrub / Circulating / Technicians)
                              </Text>
                              {!isLocked && (
                                <HStack spacing={2} mb={2} wrap="wrap">
                                  <Select
                                    size="xs"
                                    maxW="250px"
                                    placeholder="Select Hospital Staff"
                                    value={staffDraft.employee_id}
                                    onChange={(e) => setStaffDraft({ ...staffDraft, employee_id: e.target.value })}
                                  >
                                    {employees.map((emp) => (
                                      <option key={emp.employee_id} value={emp.employee_id}>
                                        {emp.first_name} {emp.last_name} ({emp.role})
                                      </option>
                                    ))}
                                  </Select>
                                  <Select
                                    size="xs"
                                    maxW="180px"
                                    value={staffDraft.role_label}
                                    onChange={(e) => setStaffDraft({ ...staffDraft, role_label: e.target.value })}
                                  >
                                    {['Scrub Nurse', 'Circulating Nurse', 'OT Technician', 'Perfusionist', 'Anaesthesia Tech'].map(
                                      (r) => (
                                        <option key={r} value={r}>
                                          {r}
                                        </option>
                                      )
                                    )}
                                  </Select>
                                  <Button size="xs" leftIcon={<AddIcon />} onClick={handleAddStaffMember}>
                                    Add Staff
                                  </Button>
                                </HStack>
                              )}
                              <HStack spacing={2} wrap="wrap">
                                {execForm.supporting_staff.map((st, idx) => (
                                  <Badge key={idx} colorScheme="teal" px={2} py={1}>
                                    {st.name} — {st.role_label}
                                    {!isLocked && (
                                      <Button
                                        size="xs"
                                        variant="link"
                                        ml={2}
                                        color="red.600"
                                        onClick={() =>
                                          setExecForm((prev) => ({
                                            ...prev,
                                            supporting_staff: prev.supporting_staff.filter((_, i) => i !== idx),
                                          }))
                                        }
                                      >
                                        x
                                      </Button>
                                    )}
                                  </Badge>
                                ))}
                              </HStack>
                            </Box>

                            <FormControl isRequired>
                              <FormLabel fontSize="xs">Procedure Performed</FormLabel>
                              <Input
                                size="sm"
                                isDisabled={isLocked}
                                value={execForm.procedure_performed}
                                onChange={(e) => setExecForm({ ...execForm, procedure_performed: e.target.value })}
                              />
                            </FormControl>

                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs">Operative Findings</FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={3}
                                  isDisabled={isLocked}
                                  value={execForm.operative_findings}
                                  onChange={(e) => setExecForm({ ...execForm, operative_findings: e.target.value })}
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Surgical Notes & Closure Details</FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={3}
                                  isDisabled={isLocked}
                                  value={execForm.surgical_notes}
                                  onChange={(e) => setExecForm({ ...execForm, surgical_notes: e.target.value })}
                                />
                              </FormControl>
                            </SimpleGrid>

                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} alignItems="center">
                              <FormControl display="flex" alignItems="center">
                                <FormLabel fontSize="xs" mb={0}>
                                  Intra-Op Complications?
                                </FormLabel>
                                <Switch
                                  size="sm"
                                  colorScheme="red"
                                  isDisabled={isLocked}
                                  isChecked={execForm.had_complications}
                                  onChange={(e) =>
                                    setExecForm({ ...execForm, had_complications: e.target.checked })
                                  }
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Estimated Blood Loss (ml)</FormLabel>
                                <Input
                                  size="sm"
                                  type="number"
                                  isDisabled={isLocked}
                                  value={execForm.blood_loss_ml}
                                  onChange={(e) => setExecForm({ ...execForm, blood_loss_ml: e.target.value })}
                                />
                              </FormControl>
                              <FormControl display="flex" alignItems="center">
                                <FormLabel fontSize="xs" mb={0}>
                                  Histopathology / Specimen Sent?
                                </FormLabel>
                                <Switch
                                  size="sm"
                                  isDisabled={isLocked}
                                  isChecked={execForm.specimen_sent}
                                  onChange={(e) => setExecForm({ ...execForm, specimen_sent: e.target.checked })}
                                />
                              </FormControl>
                            </SimpleGrid>

                            {execForm.had_complications && (
                              <FormControl>
                                <FormLabel fontSize="xs" color="red.600">
                                  Complication Details
                                </FormLabel>
                                <Textarea
                                  size="sm"
                                  isDisabled={isLocked}
                                  value={execForm.complications}
                                  onChange={(e) => setExecForm({ ...execForm, complications: e.target.value })}
                                />
                              </FormControl>
                            )}

                            {execForm.specimen_sent && (
                              <FormControl>
                                <FormLabel fontSize="xs">Specimen Description & Labeling</FormLabel>
                                <Input
                                  size="sm"
                                  isDisabled={isLocked}
                                  value={execForm.specimen_details}
                                  onChange={(e) => setExecForm({ ...execForm, specimen_details: e.target.value })}
                                />
                              </FormControl>
                            )}

                            <Divider />
                            <Heading size="xs" color="green.700">
                              Completion, Post-Operative Destination & Authorized Sign-Off
                            </Heading>

                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs">Surgical Outcome</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  value={execForm.outcome}
                                  onChange={(e) => setExecForm({ ...execForm, outcome: e.target.value })}
                                >
                                  <option value="Successful">Successful</option>
                                  <option value="Complicated">Complicated</option>
                                  <option value="Failed">Failed</option>
                                </Select>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="xs">Patient Status Leaving OT</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  value={execForm.patient_status}
                                  onChange={(e) => setExecForm({ ...execForm, patient_status: e.target.value })}
                                >
                                  <option value="Stable">Stable</option>
                                  <option value="Critical">Critical</option>
                                  <option value="Deceased">Deceased</option>
                                </Select>
                              </FormControl>
                              <FormControl isRequired>
                                <FormLabel fontSize="xs">Destination After Surgery</FormLabel>
                                <Select
                                  size="sm"
                                  isDisabled={isLocked}
                                  value={execForm.post_op_destination}
                                  onChange={(e) => setExecForm({ ...execForm, post_op_destination: e.target.value })}
                                >
                                  {POST_OP_DESTINATIONS.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                            </SimpleGrid>

                            <FormControl>
                              <FormLabel fontSize="xs">Post-Operative Instructions & Orders</FormLabel>
                              <Textarea
                                size="sm"
                                rows={2}
                                isDisabled={isLocked}
                                value={execForm.post_op_instructions}
                                onChange={(e) => setExecForm({ ...execForm, post_op_instructions: e.target.value })}
                              />
                            </FormControl>

                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} p={3} bg="blue.50" borderRadius="md">
                              <Checkbox
                                isDisabled={isLocked}
                                isChecked={execForm.surgeon_signed_off}
                                onChange={(e) => setExecForm({ ...execForm, surgeon_signed_off: e.target.checked })}
                              >
                                <Text fontSize="sm" fontWeight="semibold">
                                  Surgeon Sign-Off Confirmation
                                </Text>
                              </Checkbox>
                              <Checkbox
                                isDisabled={isLocked}
                                isChecked={execForm.anaesthesia_signed_off}
                                onChange={(e) =>
                                  setExecForm({ ...execForm, anaesthesia_signed_off: e.target.checked })
                                }
                              >
                                <Text fontSize="sm" fontWeight="semibold">
                                  Anaesthesia Sign-Off Confirmation
                                </Text>
                              </Checkbox>
                            </SimpleGrid>

                            {!isLocked && (
                              <Flex justify="flex-end" gap={3} wrap="wrap">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  colorScheme="blue"
                                  isLoading={saving}
                                  onClick={handleSaveExecution}
                                >
                                  Save Progress Draft
                                </Button>
                                <Button
                                  size="sm"
                                  colorScheme="green"
                                  leftIcon={<Icon as={FaFileSignature} />}
                                  isLoading={saving}
                                  onClick={handleFinalizeSurgery}
                                >
                                  Finalize & Lock Surgery Record
                                </Button>
                              </Flex>
                            )}
                          </VStack>
                        </TabPanel>

                        {/* TAB 5: EQUIPMENT, CONSUMABLES & IMPLANTS */}
                        <TabPanel>
                          <VStack spacing={5} align="stretch">
                            <Alert status="info" borderRadius="md" fontSize="xs">
                              <AlertIcon />
                              Selecting a consumable or implant adds it to this OT sheet in <b>Selected</b> state WITHOUT deducting store inventory. Click <b>Record Stock Consumption</b> only when physically issued/consumed in OT.
                            </Alert>

                            {!isLocked && (
                              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
                                {/* Asset Equipment Card */}
                                <Box p={3} borderWidth="1px" borderRadius="md">
                                  <Heading size="xs" mb={2} color="teal.700">
                                    Log Existing OT / Biomedical Asset Used
                                  </Heading>
                                  <VStack spacing={2} align="stretch">
                                    <Select
                                      size="sm"
                                      placeholder="Select Hospital Asset (Store / Biomedical)"
                                      value={assetDraft.assetKey}
                                      onChange={(e) => setAssetDraft({ ...assetDraft, assetKey: e.target.value })}
                                    >
                                      {(workspace.hospital_assets || []).map((a) => (
                                        <option key={`${a.source}:${a.asset_id}`} value={`${a.source}:${a.asset_id}`}>
                                          {a.asset_name} [{a.asset_code}] {a.serial_number ? `S/N:${a.serial_number}` : ''} ({a.current_location_display})
                                        </option>
                                      ))}
                                    </Select>
                                    <HStack>
                                      <Input
                                        size="sm"
                                        placeholder="Usage remarks..."
                                        value={assetDraft.remarks}
                                        onChange={(e) => setAssetDraft({ ...assetDraft, remarks: e.target.value })}
                                      />
                                      <Button
                                        size="sm"
                                        colorScheme="teal"
                                        isLoading={saving}
                                        onClick={handleAddAssetEquipment}
                                      >
                                        Log Asset
                                      </Button>
                                    </HStack>
                                  </VStack>
                                </Box>

                                {/* Consumables / Implants Card */}
                                <Box p={3} borderWidth="1px" borderRadius="md">
                                  <Heading size="xs" mb={2} color="blue.700">
                                    Select Inventory Consumable / Implant Batch
                                  </Heading>
                                  <VStack spacing={2} align="stretch">
                                    <Select
                                      size="sm"
                                      placeholder="Select Store Batch (Batch / Expiry / Available Qty)"
                                      value={stockDraft.stock_id}
                                      onChange={(e) => setStockDraft({ ...stockDraft, stock_id: e.target.value })}
                                    >
                                      {(workspace.available_inventory_batches || []).map((b) => (
                                        <option key={b.stock_id} value={b.stock_id}>
                                          {b.item_name} ({b.store_name}) | Batch: {b.batch_no} | Exp: {b.expiry_date || 'N/A'} | Avail: {b.quantity}
                                        </option>
                                      ))}
                                    </Select>
                                    <HStack>
                                      <Input
                                        size="sm"
                                        type="number"
                                        min={1}
                                        w="90px"
                                        placeholder="Qty"
                                        value={stockDraft.quantity}
                                        onChange={(e) => setStockDraft({ ...stockDraft, quantity: e.target.value })}
                                      />
                                      <Checkbox
                                        size="sm"
                                        isChecked={stockDraft.is_implant}
                                        onChange={(e) =>
                                          setStockDraft({
                                            ...stockDraft,
                                            is_implant: e.target.checked,
                                            record_type: e.target.checked ? 'IMPLANT' : 'CONSUMABLE',
                                          })
                                        }
                                      >
                                        Implant
                                      </Checkbox>
                                      <Input
                                        size="sm"
                                        placeholder="Serial / Lot No"
                                        value={stockDraft.serial_number}
                                        onChange={(e) => setStockDraft({ ...stockDraft, serial_number: e.target.value })}
                                      />
                                    </HStack>
                                    {stockDraft.is_implant && (
                                      <Input
                                        size="sm"
                                        placeholder="Implant details (Model, Size, Manufacturer, Anatomical Site)"
                                        value={stockDraft.implant_details}
                                        onChange={(e) =>
                                          setStockDraft({ ...stockDraft, implant_details: e.target.value })
                                        }
                                      />
                                    )}
                                    <Button
                                      size="sm"
                                      colorScheme="blue"
                                      isLoading={saving}
                                      onClick={handleAddConsumableDraft}
                                    >
                                      Add Selection (No Stock Reduction Yet)
                                    </Button>
                                  </VStack>
                                </Box>
                              </SimpleGrid>
                            )}

                            {/* Recorded Equipment & Consumables Table */}
                            <Table size="sm" variant="simple">
                              <Thead bg="#fafbfc">
                                <Tr>
                                  <Th {...TH_STYLE}>Type</Th>
                                  <Th {...TH_STYLE}>Item / Asset</Th>
                                  <Th {...TH_STYLE}>Batch &amp; Expiry</Th>
                                  <Th {...TH_STYLE}>Serial / Implant Details</Th>
                                  <Th {...TH_STYLE} isNumeric>Qty</Th>
                                  <Th {...TH_STYLE}>Status / Traceability</Th>
                                  <Th {...TH_STYLE}>Actions</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {(workspace.equipment_consumables || []).length === 0 ? (
                                  <Tr>
                                    <Td colSpan={7} textAlign="center" color="gray.500" py={5}>
                                      No equipment, consumables, or implants recorded for this surgery yet.
                                    </Td>
                                  </Tr>
                                ) : (
                                  workspace.equipment_consumables.map((u) => (
                                    <Tr key={u.usage_id}>
                                      <Td>
                                        <Badge colorScheme={u.is_implant ? 'purple' : u.record_type === 'EQUIPMENT' ? 'teal' : 'blue'}>
                                          {u.record_type}
                                        </Badge>
                                      </Td>
                                      <Td fontSize="xs">
                                        <Text fontWeight="semibold">{u.item_name}</Text>
                                        <Text color="gray.500">
                                          {u.store_name || u.item_code || u.source_type}
                                        </Text>
                                      </Td>
                                      <Td fontSize="xs">
                                        {u.batch_no ? `Batch: ${u.batch_no}` : '—'}
                                        {u.expiry_date && <Text color="gray.500">Exp: {u.expiry_date}</Text>}
                                      </Td>
                                      <Td fontSize="xs">
                                        {u.serial_number && <Text>S/N: {u.serial_number}</Text>}
                                        {u.implant_details && <Text color="purple.700">{u.implant_details}</Text>}
                                        {!u.serial_number && !u.implant_details && '—'}
                                      </Td>
                                      <Td isNumeric fontSize="xs">
                                        {u.quantity}
                                      </Td>
                                      <Td fontSize="xs">
                                        <Badge
                                          colorScheme={
                                            u.consumption_status === 'Consumed'
                                              ? 'green'
                                              : u.consumption_status === 'Returned'
                                              ? 'gray'
                                              : u.consumption_status === 'Used (Asset)'
                                              ? 'teal'
                                              : 'orange'
                                          }
                                        >
                                          {u.consumption_status}
                                        </Badge>
                                        {u.movement_id && (
                                          <Text color="gray.500">Ledger Mov #{u.movement_id}</Text>
                                        )}
                                      </Td>
                                      <Td>
                                        {!isLocked && u.consumption_status === 'Selected' && u.source_type === 'INVENTORY_STOCK' && (
                                          <HStack spacing={1}>
                                            <Button
                                              size="xs"
                                              colorScheme="green"
                                              leftIcon={<CheckCircleIcon />}
                                              isLoading={saving}
                                              onClick={() => handleConsumeStock(u.usage_id)}
                                            >
                                              Record Stock Consumption
                                            </Button>
                                            <Button
                                              size="xs"
                                              colorScheme="red"
                                              variant="ghost"
                                              onClick={() => handleRemoveDraft(u.usage_id)}
                                            >
                                              <DeleteIcon />
                                            </Button>
                                          </HStack>
                                        )}
                                        {!isLocked && u.consumption_status === 'Consumed' && u.source_type === 'INVENTORY_STOCK' && (
                                          <Button
                                            size="xs"
                                            colorScheme="orange"
                                            variant="outline"
                                            onClick={() => {
                                              setReturnTarget(u);
                                              returnModal.onOpen();
                                            }}
                                          >
                                            Return Unused
                                          </Button>
                                        )}
                                        {!isLocked && u.consumption_status === 'Used (Asset)' && (
                                          <Button
                                            size="xs"
                                            colorScheme="red"
                                            variant="ghost"
                                            onClick={() => handleRemoveDraft(u.usage_id)}
                                          >
                                            <DeleteIcon />
                                          </Button>
                                        )}
                                      </Td>
                                    </Tr>
                                  ))
                                )}
                              </Tbody>
                            </Table>
                          </VStack>
                        </TabPanel>

                        {/* TAB 6: AUDIT TRAIL */}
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

      {/* Return Unused Stock Modal */}
      <Modal isOpen={returnModal.isOpen} onClose={returnModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader fontSize="md">Return Unused Stock to Inventory</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text fontSize="sm" mb={3}>
              Returning <b>{returnTarget?.quantity}</b> of <b>{returnTarget?.item_name}</b> (Batch:{' '}
              {returnTarget?.batch_no}) back to store inventory.
            </Text>
            <FormControl>
              <FormLabel fontSize="xs">Return Reason</FormLabel>
              <Input
                size="sm"
                placeholder="e.g., Pack unopened / unused after change in surgical plan"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
              />
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <Button size="sm" mr={2} onClick={returnModal.onClose}>
              Cancel
            </Button>
            <Button size="sm" colorScheme="orange" isLoading={saving} onClick={handleReturnStockSubmit}>
              Confirm Return to Stock
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default OtIntraopManagement;
