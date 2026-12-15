import React, { useEffect, useState, useRef } from "react";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td,
  VStack, HStack, Heading, Text, Badge, Spinner,
  useToast, Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton, Center, Input,
  Select as CSelect, Grid, Card, CardBody, CardHeader, IconButton,
  NumberInput, NumberInputField, NumberInputStepper, NumberIncrementStepper, NumberDecrementStepper,
  InputGroup, InputLeftElement, TableContainer, Alert, AlertIcon,
  Progress, Flex, Avatar, Tooltip, Tag, TagLabel, TagLeftIcon,
  SimpleGrid, Divider, Stat, StatLabel, StatNumber, StatHelpText
} from "@chakra-ui/react";
import {
  FiRefreshCw,
  FiChevronRight,
  FiSearch,
  FiHash,
  FiPackage,
  FiCheckCircle,
  FiTruck,
  FiShoppingCart,
  FiUser,
  FiHome,
  FiAlertCircle,
  FiFilter,
  FiInfo
} from "react-icons/fi";

import { indentAPI, masterDataAPI, stockAPI, storeMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const StockIssue = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isMounted = useRef(true);

  const [loading, setLoading] = useState(true);
  const [indents, setIndents] = useState([]);
  const [stores, setStores] = useState([]);
  const [filters, setFilters] = useState({ status: "Approved", department_id: "" });
  const [searchTerm, setSearchTerm] = useState("");
  const [departments, setDepartments] = useState([]);

  // Modal state
  const [selectedIndentId, setSelectedIndentId] = useState(null);
  const [details, setDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Issue form state
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [issueItems, setIssueItems] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    totalIndents: 0,
    itemsPending: 0,
    totalItems: 0
  });
 const hospital_id = user?.hospital_id;

  useEffect(() => {
    isMounted.current = true;
    loadInitial();
    return () => { isMounted.current = false; };
  }, []);

  const loadInitial = async () => {
    setLoading(true);
    try {
      const [deptRes, storesRes] = await Promise.all([
        masterDataAPI.getAllDepartments(hospital_id),
        storeMasterAPI.getAllStores()
      ]);

      if (!isMounted.current) return;
      setDepartments(deptRes?.data?.departments || []);
      setStores(storesRes.data?.data || storesRes.data || []);
      await loadList();
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load initial data",
        status: "error",
        position: "top-right"
      });
      setLoading(false);
    }
  };

  const loadList = async () => {
    setLoading(true);
    try {
      const res = await indentAPI.getIndentsForIssue({
        status: filters.status,
        department_id: filters.department_id
      });
      const list = res.data?.data || res.data || [];
      setIndents(list);

      // Calculate stats
      const totalItems = list.reduce((sum, indent) => sum + (indent.total_items || 0), 0);
      const itemsPending = list.reduce((sum, indent) => {
        return sum + (indent.pending_issue_count || 0);
      }, 0);

      setStats({
        totalIndents: list.length,
        itemsPending,
        totalItems
      });
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load indents",
        status: "error",
        position: "top-right"
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const openDetails = async (indent_id) => {
    setSelectedIndentId(indent_id);
    setLoadingDetails(true);
    setDetails(null);
    setSelectedStoreId("");
    setIssueItems({});
    try {
      const res = await indentAPI.getIndentIssueDetails(indent_id);
      const payload = res.data;
      if (!isMounted.current) return;
      setDetails(payload);

      // Pre-populate issueItems
      const map = {};
      for (const it of payload.items) {
        const maxByApproved = Number(it.approved_qty ?? it.requested_qty ?? 0) - Number(it.issued_qty ?? 0);
        map[it.indent_item_id] = {
          issue_qty: Math.max(0, maxByApproved), // Pre-fill with maximum available by default
          maxQty: Math.max(0, maxByApproved),
          available_qty: null,
          item_id: it.item_id,
          item_name: it.item_name,
          uom_name: it.uom_name,
          pack_size: Number(it.pack_size),
          requested_qty: Number(it.requested_qty || 0),
          approved_qty: Number(it.approved_qty || 0),
          issued_qty: Number(it.issued_qty || 0),
          pending_qty: Math.max(0, maxByApproved)
        };
      }
      setIssueItems(map);
    } catch (err) {
      toast({
        title: "Failed to load indent details",
        status: "error",
        position: "top-right"
      });
    } finally {
      setLoadingDetails(false);
    }
  };

  const closeDetails = () => {
    setSelectedIndentId(null);
    setDetails(null);
    setSelectedStoreId("");
    setIssueItems({});
  };
  const onStoreChange = async (storeId) => {
    setSelectedStoreId(storeId);

    // Reset availability when no store selected
    if (!storeId || !details) {
      setIssueItems(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(k => next[k].available_qty = null);
        return next;
      });
      return;
    }

    try {
      const updates = { ...issueItems };
      const store = stores.find(s => s.store_id == storeId);

      // SAFE sequential processing (prevents freezing)
      for (const key of Object.keys(updates)) {
        const rec = updates[key];

        try {
          const resp = await stockAPI.checkAvailabilityByStore(storeId, rec.item_id);
          const available = Number(resp.data?.available_qty ?? 0);

          rec.available_qty = available;

          // approved balance pending to issue (in packs); convert available base units → packs
          const approvedBalance = rec.pending_qty ?? rec.maxQty ?? 0;
          const availableInPacks = rec.pack_size > 0 ? Math.floor(available / rec.pack_size) : 0;

          // limit allowed qty (both in packs)
          rec.maxQty = Math.min(approvedBalance, availableInPacks);

          // auto-correct issue_qty if needed
          if (rec.issue_qty > rec.maxQty) {
            rec.issue_qty = rec.maxQty;
          }

        } catch (err) {
          // safe fallback on failure
          rec.available_qty = 0;
          rec.maxQty = 0;
          rec.issue_qty = 0;
        }

        // Update UI gradually → prevents freezing
        setIssueItems(prev => ({
          ...prev,
          [key]: { ...rec }
        }));
      }

      toast({
        title: `Stock availability loaded from ${store?.store_name}`,
        status: "success",
        position: "top-right",
        duration: 2000
      });

    } catch (err) {
      toast({
        title: "Failed to fetch stock availability",
        status: "error",
        position: "top-right"
      });
    }
  };

  // const onStoreChange = async (storeId) => {
  //   setSelectedStoreId(storeId);
  //   if (!storeId || !details) {
  //     setIssueItems(prev => {
  //       const next = { ...prev };
  //       Object.keys(next).forEach(k => next[k].available_qty = null);
  //       return next;
  //     });
  //     return;
  //   }

  //   try {
  //     const updates = { ...issueItems };
  //     const store = stores.find(s => s.store_id == storeId);

  //     await Promise.all(Object.values(updates).map(async (itRecord) => {
  //       const itemId = itRecord.item_id;
  //       try {
  //         const resp = await stockAPI.checkAvailabilityByStore(storeId, itemId);
  //         const available = Number(resp.data.available_qty ?? 0);
  //         itRecord.available_qty = available;

  //         // Update maxQty to be minimum of approved balance and available stock
  //         const approvedBalance = itRecord.maxQty;
  //         itRecord.maxQty = Math.min(approvedBalance, available);

  //         // Auto-adjust issue_qty if it exceeds new max
  //         if (itRecord.issue_qty > itRecord.maxQty) {
  //           itRecord.issue_qty = itRecord.maxQty;
  //         }
  //       } catch (err) {
  //         itRecord.available_qty = 0;
  //         itRecord.maxQty = 0;
  //         itRecord.issue_qty = 0;
  //       }
  //     }));

  //     setIssueItems(updates);
  //     toast({
  //       title: `Stock availability loaded from ${store?.store_name}`,
  //       status: "success",
  //       position: "top-right",
  //       duration: 2000
  //     });

  //   } catch (err) {
  //     toast({
  //       title: "Failed to fetch stock availability",
  //       status: "error",
  //       position: "top-right"
  //     });
  //   }
  // };

  const setIssueQty = (indent_item_id, qty) => {
    const parsed = Number(qty);
    setIssueItems(prev => {
      const next = { ...prev };
      const rec = next[indent_item_id];
      if (!rec) return prev;

      const clamped = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(parsed, rec.maxQty || 0));
      rec.issue_qty = clamped;
      return next;
    });
  };

  const fillAllWithMax = () => {
    setIssueItems(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        if (next[k].maxQty > 0) {
          next[k].issue_qty = next[k].maxQty;
        }
      });
      return next;
    });
  };

  const resetAllQuantities = () => {
    setIssueItems(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        next[k].issue_qty = 0;
      });
      return next;
    });
  };

  const totalIssueQtyForPayload = () => {
    return Object.values(issueItems).reduce((s, r) => s + (Number(r.issue_qty || 0)), 0);
  };

  const getSelectedStore = () => {
    return stores.find(s => s.store_id == selectedStoreId);
  };

  const validateBeforeSubmit = () => {
    if (!details) return false;
    if (!selectedStoreId) {
      toast({
        title: "Select store to issue from",
        status: "warning",
        position: "top-right"
      });
      return false;
    }

    const items = Object.entries(issueItems).map(([indent_item_id, rec]) => ({ indent_item_id, ...rec }));
    const toIssue = items.filter(i => Number(i.issue_qty) > 0);

    if (toIssue.length === 0) {
      toast({
        title: "Enter issue quantity for at least one item",
        status: "warning",
        position: "top-right"
      });
      return false;
    }

    for (const i of toIssue) {
      if (Number(i.issue_qty) > Number(i.maxQty)) {
        toast({
          title: `Issue qty exceeds maximum for ${i.item_name}`,
          description: `Max allowed: ${i.maxQty}`,
          status: "error",
          position: "top-right"
        });
        return false;
      }
    }
    return true;
  };

  const submitIssue = async () => {
    if (!validateBeforeSubmit()) return;
    setSubmitting(true);
    try {
      const itemsPayload = Object.entries(issueItems)
        .map(([indent_item_id, rec]) => ({
          indent_item_id: Number(indent_item_id),
          item_id: rec.item_id,
          issue_packs: Number(rec.issue_qty),
          pack_size: Number(rec.pack_size),
          issued_qty: Number(rec.issue_qty) * Number(rec.pack_size)
        }))
        .filter(i => i.issued_qty > 0);


      const payload = {
        indent_id: details.indent.indent_id,
        store_id: Number(selectedStoreId),
        issued_by: user?.id,
        remarks: `Issued by ${user?.name || user?.username || 'system'}`,
        items: itemsPayload
      };
      await indentAPI.issueStock(payload);

      toast({
        title: "Stock Issued Successfully",
        description: `Issued ${itemsPayload.length} item(s) from ${getSelectedStore()?.store_name}`,
        status: "success",
        position: "top-right",
        duration: 4000
      });

      closeDetails();
      loadList();
    } catch (err) {
      toast({
        title: "Issue Failed",
        description: err?.response?.data?.error || err?.response?.data?.detail || err.message,
        status: "error",
        position: "top-right",
        duration: 6000
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredIndents = indents.filter(it =>
    it.indent_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    it.department?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    it.employee_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStockStatusColor = (available, required) => {
    if (available === null) return "gray";
    if (available >= required) return "green";
    if (available > 0) return "orange";
    return "red";
  };

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      {/* Header */}
      <VStack spacing={4} mb={8} align="flex-start">
        <Flex justify="space-between" w="full" align="center">
          <VStack align="flex-start" spacing={1}>
            <Heading size="xl" color="gray.800" fontWeight="bold">
              Stock Issue
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Issue items from stores against approved indents
            </Text>
          </VStack>
          <Button
            leftIcon={<FiRefreshCw />}
            onClick={loadList}
            variant="outline"
            colorScheme="blue"
          >
            Refresh
          </Button>
        </Flex>
      </VStack>

      {/* Stats Cards */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6} mb={6}>
        <Card bg="white" shadow="sm" borderLeft="1px" borderColor="blue.500">
          <CardBody>
            <Flex align="center">
              <Box mr={4} p={3} bg="blue.50" borderRadius="md">
                <FiPackage size={24} color="#3182CE" />
              </Box>
              <Box>
                <Text color="gray.600" fontSize="sm">Total Indents</Text>
                <Heading size="lg" color="gray.800">{stats.totalIndents}</Heading>
              </Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderLeft="1px" borderColor="orange.500">
          <CardBody>
            <Flex align="center">
              <Box mr={4} p={3} bg="orange.50" borderRadius="md">
                <FiShoppingCart size={24} color="#DD6B20" />
              </Box>
              <Box>
                <Text color="gray.600" fontSize="sm">Pending Items</Text>
                <Heading size="lg" color="gray.800">{stats.itemsPending}</Heading>
              </Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderLeft="1px" borderColor="green.500">
          <CardBody>
            <Flex align="center">
              <Box mr={4} p={3} bg="green.50" borderRadius="md">
                <FiTruck size={24} color="#38A169" />
              </Box>
              <Box>
                <Text color="gray.600" fontSize="sm">Ready to Issue</Text>
                <Heading size="lg" color="gray.800">
                  {details ? details.items.filter(i => (Number(i.approved_qty || 0) - Number(i.issued_qty || 0)) > 0).length : 0}
                </Heading>
              </Box>
            </Flex>
          </CardBody>
        </Card>
      </SimpleGrid>

      <Grid templateColumns={{ base: "1fr", lg: "1fr 1.5fr" }} gap={6}>
        {/* Left - Indent List */}
        <Card shadow="md" bg="white">
          <CardHeader pb={3}>
            <Flex justify="space-between" align="center">
              <Heading size="md">Approved Indents</Heading>
              <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
                {filteredIndents.length}
              </Badge>
            </Flex>
          </CardHeader>
          <CardBody>
            <VStack spacing={4} align="stretch">
              {/* Search and Filters */}
              <InputGroup>
                <InputLeftElement>
                  <FiSearch color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by indent no, department..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  bg="white"
                />
              </InputGroup>

              <Flex gap={3}>
                <CSelect
                  placeholder="All Departments"
                  value={filters.department_id}
                  onChange={(e) => setFilters({ ...filters, department_id: e.target.value })}
                  bg="white"
                  size="sm"
                >
                  {departments.map((dept) => (
                    <option key={dept.dept_id} value={dept.dept_id}>
                      {dept.department}
                    </option>
                  ))}
                </CSelect>
                <Button
                  size="sm"
                  onClick={loadList}
                  leftIcon={<FiFilter />}
                  colorScheme="blue"
                >
                  Filter
                </Button>
              </Flex>

              {/* Indents List */}
              {loading ? (
                <Center py={8}>
                  <VStack>
                    <Spinner size="lg" color="blue.500" />
                    <Text color="gray.600">Loading indents...</Text>
                  </VStack>
                </Center>
              ) : filteredIndents.length === 0 ? (
                <Center py={8}>
                  <VStack spacing={3}>
                    <FiCheckCircle size={48} color="#CBD5E0" />
                    <Text color="gray.500" fontSize="lg">No approved indents</Text>
                    <Text color="gray.400" textAlign="center">
                      All indents have been processed or awaiting approval
                    </Text>
                  </VStack>
                </Center>
              ) : (
                <Box maxH="400px" overflowY="auto">
                  <Table size="sm" variant="simple">
                    <Thead bg="gray.50" position="sticky" top={0}>
                      <Tr>
                        <Th>Indent Details</Th>
                        <Th>Items</Th>
                        <Th>Status</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredIndents.map((it) => (
                        <Tr
                          key={it.indent_id}
                          _hover={{ bg: "gray.50" }}
                          cursor="pointer"
                          onClick={() => openDetails(it.indent_id)}
                          bg={selectedIndentId === it.indent_id ? "blue.50" : "transparent"}
                        >
                          <Td>
                            <VStack align="flex-start" spacing={1}>
                              <HStack spacing={2}>
                                <FiHash size={14} color="#556072" />
                                <Text fontWeight="600" color="blue.600">
                                  {it.indent_no}
                                </Text>
                              </HStack>
                              <HStack spacing={2}>
                                <FiUser size={12} color="#556072" />
                                <Text fontSize="sm" color="gray.600">
                                  {it.employee_name}
                                </Text>
                              </HStack>
                              <Badge colorScheme="purple" variant="subtle" size="sm">
                                {it.department}
                              </Badge>
                            </VStack>
                          </Td>
                          <Td>
                            <VStack align="flex-start" spacing={1}>
                              <Text fontWeight="500">{it.total_items} items</Text>
                              <Progress
                                value={(it.issued_items || 0) / (it.total_items || 1) * 100}
                                size="xs"
                                width="60px"
                                colorScheme="blue"
                                borderRadius="full"
                              />
                              <Text fontSize="sm" color="gray.500">
                                {it.issued_items || 0} issued
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <Badge
                              colorScheme={it.status === 'Approved' ? 'green' : 'orange'}
                              variant="subtle"
                            >
                              {it.status}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              )}
            </VStack>
          </CardBody>
        </Card>

        {/* Right - Issue Details */}
        <Card shadow="md" bg="white">
          <CardHeader pb={3}>
            <Flex justify="space-between" align="center">
              <Heading size="md">Issue Details</Heading>
              {selectedIndentId && (
                <Badge colorScheme="orange" fontSize="md">
                  Selected
                </Badge>
              )}
            </Flex>
          </CardHeader>
          <CardBody>
            {!selectedIndentId ? (
              <Center py={12}>
                <VStack spacing={4}>
                  <Box p={4} bg="blue.50" borderRadius="full">
                    <FiPackage size={48} color="#3182CE" />
                  </Box>
                  <Text color="gray.500" fontSize="lg">Select an indent to start issuing</Text>
                  <Text color="gray.400" textAlign="center">
                    Choose an approved indent from the list to begin issuing stock
                  </Text>
                </VStack>
              </Center>
            ) : loadingDetails ? (
              <Center py={8}>
                <VStack>
                  <Spinner size="lg" color="blue.500" />
                  <Text color="gray.600">Loading indent details...</Text>
                </VStack>
              </Center>
            ) : details ? (
              <VStack spacing={6} align="stretch">
                {/* Indent Header */}
                <Card variant="outline" bg="blue.50">
                  <CardBody>
                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                      <Box>
                        <Text fontSize="sm" color="gray.600">Indent Number</Text>
                        <HStack>
                          <FiHash color="#3182CE" />
                          <Text fontWeight="600" fontSize="lg">{details.indent.indent_no}</Text>
                        </HStack>
                      </Box>
                      <Box>
                        <Text fontSize="sm" color="gray.600">Department</Text>
                        <Badge colorScheme="purple" fontSize="md" px={2} py={1}>
                          {details.indent.department}
                        </Badge>
                      </Box>
                      <Box>
                        <Text fontSize="sm" color="gray.600">Created By</Text>
                        <HStack spacing={2}>
                          <Avatar size="xs" name={details.indent.created_by_name} />
                          <Text fontWeight="600">{details.indent.created_by_name}</Text>
                        </HStack>
                      </Box>
                    </SimpleGrid>
                  </CardBody>
                </Card>

                {/* Store Selection */}
                <Box>
                  <Text fontWeight="600" mb={3} color="gray.700">
                    Select Store <Text as="span" color="red.500">*</Text>
                  </Text>
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <CSelect
                      placeholder="Choose issuing store..."
                      value={selectedStoreId}
                      onChange={(e) => onStoreChange(e.target.value)}
                      size="lg"
                      bg="white"
                    >
                      {stores.map(s => (
                        <option key={s.store_id} value={s.store_id}>
                          {s.store_name} {s.store_code ? `(${s.store_code})` : ''}
                        </option>
                      ))}
                    </CSelect>
                    {selectedStoreId && (
                      <Card variant="outline" borderColor="green.200">
                        <CardBody py={2}>
                          <HStack spacing={3}>
                            <FiHome color="#38A169" />
                            <Box>
                              <Text fontWeight="600">{getSelectedStore()?.store_name}</Text>
                              <Text fontSize="sm" color="gray.600">
                                {getSelectedStore()?.location || 'No location specified'}
                              </Text>
                            </Box>
                          </HStack>
                        </CardBody>
                      </Card>
                    )}
                  </SimpleGrid>
                </Box>

                {/* Items Table */}
                {selectedStoreId && (
                  <>
                    <Box>
                      <Flex justify="space-between" align="center" mb={3}>
                        <Heading size="md">Items to Issue</Heading>
                        <HStack spacing={2}>
                          <Tooltip label="Fill all with maximum available">
                            <Button size="sm" onClick={fillAllWithMax} variant="outline">
                              Fill All
                            </Button>
                          </Tooltip>
                          <Tooltip label="Reset all quantities">
                            <Button size="sm" onClick={resetAllQuantities} variant="ghost">
                              Reset
                            </Button>
                          </Tooltip>
                        </HStack>
                      </Flex>

                      <TableContainer>
                        <Table size="md">
                          <Thead bg="gray.50">
                            <Tr>
                              <Th>Item Details</Th>
                              <Th>Pack Size</Th>
                              <Th isNumeric>Requested</Th>
                              <Th isNumeric>Approved</Th>
                              <Th isNumeric>Issued</Th>
                              <Th>Available</Th>
                              <Th>Issue Quantity</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {details.items.map((it) => {
                              const rec = issueItems[it.indent_item_id] || {};
                              const pendingQty = Math.max(0, Number(it.approved_qty || 0) - Number(it.issued_qty || 0));
                              const stockStatus = getStockStatusColor(rec.available_qty, pendingQty);

                              return (
                                <Tr key={it.indent_item_id} _hover={{ bg: "gray.50" }}>
                                  <Td>
                                    <Box>
                                      <Text fontWeight="600">{it.item_name}</Text>
                                      <Text fontSize="sm" color="gray.600">
                                        UOM: <Badge colorScheme="blue" variant="subtle">{it.uom_name}</Badge>
                                      </Text>
                                      {it.specifications && typeof it.specifications === "object" && (
                                        <Text fontSize="sm" color="gray.500">
                                          {Object.values(it.specifications).filter(Boolean).join(" • ")}
                                        </Text>
                                      )}
                                    </Box>
                                  </Td>
                                  <Td>
                                    <Text color="gray.600">{it.pack_size}</Text>
                                  </Td>
                                  <Td isNumeric>
                                    <Text>{Number(it.requested_qty || 0)}</Text>
                                    <Text fontSize="sm" color="gray.500">requested base qty: {Number(it.pack_size || 0) * Number(it.requested_qty || 0)}</Text>
                                  </Td>
                                  <Td isNumeric>
                                    <Text fontWeight="600" color="green.600">
                                      {Number(it.approved_qty || 0)}
                                    </Text>
                                    <Text fontSize="sm" color="gray.500">approved base qty: {Number(it.pack_size || 0) * Number(it.approved_qty || 0)}</Text>
                                  </Td>
                                  <Td isNumeric>
                                    <Text color="gray.600">{Number(it.issued_qty || 0)}</Text>
                                  </Td>
                                  <Td>
                                    {rec.available_qty !== null ? (
                                      <Tag
                                        colorScheme={stockStatus}
                                        size="md"
                                        borderRadius="full"
                                      >
                                        <TagLeftIcon as={FiInfo} />
                                        <TagLabel>{rec.available_qty}</TagLabel>
                                      </Tag>
                                    ) : (
                                      <Text color="gray.400">—</Text>
                                    )}
                                  </Td>
                                  <Td>
                                    <NumberInput
                                      size="sm"
                                      min={0}
                                      max={rec.maxQty || 0}
                                      value={rec.issue_qty || 0}
                                      onChange={(val) => setIssueQty(it.indent_item_id, val)}
                                      isDisabled={!selectedStoreId || rec.maxQty === 0}
                                      width="120px"
                                    >
                                      <NumberInputField />
                                      <NumberInputStepper>
                                        <NumberIncrementStepper />
                                        <NumberDecrementStepper />
                                      </NumberInputStepper>
                                    </NumberInput>
                                    <Text fontSize="sm" color="gray.500" mt={1}>
                                      Max: {rec.maxQty || 0}
                                    </Text>
                                  </Td>
                                </Tr>
                              );
                            })}
                          </Tbody>
                        </Table>
                      </TableContainer>
                    </Box>

                    {/* Summary and Actions */}
                    <Card variant="outline">
                      <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
                          <Stat>
                            <StatLabel>Items to Issue</StatLabel>
                            <StatNumber>
                              {Object.values(issueItems).filter(r => r.issue_qty > 0).length}
                            </StatNumber>
                            <StatHelpText>of {details.items.length} total</StatHelpText>
                          </Stat>

                          <Stat>
                            <StatLabel>Total Quantity</StatLabel>
                            <StatNumber>{totalIssueQtyForPayload()}</StatNumber>
                            <StatHelpText>units</StatHelpText>
                          </Stat>

                          <Stat>
                            <StatLabel>Store</StatLabel>
                            <StatNumber fontSize="lg">
                              {getSelectedStore()?.store_name || 'Not selected'}
                            </StatNumber>
                            <StatHelpText>Issuing from</StatHelpText>
                          </Stat>
                        </SimpleGrid>

                        <Divider mb={4} />

                        <Flex justify="space-between" align="center">
                          <Button
                            variant="ghost"
                            onClick={closeDetails}
                            isDisabled={submitting}
                          >
                            Cancel
                          </Button>
                          <HStack spacing={3}>
                            <Tooltip label="Review before submitting">
                              <Button
                                colorScheme="blue"
                                variant="outline"
                                leftIcon={<FiAlertCircle />}
                                onClick={() => {
                                  const itemsCount = Object.values(issueItems).filter(r => r.issue_qty > 0).length;
                                  toast({
                                    title: "Ready to Issue",
                                    description: `${itemsCount} items, ${totalIssueQtyForPayload()} units from ${getSelectedStore()?.store_name}`,
                                    status: "info",
                                    position: "top-right",
                                    duration: 3000
                                  });
                                }}
                              >
                                Review
                              </Button>
                            </Tooltip>
                            <Button
                              colorScheme="green"
                              size="lg"
                              isLoading={submitting}
                              onClick={submitIssue}
                              loadingText="Issuing..."
                              leftIcon={<FiTruck />}
                              isDisabled={!selectedStoreId || totalIssueQtyForPayload() === 0}
                            >
                              Issue Stock
                            </Button>
                          </HStack>
                        </Flex>
                      </CardBody>
                    </Card>
                  </>
                )}
              </VStack>
            ) : (
              <Alert status="warning" borderRadius="md">
                <AlertIcon />
                Could not load indent details
              </Alert>
            )}
          </CardBody>
        </Card>
      </Grid>
    </Box>
  );
};

export default StockIssue;