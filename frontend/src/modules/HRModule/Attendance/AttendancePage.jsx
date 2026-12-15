import { useState, useEffect, useCallback } from "react";
import {
  Box, Heading, Table, Thead, Tbody, Tr, Th, Td, Badge, Button, Select,
  Input, HStack, VStack, Text, useToast, Spinner, Flex, IconButton,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, useDisclosure, Tooltip, TableContainer,
} from "@chakra-ui/react";
import { FiSave, FiRefreshCw, FiCalendar } from "react-icons/fi";
import { api } from "../../../utils/api";

const STATUS_OPTIONS = ["Present", "Absent", "Late", "Half-day", "On-Leave"];

const STATUS_COLOR = {
  Present:    "green",
  Absent:     "red",
  Late:       "yellow",
  "Half-day": "orange",
  "On-Leave": "blue",
};

export default function AttendancePage() {
  const toast   = useToast();
  const today   = new Date().toLocaleDateString("en-CA");
  const [date,  setDate]       = useState(today);
  const [rows,  setRows]       = useState([]);
  const [loading, setLoading]  = useState(false);
  const [saving,  setSaving]   = useState(false);

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/attendance/today`);
      // if date selected differs from today, use date endpoint
      let data = res.data.data;
      if (date !== today) {
        const res2 = await api.get(`/attendance/date/${date}`);
        // merge: for employees without record on that date, default Absent
        const empRes = await api.get("/employees");
        const empList = Array.isArray(empRes.data.employees) ? empRes.data.employees : [];
        const indexed = {};
        (res2.data.data || []).forEach(r => { indexed[r.employee_id] = r; });
        data = empList.map(e => indexed[e.employee_id] || {
          employee_id: e.employee_id,
          first_name:  e.first_name,
          last_name:   e.last_name,
          department:  e.department,
          designation: e.designation,
          status:      "Absent",
        });
      }
      setRows(data.map(r => ({ ...r, _dirty: false })));
    } catch {
      toast({ title: "Failed to load attendance", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  }, [date, today]);

  useEffect(() => { fetchAttendance(); }, [fetchAttendance]);

  const handleStatusChange = (idx, value) => {
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, status: value, _dirty: true } : r));
  };

  const handleNoteChange = (idx, value) => {
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, notes: value, _dirty: true } : r));
  };

  const saveAll = async () => {
    const dirty = rows.filter(r => r._dirty);
    if (dirty.length === 0) {
      toast({ title: "No changes to save", status: "info", duration: 1500 });
      return;
    }
    setSaving(true);
    try {
      await api.post("/attendance/bulk", {
        date,
        records: dirty.map(r => ({
          employee_id: r.employee_id,
          status:      r.status,
          notes:       r.notes || "",
        })),
      });
      toast({ title: `Saved attendance for ${dirty.length} employee(s)`, status: "success", duration: 2000 });
      setRows(prev => prev.map(r => ({ ...r, _dirty: false })));
    } catch {
      toast({ title: "Failed to save attendance", status: "error", duration: 2000 });
    } finally {
      setSaving(false);
    }
  };

  const counts = rows.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <Box p={6}>
      <Flex justify="space-between" align="center" mb={4} flexWrap="wrap" gap={3}>
        <Heading size="md">Attendance Management</Heading>
        <HStack>
          <Input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            w="180px"
            size="sm"
          />
          <Tooltip label="Refresh">
            <IconButton icon={<FiRefreshCw />} size="sm" onClick={fetchAttendance} aria-label="refresh" />
          </Tooltip>
          <Button
            leftIcon={<FiSave />}
            colorScheme="blue"
            size="sm"
            onClick={saveAll}
            isLoading={saving}
          >
            Save All
          </Button>
        </HStack>
      </Flex>

      {/* Summary badges */}
      <HStack mb={4} flexWrap="wrap" gap={2}>
        {STATUS_OPTIONS.map(s => (
          <Badge key={s} colorScheme={STATUS_COLOR[s]} px={3} py={1} borderRadius="full" fontSize="sm">
            {s}: {counts[s] || 0}
          </Badge>
        ))}
        <Badge colorScheme="gray" px={3} py={1} borderRadius="full" fontSize="sm">
          Total: {rows.length}
        </Badge>
      </HStack>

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
                <Th>Designation</Th>
                <Th>Status</Th>
                <Th>Notes</Th>
              </Tr>
            </Thead>
            <Tbody>
              {rows.length === 0 ? (
                <Tr>
                  <Td colSpan={6} textAlign="center" color="gray.400" py={8}>
                    No employees found
                  </Td>
                </Tr>
              ) : rows.map((row, idx) => (
                <Tr key={row.employee_id} bg={row._dirty ? "yellow.50" : undefined}>
                  <Td>{idx + 1}</Td>
                  <Td fontWeight="medium">{row.first_name} {row.last_name}</Td>
                  <Td color="gray.600">{row.department || "—"}</Td>
                  <Td color="gray.600">{row.designation || "—"}</Td>
                  <Td>
                    <Select
                      size="xs"
                      value={row.status || "Absent"}
                      onChange={e => handleStatusChange(idx, e.target.value)}
                      w="130px"
                      borderColor={`${STATUS_COLOR[row.status || "Absent"]}.400`}
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </Select>
                  </Td>
                  <Td>
                    <Input
                      size="xs"
                      placeholder="optional note"
                      value={row.notes || ""}
                      onChange={e => handleNoteChange(idx, e.target.value)}
                      w="200px"
                    />
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
