import React, { useState, useEffect } from 'react';
import {
  Box, VStack, HStack, Text, Card, CardBody, Container, Heading, Flex,
  Button, useToast, Table, Thead, Tbody, Tr, Th, Td, Input, Select,
  Grid, Spinner, Badge, Tabs, TabList, TabPanels, Tab, TabPanel,
  NumberInput, NumberInputField, NumberInputStepper, NumberIncrementStepper,
  NumberDecrementStepper, Divider, Alert, AlertIcon,
} from '@chakra-ui/react';

const BaseUrl = import.meta.env.VITE_API_URL;
import { useAuth } from "../../../context/AuthContext";
import { employeeAPI } from "../../../utils/api";

const LeaveCreditPage = () => {
  const toast = useToast();
  const { user } = useAuth();

  const [employees, setEmployees] = useState([]);
  const [balances, setBalances] = useState([]);
  const [loadingEmps, setLoadingEmps] = useState(true);
  const [loadingBal, setLoadingBal] = useState(true);
  const [creditingAll, setCreditingAll] = useState(false);
  const [creditingEmp, setCreditingEmp] = useState(false);

  // Bulk credit form
  const [bulkForm, setBulkForm] = useState({ sick_leave: 12, earned_leave: 15, optional_holiday: 2, year: new Date().getFullYear() });

  // Individual credit form
  const [empForm, setEmpForm] = useState({ employee_id: '', sick_leave: 12, earned_leave: 15, optional_holiday: 2 });

  const hospital_id = user?.hospital_id;

  useEffect(() => {
    fetchEmployees();
    fetchBalances();
  }, []);

  const fetchEmployees = async () => {
    setLoadingEmps(true);
    try {
      const res = await employeeAPI.getAllEmployees(hospital_id);
      setEmployees(res.data?.employees || res.data || res || []);
    } catch {
      setEmployees([]);
    } finally {
      setLoadingEmps(false);
    }
  };

  const fetchBalances = async () => {
    setLoadingBal(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${BaseUrl}/payroll/leave-balances`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setBalances(Array.isArray(data.data) ? data.data : []);
    } catch {
      setBalances([]);
    } finally {
      setLoadingBal(false);
    }
  };

  const handleCreditAll = async () => {
    if (!window.confirm(`Credit leaves to ALL employees for ${bulkForm.year}?\n\nSL: ${bulkForm.sick_leave} | EL: ${bulkForm.earned_leave} | OH: ${bulkForm.optional_holiday}\n\nThis will overwrite existing balances.`)) return;
    setCreditingAll(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${BaseUrl}/leaves/credit-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(bulkForm),
      });
      const data = await res.json();
      if (data.success) {
        toast({ title: `Leaves credited to ${data.credited} employees`, status: 'success', duration: 3000, isClosable: true });
        fetchBalances();
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      toast({ title: 'Failed to credit leaves', description: error.message, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setCreditingAll(false);
    }
  };

  const handleCreditEmployee = async () => {
    if (!empForm.employee_id) {
      toast({ title: 'Select an employee', status: 'warning', duration: 2000, isClosable: true });
      return;
    }
    setCreditingEmp(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${BaseUrl}/leaves/credit-employee`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(empForm),
      });
      const data = await res.json();
      if (data.success) {
        toast({ title: 'Leave balance updated successfully', status: 'success', duration: 3000, isClosable: true });
        setEmpForm(f => ({ ...f, employee_id: '' }));
        fetchBalances();
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      toast({ title: 'Failed to update balance', description: error.message, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setCreditingEmp(false);
    }
  };

  const selectedEmp = employees.find(e => String(e.employee_id) === String(empForm.employee_id));

  return (
    <Container maxW="6xl" py={8}>
      <VStack spacing={6} align="stretch">
        <Flex justify="space-between" align="center">
          <VStack align="start" spacing={1}>
            <Heading size="lg" color="gray.700">Leave Credit Management</Heading>
            <Text color="gray.500">Credit SL / EL / OH balances to employees</Text>
          </VStack>
          <Button colorScheme="blue" variant="outline" onClick={fetchBalances}>Refresh</Button>
        </Flex>

        <Tabs variant="enclosed" colorScheme="teal">
          <TabList>
            <Tab>Credit to All Employees</Tab>
            <Tab>Credit to Individual</Tab>
            <Tab>Current Balances</Tab>
          </TabList>

          <TabPanels>
            {/* ── Tab 1: Bulk Credit ── */}
            <TabPanel>
              <Card>
                <CardBody>
                  <VStack spacing={5} align="stretch">
                    <Alert status="info" borderRadius="md">
                      <AlertIcon />
                      This will set leave balances for <strong>all active employees</strong>. Existing balances will be overwritten.
                    </Alert>

                    <Grid templateColumns="repeat(4, 1fr)" gap={4}>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" mb={1}>Year</Text>
                        <Input
                          type="number"
                          value={bulkForm.year}
                          onChange={(e) => setBulkForm(f => ({ ...f, year: Number(e.target.value) }))}
                        />
                      </Box>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" mb={1}>SL — Sick Leave (days)</Text>
                        <NumberInput
                          min={0}
                          value={bulkForm.sick_leave}
                          onChange={(val) => setBulkForm(f => ({ ...f, sick_leave: Number(val) }))}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </Box>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" mb={1}>EL — Earned Leave (days)</Text>
                        <NumberInput
                          min={0}
                          value={bulkForm.earned_leave}
                          onChange={(val) => setBulkForm(f => ({ ...f, earned_leave: Number(val) }))}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </Box>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" mb={1}>OH — Optional Holiday (days)</Text>
                        <NumberInput
                          min={0}
                          value={bulkForm.optional_holiday}
                          onChange={(val) => setBulkForm(f => ({ ...f, optional_holiday: Number(val) }))}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </Box>
                    </Grid>

                    <HStack justify="flex-end">
                      <Button
                        colorScheme="teal"
                        size="lg"
                        onClick={handleCreditAll}
                        isLoading={creditingAll}
                        loadingText="Crediting..."
                      >
                        Credit to All Employees
                      </Button>
                    </HStack>
                  </VStack>
                </CardBody>
              </Card>
            </TabPanel>

            {/* ── Tab 2: Individual Credit ── */}
            <TabPanel>
              <Card>
                <CardBody>
                  <VStack spacing={5} align="stretch">
                    <Box>
                      <Text fontSize="sm" fontWeight="medium" mb={1}>Select Employee</Text>
                      {loadingEmps ? (
                        <Spinner size="sm" />
                      ) : (
                        <Select
                          placeholder="Choose an employee..."
                          value={empForm.employee_id}
                          onChange={(e) => {
                            const emp = employees.find(em => String(em.employee_id) === e.target.value);
                            setEmpForm(f => ({ ...f, employee_id: e.target.value }));
                            if (emp) {
                              // Pre-fill from existing balance if available
                              const bal = balances.find(b => String(b.employee_id) === e.target.value);
                              if (bal) {
                                setEmpForm(f => ({
                                  ...f,
                                  employee_id: e.target.value,
                                  sick_leave: Number(bal.sick_leave),
                                  earned_leave: Number(bal.earned_leave),
                                  optional_holiday: Number(bal.optional_holiday),
                                }));
                              }
                            }
                          }}
                        >
                          {employees.map(emp => (
                            <option key={emp.employee_id} value={emp.employee_id}>
                              {emp.first_name} {emp.last_name} — {emp.department} ({emp.designation})
                            </option>
                          ))}
                        </Select>
                      )}
                    </Box>

                    {selectedEmp && (
                      <Card variant="outline" bg="teal.50">
                        <CardBody py={3}>
                          <HStack spacing={6}>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Employee</Text>
                              <Text fontWeight="medium">{selectedEmp.first_name} {selectedEmp.last_name}</Text>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Department</Text>
                              <Text fontWeight="medium">{selectedEmp.department}</Text>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Designation</Text>
                              <Text fontWeight="medium">{selectedEmp.designation}</Text>
                            </Box>
                          </HStack>
                        </CardBody>
                      </Card>
                    )}

                    <Divider />

                    <Grid templateColumns="repeat(3, 1fr)" gap={6}>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" mb={1}>SL — Sick Leave (days)</Text>
                        <NumberInput
                          min={0}
                          value={empForm.sick_leave}
                          onChange={(val) => setEmpForm(f => ({ ...f, sick_leave: Number(val) }))}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </Box>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" mb={1}>EL — Earned Leave (days)</Text>
                        <NumberInput
                          min={0}
                          value={empForm.earned_leave}
                          onChange={(val) => setEmpForm(f => ({ ...f, earned_leave: Number(val) }))}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </Box>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" mb={1}>OH — Optional Holiday (days)</Text>
                        <NumberInput
                          min={0}
                          value={empForm.optional_holiday}
                          onChange={(val) => setEmpForm(f => ({ ...f, optional_holiday: Number(val) }))}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </Box>
                    </Grid>

                    <HStack justify="flex-end">
                      <Button
                        colorScheme="teal"
                        size="lg"
                        onClick={handleCreditEmployee}
                        isLoading={creditingEmp}
                        loadingText="Saving..."
                        isDisabled={!empForm.employee_id}
                      >
                        Save Balance
                      </Button>
                    </HStack>
                  </VStack>
                </CardBody>
              </Card>
            </TabPanel>

            {/* ── Tab 3: Current Balances ── */}
            <TabPanel>
              {loadingBal ? (
                <Flex justify="center" py={10}><Spinner size="xl" color="teal.500" /></Flex>
              ) : balances.length === 0 ? (
                <Text textAlign="center" color="gray.500" py={8}>No leave balances found. Credit leaves to populate.</Text>
              ) : (
                <Box overflowX="auto">
                  <Table variant="simple" size="sm">
                    <Thead>
                      <Tr>
                        <Th>Employee</Th>
                        <Th>Department</Th>
                        <Th isNumeric>SL Remaining</Th>
                        <Th isNumeric>EL Remaining</Th>
                        <Th isNumeric>OH Remaining</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {balances.map((b) => (
                        <Tr key={b.employee_id} _hover={{ bg: 'gray.50' }}>
                          <Td fontWeight="medium">{b.first_name} {b.last_name}</Td>
                          <Td>{b.department}</Td>
                          <Td isNumeric>
                            <Badge colorScheme={Number(b.sick_leave) > 0 ? 'orange' : 'red'}>
                              {b.sick_leave}
                            </Badge>
                          </Td>
                          <Td isNumeric>
                            <Badge colorScheme={Number(b.earned_leave) > 0 ? 'green' : 'red'}>
                              {b.earned_leave}
                            </Badge>
                          </Td>
                          <Td isNumeric>
                            <Badge colorScheme={Number(b.optional_holiday) > 0 ? 'purple' : 'red'}>
                              {b.optional_holiday}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </VStack>
    </Container>
  );
};

export default LeaveCreditPage;
