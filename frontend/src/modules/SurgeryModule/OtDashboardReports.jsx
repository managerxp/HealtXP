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
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  FormControl,
  FormLabel,
  Input,
  Checkbox,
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
  Icon,
  Divider,
} from '@chakra-ui/react';
import { RepeatIcon } from '@chakra-ui/icons';
import {
  FaHospital,
  FaClock,
  FaStethoscope,
  FaCubes,
  FaFileInvoiceDollar,
  FaUserShield,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import { otReportsAPI } from '../../utils/api';
import {
  CARD_BOX,
  TH_STYLE,
  BTN_PRIMARY,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const OtDashboardReports = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const isAdmin = user?.is_admin || String(user?.role || '').toLowerCase() === 'admin';
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [dashboard, setDashboard] = useState({ metrics: {}, rooms_snapshot: [] });
  const [utilization, setUtilization] = useState({ ot_wise: [], date_wise: [], occupied_periods: [] });
  const [surgeryReports, setSurgeryReports] = useState({
    surgery_wise: [],
    surgeon_wise: [],
    specialty_wise: [],
    date_wise: [],
    completed_and_cancelled: [],
  });
  const [operational, setOperational] = useState({
    equipment_availability: [],
    equipment_utilization: [],
    consumables_used: [],
    implant_traceability: [],
    recovery_duration: [],
    patient_transfer_history: [],
  });
  const [billingRefs, setBillingRefs] = useState([]);
  const [rbacMatrix, setRbacMatrix] = useState({ permissions: [], roles: [] });
  const [reportsError, setReportsError] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setReportsError(null);
    try {
      const dashRes = await otReportsAPI.getDashboard(hospitalId);
      setDashboard(dashRes.data?.data || { metrics: {}, rooms_snapshot: [] });

      const params = {
        hospital_id: hospitalId,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      };

      const [uRes, sRes, oRes, bRes, rRes] = await Promise.allSettled([
        otReportsAPI.getUtilization(params),
        otReportsAPI.getSurgeryReports(params),
        otReportsAPI.getOperationalReports(params),
        otReportsAPI.getBillingReferences(params),
        otReportsAPI.getRbacMatrix(hospitalId),
      ]);

      if (uRes.status === 'fulfilled') setUtilization(uRes.value.data?.data || {});
      else if (uRes.reason?.response?.status === 403) setReportsError(uRes.reason.response.data?.message);

      if (sRes.status === 'fulfilled') setSurgeryReports(sRes.value.data?.data || {});
      if (oRes.status === 'fulfilled') setOperational(oRes.value.data?.data || {});
      if (bRes.status === 'fulfilled') setBillingRefs(bRes.value.data?.data || []);
      if (rRes.status === 'fulfilled') setRbacMatrix(rRes.value.data?.data || { permissions: [], roles: [] });
    } catch (err) {
      toast({
        title: 'Error loading OT Dashboard & Reports',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, fromDate, toDate, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTogglePerm = (roleName, permCode) => {
    setRbacMatrix((prev) => ({
      ...prev,
      roles: prev.roles.map((r) =>
        r.role_name === roleName
          ? {
              ...r,
              permissions: {
                ...r.permissions,
                [permCode]: !r.permissions[permCode],
              },
            }
          : r
      ),
    }));
  };

  const handleSaveRolePermissions = async (roleObj) => {
    setSavingRole(roleObj.role_name);
    try {
      const res = await otReportsAPI.updateRbacMatrix({
        hospital_id: hospitalId,
        role_name: roleObj.role_name,
        permissions: roleObj.permissions,
      });
      if (res.data?.data) setRbacMatrix(res.data.data);
      toast({
        title: 'RBAC Updated',
        description: `Saved OT permissions for role "${roleObj.role_name}".`,
        status: 'success',
        duration: 2500,
      });
    } catch (err) {
      toast({
        title: 'RBAC Update Denied',
        description: err.response?.data?.message || err.message,
        status: 'error',
        duration: 4000,
      });
    } finally {
      setSavingRole(null);
    }
  };

  const m = dashboard.metrics || {};

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header & Date Filter */}
        <SurgeryPageHeader
          title="OT Dashboard, Operational Reports & RBAC"
          count={m.total_configured_ots || 0}
          subtitle="Real-Time Hospital OT Capacity, Utilization, Surgical Analytics, Implant & Recovery Traceability, Billing References & Role Access Control"
          rightContent={
            <HStack spacing={2} wrap="wrap">
              <FormControl w="140px">
                <FormLabel fontSize="10px" color="#7f8c9b" mb={0}>From Date</FormLabel>
                <Input size="xs" bg="white" borderColor="#e8ecf1" borderRadius="6px" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </FormControl>
              <FormControl w="140px">
                <FormLabel fontSize="10px" color="#7f8c9b" mb={0}>To Date</FormLabel>
                <Input size="xs" bg="white" borderColor="#e8ecf1" borderRadius="6px" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </FormControl>
              <Button {...BTN_PRIMARY} mt={3} leftIcon={<RepeatIcon boxSize={3} />} onClick={loadAll}>
                Refresh
              </Button>
            </HStack>
          }
        />

        {/* 1. LIVE OPERATIONAL OT DASHBOARD KPIs */}
        <SimpleGrid columns={{ base: 2, md: 4, xl: 7 }} spacing="12px">
          {[
            { label: 'Configured OTs', val: m.total_configured_ots || 0, sub: `${m.available_ots || 0} Available`, color: '#1a73e8' },
            { label: 'OT In-Use / Clean', val: m.in_use_ots || 0, sub: `${m.cleaning_ots || 0} Cleaning • ${m.maintenance_or_blocked_ots || 0} Maint`, color: '#d97706' },
            { label: 'Scheduled Surgeries', val: m.scheduled_surgeries || 0, sub: 'Confirmed / Pending', color: '#7c3aed' },
            { label: 'In-Progress', val: m.in_progress_surgeries || 0, sub: 'Currently Active', color: '#0d9488' },
            { label: 'Completed', val: m.completed_surgeries || 0, sub: 'Finalized Cases', color: '#27ae60' },
            { label: 'Cancelled', val: m.cancelled_surgeries || 0, sub: `${m.postponed_surgeries || 0} Postponed`, color: '#dc2626' },
            { label: 'Recovery Patients', val: m.recovery_patients || 0, sub: `${m.transferred_patients || 0} Transferred`, color: '#0d9488' },
          ].map((k, idx) => (
            <Box key={idx} {...CARD_BOX} p="12px">
              <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">{k.label}</Text>
              <Text fontSize="22px" fontWeight="700" color={k.color} mt={0.5}>{k.val}</Text>
              <Text fontSize="10px" color="#7f8c9b" mt={0.5}>{k.sub}</Text>
            </Box>
          ))}
        </SimpleGrid>

        {/* Live OT Availability Strip */}
        <Card {...CARD_BOX}>
          <CardHeader py={3} pb={1}>
            <Heading size="xs" color="#2c3e50">
              <Icon as={FaHospital} mr={2} color="#1a73e8" />
              Current Operating Theatre Rooms Availability (Hospital #{hospitalId})
            </Heading>
          </CardHeader>
          <CardBody pt={2}>
            {(dashboard.rooms_snapshot || []).length === 0 ? (
              <Text fontSize="xs" color="gray.500">
                No rooms configured with Room Type "Operation Theater" in Room Master for this hospital.
              </Text>
            ) : (
              <HStack spacing={3} wrap="wrap">
                {dashboard.rooms_snapshot.map((r) => (
                  <Box key={r.room_id} p={2.5} borderWidth="1px" borderRadius="md" minW="210px" bg="gray.50">
                    <Flex justify="space-between" align="center" mb={1}>
                      <Text fontWeight="bold" fontSize="xs">{r.room_name} ({r.room_code})</Text>
                      <Badge colorScheme={r.operational_status === 'Available' ? 'green' : r.operational_status === 'In-Use' ? 'orange' : 'red'}>
                        {r.operational_status}
                      </Badge>
                    </Flex>
                    <Text fontSize="2xs" color="gray.600">
                      {r.ot_type} • {r.is_24x7 ? '24x7' : `${r.operating_start_time || '--'} to ${r.operating_end_time || '--'}`}
                    </Text>
                  </Box>
                ))}
              </HStack>
            )}
          </CardBody>
        </Card>

        {reportsError && (
          <Alert status="warning" borderRadius="md" mb={4}>
            <AlertIcon />
            {reportsError}
          </Alert>
        )}

        {loading ? (
          <Flex justify="center" py={14}>
            <Spinner size="md" color="#1a73e8" />
          </Flex>
        ) : (
          <Card {...CARD_BOX}>
            <CardBody p={3}>
              <Tabs colorScheme="blue" variant="enclosed">
                <TabList bg="#fafbfc" borderBottom="1px solid #e8ecf1" overflowX="auto">
                  <Tab fontSize="sm"><Icon as={FaClock} mr={2} /> OT Utilization</Tab>
                  <Tab fontSize="sm"><Icon as={FaStethoscope} mr={2} /> Surgery Reports</Tab>
                  <Tab fontSize="sm"><Icon as={FaCubes} mr={2} /> Operational & Implants</Tab>
                  <Tab fontSize="sm"><Icon as={FaFileInvoiceDollar} mr={2} /> Billing References</Tab>
                  <Tab fontSize="sm"><Icon as={FaUserShield} mr={2} /> OT RBAC Permissions</Tab>
                </TabList>

                <TabPanels>
                  {/* TAB 1: OT UTILIZATION */}
                  <TabPanel>
                    <VStack spacing={5} align="stretch">
                      <Box>
                        <Heading size="xs" mb={2} color="blue.800">OT-Wise Utilization & Duration</Heading>
                        <Table size="xs" variant="simple">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th {...TH_STYLE}>OT Room</Th>
                              <Th {...TH_STYLE}>OT Type</Th>
                              <Th {...TH_STYLE}>Operational Status</Th>
                              <Th {...TH_STYLE} isNumeric>Bookings</Th>
                              <Th {...TH_STYLE} isNumeric>Completed</Th>
                              <Th {...TH_STYLE} isNumeric>Booked Mins</Th>
                              <Th {...TH_STYLE} isNumeric>Actual Mins</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(utilization.ot_wise || []).map((r) => (
                              <Tr key={r.room_id}>
                                <Td fontWeight="bold">{r.room_name} ({r.room_code})</Td>
                                <Td>{r.ot_type}</Td>
                                <Td><Badge colorScheme={r.operational_status === 'Available' ? 'green' : 'orange'}>{r.operational_status}</Badge></Td>
                                <Td isNumeric>{r.total_bookings}</Td>
                                <Td isNumeric>{r.completed_count}</Td>
                                <Td isNumeric>{r.total_booked_minutes}</Td>
                                <Td isNumeric fontWeight="bold">{r.total_actual_minutes}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>

                      <Divider />

                      <Box>
                        <Heading size="xs" mb={2} color="teal.800">Date-Wise Utilization & Occupied Periods</Heading>
                        <Table size="xs" variant="simple">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th {...TH_STYLE}>Date</Th>
                              <Th {...TH_STYLE} isNumeric>Total Bookings</Th>
                              <Th {...TH_STYLE} isNumeric>Completed</Th>
                              <Th {...TH_STYLE} isNumeric>Cancelled</Th>
                              <Th {...TH_STYLE} isNumeric>Booked Mins</Th>
                              <Th {...TH_STYLE} isNumeric>Actual Mins</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(utilization.date_wise || []).map((d, i) => (
                              <Tr key={i}>
                                <Td>{new Date(d.utilization_date).toLocaleDateString()}</Td>
                                <Td isNumeric>{d.total_bookings}</Td>
                                <Td isNumeric>{d.completed_count}</Td>
                                <Td isNumeric>{d.cancelled_count}</Td>
                                <Td isNumeric>{d.booked_minutes}</Td>
                                <Td isNumeric>{d.actual_minutes}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                    </VStack>
                  </TabPanel>

                  {/* TAB 2: SURGERY REPORTS */}
                  <TabPanel>
                    <VStack spacing={5} align="stretch">
                      <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={4}>
                        <Box border="1px solid #e8ecf1" borderRadius="8px" p={3}>
                          <Heading size="xs" mb={2} color="#2c3e50">Surgery-Wise</Heading>
                          <Table size="xs">
                            <Thead bg="#fafbfc"><Tr><Th {...TH_STYLE}>Surgery</Th><Th {...TH_STYLE} isNumeric>Total</Th><Th {...TH_STYLE} isNumeric>Done</Th><Th {...TH_STYLE} isNumeric>Avg Min</Th></Tr></Thead>
                            <Tbody>
                              {(surgeryReports.surgery_wise || []).map((s, i) => (
                                <Tr key={i}><Td>{s.surgery_name}</Td><Td isNumeric>{s.total_cases}</Td><Td isNumeric>{s.completed_cases}</Td><Td isNumeric>{s.avg_actual_minutes || '-'}</Td></Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                        <Box border="1px solid #e8ecf1" borderRadius="8px" p={3}>
                          <Heading size="xs" mb={2} color="#2c3e50">Surgeon-Wise</Heading>
                          <Table size="xs">
                            <Thead bg="#fafbfc"><Tr><Th {...TH_STYLE}>Surgeon</Th><Th {...TH_STYLE} isNumeric>Total</Th><Th {...TH_STYLE} isNumeric>Done</Th><Th {...TH_STYLE} isNumeric>Avg Min</Th></Tr></Thead>
                            <Tbody>
                              {(surgeryReports.surgeon_wise || []).map((s, i) => (
                                <Tr key={i}><Td>{s.surgeon_name}</Td><Td isNumeric>{s.total_cases}</Td><Td isNumeric>{s.completed_cases}</Td><Td isNumeric>{s.avg_actual_minutes || '-'}</Td></Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                        <Box border="1px solid #e8ecf1" borderRadius="8px" p={3}>
                          <Heading size="xs" mb={2} color="#2c3e50">Specialty-Wise</Heading>
                          <Table size="xs">
                            <Thead bg="#fafbfc"><Tr><Th {...TH_STYLE}>Specialty</Th><Th {...TH_STYLE} isNumeric>Total</Th><Th {...TH_STYLE} isNumeric>Done</Th><Th {...TH_STYLE} isNumeric>Cancel</Th></Tr></Thead>
                            <Tbody>
                              {(surgeryReports.specialty_wise || []).map((s, i) => (
                                <Tr key={i}><Td>{s.specialty}</Td><Td isNumeric>{s.total_cases}</Td><Td isNumeric>{s.completed_cases}</Td><Td isNumeric>{s.cancelled_cases}</Td></Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      </SimpleGrid>

                      <Box>
                        <Heading size="xs" mb={2}>Completed & Cancelled Surgeries Ledger</Heading>
                        <Table size="xs" variant="simple">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th {...TH_STYLE}>Patient &amp; UMR</Th>
                              <Th {...TH_STYLE}>Surgery &amp; Specialty</Th>
                              <Th {...TH_STYLE}>Surgeon / OT</Th>
                              <Th {...TH_STYLE}>Scheduled Date</Th>
                              <Th {...TH_STYLE}>Status &amp; Outcome</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(surgeryReports.completed_and_cancelled || []).map((c) => (
                              <Tr key={c.schedule_id}>
                                <Td>{c.patient_name} ({c.umr_no})</Td>
                                <Td>{c.surgery_name} — {c.specialty}</Td>
                                <Td>{c.surgeon_name || '-'} / {c.room_name || '-'}</Td>
                                <Td>{new Date(c.scheduled_start_time).toLocaleString()}</Td>
                                <Td>
                                  <Badge colorScheme={c.schedule_status === 'Completed' ? 'green' : 'red'}>{c.schedule_status}</Badge>{' '}
                                  {c.outcome || c.status_reason || ''}
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                    </VStack>
                  </TabPanel>

                  {/* TAB 3: OPERATIONAL REPORTS */}
                  <TabPanel>
                    <VStack spacing={5} align="stretch">
                      <Box>
                        <Heading size="xs" mb={2} color="blue.800">Implant Traceability & Consumables Used</Heading>
                        <Table size="xs" variant="simple">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th {...TH_STYLE}>Patient &amp; Surgery</Th>
                              <Th {...TH_STYLE}>Item / Implant</Th>
                              <Th {...TH_STYLE}>Serial &amp; Implant Details</Th>
                              <Th {...TH_STYLE}>Batch &amp; Expiry</Th>
                              <Th {...TH_STYLE} isNumeric>Qty</Th>
                              <Th {...TH_STYLE}>Status / Movement</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(operational.consumables_used || []).map((u) => (
                              <Tr key={u.usage_id}>
                                <Td>{u.patient_name} ({u.umr_no}) — {u.surgery_name}</Td>
                                <Td fontWeight="medium">{u.item_name}</Td>
                                <Td>{u.serial_number || '-'}</Td>
                                <Td>{u.batch_no || '-'} ({u.expiry_date || '-'})</Td>
                                <Td isNumeric>{u.quantity}</Td>
                                <Td><Badge colorScheme={u.consumption_status === 'Consumed' ? 'green' : 'gray'}>{u.consumption_status}</Badge> {u.movement_id ? `#${u.movement_id}` : ''}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>

                      <Divider />

                      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
                        <Box border="1px solid #e8ecf1" borderRadius="8px" p={3}>
                          <Heading size="xs" mb={2} color="#2c3e50">Recovery Duration &amp; Status</Heading>
                          <Table size="xs">
                            <Thead bg="#fafbfc"><Tr><Th {...TH_STYLE}>Patient</Th><Th {...TH_STYLE}>Status</Th><Th {...TH_STYLE} isNumeric>Duration (Min)</Th></Tr></Thead>
                            <Tbody>
                              {(operational.recovery_duration || []).map((r) => (
                                <Tr key={r.recovery_id}>
                                  <Td>{r.patient_name} ({r.umr_no})</Td>
                                  <Td><Badge>{r.recovery_status}</Badge></Td>
                                  <Td isNumeric fontWeight="bold">{r.recovery_duration_minutes ?? '-'}</Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>

                        <Box border="1px solid #e8ecf1" borderRadius="8px" p={3}>
                          <Heading size="xs" mb={2} color="#2c3e50">Patient Transfer History</Heading>
                          <Table size="xs">
                            <Thead bg="#fafbfc"><Tr><Th {...TH_STYLE}>Patient</Th><Th {...TH_STYLE}>From → To</Th><Th {...TH_STYLE}>Time</Th></Tr></Thead>
                            <Tbody>
                              {(operational.patient_transfer_history || []).map((t) => (
                                <Tr key={t.transfer_record_id}>
                                  <Td>{t.patient_name}</Td>
                                  <Td>{t.from_location_text} → <b>{t.to_location_text}</b></Td>
                                  <Td>{new Date(t.transfer_time).toLocaleString()}</Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      </SimpleGrid>
                    </VStack>
                  </TabPanel>

                  {/* TAB 4: EXISTING BILLING REFERENCES */}
                  <TabPanel>
                    <Heading size="xs" mb={2} color="teal.800">
                      Existing Patient Billing References for Surgery Services & Traceable Consumed Items
                    </Heading>
                    <Table size="xs" variant="simple">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th {...TH_STYLE}>Invoice # &amp; Date</Th>
                          <Th {...TH_STYLE}>Patient</Th>
                          <Th {...TH_STYLE}>Surgery / Service Line</Th>
                          <Th {...TH_STYLE}>Category</Th>
                          <Th {...TH_STYLE} isNumeric>Line Total</Th>
                          <Th {...TH_STYLE}>Payment Status</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {billingRefs.length === 0 ? (
                          <Tr><Td colSpan={6} textAlign="center" py={4} color="gray.500">No linked surgery invoices found.</Td></Tr>
                        ) : (
                          billingRefs.map((b) => (
                            <Tr key={b.link_id}>
                              <Td fontWeight="bold">{b.invoice_number} ({new Date(b.invoice_date).toLocaleDateString()})</Td>
                              <Td>{b.patient_name} ({b.umr_no})</Td>
                              <Td>{b.service_name || b.surgery_name}</Td>
                              <Td><Badge colorScheme="purple">{b.charge_category}</Badge></Td>
                              <Td isNumeric fontWeight="bold">₹{Number(b.line_total).toLocaleString()}</Td>
                              <Td>
                                <Badge colorScheme={b.is_paid ? 'green' : 'orange'}>{b.is_paid ? `PAID (${b.payment_mode || 'Settled'})` : 'UNPAID'}</Badge>
                              </Td>
                            </Tr>
                          ))
                        )}
                      </Tbody>
                    </Table>
                  </TabPanel>

                  {/* TAB 5: RBAC PERMISSIONS MATRIX */}
                  <TabPanel>
                    <VStack spacing={4} align="stretch">
                      <Alert status="info" borderRadius="md" fontSize="xs">
                        <AlertIcon />
                        Hospital-scoped Role Permissions controlling access across OT Dashboard, Masters, Scheduling, Pre-Op, Intra-Op, Recovery, Transfers & Reports. Only Hospital Administrators may modify permissions.
                      </Alert>
                      <Box overflowX="auto">
                        <Table size="xs" variant="simple">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th {...TH_STYLE} minW="130px">Role</Th>
                              {(rbacMatrix.permissions || []).map((p) => (
                                <Th {...TH_STYLE} key={p.code} textAlign="center" fontSize="10px" maxW="110px" whiteSpace="normal">
                                  {p.label}
                                </Th>
                              ))}
                              {isAdmin && <Th {...TH_STYLE}>Save</Th>}
                            </Tr>
                          </Thead>
                          <Tbody>
                            {(rbacMatrix.roles || []).map((roleObj) => (
                              <Tr key={roleObj.role_name}>
                                <Td fontWeight="bold">{roleObj.role_name}</Td>
                                {(rbacMatrix.permissions || []).map((p) => (
                                  <Td key={p.code} textAlign="center">
                                    <Checkbox
                                      size="sm"
                                      isDisabled={!isAdmin}
                                      isChecked={Boolean(roleObj.permissions?.[p.code])}
                                      onChange={() => handleTogglePerm(roleObj.role_name, p.code)}
                                    />
                                  </Td>
                                ))}
                                {isAdmin && (
                                  <Td>
                                    <Button
                                      size="xs"
                                      colorScheme="blue"
                                      isLoading={savingRole === roleObj.role_name}
                                      onClick={() => handleSaveRolePermissions(roleObj)}
                                    >
                                      Save
                                    </Button>
                                  </Td>
                                )}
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
    </Box>
  );
};

export default OtDashboardReports;
