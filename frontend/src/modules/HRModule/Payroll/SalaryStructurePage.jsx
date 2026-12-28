import { useState, useEffect } from "react";
import {
  Box, Heading, Table, Thead, Tbody, Tr, Th, Td, Button, Input,
  HStack, VStack, useToast, Spinner, Flex, TableContainer, Text,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, useDisclosure, FormControl, FormLabel, NumberInput,
  NumberInputField, Select, SimpleGrid,
} from "@chakra-ui/react";
import { FiEdit2, FiPlus } from "react-icons/fi";
import { api } from "../../../utils/api";

const empty = { employee_id: "", basic: "", hra: "", allowances: "", deductions: "", effective_from: "", pf_applicable: true, esi_applicable: true, uan: "", esi_no: "", pan: "", fee_share_pct: "" };

export default function SalaryStructurePage() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [structures, setStructures] = useState([]);
  const [employees,  setEmployees]  = useState([]);
  const [loading,    setLoading]    = useState(false);
  const [saving,     setSaving]     = useState(false);
  const [form,       setForm]       = useState(empty);
  const [search,     setSearch]     = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sRes, eRes] = await Promise.all([
        api.get("/payroll/salary-structure"),
        api.get("/employees"),
      ]);
      setStructures(sRes.data.data || []);
      setEmployees(Array.isArray(eRes.data.employees) ? eRes.data.employees : []);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const openAdd = () => { setForm({ ...empty, effective_from: new Date().toLocaleDateString("en-CA") }); onOpen(); };
  const openEdit = (s) => {
    setForm({
      employee_id:   s.employee_id,
      basic:         s.basic,
      hra:           s.hra,
      allowances:    s.allowances,
      deductions:    s.deductions,
      effective_from:s.effective_from?.split("T")[0] || "",
      pf_applicable: s.pf_applicable !== false, esi_applicable: s.esi_applicable !== false,
      uan: s.uan || "", esi_no: s.esi_no || "", pan: s.pan || "", fee_share_pct: s.fee_share_pct ?? "",
    });
    onOpen();
  };

  const handleSave = async () => {
    if (!form.employee_id || !form.basic) {
      toast({ title: "Employee and basic salary are required", status: "warning", duration: 2000 });
      return;
    }
    setSaving(true);
    try {
      await api.post("/payroll/salary-structure", form);
      toast({ title: "Salary structure saved", status: "success", duration: 2000 });
      onClose();
      fetchData();
    } catch {
      toast({ title: "Failed to save", status: "error", duration: 2000 });
    } finally {
      setSaving(false);
    }
  };

  const gross = (f) => Number(f.basic || 0) + Number(f.hra || 0) + Number(f.allowances || 0);
  const net   = (f) => gross(f) - Number(f.deductions || 0);

  const filtered = structures.filter(s =>
    `${s.first_name} ${s.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
    (s.department || "").toLowerCase().includes(search.toLowerCase())
  );

  // Employees without a salary structure (for new entry dropdown)
  const structuredIds = new Set(structures.map(s => s.employee_id));
  const unstructured  = employees.filter(e => !structuredIds.has(e.employee_id));

  return (
    <Box p={6}>
      <Flex justify="space-between" align="center" mb={4} flexWrap="wrap" gap={3}>
        <Heading size="md">Salary Structures</Heading>
        <HStack>
          <Input
            placeholder="Search employee / dept..."
            size="sm"
            w="220px"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <Button leftIcon={<FiPlus />} colorScheme="blue" size="sm" onClick={openAdd}>
            Add Structure
          </Button>
        </HStack>
      </Flex>

      {loading ? (
        <Flex justify="center" py={10}><Spinner size="lg" /></Flex>
      ) : (
        <TableContainer borderRadius="md" border="1px solid" borderColor="gray.200" shadow="sm">
          <Table size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>#</Th>
                <Th>Employee</Th>
                <Th>Department</Th>
                <Th isNumeric>Basic</Th>
                <Th isNumeric>HRA</Th>
                <Th isNumeric>Allowances</Th>
                <Th isNumeric>Deductions</Th>
                <Th isNumeric>Gross</Th>
                <Th isNumeric>Net</Th>
                <Th>Effective From</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {filtered.length === 0 ? (
                <Tr>
                  <Td colSpan={11} textAlign="center" color="gray.400" py={8}>
                    No salary structures found
                  </Td>
                </Tr>
              ) : filtered.map((s, i) => (
                <Tr key={s.structure_id}>
                  <Td>{i + 1}</Td>
                  <Td fontWeight="medium">{s.first_name} {s.last_name}</Td>
                  <Td color="gray.600">{s.department || "—"}</Td>
                  <Td isNumeric>₹{Number(s.basic).toLocaleString("en-IN")}</Td>
                  <Td isNumeric>₹{Number(s.hra).toLocaleString("en-IN")}</Td>
                  <Td isNumeric>₹{Number(s.allowances).toLocaleString("en-IN")}</Td>
                  <Td isNumeric color="red.500">₹{Number(s.deductions).toLocaleString("en-IN")}</Td>
                  <Td isNumeric fontWeight="medium">
                    ₹{(Number(s.basic)+Number(s.hra)+Number(s.allowances)).toLocaleString("en-IN")}
                  </Td>
                  <Td isNumeric fontWeight="bold" color="green.600">
                    ₹{(Number(s.basic)+Number(s.hra)+Number(s.allowances)-Number(s.deductions)).toLocaleString("en-IN")}
                  </Td>
                  <Td fontSize="sm" fontFamily="mono">{s.effective_from?.split("T")[0] || "—"}</Td>
                  <Td>
                    <Button size="xs" leftIcon={<FiEdit2 />} variant="ghost" onClick={() => openEdit(s)}>
                      Edit
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      {/* Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{form.employee_id && structuredIds.has(Number(form.employee_id)) ? "Edit" : "Add"} Salary Structure</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <FormControl isRequired>
                <FormLabel fontSize="sm">Employee</FormLabel>
                <Select
                  size="sm"
                  value={form.employee_id}
                  onChange={e => setForm(f => ({ ...f, employee_id: e.target.value }))}
                  placeholder="Select employee"
                  isDisabled={structuredIds.has(Number(form.employee_id))}
                >
                  {/* show all employees when editing, unstructured when adding */}
                  {(structuredIds.has(Number(form.employee_id))
                    ? structures.filter(s => s.employee_id === Number(form.employee_id))
                    : unstructured
                  ).map(e => (
                    <option key={e.employee_id} value={e.employee_id}>
                      {e.first_name} {e.last_name} — {e.department || "No dept"}
                    </option>
                  ))}
                </Select>
              </FormControl>

              <SimpleGrid columns={2} spacing={3}>
                {[
                  { label: "Basic Salary (₹)", key: "basic", required: true },
                  { label: "HRA (₹)",           key: "hra" },
                  { label: "Allowances (₹)",     key: "allowances" },
                  { label: "Deductions (₹)",     key: "deductions" },
                ].map(({ label, key, required }) => (
                  <FormControl key={key} isRequired={required}>
                    <FormLabel fontSize="sm">{label}</FormLabel>
                    <NumberInput
                      size="sm"
                      min={0}
                      value={form[key]}
                      onChange={val => setForm(f => ({ ...f, [key]: val }))}
                    >
                      <NumberInputField />
                    </NumberInput>
                  </FormControl>
                ))}
              </SimpleGrid>

              <FormControl>
                <FormLabel fontSize="sm">Effective From</FormLabel>
                <Input
                  type="date"
                  size="sm"
                  value={form.effective_from}
                  onChange={e => setForm(f => ({ ...f, effective_from: e.target.value }))}
                />
              </FormControl>

              <SimpleGrid columns={2} spacing={3}>
                <FormControl><FormLabel fontSize="sm">Share of consultation fees (%) for doctors</FormLabel>
                  <NumberInput size="sm" min={0} max={100} value={form.fee_share_pct} onChange={v => setForm(f => ({ ...f, fee_share_pct: v }))}><NumberInputField placeholder="0" /></NumberInput></FormControl>
                <FormControl><FormLabel fontSize="sm">PAN</FormLabel><Input size="sm" maxLength={10} textTransform="uppercase" value={form.pan} onChange={e => setForm(f => ({ ...f, pan: e.target.value.toUpperCase() }))} /></FormControl>
                <FormControl><FormLabel fontSize="sm">PF number (UAN)</FormLabel><Input size="sm" value={form.uan} onChange={e => setForm(f => ({ ...f, uan: e.target.value }))} /></FormControl>
                <FormControl><FormLabel fontSize="sm">ESI number</FormLabel><Input size="sm" value={form.esi_no} onChange={e => setForm(f => ({ ...f, esi_no: e.target.value }))} /></FormControl>
                <FormControl display="flex" alignItems="center"><input type="checkbox" id="pf-a" checked={form.pf_applicable} onChange={e => setForm(f => ({ ...f, pf_applicable: e.target.checked }))} /><FormLabel htmlFor="pf-a" ml={2} mb={0} fontSize="sm">Takes part in PF</FormLabel></FormControl>
                <FormControl display="flex" alignItems="center"><input type="checkbox" id="esi-a" checked={form.esi_applicable} onChange={e => setForm(f => ({ ...f, esi_applicable: e.target.checked }))} /><FormLabel htmlFor="esi-a" ml={2} mb={0} fontSize="sm">Takes part in ESI</FormLabel></FormControl>
              </SimpleGrid>

              <Box bg="blue.50" p={3} borderRadius="md">
                <HStack justify="space-between">
                  <Text fontSize="sm">Gross Salary:</Text>
                  <Text fontWeight="bold">₹{gross(form).toLocaleString("en-IN")}</Text>
                </HStack>
                <HStack justify="space-between">
                  <Text fontSize="sm">Net Salary:</Text>
                  <Text fontWeight="bold" color="green.600">₹{net(form).toLocaleString("en-IN")}</Text>
                </HStack>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
            <Button colorScheme="blue" onClick={handleSave} isLoading={saving}>Save</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
