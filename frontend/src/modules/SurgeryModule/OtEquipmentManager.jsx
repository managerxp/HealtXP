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
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Switch,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Flex,
  Spinner,
  useToast,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  IconButton,
  Icon,
} from '@chakra-ui/react';
import {
  AddIcon,
  DeleteIcon,
  CheckCircleIcon,
  WarningIcon,
  ExternalLinkIcon,
  RepeatIcon,
} from '@chakra-ui/icons';
import { FaTools, FaClipboardCheck } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { otEquipmentAPI } from '../../utils/api';
import {
  SurgeryPageHeader,
  TH_STYLE,
  BTN_PRIMARY,
  BTN_OUTLINE,
  CARD_BOX,
} from './surgeryUiTheme';

const REQUIREMENT_STATUS_BADGE = {
  AVAILABLE: 'green',
  TRANSFER_REQUIRED: 'blue',
  ALLOCATED_ELSEWHERE: 'orange',
  TRANSFERRED: 'purple',
  UNDER_MAINTENANCE: 'red',
  UNAVAILABLE: 'red',
};

const EquipmentCategoryTable = ({ title, subtitle, colorScheme, items, emptyText, showReason = false }) => (
  <Box {...CARD_BOX} overflow="hidden">
    <Flex bg="#fafbfc" px="16px" py="10px" justify="space-between" align="center" borderBottom="1px solid #e8ecf1">
      <Box>
        <Text fontWeight="600" fontSize="13px" color="#2c3e50">
          {title} ({items.length})
        </Text>
        <Text fontSize="11px" color="#7f8c9b">{subtitle}</Text>
      </Box>
    </Flex>
    {items.length > 0 ? (
      <Box overflowX="auto">
        <Table size="sm" variant="simple">
          <Thead>
            <Tr bg="#fafbfc">
              <Th {...TH_STYLE} pl="16px">Asset Name</Th>
              <Th {...TH_STYLE}>Asset Code</Th>
              <Th {...TH_STYLE}>Category</Th>
              <Th {...TH_STYLE}>Current Location</Th>
              <Th {...TH_STYLE}>Allocation Status</Th>
              <Th {...TH_STYLE}>Operational / Maint.</Th>
              {showReason && <Th {...TH_STYLE}>Reason / Note</Th>}
            </Tr>
          </Thead>
          <Tbody>
            {items.map((item, idx) => (
              <Tr key={`${item.source}-${item.asset_id}-${idx}`}>
                <Td fontSize="xs" fontWeight="semibold">{item.asset_name}</Td>
                <Td fontSize="xs">{item.asset_code}</Td>
                <Td fontSize="xs">{item.category_name}</Td>
                <Td fontSize="xs" color="gray.600">{item.current_location_display}</Td>
                <Td><Badge colorScheme="purple" fontSize="2xs">{item.allocation_status}</Badge></Td>
                <Td fontSize="xs">
                  <HStack spacing={1}>
                    <Badge colorScheme={item.is_disposed ? 'red' : 'teal'} fontSize="2xs">{item.operational_status}</Badge>
                    <Badge colorScheme={item.is_under_maintenance ? 'red' : 'green'} fontSize="2xs">{item.maintenance_status}</Badge>
                  </HStack>
                </Td>
                {showReason && (
                  <Td fontSize="xs" color="gray.700">{item.reason || item.availability_note || '—'}</Td>
                )}
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Box>
    ) : (
      <Box p={4}>
        <Text fontSize="xs" color="gray.500">{emptyText}</Text>
      </Box>
    )}
  </Box>
);

const OtEquipmentManager = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const toast = useToast();
  const navigate = useNavigate();

  const [lookups, setLookups] = useState({
    asset_categories: [],
    asset_items: [],
    surgeries: [],
    ot_rooms: [],
    assets: [],
  });
  const [requirements, setRequirements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    scope_type: 'SURGERY',
    surgery_id: '',
    room_id: '',
    category_id: '',
    item_id: '',
    asset_key: '',
    equipment_label: '',
    required_qty: 1,
    is_mandatory: true,
    notes: '',
  });

  // Pre-op Availability Checker state
  const [checkInput, setCheckInput] = useState({
    surgery_id: '',
    room_id: '',
    start_time: '',
    end_time: '',
  });
  const [checking, setChecking] = useState(false);
  const [availabilityReport, setAvailabilityReport] = useState(null);

  const loadData = useCallback(async () => {
    if (!hospitalId) return;
    setLoading(true);
    try {
      const [lkRes, reqRes] = await Promise.all([
        otEquipmentAPI.getLookups(hospitalId),
        otEquipmentAPI.getRequirements({ hospital_id: hospitalId }),
      ]);
      if (lkRes.data?.success) setLookups(lkRes.data.data);
      if (reqRes.data?.success) setRequirements(reqRes.data.data || []);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to load equipment lookups',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateRequirement = async (e) => {
    e.preventDefault();
    if (form.scope_type === 'SURGERY' && !form.surgery_id) {
      toast({ title: 'Select Surgery', description: 'Please choose a surgery.', status: 'warning', duration: 2500 });
      return;
    }
    if (form.scope_type === 'OT_ROOM' && !form.room_id) {
      toast({ title: 'Select OT Room', description: 'Please choose an OT room.', status: 'warning', duration: 2500 });
      return;
    }
    if (!form.category_id && !form.item_id && !form.asset_key) {
      toast({
        title: 'Select Existing Asset Reference',
        description: 'Choose an existing Asset Category, Asset Item, or Specific Asset record.',
        status: 'warning',
        duration: 3000,
      });
      return;
    }

    let store_asset_id = null;
    let biomedical_asset_id = null;
    if (form.asset_key) {
      const [src, rawId] = form.asset_key.split(':');
      if (src === 'store') store_asset_id = parseInt(rawId, 10);
      if (src === 'biomedical') biomedical_asset_id = parseInt(rawId, 10);
    }

    setSubmitting(true);
    try {
      const res = await otEquipmentAPI.createRequirement({
        hospital_id: hospitalId,
        scope_type: form.scope_type,
        surgery_id: form.scope_type === 'SURGERY' ? parseInt(form.surgery_id, 10) : null,
        room_id: form.scope_type === 'OT_ROOM' ? parseInt(form.room_id, 10) : null,
        category_id: form.category_id ? parseInt(form.category_id, 10) : null,
        item_id: form.item_id ? parseInt(form.item_id, 10) : null,
        store_asset_id,
        biomedical_asset_id,
        equipment_label: form.equipment_label.trim() || null,
        required_qty: form.required_qty,
        is_mandatory: form.is_mandatory,
        notes: form.notes.trim() || null,
      });

      if (res.data?.success) {
        toast({
          title: 'Requirement Saved',
          description: 'Equipment requirement added using existing asset records.',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        setForm({
          ...form,
          category_id: '',
          item_id: '',
          asset_key: '',
          equipment_label: '',
          required_qty: 1,
          notes: '',
        });
        loadData();
      }
    } catch (error) {
      toast({
        title: 'Failed to Save',
        description: error.response?.data?.message || 'Error creating requirement',
        status: 'error',
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRequirement = async (id) => {
    try {
      const res = await otEquipmentAPI.deleteRequirement(id, hospitalId);
      if (res.data?.success) {
        toast({ title: 'Requirement Removed', status: 'info', duration: 2000 });
        loadData();
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to remove requirement',
        status: 'error',
        duration: 3000,
      });
    }
  };

  const handleRunAvailabilityCheck = async () => {
    if (!checkInput.surgery_id && !checkInput.room_id) {
      toast({
        title: 'Select Surgery or OT Room',
        description: 'Select at least a Surgery or an OT Room to evaluate equipment readiness.',
        status: 'warning',
        duration: 3000,
      });
      return;
    }
    setChecking(true);
    try {
      const res = await otEquipmentAPI.checkAvailability({
        hospital_id: hospitalId,
        surgery_id: checkInput.surgery_id || null,
        room_id: checkInput.room_id || null,
        start_time: checkInput.start_time || null,
        end_time: checkInput.end_time || null,
      });
      if (res.data?.success) {
        setAvailabilityReport(res.data.data);
      }
    } catch (error) {
      toast({
        title: 'Check Failed',
        description: error.response?.data?.message || 'Failed to run availability check',
        status: 'error',
        duration: 3000,
      });
    } finally {
      setChecking(false);
    }
  };

  const filteredItems = form.category_id
    ? lookups.asset_items.filter((i) => Number(i.category_id) === Number(form.category_id))
    : lookups.asset_items;

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        <SurgeryPageHeader
          title="OT Equipment Requirements & Availability"
          count={requirements.length}
          subtitle="Define OT/Surgery equipment requirements from existing asset categories and verify pre-op readiness"
          rightContent={
            <HStack spacing="8px" flexWrap="wrap">
              <Button {...BTN_OUTLINE} leftIcon={<RepeatIcon fontSize="10px" />} onClick={loadData} isLoading={loading}>
                Refresh
              </Button>
              <Button {...BTN_OUTLINE} rightIcon={<ExternalLinkIcon fontSize="10px" />} onClick={() => navigate('/inventory/assets/movement')}>
                Store Transfer
              </Button>
              <Button {...BTN_PRIMARY} rightIcon={<ExternalLinkIcon fontSize="10px" />} onClick={() => navigate('/biomedical/asset-movement-tracking/asset-movement')}>
                Biomedical Transfer
              </Button>
            </HStack>
          }
        />

        <Tabs colorScheme="blue" variant="enclosed">
            <TabList>
              <Tab fontWeight="semibold">
                <HStack spacing={2}>
                  <Icon as={FaClipboardCheck} />
                  <Text>Pre-Op Availability Checker</Text>
                </HStack>
              </Tab>
              <Tab fontWeight="semibold">
                <HStack spacing={2}>
                  <Icon as={FaTools} />
                  <Text>Equipment Requirements ({requirements.length})</Text>
                </HStack>
              </Tab>
            </TabList>

            <TabPanels bg="white" border="1px solid" borderColor="gray.200" borderTop="none" borderBottomRadius="md" p={6}>
              {/* TAB 1: Equipment Availability Checker */}
              <TabPanel p={0}>
                <VStack spacing={5} align="stretch">
                  <Card variant="outline" bg="gray.50">
                    <CardBody>
                      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} alignItems="end">
                        <FormControl>
                          <FormLabel fontSize="xs" fontWeight="bold" color="gray.600">Surgery</FormLabel>
                          <Select
                            bg="white"
                            size="sm"
                            placeholder="Select surgery..."
                            value={checkInput.surgery_id}
                            onChange={(e) => setCheckInput({ ...checkInput, surgery_id: e.target.value })}
                          >
                            {lookups.surgeries.map((s) => (
                              <option key={s.surgery_id} value={s.surgery_id}>
                                {s.surgery_name} {s.surgery_code ? `(${s.surgery_code})` : ''}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="xs" fontWeight="bold" color="gray.600">Target OT Room</FormLabel>
                          <Select
                            bg="white"
                            size="sm"
                            placeholder="Select OT room..."
                            value={checkInput.room_id}
                            onChange={(e) => setCheckInput({ ...checkInput, room_id: e.target.value })}
                          >
                            {lookups.ot_rooms.map((r) => (
                              <option key={r.room_id} value={r.room_id}>
                                {r.room_name} ({r.room_code}) · {r.ot_type}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="xs" fontWeight="bold" color="gray.600">Scheduled Start (Optional)</FormLabel>
                          <Input
                            type="datetime-local"
                            bg="white"
                            size="sm"
                            value={checkInput.start_time}
                            onChange={(e) => setCheckInput({ ...checkInput, start_time: e.target.value })}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="xs" fontWeight="bold" color="gray.600">Scheduled End (Optional)</FormLabel>
                          <HStack>
                            <Input
                              type="datetime-local"
                              bg="white"
                              size="sm"
                              value={checkInput.end_time}
                              onChange={(e) => setCheckInput({ ...checkInput, end_time: e.target.value })}
                            />
                            <Button
                              colorScheme="purple"
                              size="sm"
                              px={5}
                              onClick={handleRunAvailabilityCheck}
                              isLoading={checking}
                            >
                              Check
                            </Button>
                          </HStack>
                        </FormControl>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {checking ? (
                    <Flex justify="center" py={10}><Spinner size="lg" color="purple.500" /></Flex>
                  ) : availabilityReport ? (
                    <VStack spacing={4} align="stretch">
                      <Alert
                        status={
                          availabilityReport.overall_status === 'READY'
                            ? 'success'
                            : availabilityReport.overall_status === 'TRANSFER_REQUIRED'
                            ? 'info'
                            : 'error'
                        }
                        borderRadius="md"
                      >
                        <AlertIcon />
                        <Box flex="1">
                          <AlertTitle fontSize="sm">
                            Equipment Readiness Status: {availabilityReport.overall_status.replace('_', ' ')}
                          </AlertTitle>
                          <AlertDescription fontSize="xs">
                            {availabilityReport.requirements_count === 0
                              ? 'No equipment requirements defined yet for the chosen Surgery / OT Room.'
                              : `Evaluated ${availabilityReport.requirements_count} defined requirement(s).`}
                            {availabilityReport.ot_time_conflict &&
                              ' Warning: Selected OT room already has an overlapping surgery booking in this window.'}
                          </AlertDescription>
                        </Box>
                      </Alert>

                      {availabilityReport.requirement_evaluations?.length > 0 && (
                        <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                          <Box bg="gray.50" px={4} py={2} borderBottom="1px solid" borderColor="gray.200">
                            <Text fontWeight="bold" fontSize="xs" color="gray.700" textTransform="uppercase">
                              Requirement Summary
                            </Text>
                          </Box>
                          <Table size="sm">
                            <Thead>
                              <Tr>
                                <Th>Requirement</Th>
                                <Th>Scope</Th>
                                <Th isNumeric>Required</Th>
                                <Th isNumeric>In Target OT</Th>
                                <Th isNumeric>In Store</Th>
                                <Th isNumeric>Elsewhere</Th>
                                <Th isNumeric>Maint.</Th>
                                <Th>Status</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {availabilityReport.requirement_evaluations.map((ev) => (
                                <Tr key={ev.requirement_id}>
                                  <Td fontSize="xs" fontWeight="semibold">
                                    {ev.equipment_label}
                                    {ev.is_mandatory && <Badge ml={2} colorScheme="red" fontSize="2xs">Mandatory</Badge>}
                                  </Td>
                                  <Td fontSize="xs">{ev.scope_type}</Td>
                                  <Td fontSize="xs" isNumeric>{ev.required_qty}</Td>
                                  <Td fontSize="xs" isNumeric>{ev.ready_in_ot_count}</Td>
                                  <Td fontSize="xs" isNumeric>{ev.in_store_available_count}</Td>
                                  <Td fontSize="xs" isNumeric>{ev.allocated_elsewhere_count}</Td>
                                  <Td fontSize="xs" isNumeric>{ev.maintenance_count}</Td>
                                  <Td>
                                    <Badge colorScheme={REQUIREMENT_STATUS_BADGE[ev.status] || 'gray'} fontSize="2xs">
                                      {ev.status.replace(/_/g, ' ')}
                                    </Badge>
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      )}

                      <EquipmentCategoryTable
                        title="Available Equipment"
                        subtitle="Healthy assets inside the target OT or ready in Store for transfer"
                        colorScheme="green"
                        items={availabilityReport.categories.available_equipment}
                        emptyText="No available matching assets found."
                        showReason
                      />
                      <EquipmentCategoryTable
                        title="Already Allocated Equipment"
                        subtitle="Assets currently assigned to another room or committed in an overlapping schedule"
                        colorScheme="orange"
                        items={availabilityReport.categories.already_allocated_equipment}
                        emptyText="No conflicting allocations detected."
                        showReason
                      />
                      <EquipmentCategoryTable
                        title="Transferred Equipment"
                        subtitle="Assets relocated via the Asset Transfer workflow"
                        colorScheme="purple"
                        items={availabilityReport.categories.transferred_equipment}
                        emptyText="No relevant transferred equipment detected."
                        showReason
                      />
                      <EquipmentCategoryTable
                        title="Equipment Under Maintenance"
                        subtitle="Assets flagged under maintenance, open breakdown, active downtime, or failed/overdue calibration"
                        colorScheme="red"
                        items={availabilityReport.categories.under_maintenance_equipment}
                        emptyText="No matching equipment is under maintenance."
                        showReason
                      />
                      <EquipmentCategoryTable
                        title="Unavailable Equipment"
                        subtitle="Disposed/retired assets or requirements with zero matching hospital inventory"
                        colorScheme="gray"
                        items={availabilityReport.categories.unavailable_equipment}
                        emptyText="No unavailable or missing equipment items."
                        showReason
                      />
                    </VStack>
                  ) : (
                    <Box p={8} textAlign="center" border="1px dashed" borderColor="gray.300" borderRadius="md">
                      <Text fontSize="sm" color="gray.500">
                        Select a Surgery and/or OT Room above and click &ldquo;Check&rdquo; to inspect real-time equipment availability.
                      </Text>
                    </Box>
                  )}
                </VStack>
              </TabPanel>

              {/* TAB 2: Define Equipment Requirements */}
              <TabPanel p={0}>
                <VStack spacing={6} align="stretch">
                  <Card variant="outline" bg="purple.50" borderColor="purple.200">
                    <CardHeader pb={2}>
                      <Heading size="sm" color="purple.900">Define Equipment Requirement (Existing Assets Only)</Heading>
                      <Text fontSize="xs" color="purple.700">
                        Reference existing Asset Categories, Asset Items, or concrete Asset records—no new assets are created.
                      </Text>
                    </CardHeader>
                    <CardBody>
                      <form onSubmit={handleCreateRequirement}>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                          <FormControl isRequired>
                            <FormLabel fontSize="xs" fontWeight="bold">Scope</FormLabel>
                            <Select
                              bg="white"
                              size="sm"
                              value={form.scope_type}
                              onChange={(e) => setForm({ ...form, scope_type: e.target.value })}
                            >
                              <option value="SURGERY">For a Surgery (Surgery Master)</option>
                              <option value="OT_ROOM">For an OT Room (Operation Theater)</option>
                            </Select>
                          </FormControl>

                          {form.scope_type === 'SURGERY' ? (
                            <FormControl isRequired>
                              <FormLabel fontSize="xs" fontWeight="bold">Surgery Master</FormLabel>
                              <Select
                                bg="white"
                                size="sm"
                                placeholder="Select surgery..."
                                value={form.surgery_id}
                                onChange={(e) => setForm({ ...form, surgery_id: e.target.value })}
                              >
                                {lookups.surgeries.map((s) => (
                                  <option key={s.surgery_id} value={s.surgery_id}>
                                    {s.surgery_name} {s.surgery_code ? `(${s.surgery_code})` : ''}
                                  </option>
                                ))}
                              </Select>
                            </FormControl>
                          ) : (
                            <FormControl isRequired>
                              <FormLabel fontSize="xs" fontWeight="bold">Operation Theater Room</FormLabel>
                              <Select
                                bg="white"
                                size="sm"
                                placeholder="Select OT room..."
                                value={form.room_id}
                                onChange={(e) => setForm({ ...form, room_id: e.target.value })}
                              >
                                {lookups.ot_rooms.map((r) => (
                                  <option key={r.room_id} value={r.room_id}>
                                    {r.room_name} ({r.room_code})
                                  </option>
                                ))}
                              </Select>
                            </FormControl>
                          )}

                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="bold">Existing Asset Category</FormLabel>
                            <Select
                              bg="white"
                              size="sm"
                              placeholder="Any category..."
                              value={form.category_id}
                              onChange={(e) => setForm({ ...form, category_id: e.target.value, item_id: '' })}
                            >
                              {lookups.asset_categories.map((c) => (
                                <option key={c.category_id} value={c.category_id}>
                                  {c.category_name}
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="bold">Existing Asset Item</FormLabel>
                            <Select
                              bg="white"
                              size="sm"
                              placeholder="Optional specific item..."
                              value={form.item_id}
                              onChange={(e) => setForm({ ...form, item_id: e.target.value })}
                            >
                              {filteredItems.map((it) => (
                                <option key={it.item_id} value={it.item_id}>
                                  {it.item_name} ({it.item_code})
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="bold">Specific Existing Asset (Optional)</FormLabel>
                            <Select
                              bg="white"
                              size="sm"
                              placeholder="Match by category/item"
                              value={form.asset_key}
                              onChange={(e) => setForm({ ...form, asset_key: e.target.value })}
                            >
                              {lookups.assets.map((a) => (
                                <option key={`${a.source}:${a.asset_id}`} value={`${a.source}:${a.asset_id}`}>
                                  [{a.source}] {a.asset_code} — {a.asset_name} ({a.current_location_display})
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="bold">Display Label (Optional)</FormLabel>
                            <Input
                              bg="white"
                              size="sm"
                              placeholder="e.g., Anesthesia Workstation"
                              value={form.equipment_label}
                              onChange={(e) => setForm({ ...form, equipment_label: e.target.value })}
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="bold">Required Qty</FormLabel>
                            <NumberInput
                              size="sm"
                              min={1}
                              value={form.required_qty}
                              onChange={(_, val) => setForm({ ...form, required_qty: Number.isNaN(val) ? 1 : val })}
                            >
                              <NumberInputField bg="white" />
                              <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="bold">Mandatory Requirement?</FormLabel>
                            <HStack bg="white" p={1.5} px={3} borderRadius="md" border="1px solid" borderColor="gray.200">
                              <Switch
                                size="sm"
                                colorScheme="red"
                                isChecked={form.is_mandatory}
                                onChange={(e) => setForm({ ...form, is_mandatory: e.target.checked })}
                              />
                              <Text fontSize="xs">{form.is_mandatory ? 'Mandatory' : 'Optional'}</Text>
                            </HStack>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="bold">Notes</FormLabel>
                            <Textarea
                              bg="white"
                              size="sm"
                              rows={1}
                              placeholder="Setup / calibration remarks..."
                              value={form.notes}
                              onChange={(e) => setForm({ ...form, notes: e.target.value })}
                            />
                          </FormControl>
                        </SimpleGrid>

                        <Flex justify="flex-end" mt={4}>
                          <Button type="submit" leftIcon={<AddIcon />} bg="#1a73e8" color="white" _hover={{ bg: '#1557b0' }} size="sm" borderRadius="6px" isLoading={submitting}>
                            Add Requirement
                          </Button>
                        </Flex>
                      </form>
                    </CardBody>
                  </Card>

                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
                    <Table size="sm" variant="simple">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Scope Target</Th>
                          <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Label / Linked Reference</Th>
                          <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Asset Category</Th>
                          <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>Qty</Th>
                          <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Priority</Th>
                          <Th py="10px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center">Remove</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {requirements.length === 0 ? (
                          <Tr>
                            <Td colSpan={6} textAlign="center" py={8} color="gray.500" fontSize="xs">
                              No equipment requirements configured yet.
                            </Td>
                          </Tr>
                        ) : (
                          requirements.map((r) => (
                            <Tr key={r.requirement_id}>
                              <Td fontSize="xs">
                                <Badge colorScheme={r.scope_type === 'SURGERY' ? 'blue' : 'teal'} mr={2}>
                                  {r.scope_type}
                                </Badge>
                                <Text as="span" fontWeight="semibold">
                                  {r.scope_type === 'SURGERY'
                                    ? r.surgery_name
                                    : `${r.room_name} (${r.room_code})`}
                                </Text>
                              </Td>
                              <Td fontSize="xs">
                                <VStack align="start" spacing={0}>
                                  <Text fontWeight="medium">
                                    {r.equipment_label || r.biomedical_asset_name || r.item_name || r.category_name}
                                  </Text>
                                  {(r.store_asset_code || r.biomedical_asset_code || r.item_code) && (
                                    <Text fontSize="2xs" color="gray.500">
                                      Ref: {r.biomedical_asset_code || r.store_asset_code || r.item_code}
                                    </Text>
                                  )}
                                </VStack>
                              </Td>
                              <Td fontSize="xs">{r.category_name || '—'}</Td>
                              <Td fontSize="xs" isNumeric>{r.required_qty}</Td>
                              <Td>
                                <Badge colorScheme={r.is_mandatory ? 'red' : 'blue'} fontSize="2xs">
                                  {r.is_mandatory ? 'Mandatory' : 'Optional'}
                                </Badge>
                              </Td>
                              <Td textAlign="center">
                                <IconButton
                                  icon={<DeleteIcon />}
                                  size="xs"
                                  colorScheme="red"
                                  variant="ghost"
                                  aria-label="Remove requirement"
                                  onClick={() => handleDeleteRequirement(r.requirement_id)}
                                />
                              </Td>
                            </Tr>
                          ))
                        )}
                      </Tbody>
                    </Table>
                  </Box>
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </VStack>
    </Box>
  );
};

export default OtEquipmentManager;
