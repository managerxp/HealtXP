import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Switch,
  Checkbox,
  Wrap,
  WrapItem,
  Flex,
  Spinner,
  useToast,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Divider,
  Icon,
  ButtonGroup,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
} from '@chakra-ui/react';
import {
  AddIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RepeatIcon,
  TimeIcon,
} from '@chakra-ui/icons';
import {
  FaCalendarAlt,
  FaHospitalAlt,
  FaUserMd,
  FaHistory,
  FaExclamationTriangle,
  FaCheckCircle,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import { otBookingAPI } from '../../utils/api';
import {
  SurgeryPageHeader,
  BTN_PRIMARY,
  BTN_OUTLINE,
  CARD_BOX,
} from './surgeryUiTheme';

const STATUS_COLORS = {
  Scheduled: 'blue',
  Confirmed: 'green',
  Rescheduled: 'purple',
  Postponed: 'yellow',
  Cancelled: 'red',
  'Emergency Booking': 'red',
  'In Progress': 'orange',
  Completed: 'teal',
};

const pad2 = (n) => String(n).padStart(2, '0');
const toDateInput = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const formatTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

const getWeekDays = (anchorDate) => {
  const d = new Date(anchorDate);
  const day = d.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMon);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    return dt;
  });
};

const getMonthGrid = (anchorDate) => {
  const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
  const startDow = d.getDay() === 0 ? 6 : d.getDay() - 1; // Mon=0
  const gridStart = new Date(d);
  gridStart.setDate(d.getDate() - startDow);
  return Array.from({ length: 42 }, (_, i) => {
    const cell = new Date(gridStart);
    cell.setDate(gridStart.getDate() + i);
    return cell;
  });
};

const OtSchedulingCalendar = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const userRole = String(user?.role || '').toLowerCase();
  const canManageBookings =
    Boolean(user?.is_admin) ||
    ['admin', 'doctor', 'nurse', 'receptionist', 'ot coordinator'].some((r) => userRole.includes(r));

  const toast = useToast();

  const [viewMode, setViewMode] = useState('daily'); // daily | weekly | monthly | ot | surgeon
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);

  const [lookups, setLookups] = useState({
    patients: [],
    admissions: [],
    opd_visits: [],
    casesheets: [],
    surgeries: [],
    ot_rooms: [],
    employees: [],
    pending_orders: [],
    booking_statuses: [],
  });

  const [filters, setFilters] = useState({
    room_id: '',
    surgeon_id: '',
    status: '',
    search: '',
  });

  // Modals
  const { isOpen: isBookOpen, onOpen: onBookOpen, onClose: onBookClose } = useDisclosure();
  const { isOpen: isDetailOpen, onOpen: onDetailOpen, onClose: onDetailClose } = useDisclosure();
  const { isOpen: isReschedOpen, onOpen: onReschedOpen, onClose: onReschedClose } = useDisclosure();

  const [submitting, setSubmitting] = useState(false);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [availReport, setAvailReport] = useState(null);

  const [bookingForm, setBookingForm] = useState({
    existing_order_id: '',
    patient_id: '',
    encounter_key: '', // "IPD:12" | "OPD:VIS-1" | "CS:5"
    surgery_id: '',
    primary_surgeon_id: '',
    anesthetist_id: '',
    supporting_staff_ids: [],
    room_id: '',
    booking_date: toDateInput(new Date()),
    start_time: '09:00',
    expected_duration_minutes: 60,
    is_emergency: false,
    priority: 'Routine',
    booking_notes: '',
  });

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusReason, setStatusReason] = useState('');

  const [reschedForm, setReschedForm] = useState({
    room_id: '',
    booking_date: '',
    start_time: '',
    expected_duration_minutes: 60,
    primary_surgeon_id: '',
    anesthetist_id: '',
    supporting_staff_ids: [],
    reason: '',
    is_emergency: false,
  });
  const [reschedAvail, setReschedAvail] = useState(null);

  const dateRange = useMemo(() => {
    if (viewMode === 'monthly') {
      const grid = getMonthGrid(anchorDate);
      return {
        start: `${toDateInput(grid[0])} 00:00:00`,
        end: `${toDateInput(grid[grid.length - 1])} 23:59:59`,
      };
    }
    if (viewMode === 'weekly') {
      const days = getWeekDays(anchorDate);
      return {
        start: `${toDateInput(days[0])} 00:00:00`,
        end: `${toDateInput(days[6])} 23:59:59`,
      };
    }
    const dayStr = toDateInput(anchorDate);
    return { start: `${dayStr} 00:00:00`, end: `${dayStr} 23:59:59` };
  }, [viewMode, anchorDate]);

  const fetchLookups = useCallback(async () => {
    if (!hospitalId) return;
    try {
      const res = await otBookingAPI.getLookups(hospitalId);
      if (res.data?.success) setLookups(res.data.data);
    } catch (error) {
      console.error('Error loading booking lookups:', error);
    }
  }, [hospitalId]);

  const fetchBookings = useCallback(async () => {
    if (!hospitalId) return;
    setLoading(true);
    try {
      const params = {
        hospital_id: hospitalId,
        start_date: dateRange.start,
        end_date: dateRange.end,
      };
      if (filters.room_id) params.room_id = filters.room_id;
      if (filters.surgeon_id) params.surgeon_id = filters.surgeon_id;
      if (filters.status) params.status = filters.status;
      if (filters.search.trim()) params.search = filters.search.trim();

      const res = await otBookingAPI.getBookings(params);
      if (res.data?.success) {
        setBookings(res.data.data || []);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to load OT schedule',
        status: 'error',
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, dateRange, filters, toast]);

  useEffect(() => {
    fetchLookups();
  }, [fetchLookups]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const stepCalendar = (direction) => {
    const next = new Date(anchorDate);
    if (viewMode === 'monthly') next.setMonth(next.getMonth() + direction);
    else if (viewMode === 'weekly') next.setDate(next.getDate() + direction * 7);
    else next.setDate(next.getDate() + direction);
    setAnchorDate(next);
  };

  // Dynamic encounter options for selected patient (strictly real IPD Admissions / OPD Visits / Casesheets)
  const patientEncounters = useMemo(() => {
    if (!bookingForm.patient_id) return [];
    const pid = parseInt(bookingForm.patient_id, 10);
    const items = [];
    lookups.admissions
      .filter((a) => Number(a.patient_id) === pid)
      .forEach((a) => {
        items.push({
          key: `IPD:${a.admission_id}`,
          label: `IPD Admission #${a.admission_number || a.admission_id} (${a.status}${a.bed_number ? ` · Bed ${a.bed_number}` : ''})`,
        });
      });
    lookups.opd_visits
      .filter((v) => Number(v.patient_id) === pid)
      .forEach((v) => {
        items.push({
          key: `OPD:${v.visit_id}`,
          label: `OPD Visit ${v.visit_id} (${v.visit_type || 'OPD'} · ${v.visit_date ? new Date(v.visit_date).toLocaleDateString() : ''})`,
        });
      });
    lookups.casesheets
      .filter((c) => Number(c.patient_id) === pid)
      .forEach((c) => {
        items.push({
          key: `CS:${c.casesheet_id}`,
          label: `Casesheet #${c.casesheet_id} (${c.status || 'Open'})`,
        });
      });
    return items;
  }, [bookingForm.patient_id, lookups]);

  const buildStartEndIso = (dateStr, timeStr, durationMins) => {
    if (!dateStr || !timeStr) return { startIso: null, endIso: null };
    const start = new Date(`${dateStr}T${timeStr}:00`);
    if (Number.isNaN(start.getTime())) return { startIso: null, endIso: null };
    const end = new Date(start.getTime() + (parseInt(durationMins, 10) || 60) * 60000);
    return { startIso: start.toISOString(), endIso: end.toISOString(), startLocal: start, endLocal: end };
  };

  const handleOpenNewBooking = (presetRoomId = '', presetDate = null) => {
    setAvailReport(null);
    setBookingForm({
      existing_order_id: '',
      patient_id: '',
      encounter_key: '',
      surgery_id: '',
      primary_surgeon_id: '',
      anesthetist_id: '',
      supporting_staff_ids: [],
      room_id: presetRoomId ? String(presetRoomId) : '',
      booking_date: presetDate ? toDateInput(presetDate) : toDateInput(anchorDate),
      start_time: '09:00',
      expected_duration_minutes: 60,
      is_emergency: false,
      priority: 'Routine',
      booking_notes: '',
    });
    onBookOpen();
  };

  const handleCheckCreateAvailability = async () => {
    const { startIso, endIso } = buildStartEndIso(
      bookingForm.booking_date,
      bookingForm.start_time,
      bookingForm.expected_duration_minutes
    );
    if (!bookingForm.room_id || !startIso) {
      toast({
        title: 'Incomplete Time / OT Room',
        description: 'Select an OT Room, Surgery Date, and Start Time to check availability.',
        status: 'warning',
        duration: 2500,
      });
      return;
    }
    setCheckingAvail(true);
    try {
      const res = await otBookingAPI.checkAvailability({
        hospital_id: hospitalId,
        room_id: bookingForm.room_id,
        scheduled_start_time: startIso,
        scheduled_end_time: endIso,
        expected_duration_minutes: bookingForm.expected_duration_minutes,
        primary_surgeon_id: bookingForm.primary_surgeon_id || null,
        anesthetist_id: bookingForm.anesthetist_id || null,
        supporting_staff_ids: bookingForm.supporting_staff_ids,
        surgery_id: bookingForm.surgery_id || null,
        is_emergency: bookingForm.is_emergency,
      });
      if (res.data?.success) setAvailReport(res.data.data);
    } catch (error) {
      toast({
        title: 'Availability Check Error',
        description: error.response?.data?.message || 'Failed to check OT availability',
        status: 'error',
        duration: 3000,
      });
    } finally {
      setCheckingAvail(false);
    }
  };

  const handleCreateBookingSubmit = async (e) => {
    e.preventDefault();
    const { startIso, endIso } = buildStartEndIso(
      bookingForm.booking_date,
      bookingForm.start_time,
      bookingForm.expected_duration_minutes
    );
    if (!bookingForm.patient_id || !bookingForm.surgery_id || !bookingForm.primary_surgeon_id || !bookingForm.room_id || !startIso) {
      toast({
        title: 'Missing Required Selections',
        description: 'Patient, Surgery Master, Surgeon, OT Room, Date, and Start Time are required.',
        status: 'warning',
        duration: 3000,
      });
      return;
    }

    let admission_id = null;
    let visit_id = null;
    let casesheet_id = null;
    let encounter_type = null;
    if (bookingForm.encounter_key) {
      const [kind, val] = bookingForm.encounter_key.split(':');
      encounter_type = kind;
      if (kind === 'IPD') admission_id = parseInt(val, 10);
      else if (kind === 'OPD') visit_id = val;
      else if (kind === 'CS') casesheet_id = parseInt(val, 10);
    } else if (!bookingForm.existing_order_id) {
      toast({
        title: 'Encounter / Admission Required',
        description: 'Select an existing OPD Visit, IPD Admission, or Casesheet for the patient.',
        status: 'warning',
        duration: 3000,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await otBookingAPI.createBooking({
        hospital_id: hospitalId,
        existing_order_id: bookingForm.existing_order_id ? parseInt(bookingForm.existing_order_id, 10) : null,
        patient_id: parseInt(bookingForm.patient_id, 10),
        admission_id,
        visit_id,
        casesheet_id,
        encounter_type,
        surgery_id: parseInt(bookingForm.surgery_id, 10),
        primary_surgeon_id: parseInt(bookingForm.primary_surgeon_id, 10),
        anesthetist_id: bookingForm.anesthetist_id ? parseInt(bookingForm.anesthetist_id, 10) : null,
        supporting_staff_ids: bookingForm.supporting_staff_ids,
        room_id: parseInt(bookingForm.room_id, 10),
        scheduled_start_time: startIso,
        scheduled_end_time: endIso,
        expected_duration_minutes: bookingForm.expected_duration_minutes,
        is_emergency: bookingForm.is_emergency,
        priority: bookingForm.priority,
        booking_notes: bookingForm.booking_notes.trim() || null,
      });

      if (res.data?.success) {
        toast({
          title: 'Surgery Booked',
          description: 'OT slot confirmed and booking history recorded.',
          status: 'success',
          duration: 3000,
        });
        onBookClose();
        await Promise.all([fetchBookings(), fetchLookups()]);
      }
    } catch (error) {
      const errData = error.response?.data;
      if (errData?.conflicts) {
        setAvailReport({
          has_blocking_conflicts: true,
          conflicts: errData.conflicts,
          warnings: errData.warnings || [],
        });
      }
      toast({
        title: 'Booking Blocked',
        description: errData?.message || 'Failed to schedule surgery',
        status: 'error',
        duration: 4500,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openBookingDetail = async (booking) => {
    setStatusReason('');
    setSelectedDetail(null);
    onDetailOpen();
    setDetailLoading(true);
    try {
      const res = await otBookingAPI.getBookingById(booking.schedule_id, hospitalId);
      if (res.data?.success) setSelectedDetail(res.data.data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Could not load booking details',
        status: 'error',
        duration: 3000,
      });
      onDetailClose();
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusTransition = async (nextStatus) => {
    if (!selectedDetail) return;
    if (['Cancelled', 'Postponed'].includes(nextStatus) && !statusReason.trim()) {
      toast({
        title: 'Reason Required',
        description: `Enter a reason before changing status to ${nextStatus}.`,
        status: 'warning',
        duration: 3000,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await otBookingAPI.transitionStatus(selectedDetail.schedule_id, {
        hospital_id: hospitalId,
        schedule_status: nextStatus,
        reason: statusReason.trim() || null,
      });
      if (res.data?.success) {
        toast({ title: 'Status Updated', description: res.data.message, status: 'success', duration: 2500 });
        setStatusReason('');
        await Promise.all([fetchBookings(), openBookingDetail(selectedDetail)]);
      }
    } catch (error) {
      toast({
        title: 'Transition Blocked',
        description: error.response?.data?.message || 'Status transition failed',
        status: 'error',
        duration: 4000,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openRescheduleModal = () => {
    if (!selectedDetail) return;
    const start = new Date(selectedDetail.scheduled_start_time);
    const supportIds = (selectedDetail.team_members || [])
      .filter((m) => m.team_role === 'Supporting Staff')
      .map((m) => m.employee_id);
    setReschedAvail(null);
    setReschedForm({
      room_id: String(selectedDetail.room_id || ''),
      booking_date: toDateInput(start),
      start_time: `${pad2(start.getHours())}:${pad2(start.getMinutes())}`,
      expected_duration_minutes: selectedDetail.expected_duration_minutes || 60,
      primary_surgeon_id: String(selectedDetail.primary_surgeon_id || ''),
      anesthetist_id: String(selectedDetail.anesthetist_id || ''),
      supporting_staff_ids: supportIds,
      reason: '',
      is_emergency: Boolean(selectedDetail.is_emergency),
    });
    onReschedOpen();
  };

  const handleCheckRescheduleAvail = async () => {
    const { startIso, endIso } = buildStartEndIso(
      reschedForm.booking_date,
      reschedForm.start_time,
      reschedForm.expected_duration_minutes
    );
    if (!reschedForm.room_id || !startIso) return;
    setCheckingAvail(true);
    try {
      const res = await otBookingAPI.checkAvailability({
        hospital_id: hospitalId,
        room_id: reschedForm.room_id,
        scheduled_start_time: startIso,
        scheduled_end_time: endIso,
        expected_duration_minutes: reschedForm.expected_duration_minutes,
        primary_surgeon_id: reschedForm.primary_surgeon_id || null,
        anesthetist_id: reschedForm.anesthetist_id || null,
        supporting_staff_ids: reschedForm.supporting_staff_ids,
        surgery_id: selectedDetail?.surgery_id || null,
        exclude_schedule_id: selectedDetail?.schedule_id,
        is_emergency: reschedForm.is_emergency,
      });
      if (res.data?.success) setReschedAvail(res.data.data);
    } finally {
      setCheckingAvail(false);
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!reschedForm.reason.trim()) {
      toast({ title: 'Reason Required', description: 'Please enter a reason for rescheduling.', status: 'warning', duration: 2500 });
      return;
    }
    const { startIso, endIso } = buildStartEndIso(
      reschedForm.booking_date,
      reschedForm.start_time,
      reschedForm.expected_duration_minutes
    );
    setSubmitting(true);
    try {
      const res = await otBookingAPI.rescheduleBooking(selectedDetail.schedule_id, {
        hospital_id: hospitalId,
        room_id: parseInt(reschedForm.room_id, 10),
        scheduled_start_time: startIso,
        scheduled_end_time: endIso,
        expected_duration_minutes: reschedForm.expected_duration_minutes,
        primary_surgeon_id: reschedForm.primary_surgeon_id ? parseInt(reschedForm.primary_surgeon_id, 10) : null,
        anesthetist_id: reschedForm.anesthetist_id ? parseInt(reschedForm.anesthetist_id, 10) : null,
        supporting_staff_ids: reschedForm.supporting_staff_ids,
        reason: reschedForm.reason.trim(),
        is_emergency: reschedForm.is_emergency,
      });
      if (res.data?.success) {
        toast({ title: 'Rescheduled', description: 'OT booking rescheduled cleanly.', status: 'success', duration: 3000 });
        onReschedClose();
        await Promise.all([fetchBookings(), openBookingDetail(selectedDetail)]);
      }
    } catch (error) {
      const errData = error.response?.data;
      if (errData?.conflicts) setReschedAvail({ has_blocking_conflicts: true, conflicts: errData.conflicts, warnings: errData.warnings || [] });
      toast({ title: 'Reschedule Blocked', description: errData?.message || 'Conflict detected', status: 'error', duration: 4000 });
    } finally {
      setSubmitting(false);
    }
  };

  const doctors = useMemo(
    () =>
      lookups.employees.filter((e) =>
        ['doctor', 'surgeon', 'anesthet', 'anaesthet'].some((kw) =>
          `${e.role} ${e.designation}`.toLowerCase().includes(kw)
        )
      ),
    [lookups.employees]
  );

  const surgeonOptions = doctors.length > 0 ? doctors : lookups.employees;

  const toggleStaffId = (arr, id) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  const renderBookingCard = (bk) => (
    <Box
      key={bk.schedule_id}
      p={2.5}
      bg="white"
      border="1px solid"
      borderColor={bk.is_emergency ? 'red.300' : 'gray.200'}
      borderLeft="4px solid"
      borderLeftColor={`${STATUS_COLORS[bk.schedule_status] || 'blue'}.500`}
      borderRadius="md"
      boxShadow="xs"
      _hover={{ boxShadow: 'md', borderColor: 'teal.400', cursor: 'pointer' }}
      onClick={() => openBookingDetail(bk)}
    >
      <Flex justify="space-between" align="start" gap={2} mb={1}>
        <HStack spacing={1.5}>
          <Icon as={TimeIcon} color="teal.600" boxSize={3} />
          <Text fontSize="xs" fontWeight="bold" color="gray.800">
            {formatTime(bk.scheduled_start_time)} – {formatTime(bk.scheduled_end_time)}
          </Text>
        </HStack>
        <Badge colorScheme={STATUS_COLORS[bk.schedule_status] || 'gray'} fontSize="2xs">
          {bk.schedule_status}
        </Badge>
      </Flex>
      <Text fontSize="xs" fontWeight="bold" color="teal.800" noOfLines={1}>
        {bk.surgery_name} {bk.surgery_code ? `(${bk.surgery_code})` : ''}
      </Text>
      <Text fontSize="xs" color="gray.700" noOfLines={1}>
        Patient: {bk.patient_name} {bk.umr_no ? `(${bk.umr_no})` : ''}
      </Text>
      <Text fontSize="2xs" color="gray.500" noOfLines={1}>
        {bk.room_name} ({bk.room_code}) · Dr. {bk.primary_surgeon_name || 'Unassigned'}
      </Text>
    </Box>
  );

  const renderAvailabilityAlert = (report) => {
    if (!report) return null;
    if (report.has_blocking_conflicts) {
      return (
        <Alert status="error" borderRadius="md" alignItems="start">
          <AlertIcon />
          <Box fontSize="xs">
            <AlertTitle fontSize="xs">Scheduling Conflicts Detected</AlertTitle>
            {report.conflicts.map((c, i) => (
              <AlertDescription key={i} display="block">• {c.message}</AlertDescription>
            ))}
            {report.warnings?.map((w, i) => (
              <AlertDescription key={`w-${i}`} display="block" color="orange.700">Note: {w.message}</AlertDescription>
            ))}
          </Box>
        </Alert>
      );
    }
    return (
      <Alert status="success" borderRadius="md" alignItems="start">
        <AlertIcon />
        <Box fontSize="xs">
          <AlertTitle fontSize="xs">OT Slot Available &amp; Conflict-Free</AlertTitle>
          <AlertDescription display="block">
            OT Room, configured timings, surgical team, and mandatory equipment are clear.
          </AlertDescription>
          {report.warnings?.map((w, i) => (
            <AlertDescription key={i} display="block" color="orange.700">• Advisory: {w.message}</AlertDescription>
          ))}
        </Box>
      </Alert>
    );
  };

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        <SurgeryPageHeader
          title="OT Scheduling & Surgery Calendar"
          count={bookings.length}
          subtitle="Book, reschedule, and track surgical operations across active Operation Theaters with full conflict prevention"
          rightContent={
            <HStack spacing="8px">
              <Button {...BTN_OUTLINE} leftIcon={<RepeatIcon fontSize="10px" />} onClick={fetchBookings} isLoading={loading}>
                Refresh
              </Button>
              {canManageBookings && (
                <Button {...BTN_PRIMARY} leftIcon={<AddIcon fontSize="10px" />} onClick={() => handleOpenNewBooking()}>
                  New Surgery Booking
                </Button>
              )}
            </HStack>
          }
        />

        {/* View Mode & Filters Toolbar */}
        <Box {...CARD_BOX} p="14px">
              <VStack spacing={3} align="stretch">
                <Flex justify="space-between" align="center" flexWrap="wrap" gap={3}>
                  <ButtonGroup size="sm" isAttached variant="outline">
                    {[
                      { id: 'daily', label: 'Daily' },
                      { id: 'weekly', label: 'Weekly' },
                      { id: 'monthly', label: 'Monthly' },
                      { id: 'ot', label: 'OT-Wise' },
                      { id: 'surgeon', label: 'Surgeon-Wise' },
                    ].map((v) => (
                      <Button
                        key={v.id}
                        colorScheme={viewMode === v.id ? 'teal' : 'gray'}
                        variant={viewMode === v.id ? 'solid' : 'outline'}
                        onClick={() => setViewMode(v.id)}
                      >
                        {v.label}
                      </Button>
                    ))}
                  </ButtonGroup>

                  <HStack spacing={2}>
                    <Button size="sm" variant="outline" onClick={() => stepCalendar(-1)} leftIcon={<ChevronLeftIcon />}>
                      Prev
                    </Button>
                    <Input
                      type="date"
                      size="sm"
                      w="155px"
                      bg="white"
                      value={toDateInput(anchorDate)}
                      onChange={(e) => {
                        if (e.target.value) setAnchorDate(new Date(`${e.target.value}T00:00:00`));
                      }}
                    />
                    <Button size="sm" variant="ghost" onClick={() => setAnchorDate(new Date())}>
                      Today
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => stepCalendar(1)} rightIcon={<ChevronRightIcon />}>
                      Next
                    </Button>
                  </HStack>
                </Flex>

                <Flex gap={3} flexWrap="wrap">
                  <Input
                    flex="2"
                    minW="180px"
                    size="sm"
                    bg="white"
                    placeholder="Search patient, UMR, surgery, OT room, or surgeon..."
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  />
                  <Select
                    flex="1"
                    minW="150px"
                    size="sm"
                    bg="white"
                    placeholder="All OT Rooms"
                    value={filters.room_id}
                    onChange={(e) => setFilters({ ...filters, room_id: e.target.value })}
                  >
                    {lookups.ot_rooms.map((r) => (
                      <option key={r.room_id} value={r.room_id}>{r.room_name} ({r.room_code})</option>
                    ))}
                  </Select>
                  <Select
                    flex="1"
                    minW="160px"
                    size="sm"
                    bg="white"
                    placeholder="All Surgeons"
                    value={filters.surgeon_id}
                    onChange={(e) => setFilters({ ...filters, surgeon_id: e.target.value })}
                  >
                    {surgeonOptions.map((s) => (
                      <option key={s.employee_id} value={s.employee_id}>
                        Dr. {s.first_name} {s.last_name}
                      </option>
                    ))}
                  </Select>
                  <Select
                    flex="1"
                    minW="140px"
                    size="sm"
                    bg="white"
                    placeholder="All Statuses"
                    value={filters.status}
                    onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                  >
                    {(lookups.booking_statuses || Object.keys(STATUS_COLORS)).map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </Select>
                </Flex>
              </VStack>
          </Box>

          {/* Calendar Views */}
          {loading ? (
            <Flex justify="center" py={16}><Spinner size="lg" color="#1a73e8" /></Flex>
          ) : viewMode === 'daily' ? (
            <Card boxShadow="none" border="1px solid #e8ecf1" borderRadius="8px" bg="white">
              <CardHeader bg="#fafbfc" borderBottom="1px solid #e8ecf1" py={3}>
                <Flex justify="space-between" align="center">
                  <Text fontWeight="600" fontSize="13px" color="#2c3e50">
                    Daily Schedule — {anchorDate.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  </Text>
                  <Badge bg="#e8f0fe" color="#1a73e8" borderRadius="12px" px={2.5} py={0.5} fontSize="11px">{bookings.length} Booking(s)</Badge>
                </Flex>
              </CardHeader>
              <CardBody>
                {bookings.length === 0 ? (
                  <Box py={10} textAlign="center" color="#7f8c9b" fontSize="13px">
                    No surgical operations scheduled for this date.
                  </Box>
                ) : (
                  <VStack spacing={3} align="stretch">
                    {bookings.map(renderBookingCard)}
                  </VStack>
                )}
              </CardBody>
            </Card>
          ) : viewMode === 'weekly' ? (
            <Grid templateColumns={{ base: '1fr', lg: 'repeat(7, 1fr)' }} gap={3}>
              {getWeekDays(anchorDate).map((day) => {
                const dayStr = toDateInput(day);
                const dayBookings = bookings.filter((b) => toDateInput(new Date(b.scheduled_start_time)) === dayStr);
                const isToday = dayStr === toDateInput(new Date());
                return (
                  <Card key={dayStr} boxShadow="none" border="1px solid" borderColor={isToday ? '#1a73e8' : '#e8ecf1'} borderRadius="8px" minH="240px">
                    <CardHeader py={2} px={3} bg={isToday ? '#e8f0fe' : '#fafbfc'} borderBottom="1px solid #e8ecf1">
                      <Flex justify="space-between" align="center">
                        <Text
                          fontSize="xs"
                          fontWeight="600"
                          color={isToday ? '#1a73e8' : '#2c3e50'}
                          cursor="pointer"
                          onClick={() => { setAnchorDate(day); setViewMode('daily'); }}
                        >
                          {day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                        </Text>
                        <Badge fontSize="2xs" bg="#e8f0fe" color="#1a73e8" borderRadius="10px">{dayBookings.length}</Badge>
                      </Flex>
                    </CardHeader>
                    <CardBody p={2}>
                      <VStack spacing={2} align="stretch">
                        {dayBookings.length === 0 ? (
                          <Text fontSize="2xs" color="#b0b8c4" textAlign="center" py={4}>No cases</Text>
                        ) : (
                          dayBookings.map(renderBookingCard)
                        )}
                      </VStack>
                    </CardBody>
                  </Card>
                );
              })}
            </Grid>
          ) : viewMode === 'monthly' ? (
            <Card boxShadow="none" border="1px solid #e8ecf1" borderRadius="8px" bg="white">
              <CardHeader bg="white" borderBottom="1px solid" borderColor="gray.100" py={3}>
                <Text fontWeight="bold" fontSize="sm">
                  {anchorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                </Text>
              </CardHeader>
              <CardBody p={2}>
                <Grid templateColumns="repeat(7, 1fr)" gap={1} mb={1}>
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <Box key={d} textAlign="center" fontSize="xs" fontWeight="bold" color="gray.500" py={1}>{d}</Box>
                  ))}
                </Grid>
                <Grid templateColumns="repeat(7, 1fr)" gap={1.5}>
                  {getMonthGrid(anchorDate).map((cellDate) => {
                    const cellStr = toDateInput(cellDate);
                    const inMonth = cellDate.getMonth() === anchorDate.getMonth();
                    const cellBookings = bookings.filter(
                      (b) => toDateInput(new Date(b.scheduled_start_time)) === cellStr
                    );
                    return (
                      <Box
                        key={cellStr}
                        minH="95px"
                        p={1.5}
                        bg={inMonth ? 'white' : 'gray.50'}
                        border="1px solid"
                        borderColor={cellStr === toDateInput(new Date()) ? 'teal.400' : 'gray.200'}
                        borderRadius="md"
                        cursor="pointer"
                        _hover={{ bg: 'teal.50' }}
                        onClick={() => { setAnchorDate(cellDate); setViewMode('daily'); }}
                      >
                        <Flex justify="space-between" align="center" mb={1}>
                          <Text fontSize="xs" fontWeight="bold" color={inMonth ? 'gray.800' : 'gray.400'}>
                            {cellDate.getDate()}
                          </Text>
                          {cellBookings.length > 0 && (
                            <Badge colorScheme="teal" fontSize="2xs">{cellBookings.length}</Badge>
                          )}
                        </Flex>
                        <VStack spacing={1} align="stretch">
                          {cellBookings.slice(0, 2).map((b) => (
                            <Badge
                              key={b.schedule_id}
                              colorScheme={STATUS_COLORS[b.schedule_status] || 'blue'}
                              fontSize="2xs"
                              noOfLines={1}
                              textTransform="none"
                              onClick={(e) => { e.stopPropagation(); openBookingDetail(b); }}
                            >
                              {formatTime(b.scheduled_start_time)} {b.surgery_name}
                            </Badge>
                          ))}
                          {cellBookings.length > 2 && (
                            <Text fontSize="2xs" color="gray.500">+{cellBookings.length - 2} more</Text>
                          )}
                        </VStack>
                      </Box>
                    );
                  })}
                </Grid>
              </CardBody>
            </Card>
          ) : viewMode === 'ot' ? (
            <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
              {lookups.ot_rooms.length === 0 ? (
                <Card><CardBody><Text fontSize="sm" color="gray.500">No active Operation Theater rooms configured.</Text></CardBody></Card>
              ) : (
                lookups.ot_rooms.map((ot) => {
                  const otBookings = bookings.filter((b) => Number(b.room_id) === Number(ot.room_id));
                  return (
                    <Card key={ot.room_id} boxShadow="sm" border="1px solid" borderColor="gray.200">
                      <CardHeader bg="teal.50" py={3} borderBottom="1px solid" borderColor="teal.100">
                        <Flex justify="space-between" align="center">
                          <Box>
                            <HStack spacing={1.5}>
                              <Icon as={FaHospitalAlt} color="teal.600" />
                              <Text fontWeight="bold" fontSize="sm">{ot.room_name} ({ot.room_code})</Text>
                            </HStack>
                            <Text fontSize="2xs" color="gray.600">
                              {ot.ot_type} · {ot.is_24x7 ? '24x7' : ot.operating_start_time ? `${String(ot.operating_start_time).slice(0, 5)}-${String(ot.operating_end_time).slice(0, 5)}` : 'Hours unset'} · Status: {ot.operational_status}
                            </Text>
                          </Box>
                          {canManageBookings && (
                            <Button size="xs" colorScheme="teal" onClick={() => handleOpenNewBooking(ot.room_id)}>
                              Book
                            </Button>
                          )}
                        </Flex>
                      </CardHeader>
                      <CardBody>
                        {otBookings.length === 0 ? (
                          <Text fontSize="xs" color="gray.400" textAlign="center" py={4}>
                            Free on {toDateInput(anchorDate)}
                          </Text>
                        ) : (
                          <VStack spacing={2} align="stretch">{otBookings.map(renderBookingCard)}</VStack>
                        )}
                      </CardBody>
                    </Card>
                  );
                })
              )}
            </SimpleGrid>
          ) : (
            /* Surgeon-Wise View */
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              {surgeonOptions.length === 0 ? (
                <Card><CardBody><Text fontSize="sm" color="gray.500">No surgeons/doctors found.</Text></CardBody></Card>
              ) : (
                surgeonOptions.map((doc) => {
                  const docBookings = bookings.filter(
                    (b) =>
                      Number(b.primary_surgeon_id) === Number(doc.employee_id) ||
                      (b.team_members || []).some((m) => Number(m.employee_id) === Number(doc.employee_id))
                  );
                  return (
                    <Card key={doc.employee_id} boxShadow="sm" border="1px solid" borderColor="gray.200">
                      <CardHeader bg="blue.50" py={3} borderBottom="1px solid" borderColor="blue.100">
                        <Flex justify="space-between" align="center">
                          <HStack spacing={2}>
                            <Icon as={FaUserMd} color="blue.600" />
                            <Box>
                              <Text fontWeight="bold" fontSize="sm">
                                Dr. {doc.first_name} {doc.last_name}
                              </Text>
                              <Text fontSize="2xs" color="gray.600">
                                {doc.specialization || doc.designation || doc.role}
                              </Text>
                            </Box>
                          </HStack>
                          <Badge colorScheme="blue">{docBookings.length} Case(s)</Badge>
                        </Flex>
                      </CardHeader>
                      <CardBody>
                        {docBookings.length === 0 ? (
                          <Text fontSize="xs" color="gray.400" py={3}>No surgeries scheduled on {toDateInput(anchorDate)}</Text>
                        ) : (
                          <VStack spacing={2} align="stretch">{docBookings.map(renderBookingCard)}</VStack>
                        )}
                      </CardBody>
                    </Card>
                  );
                })
              )}
            </SimpleGrid>
          )}
        </VStack>

        {/* NEW SURGERY BOOKING MODAL */}
        <Modal isOpen={isBookOpen} onClose={onBookClose} size="3xl" scrollBehavior="inside">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="teal.600" color="white" borderTopRadius="md">
              New OT Surgery Booking
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              <form id="ot-booking-form" onSubmit={handleCreateBookingSubmit}>
                <VStack spacing={4} align="stretch">
                  {lookups.pending_orders.length > 0 && (
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="bold" color="gray.600">
                        Link Existing Surgery Order (Optional)
                      </FormLabel>
                      <Select
                        size="sm"
                        placeholder="Create booking directly OR select pending surgery order..."
                        value={bookingForm.existing_order_id}
                        onChange={(e) => {
                          const oid = e.target.value;
                          const ord = lookups.pending_orders.find((o) => String(o.order_id) === oid);
                          if (ord) {
                            const encKey = ord.admission_id
                              ? `IPD:${ord.admission_id}`
                              : ord.visit_id
                              ? `OPD:${ord.visit_id}`
                              : ord.casesheet_id
                              ? `CS:${ord.casesheet_id}`
                              : '';
                            setBookingForm((prev) => ({
                              ...prev,
                              existing_order_id: oid,
                              patient_id: String(ord.patient_id),
                              surgery_id: String(ord.surgery_id),
                              encounter_key: encKey,
                            }));
                          } else {
                            setBookingForm((prev) => ({ ...prev, existing_order_id: '' }));
                          }
                        }}
                      >
                        {lookups.pending_orders.map((o) => (
                          <option key={o.order_id} value={o.order_id}>
                            Order #{o.order_id} — {o.patient_name} ({o.surgery_name}) [{o.status}]
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">Existing Patient</FormLabel>
                      <Select
                        size="sm"
                        placeholder="Select existing patient..."
                        value={bookingForm.patient_id}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, patient_id: e.target.value, encounter_key: '' })
                        }
                      >
                        {lookups.patients.map((p) => (
                          <option key={p.patient_id} value={p.patient_id}>
                            {p.first_name} {p.last_name} ({p.umr_no || `ID:${p.patient_id}`}) · {p.age}y/{p.gender}
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired={!bookingForm.existing_order_id}>
                      <FormLabel fontSize="xs" fontWeight="bold">OPD/IPD Encounter or Admission</FormLabel>
                      <Select
                        size="sm"
                        placeholder={
                          !bookingForm.patient_id
                            ? 'Select patient first...'
                            : patientEncounters.length === 0
                            ? 'No existing admissions/visits for patient'
                            : 'Select encounter or admission...'
                        }
                        value={bookingForm.encounter_key}
                        onChange={(e) => setBookingForm({ ...bookingForm, encounter_key: e.target.value })}
                      >
                        {patientEncounters.map((enc) => (
                          <option key={enc.key} value={enc.key}>{enc.label}</option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">Surgery Master</FormLabel>
                      <Select
                        size="sm"
                        placeholder="Select procedure from Surgery Master..."
                        value={bookingForm.surgery_id}
                        onChange={(e) => {
                          const sid = e.target.value;
                          const matched = lookups.surgeries.find((s) => String(s.surgery_id) === sid);
                          setBookingForm({
                            ...bookingForm,
                            surgery_id: sid,
                            expected_duration_minutes: matched?.default_duration_minutes || 60,
                          });
                        }}
                      >
                        {lookups.surgeries.map((s) => (
                          <option key={s.surgery_id} value={s.surgery_id}>
                            {s.surgery_name} {s.surgery_code ? `(${s.surgery_code})` : ''} · {s.default_duration_minutes || 60}m
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">OT Room</FormLabel>
                      <Select
                        size="sm"
                        placeholder="Select active Operation Theater..."
                        value={bookingForm.room_id}
                        onChange={(e) => setBookingForm({ ...bookingForm, room_id: e.target.value })}
                      >
                        {lookups.ot_rooms.map((r) => (
                          <option key={r.room_id} value={r.room_id}>
                            {r.room_name} ({r.room_code}) · {r.ot_type} [{r.operational_status}]
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">Primary Surgeon</FormLabel>
                      <Select
                        size="sm"
                        placeholder="Select surgeon..."
                        value={bookingForm.primary_surgeon_id}
                        onChange={(e) => setBookingForm({ ...bookingForm, primary_surgeon_id: e.target.value })}
                      >
                        {surgeonOptions.map((emp) => (
                          <option key={emp.employee_id} value={emp.employee_id}>
                            {emp.first_name} {emp.last_name} ({emp.specialization || emp.role})
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="bold">Anaesthetist (Where Applicable)</FormLabel>
                      <Select
                        size="sm"
                        placeholder="Optional anaesthetist..."
                        value={bookingForm.anesthetist_id}
                        onChange={(e) => setBookingForm({ ...bookingForm, anesthetist_id: e.target.value })}
                      >
                        {surgeonOptions.map((emp) => (
                          <option key={emp.employee_id} value={emp.employee_id}>
                            {emp.first_name} {emp.last_name} ({emp.specialization || emp.role})
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">Surgery Date</FormLabel>
                      <Input
                        type="date"
                        size="sm"
                        value={bookingForm.booking_date}
                        onChange={(e) => setBookingForm({ ...bookingForm, booking_date: e.target.value })}
                      />
                    </FormControl>

                    <SimpleGrid columns={2} spacing={2}>
                      <FormControl isRequired>
                        <FormLabel fontSize="xs" fontWeight="bold">Start Time</FormLabel>
                        <Input
                          type="time"
                          size="sm"
                          value={bookingForm.start_time}
                          onChange={(e) => setBookingForm({ ...bookingForm, start_time: e.target.value })}
                        />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel fontSize="xs" fontWeight="bold">Duration (Mins)</FormLabel>
                        <NumberInput
                          size="sm"
                          min={10}
                          step={15}
                          value={bookingForm.expected_duration_minutes}
                          onChange={(_, val) =>
                            setBookingForm({ ...bookingForm, expected_duration_minutes: Number.isNaN(val) ? 60 : val })
                          }
                        >
                          <NumberInputField />
                          <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                        </NumberInput>
                      </FormControl>
                    </SimpleGrid>
                  </SimpleGrid>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="bold">Supporting Staff (Nurses / OT Technicians / Assistants)</FormLabel>
                    <Box maxH="110px" overflowY="auto" p={2} border="1px solid" borderColor="gray.200" borderRadius="md" bg="gray.50">
                      <Wrap spacing={3}>
                        {lookups.employees
                          .filter(
                            (e) =>
                              String(e.employee_id) !== bookingForm.primary_surgeon_id &&
                              String(e.employee_id) !== bookingForm.anesthetist_id
                          )
                          .map((emp) => (
                            <WrapItem key={emp.employee_id}>
                              <Checkbox
                                size="sm"
                                isChecked={bookingForm.supporting_staff_ids.includes(emp.employee_id)}
                                onChange={() =>
                                  setBookingForm({
                                    ...bookingForm,
                                    supporting_staff_ids: toggleStaffId(bookingForm.supporting_staff_ids, emp.employee_id),
                                  })
                                }
                              >
                                <Text fontSize="xs">{emp.first_name} {emp.last_name} ({emp.role})</Text>
                              </Checkbox>
                            </WrapItem>
                          ))}
                      </Wrap>
                    </Box>
                  </FormControl>

                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="bold">Booking Type</FormLabel>
                      <HStack p={2} bg="red.50" borderRadius="md" border="1px solid" borderColor="red.200">
                        <Switch
                          size="sm"
                          colorScheme="red"
                          isChecked={bookingForm.is_emergency}
                          onChange={(e) => setBookingForm({ ...bookingForm, is_emergency: e.target.checked })}
                        />
                        <Text fontSize="xs" fontWeight="semibold" color="red.800">
                          Emergency Booking
                        </Text>
                      </HStack>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="bold">Notes</FormLabel>
                      <Input
                        size="sm"
                        placeholder="Special instrumentation or clinical remarks..."
                        value={bookingForm.booking_notes}
                        onChange={(e) => setBookingForm({ ...bookingForm, booking_notes: e.target.value })}
                      />
                    </FormControl>
                  </SimpleGrid>

                  <Flex justify="space-between" align="center" pt={1}>
                    <Button size="sm" variant="outline" colorScheme="purple" onClick={handleCheckCreateAvailability} isLoading={checkingAvail}>
                      Check OT, Staff &amp; Equipment Availability
                    </Button>
                    <Text fontSize="xs" color="gray.500">
                      End Time:{' '}
                      {formatTime(
                        buildStartEndIso(
                          bookingForm.booking_date,
                          bookingForm.start_time,
                          bookingForm.expected_duration_minutes
                        ).endIso
                      )}
                    </Text>
                  </Flex>

                  {renderAvailabilityAlert(availReport)}
                </VStack>
              </form>
            </ModalBody>
            <ModalFooter borderTop="1px solid" borderColor="gray.100">
              <Button variant="ghost" mr={3} size="sm" onClick={onBookClose}>Cancel</Button>
              <Button type="submit" form="ot-booking-form" colorScheme="teal" size="sm" isLoading={submitting}>
                Confirm Surgery Booking
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* BOOKING DETAILS & HISTORY MODAL */}
        <Modal isOpen={isDetailOpen} onClose={onDetailClose} size="3xl" scrollBehavior="inside">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="gray.800" color="white" borderTopRadius="md">
              <Flex justify="space-between" align="center" pr={6}>
                <Text fontSize="md">
                  {selectedDetail
                    ? `${selectedDetail.surgery_name} — Schedule #${selectedDetail.schedule_id}`
                    : 'Surgery Booking Details'}
                </Text>
                {selectedDetail && (
                  <Badge colorScheme={STATUS_COLORS[selectedDetail.schedule_status] || 'gray'}>
                    {selectedDetail.schedule_status}
                  </Badge>
                )}
              </Flex>
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              {detailLoading || !selectedDetail ? (
                <Flex justify="center" py={10}><Spinner size="lg" /></Flex>
              ) : (
                <VStack spacing={5} align="stretch">
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} fontSize="xs" bg="gray.50" p={4} borderRadius="md">
                    <Box>
                      <Text color="gray.500">Patient</Text>
                      <Text fontWeight="bold" fontSize="sm">
                        {selectedDetail.patient_name} ({selectedDetail.umr_no || `ID:${selectedDetail.patient_id}`})
                      </Text>
                      <Text color="gray.600">
                        Encounter: {selectedDetail.encounter_type || 'Order'}
                        {selectedDetail.admission_number ? ` · Adm #${selectedDetail.admission_number}` : ''}
                        {selectedDetail.visit_id ? ` · Visit ${selectedDetail.visit_id}` : ''}
                      </Text>
                    </Box>
                    <Box>
                      <Text color="gray.500">OT Room &amp; Window</Text>
                      <Text fontWeight="bold" fontSize="sm">
                        {selectedDetail.room_name} ({selectedDetail.room_code}) · {selectedDetail.ot_type}
                      </Text>
                      <Text color="teal.700" fontWeight="medium">
                        {new Date(selectedDetail.scheduled_start_time).toLocaleString()} – {formatTime(selectedDetail.scheduled_end_time)}
                      </Text>
                    </Box>
                    <Box>
                      <Text color="gray.500">Surgical Team</Text>
                      <Text fontWeight="semibold">Surgeon: Dr. {selectedDetail.primary_surgeon_name || 'N/A'}</Text>
                      {selectedDetail.anesthetist_name?.trim() && (
                        <Text>Anaesthetist: Dr. {selectedDetail.anesthetist_name}</Text>
                      )}
                      {selectedDetail.team_members?.filter((m) => m.team_role === 'Supporting Staff').length > 0 && (
                        <Text color="gray.600">
                          Support:{' '}
                          {selectedDetail.team_members
                            .filter((m) => m.team_role === 'Supporting Staff')
                            .map((m) => m.employee_name)
                            .join(', ')}
                        </Text>
                      )}
                    </Box>
                    <Box>
                      <Text color="gray.500">Equipment Readiness</Text>
                      <HStack spacing={1.5} mt={1}>
                        <Icon
                          as={selectedDetail.equipment_check?.overall_status === 'READY' ? FaCheckCircle : FaExclamationTriangle}
                          color={selectedDetail.equipment_check?.overall_status === 'READY' ? 'green.500' : 'orange.500'}
                        />
                        <Badge
                          colorScheme={
                            selectedDetail.equipment_check?.overall_status === 'READY'
                              ? 'green'
                              : selectedDetail.equipment_check?.overall_status === 'BLOCKED'
                              ? 'red'
                              : 'orange'
                          }
                        >
                          {selectedDetail.equipment_check?.overall_status || 'READY'}
                        </Badge>
                      </HStack>
                    </Box>
                  </SimpleGrid>

                  {canManageBookings && (
                    <Box p={4} border="1px solid" borderColor="gray.200" borderRadius="md">
                      <Text fontSize="xs" fontWeight="bold" color="gray.700" mb={2}>
                        Controlled Booking Status Transitions &amp; Rescheduling
                      </Text>
                      <VStack spacing={3} align="stretch">
                        <Input
                          size="sm"
                          placeholder="Reason / remarks (required for Cancel / Postpone)..."
                          value={statusReason}
                          onChange={(e) => setStatusReason(e.target.value)}
                        />
                        <Flex gap={2} flexWrap="wrap">
                          {['Scheduled', 'Confirmed', 'Rescheduled', 'Postponed', 'Emergency Booking'].includes(selectedDetail.schedule_status) && (
                            <Button size="xs" colorScheme="purple" onClick={openRescheduleModal}>
                              Reschedule OT / Time
                            </Button>
                          )}
                          {(selectedDetail.allowed_transitions || [])
                            .filter((st) => st !== 'Rescheduled')
                            .map((nextSt) => (
                              <Button
                                key={nextSt}
                                size="xs"
                                colorScheme={STATUS_COLORS[nextSt] || 'gray'}
                                variant="outline"
                                isLoading={submitting}
                                onClick={() => handleStatusTransition(nextSt)}
                              >
                                Mark {nextSt}
                              </Button>
                            ))}
                        </Flex>
                      </VStack>
                    </Box>
                  )}

                  <Divider />

                  {/* Booking History Audit Log */}
                  <Box>
                    <HStack spacing={2} mb={2}>
                      <Icon as={FaHistory} color="teal.600" />
                      <Text fontWeight="bold" fontSize="sm" color="gray.700">
                        Booking History &amp; Audit Trail ({selectedDetail.history?.length || 0})
                      </Text>
                    </HStack>
                    <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                      <Table size="sm" variant="simple">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th>Timestamp</Th>
                            <Th>Action</Th>
                            <Th>Status Change</Th>
                            <Th>Schedule / Room Change</Th>
                            <Th>Reason &amp; User</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {(selectedDetail.history || []).map((h) => (
                            <Tr key={h.history_id}>
                              <Td fontSize="2xs">{new Date(h.performed_at).toLocaleString()}</Td>
                              <Td><Badge fontSize="2xs" colorScheme="teal">{h.action_type}</Badge></Td>
                              <Td fontSize="xs">
                                {h.previous_status ? `${h.previous_status} -> ` : ''}{h.new_status}
                              </Td>
                              <Td fontSize="2xs" color="gray.600">
                                {h.action_type === 'RESCHEDULED'
                                  ? `${h.previous_room_name || 'OT'} (${formatTime(h.previous_start_time)}) -> ${h.new_room_name || 'OT'} (${new Date(h.new_start_time).toLocaleString()})`
                                  : `${h.new_room_name || 'OT'} · ${formatTime(h.new_start_time)}`}
                              </Td>
                              <Td fontSize="2xs">
                                {h.reason || '—'}
                                {h.performed_by_name?.trim() ? ` · by ${h.performed_by_name}` : ''}
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </Box>
                  </Box>
                </VStack>
              )}
            </ModalBody>
            <ModalFooter><Button size="sm" onClick={onDetailClose}>Close</Button></ModalFooter>
          </ModalContent>
        </Modal>

        {/* RESCHEDULE MODAL */}
        <Modal isOpen={isReschedOpen} onClose={onReschedClose} size="xl">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="purple.600" color="white" borderTopRadius="md">
              Reschedule Surgery Booking
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              <form id="ot-resched-form" onSubmit={handleRescheduleSubmit}>
                <VStack spacing={4} align="stretch">
                  <SimpleGrid columns={2} spacing={3}>
                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">Target OT Room</FormLabel>
                      <Select
                        size="sm"
                        value={reschedForm.room_id}
                        onChange={(e) => setReschedForm({ ...reschedForm, room_id: e.target.value })}
                      >
                        {lookups.ot_rooms.map((r) => (
                          <option key={r.room_id} value={r.room_id}>{r.room_name} ({r.room_code})</option>
                        ))}
                      </Select>
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">New Surgery Date</FormLabel>
                      <Input
                        type="date"
                        size="sm"
                        value={reschedForm.booking_date}
                        onChange={(e) => setReschedForm({ ...reschedForm, booking_date: e.target.value })}
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">New Start Time</FormLabel>
                      <Input
                        type="time"
                        size="sm"
                        value={reschedForm.start_time}
                        onChange={(e) => setReschedForm({ ...reschedForm, start_time: e.target.value })}
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel fontSize="xs" fontWeight="bold">Duration (Mins)</FormLabel>
                      <NumberInput
                        size="sm"
                        min={10}
                        step={15}
                        value={reschedForm.expected_duration_minutes}
                        onChange={(_, val) =>
                          setReschedForm({ ...reschedForm, expected_duration_minutes: Number.isNaN(val) ? 60 : val })
                        }
                      >
                        <NumberInputField />
                        <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                      </NumberInput>
                    </FormControl>
                  </SimpleGrid>

                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="bold">Reschedule Reason</FormLabel>
                    <Textarea
                      size="sm"
                      rows={2}
                      placeholder="Explain reason for rescheduling..."
                      value={reschedForm.reason}
                      onChange={(e) => setReschedForm({ ...reschedForm, reason: e.target.value })}
                    />
                  </FormControl>

                  <Button size="xs" variant="outline" colorScheme="purple" alignSelf="flex-start" onClick={handleCheckRescheduleAvail} isLoading={checkingAvail}>
                    Check New Slot Availability
                  </Button>
                  {renderAvailabilityAlert(reschedAvail)}
                </VStack>
              </form>
            </ModalBody>
            <ModalFooter borderTop="1px solid #e8ecf1">
              <Button variant="ghost" mr={3} size="sm" onClick={onReschedClose}>Cancel</Button>
              <Button type="submit" form="ot-resched-form" bg="#1a73e8" color="white" _hover={{ bg: '#1557b0' }} size="sm" borderRadius="6px" isLoading={submitting}>
                Save Reschedule
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
    </Box>
  );
};

export default OtSchedulingCalendar;
