// src/pages/inventory/IndentApproval.jsx
import React, { useEffect, useState, useRef } from "react";
import {
  Box, Table, Thead, Tbody, Tr, Th, Td,
  VStack, HStack, Heading, Text, Button, Badge, Spinner,
  useToast, Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton, Center, Input,
  SimpleGrid, IconButton, Checkbox, NumberInput, NumberInputField,
  NumberInputStepper, NumberIncrementStepper, NumberDecrementStepper,
  Divider, Card, CardHeader, CardBody, Grid, Tag, TagLabel, TagLeftIcon,
  InputGroup, InputLeftElement, TableContainer, Alert, AlertIcon,
  Progress, Flex, Avatar, Tooltip, useColorModeValue
} from "@chakra-ui/react";
import {
  FiEye, FiCheck, FiX, FiFilter, FiRefreshCw, FiChevronRight,
  FiClock, FiCheckCircle, FiXCircle, FiAlertCircle, FiSearch, FiHash,
  FiPackage, FiUser
} from "react-icons/fi";
import { indentAPI, masterDataAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
const IndentApproval = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isMounted = useRef(true);

  const [loading, setLoading] = useState(true);
  const [indents, setIndents] = useState([]);               // always array
  const [departments, setDepartments] = useState([]);

  const [selectedIndentId, setSelectedIndentId] = useState(null);
  const [details, setDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [selectedItems, setSelectedItems] = useState(new Set());
  const [approveQuantities, setApproveQuantities] = useState({});
  const [remarks, setRemarks] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [filters, setFilters] = useState({
    department_id: "",
    status: "Pending",
  });

  const [stats, setStats] = useState({
    pending: 0, partial: 0, approved: 0, total: 0
  });

  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.600");
  const headerBg = useColorModeValue("blue.50", "blue.900");
  const hospital_id = user?.hospital_id;
  useEffect(() => {
    isMounted.current = true;
    loadInitialData();
    return () => { isMounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const safeArray = (maybe) => {
    if (!maybe) return [];
    if (Array.isArray(maybe)) return maybe;
    // sometimes API returns object with data property
    if (maybe.data && Array.isArray(maybe.data)) return maybe.data;
    // fallback attempt: if it's an object with numeric keys, convert
    try {
      return Object.values(maybe);
    } catch {
      return [];
    }
  };

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [deptRes] = await Promise.all([
        masterDataAPI.getAllDepartments(hospital_id),
      ]);
      if (!isMounted.current) return;
      const deptArr = safeArray(deptRes?.data?.departments || deptRes?.data);
      setDepartments(deptArr);
      await loadList();
    } catch (err) {
      if (!isMounted.current) return;
      toast({ title: "Failed to load data", status: "error", position: "top-right" });
      setLoading(false);
    }
  };

  const loadList = async (overrideFilters) => {
    setLoading(true);
    try {
      const params = overrideFilters ?? filters;
      // "All" status means show Pending+Partial (backend default); send empty string
      const apiParams = { ...params, status: params.status === "All" ? "" : params.status };
      const res = await indentAPI.getApprovalList(apiParams);
      if (!isMounted.current) return;
      const data = safeArray(res?.data?.data || res?.data || []);
      setIndents(data);
      // Stats count across all loaded data (which may be pre-filtered by status)
      const pending = data.filter(i => i.status === 'Pending').length;
      const partial = data.filter(i => i.status === 'Partial').length;
      const approved = data.filter(i => i.status === 'Approved').length;
      setStats({ pending, partial, approved, total: data.length });
    } catch (err) {
      if (!isMounted.current) return;
      toast({ title: "Failed to load list", status: "error", position: "top-right" });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const openDetails = async (indent_id) => {
    setSelectedIndentId(indent_id);
    setLoadingDetails(true);
    setSelectedItems(new Set());
    setApproveQuantities({});
    setRemarks("");
    try {
      const res = await indentAPI.getApprovalDetails(indent_id);
      if (!isMounted.current) return;
      const payload = res?.data || res;
      // backend returns { status:true, indent, items, logs }
      const items = safeArray(payload.items || payload.data?.items || []);
      const logs = safeArray(payload.logs || payload.data?.logs || []);

      setDetails({
        indent: payload.indent || payload.data?.indent || {},
        items,
        logs,
      });

      // Build Set of pending items and approveQuantities map
      const sel = new Set();
      const qtyMap = {};
      for (const it of items) {
        const rid = it.indent_item_id;
        const requested = Number(it.requested_qty ?? 0);
        qtyMap[rid] = requested; // prefill with requested
        // auto-select pending items only
        if (!it.item_status || it.item_status === 'Pending') {
          sel.add(rid);
        }
      }
      setSelectedItems(sel);
      setApproveQuantities(qtyMap);
    } catch (err) {
      if (!isMounted.current) return;
      toast({ title: "Failed to load details", status: "error", position: "top-right" });
    } finally {
      if (isMounted.current) setLoadingDetails(false);
    }
  };

  const closeDetails = () => {
    setSelectedIndentId(null);
    setDetails(null);
    setSelectedItems(new Set());
    setApproveQuantities({});
    setRemarks("");
  };

  const toggleSelectItem = (indent_item_id, item_status) => {
    if (item_status && item_status !== 'Pending') return; // don't allow non-pending
    setSelectedItems(prev => {
      const s = new Set(prev);
      if (s.has(indent_item_id)) s.delete(indent_item_id);
      else s.add(indent_item_id);
      return s;
    });
  };

  const selectAllItems = () => {
    if (!details) return;
    const pendingItems = details.items.filter(it => !it.item_status || it.item_status === 'Pending');
    setSelectedItems(new Set(pendingItems.map(it => it.indent_item_id)));
  };

  const clearSelection = () => setSelectedItems(new Set());

  const setQty = (indent_item_id, value, maxQty) => {
    const numValue = Number(value || 0);
    if (numValue > maxQty) {
      toast({
        title: "Quantity exceeds maximum allowed",
        status: "warning",
        duration: 2000,
        position: "top-right"
      });
      // clamp to max
      setApproveQuantities(prev => ({ ...prev, [indent_item_id]: maxQty }));
      return;
    }
    setApproveQuantities(prev => ({ ...prev, [indent_item_id]: numValue }));
  };

  const validateApproval = () => {
    if (!details) return false;
    if (selectedItems.size === 0) {
      toast({ title: "Select item(s) to approve", status: "warning", position: "top-right" });
      return false;
    }

    for (const id of selectedItems) {
      const item = details.items.find(i => i.indent_item_id === id);
      if (!item) continue;
      const approvedQty = Number(approveQuantities[id] ?? 0);
      if (approvedQty < 0) {
        toast({ title: `Quantity for ${item.item_name} cannot be negative`, status: "error", position: "top-right" });
        return false;
      }
      if (approvedQty > Number(item.requested_qty)) {
        toast({ title: `Quantity for ${item.item_name} exceeds requested`, status: "error", position: "top-right" });
        return false;
      }
      if (approvedQty > Number(item.available_qty ?? 0)) {
        toast({
          title: `Insufficient stock for ${item.item_name}`,
          description: `Available: ${item.available_qty}, Requested: ${approvedQty}`,
          status: "error",
          position: "top-right"
        });
        return false;
      }
    }
    return true;
  };

  const approveSelected = async () => {
    if (!details || !validateApproval()) return;
    const itemsArr = Array.from(selectedItems).map(id => ({
      indent_item_id: id,
      approved_qty: approveQuantities[id] ?? 0
    }));

    try {
      await indentAPI.approve({
        indent_id: details.indent.indent_id,
        remarks,
        items: itemsArr
      });

      toast({ title: "Approval Successful", status: "success", description: `Approved ${itemsArr.length} item(s)`, duration: 3000, position: "top-right" });
      closeDetails();
      await loadList();
    } catch (err) {
      toast({ title: "Approval failed", status: "error", description: err?.response?.data?.detail || err.message, position: "top-right" });
    }
  };

  const approveAll = async () => {
    if (!details) return;
    const pendingItems = details.items.filter(it => !it.item_status || it.item_status === 'Pending');
    if (pendingItems.length === 0) {
      toast({ title: "No pending items to approve", status: "warning", position: "top-right" });
      return;
    }
    // Apply the same stock-availability check that validateApproval enforces
    for (const it of pendingItems) {
      if (Number(it.requested_qty || 0) > Number(it.available_qty ?? 0)) {
        toast({
          title: `Insufficient stock for ${it.item_name}`,
          description: `Available: ${it.available_qty ?? 0}, Requested: ${it.requested_qty}. Use Approve Selected to set a lower qty.`,
          status: "error",
          position: "top-right",
        });
        return;
      }
    }
    const itemsArr = pendingItems.map(it => ({
      indent_item_id: it.indent_item_id,
      approved_qty: Number(it.requested_qty),
    }));
    try {
      await indentAPI.approve({
        indent_id: details.indent.indent_id,
        remarks: remarks || "Approved all pending items",
        items: itemsArr,
      });
      toast({ title: "All Items Approved", status: "success", description: `Approved ${itemsArr.length} item(s)`, duration: 3000, position: "top-right" });
      closeDetails();
      await loadList();
    } catch (err) {
      toast({ title: "Approval failed", status: "error", description: err?.response?.data?.error || err.message, position: "top-right" });
    }
  };

  const rejectSelected = async () => {
    if (!details) return;
    const itemsArr = Array.from(selectedItems).map(id => ({ indent_item_id: id, reason: remarks || 'Rejected by approver' }));
    if (itemsArr.length === 0) {
      toast({ title: "Select item(s) to reject", status: "warning", position: "top-right" });
      return;
    }

    try {
      await indentAPI.reject({
        indent_id: details.indent.indent_id,
        remarks,
        items: itemsArr
      });
      toast({ title: "Items Rejected", status: "success", description: `Rejected ${itemsArr.length} item(s)`, duration: 3000, position: "top-right" });
      closeDetails();
      await loadList();
    } catch (err) {
      toast({ title: "Reject failed", status: "error", position: "top-right" });
    }
  };

  const rejectAll = async () => {
    if (!details) return;
    try {
      await indentAPI.reject({
        indent_id: details.indent.indent_id,
        remarks: remarks || 'All items rejected'
      });
      toast({ title: "All Items Rejected", status: "success", duration: 3000, position: "top-right" });
      closeDetails();
      await loadList();
    } catch (err) {
      toast({ title: "Reject failed", status: "error", position: "top-right" });
    }
  };

  const getStatusColor = (status) => {
    switch ((status || "").toLowerCase()) {
      case 'approved': return 'green';
      case 'pending': return 'orange';
      case 'rejected': return 'red';
      case 'partial': return 'blue';
      default: return 'gray';
    }
  };

  const getStatusIcon = (status) => {
    switch ((status || "").toLowerCase()) {
      case 'approved': return FiCheckCircle;
      case 'pending': return FiClock;
      case 'rejected': return FiXCircle;
      case 'partial': return FiAlertCircle;
      default: return FiClock;
    }
  };

  const filteredIndents = indents.filter(indent =>
    indent.indent_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (indent.department || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    (indent.created_by_name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      <VStack spacing={4} mb={8} align="flex-start">
        <Flex justify="space-between" w="full" align="center">
          <VStack align="flex-start" spacing={1}>
            <Heading size="xl" color="gray.800" fontWeight="bold">Indent Approval</Heading>
            <Text color="gray.600" fontSize="lg">Review and approve indent requests</Text>
          </VStack>
          <Button leftIcon={<FiRefreshCw />} colorScheme="blue" variant="outline" onClick={loadList}>Refresh</Button>
        </Flex>
      </VStack>

      {/* Stats */}
      <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={6} mb={6}>
        <Card bg="white" shadow="sm" borderLeft="4px" borderColor="orange.500">
          <CardBody>
            <Flex align="center">
              <Box mr={4} p={3} bg="orange.50" borderRadius="md"><FiClock size={24} color="#DD6B20" /></Box>
              <Box><Text color="gray.600" fontSize="sm">Pending Approval</Text><Heading size="lg">{stats.pending}</Heading></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderLeft="4px" borderColor="blue.500">
          <CardBody>
            <Flex align="center">
              <Box mr={4} p={3} bg="blue.50" borderRadius="md"><FiAlertCircle size={24} color="#3182CE" /></Box>
              <Box><Text color="gray.600" fontSize="sm">Partial</Text><Heading size="lg">{stats.partial}</Heading></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderLeft="4px" borderColor="green.500">
          <CardBody>
            <Flex align="center">
              <Box mr={4} p={3} bg="green.50" borderRadius="md"><FiCheckCircle size={24} color="#38A169" /></Box>
              <Box><Text color="gray.600" fontSize="sm">Approved</Text><Heading size="lg">{stats.approved}</Heading></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderLeft="4px" borderColor="purple.500">
          <CardBody>
            <Flex align="center">
              <Box mr={4} p={3} bg="purple.50" borderRadius="md"><FiPackage size={24} color="#805AD5" /></Box>
              <Box><Text color="gray.600" fontSize="sm">Total Indents</Text><Heading size="lg">{stats.total}</Heading></Box>
            </Flex>
          </CardBody>
        </Card>
      </Grid>

      {/* Filters */}
      <Card shadow="md" mb={6} bg="white">
        <CardHeader pb={3}><Flex align="center"><FiFilter style={{ marginRight: 8 }} color="#3182CE" /><Heading size="md">Filter Indents</Heading></Flex></CardHeader>
        <CardBody>
          <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={4} mb={4}>
            <InputGroup>
              <InputLeftElement><FiSearch color="gray.400" /></InputLeftElement>
              <Input placeholder="Search indent no, department..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} bg="white" />
            </InputGroup>

            <Input as="select" value={filters.department_id} onChange={(e) => setFilters({ ...filters, department_id: e.target.value })} bg="white">
              <option value="">All Departments</option>
              {departments.map((dept) => <option key={dept.dept_id} value={dept.dept_id}>{dept.department}</option>)}
            </Input>

            <Input as="select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} bg="white">
              <option value="">All Pending/Partial</option>
              <option value="Pending">Pending</option>
              <option value="Partial">Partial</option>
              <option value="Approved">Approved</option>
            </Input>

            <Button colorScheme="blue" onClick={loadList} leftIcon={<FiFilter />}>Apply Filters</Button>
          </Grid>
        </CardBody>
      </Card>

      {/* Table */}
      <Card shadow="md" bg="white">
        <CardHeader pb={3}><Flex justify="space-between" align="center"><Heading size="md">Pending Approvals</Heading><Badge colorScheme="blue" fontSize="md" px={3} py={1}>{filteredIndents.length} indents</Badge></Flex></CardHeader>

        <CardBody p={0}>
          <TableContainer>
            <Table>
              <Thead bg="gray.50">
                <Tr><Th>#</Th><Th>Indent Details</Th><Th>Department</Th><Th>Items</Th><Th>Status</Th><Th>Created</Th><Th>Actions</Th></Tr>
              </Thead>
              <Tbody>
                {loading ? (
                  <Tr><Td colSpan={7}><Center py={8}><VStack><Spinner size="lg" color="blue.500" /><Text color="gray.600">Loading indents...</Text></VStack></Center></Td></Tr>
                ) : filteredIndents.length === 0 ? (
                  <Tr><Td colSpan={7}><Center py={12}><VStack spacing={3}><FiCheckCircle size={48} color="#CBD5E0" /><Text color="gray.500" fontSize="lg">No pending approvals</Text><Text color="gray.400">All indent requests have been processed</Text></VStack></Center></Td></Tr>
                ) : (
                  filteredIndents.map((it, idx) => {
                    const StatusIcon = getStatusIcon(it.status);
                    return (
                      <Tr key={it.indent_id} _hover={{ bg: "gray.50" }} transition="background 0.2s">
                        <Td fontWeight="medium">{idx + 1}</Td>
                        <Td>
                          <VStack align="flex-start" spacing={1}>
                            <HStack spacing={2}><FiHash size={14} color="#718096" /><Text fontWeight="600" color="blue.600">{it.indent_no}</Text></HStack>
                            <HStack spacing={2}><FiUser size={12} color="#718096" /><Text fontSize="sm" color="gray.600">{it.created_by_name}</Text></HStack>
                          </VStack>
                        </Td>
                        <Td><Badge colorScheme="purple" variant="subtle">{it.department}</Badge></Td>
                        <Td><VStack align="flex-start" spacing={1}><Text fontWeight="500">{it.total_items} items</Text><Progress value={Math.min(it.total_items * 10, 100)} size="xs" width="60px" colorScheme="blue" borderRadius="full" /></VStack></Td>
                        <Td><Tag colorScheme={getStatusColor(it.status)} size="lg" borderRadius="full" variant="subtle"><TagLeftIcon as={StatusIcon} /><TagLabel>{it.status}</TagLabel></Tag></Td>
                        <Td><VStack align="flex-start" spacing={1}><Text fontSize="sm" fontWeight="500">{new Date(it.indent_date).toLocaleDateString()}</Text><Text fontSize="xs" color="gray.500">{it.indent_date?.split('T')[1]?.substring(0, 5) || ''}</Text></VStack></Td>
                        <Td><Tooltip label="Review Indent"><Button size="sm" colorScheme="blue" variant="outline" rightIcon={<FiChevronRight />} onClick={() => openDetails(it.indent_id)}>Review</Button></Tooltip></Td>
                      </Tr>
                    );
                  })
                )}
              </Tbody>
            </Table>
          </TableContainer>
        </CardBody>
      </Card>

      {/* Details Modal */}
      <Modal isOpen={!!selectedIndentId} onClose={closeDetails} size="6xl">
        <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
        <ModalContent borderRadius="xl" maxH="90vh" overflowY="auto">
          <ModalHeader borderBottom="1px" borderColor="gray.200">
            <VStack align="flex-start" spacing={2}>
              <Flex align="center" w="full" justify="space-between">
                <Heading size="lg">Review Indent</Heading>
                {details && <Tag colorScheme={getStatusColor(details.indent?.status)} size="lg" borderRadius="full"><TagLeftIcon as={getStatusIcon(details.indent?.status)} /><TagLabel>{details.indent?.status}</TagLabel></Tag>}
              </Flex>
              <Text color="gray.600" fontSize="sm">Review items and approve/reject as needed</Text>
            </VStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={6}>
            {loadingDetails ? (
              <Center py={10}><VStack><Spinner size="xl" color="blue.500" /><Text color="gray.600">Loading details...</Text></VStack></Center>
            ) : details ? (
              <VStack spacing={6} align="stretch">
                {/* Indent Info */}
                <Card variant="outline" bg="blue.50"><CardBody>
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                    <Box><Text fontSize="sm" color="gray.600">Indent Number</Text><Text fontWeight="600" fontSize="lg"><FiHash style={{ display: 'inline', marginRight: 6 }} />{details.indent.indent_no}</Text></Box>
                    <Box><Text fontSize="sm" color="gray.600">Department</Text><Badge colorScheme="purple" fontSize="md" px={2} py={1}>{details.indent.department}</Badge></Box>
                    <Box><Text fontSize="sm" color="gray.600">Created By</Text><HStack spacing={2}><Avatar size="xs" name={details.indent.created_by_name} /><Text fontWeight="600">{details.indent.created_by_name}</Text></HStack></Box>
                    <Box><Text fontSize="sm" color="gray.600">Created Date</Text><Text fontWeight="600">{new Date(details.indent.indent_date).toLocaleString()}</Text></Box>
                  </SimpleGrid>
                </CardBody></Card>

                {/* Actions */}
                <Flex justify="space-between" align="center">
                  <HStack spacing={3}>
                    <Button size="sm" variant="outline" onClick={selectAllItems} isDisabled={details.items.filter(it => !it.item_status || it.item_status === 'Pending').length === 0}>Select All Pending</Button>
                    <Button size="sm" variant="ghost" onClick={clearSelection} isDisabled={selectedItems.size === 0}>Clear Selection ({selectedItems.size})</Button>
                  </HStack>
                  <Text color="gray.600" fontSize="sm">{selectedItems.size} of {details.items.length} items selected</Text>
                </Flex>

                {/* Items table */}
                <Card variant="outline"><CardHeader pb={3}><Heading size="md">Items List</Heading></CardHeader><CardBody p={0}>
                  <TableContainer><Table>
                    <Thead bg="gray.50"><Tr>
                      <Th width="50px"><Checkbox
                        isChecked={selectedItems.size > 0 && selectedItems.size === details.items.filter(it => !it.item_status || it.item_status === 'Pending').length}
                        isIndeterminate={selectedItems.size > 0 && selectedItems.size < details.items.filter(it => !it.item_status || it.item_status === 'Pending').length}
                        onChange={selectedItems.size === details.items.filter(it => !it.item_status || it.item_status === 'Pending').length ? clearSelection : selectAllItems}
                      /></Th>
                      <Th>Item Details</Th><Th>UOM</Th><Th>Pack Size</Th><Th isNumeric>Requested</Th><Th>Approve Qty</Th><Th>Status</Th>
                    </Tr></Thead>
                    <Tbody>
                      {details.items.map((it) => {
                        const StatusIcon = getStatusIcon(it.item_status);
                        const isPending = !it.item_status || it.item_status === 'Pending';
                        const isSelected = selectedItems.has(it.indent_item_id);
                        const maxQty = Math.min(Number(it.requested_qty || 0), Number(it.available_qty || 0));

                        return (
                          <Tr key={it.indent_item_id} bg={isSelected ? "blue.50" : "transparent"} _hover={{ bg: "gray.50" }}>
                            <Td>
                              <Checkbox isChecked={isSelected} onChange={() => toggleSelectItem(it.indent_item_id, it.item_status)} isDisabled={!isPending} />
                            </Td>
                            <Td>
                              <VStack align="flex-start" spacing={0}><Text fontWeight="600">{it.item_name}</Text>{it.specifications && typeof it.specifications === "object" && <Text fontSize="xs" color="gray.600">{Object.values(it.specifications).filter(Boolean).join(" • ")}</Text>}</VStack>
                            </Td>
                            <Td><Badge colorScheme="blue" variant="subtle">{it.uom_name}</Badge></Td>
                            <Td><Text>{it.pack_size || '-'}</Text></Td>
                            <Td isNumeric><Text fontWeight="600">{it.requested_qty}</Text>
                              <Text fontSize="xs" color="gray.500">Total base requested: {Number(it.pack_size || 0) * Number(it.requested_qty || 0)}</Text></Td>
                            <Td>
                              <NumberInput size="sm" min={0} max={maxQty} value={approveQuantities[it.indent_item_id] ?? 0} onChange={(value) => setQty(it.indent_item_id, value, maxQty)} isDisabled={!isPending}>
                                <NumberInputField />
                                <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                              </NumberInput>
                              <Text fontSize="xs" color="gray.500">Available: {it.available_qty ?? 0}</Text>
                            </Td>
                            <Td>
                              {it.item_status ? (
                                <Tag colorScheme={getStatusColor(it.item_status)} size="sm" borderRadius="full"><TagLeftIcon as={StatusIcon} /><TagLabel>{it.item_status}</TagLabel></Tag>
                              ) : (
                                <Tag colorScheme="orange" size="sm" borderRadius="full"><TagLeftIcon as={FiClock} /><TagLabel>Pending</TagLabel></Tag>
                              )}
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table></TableContainer>
                </CardBody></Card>

                {/* Remarks */}
                <Card variant="outline"><CardBody>
                  <VStack align="stretch" spacing={3}>
                    <Text fontWeight="600">Remarks</Text>
                    <Text fontSize="sm" color="gray.600">Add notes for approval/rejection (optional)</Text>
                    <Input placeholder="Enter remarks for approval/rejection" value={remarks} onChange={(e) => setRemarks(e.target.value)} size="lg" />
                  </VStack>
                </CardBody></Card>

                {/* Stock warning */}
                {details.items.some(it => Number(it.available_qty || 0) < Number(it.requested_qty || 0)) && (
                  <Alert status="warning" borderRadius="md"><AlertIcon /><Box><Text fontWeight="600">Stock Availability Warning</Text><Text fontSize="sm">Some items have insufficient stock. Please adjust quantities accordingly.</Text></Box></Alert>
                )}
              </VStack>
            ) : (
              <Alert status="info" borderRadius="md"><AlertIcon />No details available</Alert>
            )}
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor="gray.200" pt={4}>
            <Flex justify="space-between" w="full">
              <Button onClick={closeDetails} variant="ghost">Cancel</Button>
              <HStack spacing={3}>
                <Tooltip label="Reject all pending items"><Button colorScheme="red" leftIcon={<FiX />} onClick={rejectAll} variant="outline">Reject All</Button></Tooltip>
                <Tooltip label="Reject selected items"><Button colorScheme="red" leftIcon={<FiX />} onClick={rejectSelected} isDisabled={selectedItems.size === 0}>Reject Selected</Button></Tooltip>
                <Tooltip label="Approve all pending items"><Button colorScheme="green" leftIcon={<FiCheck />} onClick={approveAll} variant="outline">Approve All</Button></Tooltip>
                <Tooltip label="Approve selected items with adjusted quantities"><Button colorScheme="green" leftIcon={<FiCheck />} onClick={approveSelected} isDisabled={selectedItems.size === 0} size="lg">Approve Selected</Button></Tooltip>
              </HStack>
            </Flex>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default IndentApproval;
