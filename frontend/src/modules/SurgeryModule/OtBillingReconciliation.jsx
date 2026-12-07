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
  useDisclosure,
  Divider,
  Icon,
} from '@chakra-ui/react';
import { RepeatIcon, CheckCircleIcon, WarningIcon, ExternalLinkIcon } from '@chakra-ui/icons';
import { FaFileInvoiceDollar, FaSyncAlt, FaBoxes, FaShieldAlt } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { otBillingAPI } from '../../utils/api';
import {
  CARD_BOX,
  TH_STYLE,
  BTN_PRIMARY,
  BTN_OUTLINE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const OtBillingReconciliation = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [policy, setPolicy] = useState({
    billing_trigger_policy: 'FLEXIBLE',
    reuse_existing_unpaid_invoice: true,
    allow_consumable_item_billing: true,
  });
  const [syncAudit, setSyncAudit] = useState({ summary: {}, data: [] });
  const [surgeries, setSurgeries] = useState([]);
  const [reconciliation, setReconciliation] = useState({ traceable_usages: [], stock_reconciliation: [] });
  const [searchTerm, setSearchTerm] = useState('');

  // Billing Modal
  const billModal = useDisclosure();
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [billOptions, setBillOptions] = useState({
    include_primary_surgery: true,
    additional_service_ids: [],
    consumable_usage_ids: [],
    discount_id: '',
    reuse_existing_invoice: true,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, aRes, sRes, rRes] = await Promise.all([
        otBillingAPI.getPolicy(hospitalId),
        otBillingAPI.getServiceSyncAudit(hospitalId),
        otBillingAPI.getSurgeries({ hospital_id: hospitalId, search: searchTerm || undefined }),
        otBillingAPI.getInventoryReconciliation({ hospital_id: hospitalId }),
      ]);
      if (pRes.data?.data) setPolicy(pRes.data.data);
      setSyncAudit(aRes.data || { summary: {}, data: [] });
      setSurgeries(sRes.data?.data || []);
      setReconciliation(rRes.data?.data || { traceable_usages: [], stock_reconciliation: [] });
    } catch (err) {
      toast({
        title: 'Failed to load Surgery Billing & Reconciliation',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, searchTerm, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSavePolicy = async () => {
    setSaving(true);
    try {
      await otBillingAPI.updatePolicy({ hospital_id: hospitalId, ...policy });
      toast({ title: 'Surgery billing policy updated', status: 'success', duration: 2500 });
      await loadAll();
    } catch (err) {
      toast({ title: 'Error', description: err.response?.data?.message || err.message, status: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleRepairSync = async () => {
    setSaving(true);
    try {
      const res = await otBillingAPI.repairServiceSync({ hospital_id: hospitalId });
      toast({ title: 'Service Master Synced', description: res.data?.message, status: 'success', duration: 3000 });
      await loadAll();
    } catch (err) {
      toast({ title: 'Sync Error', description: err.response?.data?.message || err.message, status: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openBillModal = async (scheduleId) => {
    setDetailLoading(true);
    billModal.onOpen();
    try {
      const res = await otBillingAPI.getSurgeryDetail(scheduleId, hospitalId);
      const d = res.data?.data;
      setSelectedDetail(d);
      setBillOptions({
        include_primary_surgery: !d.primary_billed,
        additional_service_ids: [],
        consumable_usage_ids: [],
        discount_id: '',
        reuse_existing_invoice: Boolean(d.policy?.reuse_existing_unpaid_invoice),
      });
    } catch (err) {
      billModal.onClose();
      toast({
        title: 'Not Eligible for Billing',
        description: err.response?.data?.message || err.message,
        status: 'warning',
        duration: 5000,
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleId = (field, id) => {
    setBillOptions((prev) => {
      const exists = prev[field].includes(id);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== id) : [...prev[field], id],
      };
    });
  };

  const handleConfirmBillSurgery = async () => {
    if (!selectedDetail?.booking?.schedule_id) return;
    setSaving(true);
    try {
      const res = await otBillingAPI.billSurgery(selectedDetail.booking.schedule_id, {
        hospital_id: hospitalId,
        ...billOptions,
        discount_id: billOptions.discount_id ? parseInt(billOptions.discount_id, 10) : null,
      });
      billModal.onClose();
      toast({
        title: 'Billed into Existing Billing System',
        description: res.data?.message,
        status: 'success',
        duration: 4500,
      });
      await loadAll();
    } catch (err) {
      toast({
        title: 'Billing Blocked',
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
        <SurgeryPageHeader
          title="Surgery Billing, Service Master & Inventory Reconciliation"
          count={surgeries.length}
          subtitle="1:1 Operation Surgery Service Sync, Duplicate-Free Existing Invoice Generation & Traceable OT Stock Reconciliation"
          rightContent={
            <HStack spacing={2}>
              <Button
                {...BTN_OUTLINE}
                rightIcon={<ExternalLinkIcon boxSize={3} />}
                onClick={() => navigate('/billing')}
              >
                Open Patient Billing Counter
              </Button>
              <Button {...BTN_PRIMARY} leftIcon={<RepeatIcon boxSize={3} />} onClick={loadAll}>
                Refresh
              </Button>
            </HStack>
          }
        />

        {/* Policy Config Bar */}
        <Card {...CARD_BOX}>
          <CardBody p="14px">
            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
              <HStack spacing={4} wrap="wrap">
                <FormControl w="260px">
                  <FormLabel fontSize="xs" fontWeight="600" color="#5f6b7a" mb={1}>
                    Hospital Surgery Billing Trigger Policy
                  </FormLabel>
                  <Select
                    size="sm"
                    borderColor="#e8ecf1"
                    borderRadius="6px"
                    value={policy.billing_trigger_policy}
                    onChange={(e) => setPolicy({ ...policy, billing_trigger_policy: e.target.value })}
                  >
                    <option value="FLEXIBLE">Flexible (Pre-Surgery or Post-Completion)</option>
                    <option value="AFTER_COMPLETION">Post-Completion Only</option>
                    <option value="BEFORE_SURGERY">Pre-Surgery / Advance Enabled</option>
                  </Select>
                </FormControl>
                <FormControl display="flex" alignItems="center" w="auto" mt={4}>
                  <FormLabel fontSize="xs" color="#5f6b7a" mb={0}>
                    Reuse Existing Open Unpaid Invoice
                  </FormLabel>
                  <Switch
                    size="sm"
                    colorScheme="blue"
                    isChecked={Boolean(policy.reuse_existing_unpaid_invoice)}
                    onChange={(e) =>
                      setPolicy({ ...policy, reuse_existing_unpaid_invoice: e.target.checked })
                    }
                  />
                </FormControl>
              </HStack>
              <Button {...BTN_PRIMARY} isLoading={saving} onClick={handleSavePolicy}>
                Save Billing Policy
              </Button>
            </Flex>
          </CardBody>
        </Card>

        {loading ? (
          <Flex justify="center" py={16}>
            <Spinner size="md" color="#1a73e8" />
          </Flex>
        ) : (
          <Card {...CARD_BOX}>
            <CardBody p={3}>
              <Tabs colorScheme="blue" variant="enclosed">
                <TabList bg="#fafbfc" borderBottom="1px solid #e8ecf1">
                  <Tab fontSize="sm">
                    <Icon as={FaFileInvoiceDollar} mr={2} /> Surgery Billing ({surgeries.length})
                  </Tab>
                  <Tab fontSize="sm">
                    <Icon as={FaSyncAlt} mr={2} /> Service Master Sync ({syncAudit.summary?.total_surgeries || 0})
                  </Tab>
                  <Tab fontSize="sm">
                    <Icon as={FaBoxes} mr={2} /> Inventory & Implant Reconciliation ({reconciliation.traceable_usages?.length || 0})
                  </Tab>
                </TabList>

                <TabPanels>
                  {/* TAB 1: SURGERY BILLING */}
                  <TabPanel>
                    <Flex mb={3} gap={3}>
                      <Input
                        size="sm"
                        maxW="340px"
                        placeholder="Search patient, UMR, surgery, invoice #..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </Flex>

                    {surgeries.length === 0 ? (
                      <Alert status="info" borderRadius="md" fontSize="sm">
                        <AlertIcon />
                        No booked or completed surgeries found for this hospital.
                      </Alert>
                    ) : (
                      <Table size="sm" variant="simple">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th {...TH_STYLE}>Patient &amp; UMR</Th>
                            <Th {...TH_STYLE}>Surgery &amp; Service Price</Th>
                            <Th {...TH_STYLE}>OT / Surgeon</Th>
                            <Th {...TH_STYLE}>Schedule Status</Th>
                            <Th {...TH_STYLE}>Billing &amp; Invoice Link</Th>
                            <Th {...TH_STYLE}>Action</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {surgeries.map((s) => (
                            <Tr key={s.schedule_id}>
                              <Td fontSize="xs">
                                <Text fontWeight="bold">{s.patient_name}</Text>
                                <Text color="gray.500">{s.umr_no}</Text>
                              </Td>
                              <Td fontSize="xs">
                                <Text fontWeight="semibold">{s.surgery_name}</Text>
                                <Text color="teal.700">
                                  ₹{Number(s.service_price ?? s.surgery_price ?? 0).toLocaleString()} (Tax: {s.tax_percent || 0}%)
                                </Text>
                              </Td>
                              <Td fontSize="xs">
                                <Text>{s.ot_room_name || 'OT Unassigned'}</Text>
                                <Text color="gray.500">{s.primary_surgeon_name || '-'}</Text>
                              </Td>
                              <Td>
                                <Badge
                                  colorScheme={
                                    s.schedule_status === 'Completed'
                                      ? 'green'
                                      : ['Cancelled', 'Postponed'].includes(s.schedule_status)
                                      ? 'red'
                                      : 'blue'
                                  }
                                >
                                  {s.schedule_status}
                                </Badge>
                              </Td>
                              <Td fontSize="xs">
                                {s.primary_billed ? (
                                  <Box>
                                    <Badge colorScheme="green">Billed: {s.primary_invoice_number}</Badge>
                                    <Text color="gray.600" mt={0.5}>
                                      Lines: {s.billed_lines_count} • Total: ₹{Number(s.total_billed_amount || 0).toLocaleString()}
                                    </Text>
                                  </Box>
                                ) : s.billing_block_reason ? (
                                  <Badge colorScheme="orange">{s.billing_block_reason}</Badge>
                                ) : (
                                  <Badge colorScheme="purple">Ready to Bill</Badge>
                                )}
                              </Td>
                              <Td>
                                {!['Cancelled', 'Postponed'].includes(s.schedule_status) && (
                                  <Button
                                    size="xs"
                                    colorScheme={s.primary_billed ? 'gray' : 'blue'}
                                    onClick={() => openBillModal(s.schedule_id)}
                                  >
                                    {s.primary_billed ? 'Add Extra Charges / View' : 'Bill Surgery'}
                                  </Button>
                                )}
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    )}
                  </TabPanel>

                  {/* TAB 2: SERVICE MASTER 1:1 AUDIT */}
                  <TabPanel>
                    <Flex justify="space-between" align="center" mb={3}>
                      <HStack spacing={3}>
                        <Badge colorScheme="green">Synced: {syncAudit.summary?.synced_count || 0}</Badge>
                        <Badge colorScheme={(syncAudit.summary?.unsynced_count || 0) > 0 ? 'red' : 'gray'}>
                          Needs Sync: {syncAudit.summary?.unsynced_count || 0}
                        </Badge>
                      </HStack>
                      <Button size="xs" colorScheme="teal" isLoading={saving} onClick={handleRepairSync}>
                        Verify & Repair 1:1 Service Master Links
                      </Button>
                    </Flex>
                    <Table size="sm" variant="simple">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th {...TH_STYLE}>Surgery Name &amp; Code</Th>
                          <Th {...TH_STYLE}>Surgery Price</Th>
                          <Th {...TH_STYLE}>Linked Service Master Entry</Th>
                          <Th {...TH_STYLE}>Service Type</Th>
                          <Th {...TH_STYLE}>1:1 Status</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {(syncAudit.data || []).length === 0 ? (
                          <Tr>
                            <Td colSpan={5} textAlign="center" py={4} color="gray.500">
                              No Surgery Master records configured yet.
                            </Td>
                          </Tr>
                        ) : (
                          syncAudit.data.map((r) => (
                            <Tr key={r.surgery_id}>
                              <Td fontSize="xs">
                                <Text fontWeight="bold">{r.surgery_name}</Text>
                                <Text color="gray.500">{r.surgery_code || 'No Code'}</Text>
                              </Td>
                              <Td fontSize="xs">₹{Number(r.surgery_price).toLocaleString()}</Td>
                              <Td fontSize="xs">
                                {r.linked_service_id
                                  ? `#${r.linked_service_id} ${r.linked_service_name} (₹${Number(r.linked_service_price).toLocaleString()})`
                                  : 'Missing Link'}
                              </Td>
                              <Td fontSize="xs">
                                <Badge colorScheme="purple">{r.service_type || 'Missing'}</Badge>
                              </Td>
                              <Td>
                                {r.is_synced ? (
                                  <Badge colorScheme="green">
                                    <CheckCircleIcon mr={1} /> Synced 1:1
                                  </Badge>
                                ) : (
                                  <Badge colorScheme="red">
                                    <WarningIcon mr={1} /> Out of Sync
                                  </Badge>
                                )}
                              </Td>
                            </Tr>
                          ))
                        )}
                      </Tbody>
                    </Table>
                  </TabPanel>

                  {/* TAB 3: INVENTORY & IMPLANT STOCK RECONCILIATION */}
                  <TabPanel>
                    <VStack spacing={5} align="stretch">
                      <Box>
                        <Heading size="xs" color="blue.800" mb={2}>
                          OT Surgery Consumables & Implant Ledger Traceability
                        </Heading>
                        <Table size="xs" variant="simple">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th {...TH_STYLE}>Surgery / Patient</Th>
                              <Th {...TH_STYLE}>Item &amp; Type</Th>
                              <Th {...TH_STYLE}>Batch &amp; Expiry</Th>
                              <Th {...TH_STYLE}>Implant / Serial</Th>
                              <Th {...TH_STYLE} isNumeric>Qty</Th>
                              <Th {...TH_STYLE}>Ledger Movement</Th>
                              <Th {...TH_STYLE}>Billing Invoice</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(reconciliation.traceable_usages || []).length === 0 ? (
                              <Tr>
                                <Td colSpan={7} textAlign="center" py={4} color="gray.500">
                                  No surgery consumable/implant usage recorded yet.
                                </Td>
                              </Tr>
                            ) : (
                              reconciliation.traceable_usages.map((u) => (
                                <Tr key={u.usage_id}>
                                  <Td>
                                    <Text fontWeight="bold">{u.patient_name}</Text>
                                    <Text color="gray.500">
                                      {u.umr_no} • {u.surgery_name}
                                    </Text>
                                  </Td>
                                  <Td>
                                    <Badge colorScheme={u.is_implant ? 'purple' : 'blue'}>{u.record_type}</Badge>{' '}
                                    {u.item_name}
                                  </Td>
                                  <Td>
                                    {u.batch_no || '-'} {u.expiry_date ? `(Exp: ${u.expiry_date})` : ''}
                                  </Td>
                                  <Td>
                                    {u.serial_number || '-'} {u.implant_details ? `— ${u.implant_details}` : ''}
                                  </Td>
                                  <Td isNumeric>{u.quantity}</Td>
                                  <Td>
                                    <Badge
                                      colorScheme={
                                        u.consumption_status === 'Consumed'
                                          ? 'green'
                                          : u.consumption_status === 'Returned'
                                          ? 'gray'
                                          : 'orange'
                                      }
                                    >
                                      {u.consumption_status}
                                    </Badge>
                                    {u.movement_id && <Text color="gray.500">Mov #{u.movement_id}</Text>}
                                  </Td>
                                  <Td>
                                    {u.invoice_number ? (
                                      <Badge colorScheme="green">{u.invoice_number}</Badge>
                                    ) : (
                                      <Badge colorScheme="gray">Not Billed</Badge>
                                    )}
                                  </Td>
                                </Tr>
                              ))
                            )}
                          </Tbody>
                        </Table>
                      </Box>

                      <Divider />

                      <Box>
                        <Heading size="xs" color="teal.800" mb={2}>
                          Live Store Batch Balances vs OT Reconciliation
                        </Heading>
                        <Table size="xs" variant="simple">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th {...TH_STYLE}>Store</Th>
                              <Th {...TH_STYLE}>Item</Th>
                              <Th {...TH_STYLE}>Batch No</Th>
                              <Th {...TH_STYLE}>Expiry</Th>
                              <Th {...TH_STYLE} isNumeric>Current Stock Balance</Th>
                              <Th {...TH_STYLE} isNumeric>OT Consumed</Th>
                              <Th {...TH_STYLE} isNumeric>OT Returned</Th>
                              <Th {...TH_STYLE} isNumeric>Pending Drafts</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(reconciliation.stock_reconciliation || []).map((st) => (
                              <Tr key={st.stock_id}>
                                <Td>{st.store_name || '-'}</Td>
                                <Td fontWeight="medium">{st.item_name}</Td>
                                <Td>{st.batch_no}</Td>
                                <Td>{st.expiry_date || '-'}</Td>
                                <Td isNumeric fontWeight="bold" color="teal.700">
                                  {st.current_stock_qty}
                                </Td>
                                <Td isNumeric>{st.ot_consumed_qty}</Td>
                                <Td isNumeric>{st.ot_returned_qty}</Td>
                                <Td isNumeric>{st.ot_pending_draft_qty}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                    </VStack>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </CardBody>
          </Card>
        )}
      </VStack>

      {/* Bill Surgery Modal */}
      <Modal isOpen={billModal.isOpen} onClose={billModal.onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader fontSize="md">
            <Icon as={FaShieldAlt} color="blue.600" mr={2} />
            Bill Surgery Into Existing Billing System
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {detailLoading || !selectedDetail ? (
              <Flex justify="center" py={8}>
                <Spinner />
              </Flex>
            ) : (
              <VStack spacing={4} align="stretch">
                <Box p={3} bg="blue.50" borderRadius="md" fontSize="xs">
                  <Text fontWeight="bold">
                    {selectedDetail.booking.patient_name} ({selectedDetail.booking.umr_no}) —{' '}
                    {selectedDetail.booking.surgery_name}
                  </Text>
                  <Text color="gray.600">
                    Schedule #{selectedDetail.booking.schedule_id} • Status: {selectedDetail.booking.schedule_status} • Open Unpaid Invoices:{' '}
                    {selectedDetail.open_unpaid_invoices?.length || 0}
                  </Text>
                </Box>

                {/* Primary Surgery Checkbox */}
                <Box p={3} borderWidth="1px" borderRadius="md">
                  {selectedDetail.primary_billed ? (
                    <Badge colorScheme="green">
                      Primary Surgery Already Billed on Invoice {selectedDetail.primary_link?.invoice_number} (Duplicate Prevented)
                    </Badge>
                  ) : (
                    <Checkbox
                      isChecked={billOptions.include_primary_surgery}
                      onChange={(e) =>
                        setBillOptions({ ...billOptions, include_primary_surgery: e.target.checked })
                      }
                    >
                      <Text fontSize="sm" fontWeight="bold">
                        {selectedDetail.booking.service_name || selectedDetail.booking.surgery_name} — ₹
                        {Number(selectedDetail.booking.service_price || 0).toLocaleString()} (Tax {selectedDetail.booking.tax_percent || 0}%)
                      </Text>
                    </Checkbox>
                  )}
                </Box>

                {/* Additional Configured Hospital Services */}
                <Box>
                  <FormLabel fontSize="xs" fontWeight="bold">
                    Additional Configured Services (OT Usage, Anaesthesia, Surgeon Charges from Service Master)
                  </FormLabel>
                  <Box maxH="150px" overflowY="auto" borderWidth="1px" borderRadius="md" p={2}>
                    {(selectedDetail.additional_configured_services || []).length === 0 ? (
                      <Text fontSize="xs" color="gray.500">
                        No additional active hospital services found in Service Master.
                      </Text>
                    ) : (
                      selectedDetail.additional_configured_services.map((svc) => (
                        <Checkbox
                          key={svc.service_id}
                          size="sm"
                          display="flex"
                          mb={1}
                          isChecked={billOptions.additional_service_ids.includes(svc.service_id)}
                          onChange={() => toggleId('additional_service_ids', svc.service_id)}
                        >
                          [{svc.service_type}] {svc.service_name} — ₹{Number(svc.price).toLocaleString()}
                        </Checkbox>
                      ))
                    )}
                  </Box>
                </Box>

                {/* Traceable Consumed Items */}
                {(selectedDetail.consumed_traceable_items || []).length > 0 && (
                  <Box>
                    <FormLabel fontSize="xs" fontWeight="bold">
                      Consumed OT Consumables & Implants (Configured Selling Price)
                    </FormLabel>
                    <Box maxH="130px" overflowY="auto" borderWidth="1px" borderRadius="md" p={2}>
                      {selectedDetail.consumed_traceable_items.map((u) => (
                        <Checkbox
                          key={u.usage_id}
                          size="sm"
                          display="flex"
                          mb={1}
                          isDisabled={u.already_billed || !u.selling_price || Number(u.selling_price) <= 0}
                          isChecked={billOptions.consumable_usage_ids.includes(u.usage_id)}
                          onChange={() => toggleId('consumable_usage_ids', u.usage_id)}
                        >
                          {u.item_name} x{u.quantity} (Batch {u.batch_no}) —{' '}
                          {u.already_billed
                            ? `Billed (${u.billed_invoice_number})`
                            : u.selling_price > 0
                            ? `₹${Number(u.selling_price).toLocaleString()} each`
                            : 'No configured selling price'}
                        </Checkbox>
                      ))}
                    </Box>
                  </Box>
                )}

                <SimpleGrid columns={2} spacing={3}>
                  <FormControl>
                    <FormLabel fontSize="xs">Apply Hospital Discount (Optional)</FormLabel>
                    <Select
                      size="sm"
                      placeholder="No Discount"
                      value={billOptions.discount_id}
                      onChange={(e) => setBillOptions({ ...billOptions, discount_id: e.target.value })}
                    >
                      {(selectedDetail.discounts || []).map((d) => (
                        <option key={d.discount_id} value={d.discount_id}>
                          {d.discount_code} — {d.discount_name} ({d.discount_value}
                          {d.discount_type === 'PERCENT' ? '%' : ' flat'})
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                  <FormControl display="flex" alignItems="center" pt={5}>
                    <Checkbox
                      size="sm"
                      isChecked={billOptions.reuse_existing_invoice}
                      onChange={(e) =>
                        setBillOptions({ ...billOptions, reuse_existing_invoice: e.target.checked })
                      }
                    >
                      Reuse Existing Unpaid Invoice
                    </Checkbox>
                  </FormControl>
                </SimpleGrid>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button size="sm" mr={2} onClick={billModal.onClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              colorScheme="blue"
              isLoading={saving}
              onClick={handleConfirmBillSurgery}
            >
              Generate / Append Invoice
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default OtBillingReconciliation;
