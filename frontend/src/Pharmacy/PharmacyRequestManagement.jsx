import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Icon,
  Input,
  Select,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  Divider,
  SimpleGrid,
  Textarea,
  IconButton,
  Tooltip,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaClinicMedical,
  FaPlus,
  FaEye,
  FaCheckCircle,
  FaTimesCircle,
  FaPills,
  FaTrash,
  FaBuilding,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const PharmacyRequestManagement = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const hospitalId = user?.hospital_id || 1;

  // Auto-selected Store based on logged-in user
  const {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
  } = usePharmacyStore();

  const [departments, setDepartments] = useState([]);

  // Requests Table State
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  // Create Request Modal State
  const { isOpen: isCreateOpen, onOpen: onCreateOpen, onClose: onCreateClose } = useDisclosure();
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [newRequestDept, setNewRequestDept] = useState("");
  const [newRequestStore, setNewRequestStore] = useState("");
  const [newRequestPriority, setNewRequestPriority] = useState("NORMAL");
  const [newRequestPatientUmr, setNewRequestPatientUmr] = useState("");
  const [newRequestNotes, setNewRequestNotes] = useState("");
  const [newRequestItems, setNewRequestItems] = useState([]);

  // Item Search in Create Modal
  const [itemSearchTerm, setItemSearchTerm] = useState("");
  const [searchedStockItems, setSearchedStockItems] = useState([]);
  const [searchingStock, setSearchingStock] = useState(false);

  // View / Detail Modal State
  const { isOpen: isDetailOpen, onOpen: onDetailOpen, onClose: onDetailClose } = useDisclosure();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Reject Modal State
  const { isOpen: isRejectOpen, onOpen: onRejectOpen, onClose: onRejectClose } = useDisclosure();
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionSubmitting, setActionSubmitting] = useState(false);

  useEffect(() => {
    fetchDepartments();
  }, [hospitalId]);

  useEffect(() => {
    if (selectedStoreId && !newRequestStore) {
      setNewRequestStore(selectedStoreId);
    }
  }, [selectedStoreId]);

  useEffect(() => {
    fetchRequests();
  }, [hospitalId, selectedStoreId, statusFilter, priorityFilter]);

  const fetchDepartments = async () => {
    try {
      const res = await axios.get(`${BaseUrl}/departments?hospital_id=${hospitalId}`);
      if (res.data.departments) {
        setDepartments(res.data.departments);
        if (res.data.departments.length > 0 && !newRequestDept) {
          setNewRequestDept(res.data.departments[0].dept_id);
        }
      }
    } catch (err) {
      console.error("Error fetching departments:", err);
    }
  };

  const fetchRequests = async () => {
    setLoading(true);
    try {
      let url = `${BaseUrl}/pharmacy/requests?hospital_id=${hospitalId}&limit=50`;
      if (selectedStoreId) url += `&store_id=${selectedStoreId}`;
      if (statusFilter) url += `&status=${statusFilter}`;
      if (priorityFilter) url += `&priority=${priorityFilter}`;

      const res = await axios.get(url);
      if (res.data.success) {
        setRequests(res.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching pharmacy requests:", err);
      toast({
        title: "Error fetching requests",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearchStockItems = async (term) => {
    setItemSearchTerm(term);
    if (!term || term.length < 2) {
      setSearchedStockItems([]);
      return;
    }
    setSearchingStock(true);
    try {
      const targetStore = newRequestStore || selectedStoreId || stores[0]?.store_id;
      let url = `${BaseUrl}/pharmacy/stock?hospital_id=${hospitalId}&search=${encodeURIComponent(term)}&limit=10`;
      if (targetStore) url += `&store_id=${targetStore}`;
      const res = await axios.get(url);
      if (res.data.success) {
        const uniqueItems = [];
        const seen = new Set();
        for (const it of res.data.data || []) {
          if (!seen.has(it.item_id)) {
            seen.add(it.item_id);
            uniqueItems.push(it);
          }
        }
        setSearchedStockItems(uniqueItems);
      }
    } catch (err) {
      console.error("Stock search error:", err);
    } finally {
      setSearchingStock(false);
    }
  };

  const handleAddItemToRequest = (item) => {
    const existingIdx = newRequestItems.findIndex((it) => it.item_id === item.item_id);
    if (existingIdx >= 0) {
      toast({ title: "Item already in list", status: "info" });
      return;
    }

    setNewRequestItems([
      ...newRequestItems,
      {
        item_id: item.item_id,
        item_varient_id: item.item_varient_id || null,
        item_name: item.item_name,
        item_code: item.item_code,
        pack_size: item.pack_size || "1s",
        current_stock: item.quantity || 0,
        requested_quantity: 1,
        notes: "",
      },
    ]);
    setItemSearchTerm("");
    setSearchedStockItems([]);
  };

  const handleUpdateItemQty = (index, qty) => {
    const q = parseInt(qty, 10);
    if (isNaN(q) || q < 1) return;
    const updated = [...newRequestItems];
    updated[index].requested_quantity = q;
    setNewRequestItems(updated);
  };

  const handleRemoveItem = (index) => {
    setNewRequestItems(newRequestItems.filter((_, i) => i !== index));
  };

  const handleCreateSubmit = async () => {
    if (!newRequestDept || !newRequestStore) {
      toast({ title: "Department & Store required", status: "warning" });
      return;
    }
    if (newRequestItems.length === 0) {
      toast({ title: "Add at least one medicine", status: "warning" });
      return;
    }

    setCreateSubmitting(true);
    try {
      const payload = {
        hospital_id: hospitalId,
        requesting_department_id: newRequestDept,
        store_id: newRequestStore,
        priority: newRequestPriority,
        request_notes: newRequestNotes,
        requested_by: user?.employee_id || user?.id || 1,
        items: newRequestItems.map((it) => ({
          item_id: it.item_id,
          item_varient_id: it.item_varient_id,
          requested_quantity: it.requested_quantity,
          notes: it.notes,
        })),
      };

      const res = await axios.post(`${BaseUrl}/pharmacy/requests`, payload);
      if (res.data.success) {
        toast({
          title: "Indent Submitted!",
          description: `Requisition #${res.data.data.request_number} created.`,
          status: "success",
        });
        onCreateClose();
        setNewRequestItems([]);
        setNewRequestNotes("");
        fetchRequests();
      }
    } catch (err) {
      console.error("Creation error:", err);
      toast({ title: "Submission failed", description: err.response?.data?.message || err.message, status: "error" });
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleOpenDetails = async (reqId) => {
    setDetailLoading(true);
    onDetailOpen();
    try {
      const res = await axios.get(`${BaseUrl}/pharmacy/requests/${reqId}`);
      if (res.data.success) {
        setSelectedRequest(res.data.data);
      }
    } catch (err) {
      console.error("Error fetching details:", err);
      toast({ title: "Error loading request details", status: "error" });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApproveRequest = async () => {
    if (!selectedRequest) return;
    setActionSubmitting(true);
    try {
      const res = await axios.put(`${BaseUrl}/pharmacy/requests/${selectedRequest.request_id}/status`, {
        status: "APPROVED",
        approved_by: user?.employee_id || user?.id || 1,
      });

      if (res.data.success) {
        toast({ title: "Indent Approved", status: "success" });
        onDetailClose();
        fetchRequests();
      }
    } catch (err) {
      console.error("Approval error:", err);
      toast({ title: "Approval failed", description: err.response?.data?.message || err.message, status: "error" });
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleRejectRequest = async () => {
    if (!selectedRequest || !rejectionReason.trim()) {
      toast({ title: "Reason required", status: "warning" });
      return;
    }
    setActionSubmitting(true);
    try {
      const res = await axios.put(`${BaseUrl}/pharmacy/requests/${selectedRequest.request_id}/status`, {
        status: "REJECTED",
        rejection_reason: rejectionReason,
        approved_by: user?.employee_id || user?.id || 1,
      });

      if (res.data.success) {
        toast({ title: "Indent Rejected", status: "info" });
        onRejectClose();
        onDetailClose();
        setRejectionReason("");
        fetchRequests();
      }
    } catch (err) {
      console.error("Rejection error:", err);
      toast({ title: "Rejection failed", description: err.response?.data?.message || err.message, status: "error" });
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleProceedToDispense = (request) => {
    navigate("/pharmacy/dispense", {
      state: {
        wardRequest: request,
        selectedStoreId: request.store_id,
      },
    });
  };

  const filteredRequests = requests.filter((r) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      r.request_number?.toLowerCase().includes(q) ||
      r.department_name?.toLowerCase().includes(q) ||
      r.umr_no?.toLowerCase().includes(q)
    );
  });

  const getPriorityPill = (priority) => {
    if (priority === "STAT") {
      return (
        <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
          <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
          <Text fontSize="13px" fontWeight="600" color="var(--hx-danger)">STAT Emergency</Text>
        </Flex>
      );
    }
    if (priority === "URGENT") {
      return (
        <Flex bg="#fffbeb" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
          <Box w="4px" h="4px" borderRadius="50%" bg="#f59e0b" />
          <Text fontSize="13px" fontWeight="600" color="var(--hx-warning-ink)">Urgent</Text>
        </Flex>
      );
    }
    return (
      <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
        <Box w="4px" h="4px" borderRadius="50%" bg="#3b82f6" />
        <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">Normal</Text>
      </Flex>
    );
  };

  const getStatusPill = (status) => {
    switch (status) {
      case "COMPLETED":
        return (
          <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#22c55e" />
            <Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">Completed</Text>
          </Flex>
        );
      case "APPROVED":
        return (
          <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#3b82f6" />
            <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">Approved for Dispense</Text>
          </Flex>
        );
      case "PARTIALLY_DISPENSED":
        return (
          <Flex bg="#faf5ff" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#a855f7" />
            <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">Partially Dispensed</Text>
          </Flex>
        );
      case "REJECTED":
        return (
          <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
            <Text fontSize="13px" fontWeight="500" color="var(--hx-danger)">Rejected</Text>
          </Flex>
        );
      default:
        return (
          <Flex bg="#fffbeb" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
            <Box w="4px" h="4px" borderRadius="50%" bg="#f59e0b" />
            <Text fontSize="13px" fontWeight="500" color="var(--hx-warning-ink)">Pending Review</Text>
          </Flex>
        );
    }
  };

  return (
    <Box p={{ base: "16px", md: "24px" }}>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Ward & Department Indents
            </Heading>
            <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {requests.length} Indents
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Review, approve and dispense medicine requisitions from inpatient wards, ICU and Emergency
          </Text>
        </Box>

        <HStack spacing="10px">
          {selectedStore && (
            <Flex
              bg="#f0fdf4"
              border="1px solid #bbf7d0"
              borderRadius="6px"
              px="10px"
              h="32px"
              align="center"
              gap="6px"
            >
              <Box w="6px" h="6px" borderRadius="50%" bg="#15803d" />
              <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                {selectedStore.store_name}
              </Text>
            </Flex>
          )}

          {stores.length > 0 && (
            <Select
              size="sm"
              h="32px"
              w="180px"
              fontSize="13px"
              borderRadius="6px"
              borderColor="#EFEFEF"
              bg="white"
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
            >
              <option value="">All Stores</option>
              {stores.map((s) => (
                <option key={s.store_id} value={s.store_id}>
                  {s.store_name}
                </option>
              ))}
            </Select>
          )}

          <Button
            bg="#111111"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaPlus fontSize="13px" />}
            onClick={onCreateOpen}
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
            transition="background 0.1s"
          >
            New Ward Indent
          </Button>
        </HStack>
      </Flex>

      {/* ── Search + Filter Bar (Patients.jsx Style) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
        flexWrap="wrap"
      >
        <Text fontSize="13px" color="var(--hx-placeholder)" flexShrink={0}>⌕</Text>
        <Input
          placeholder="Search by indent #, department, or patient UMR..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="14px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="220px"
        />

        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#EFEFEF"
            color="#6B6B75"
            fontSize="13px"
            fontWeight="700"
            display="flex"
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            border="none"
            onClick={() => setSearchTerm("")}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            ×
          </Box>
        )}

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />

        <Select
          size="sm"
          w="150px"
          fontSize="13px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="PARTIALLY_DISPENSED">Partially Dispensed</option>
          <option value="COMPLETED">Completed</option>
          <option value="REJECTED">Rejected</option>
        </Select>

        <Select
          size="sm"
          w="130px"
          fontSize="13px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="">All Priorities</option>
          <option value="STAT">STAT Emergency</option>
          <option value="URGENT">Urgent</option>
          <option value="NORMAL">Normal</option>
        </Select>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
        <Text fontSize="13px" color="var(--hx-muted)" flexShrink={0} whiteSpace="nowrap">
          {filteredRequests.length} of {requests.length}
        </Text>
      </Flex>

      {/* ── Table (Patients.jsx Style) ── */}
      {filteredRequests.length > 0 ? (
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th py="10px" pl="16px" fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Indent #
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Department / Ward
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Priority
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Items Count
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Progress (Dispensed / Req)
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Status
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Created Date
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="center" w="100px">
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredRequests.map((req) => (
                <Tr key={req.request_id} _hover={{ bg: "#F1F1F1" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                  <Td py="10px" pl="16px">
                    <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                      {req.request_number}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                      {req.department_name || `Dept #${req.requesting_department_id || "N/A"}`}
                    </Text>
                    {req.umr_no && (
                      <Text fontSize="13px" color="var(--hx-muted)">
                        Patient UMR: {req.umr_no}
                      </Text>
                    )}
                  </Td>

                  <Td py="10px">
                    {getPriorityPill(req.priority)}
                  </Td>

                  <Td py="10px" fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                    {req.item_count || 1} items
                  </Td>

                  <Td py="10px">
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                      {req.total_dispensed_qty || 0} / {req.total_requested_qty || 0} units
                    </Text>
                  </Td>

                  <Td py="10px">
                    {getStatusPill(req.status)}
                  </Td>

                  <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                    {new Date(req.created_at).toLocaleDateString()}
                  </Td>

                  <Td py="10px">
                    <HStack spacing="4px" justify="center">
                      <Tooltip label="Review Indent" hasArrow placement="top">
                        <IconButton
                          icon={<FaEye fontSize="13px" />}
                          size="sm"
                          w="28px"
                          h="28px"
                          minW="28px"
                          variant="ghost"
                          color="#6B6B75"
                          borderRadius="6px"
                          _hover={{ bg: "#F0EEFE", color: "#111111" }}
                          onClick={() => handleOpenDetails(req.request_id)}
                          aria-label="Review"
                        />
                      </Tooltip>

                      {(req.status === "APPROVED" || req.status === "PARTIALLY_DISPENSED") && (
                        <Tooltip label="Dispense Medicines" hasArrow placement="top">
                          <IconButton
                            icon={<FaPills fontSize="13px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#111111"
                            borderRadius="6px"
                            _hover={{ bg: "#111111", color: "white" }}
                            onClick={() => handleProceedToDispense(req)}
                            aria-label="Dispense"
                          />
                        </Tooltip>
                      )}
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" textAlign="center" py="48px">
          <Icon as={FaClinicMedical} boxSize="36px" color="#d0d5dd" mb="12px" />
          <Heading fontSize="14px" fontWeight="600" color="#161616">
            No Ward Indents Found
          </Heading>
          <Text fontSize="13px" color="var(--hx-muted)" mt="4px">
            Requisitions created by wards or departments will appear here.
          </Text>
        </Box>
      )}

      {/* ── CREATE WARD INDENT MODAL ── */}
      <Modal isOpen={isCreateOpen} onClose={onCreateClose} size="xl">
        <ModalOverlay />
        <ModalContent borderRadius="8px">
          <ModalHeader py="12px" px="16px" fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF">
            New Ward / Department Requisition
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px" px="16px">
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px" mb="16px">
              <Box>
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Requesting Department *</Text>
                <Select
                  size="sm"
                  h="32px"
                  fontSize="13px"
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  value={newRequestDept}
                  onChange={(e) => setNewRequestDept(e.target.value)}
                >
                  {departments.map((d) => (
                    <option key={d.dept_id} value={d.dept_id}>{d.department}</option>
                  ))}
                </Select>
              </Box>

              <Box>
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Fulfilling Store *</Text>
                <Select
                  size="sm"
                  h="32px"
                  fontSize="13px"
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  value={newRequestStore}
                  onChange={(e) => setNewRequestStore(e.target.value)}
                >
                  {stores.map((s) => (
                    <option key={s.store_id} value={s.store_id}>{s.store_name}</option>
                  ))}
                </Select>
              </Box>

              <Box>
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Priority Level</Text>
                <Select
                  size="sm"
                  h="32px"
                  fontSize="13px"
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  value={newRequestPriority}
                  onChange={(e) => setNewRequestPriority(e.target.value)}
                >
                  <option value="NORMAL">Normal</option>
                  <option value="URGENT">Urgent</option>
                  <option value="STAT">STAT Emergency</option>
                </Select>
              </Box>

              <Box>
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Patient UMR (Optional)</Text>
                <Input
                  size="sm"
                  h="32px"
                  fontSize="13px"
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  placeholder="e.g. UMR-2024-0012"
                  value={newRequestPatientUmr}
                  onChange={(e) => setNewRequestPatientUmr(e.target.value)}
                />
              </Box>
            </SimpleGrid>

            {/* Medicines List Search in Modal */}
            <Box mb="12px" p="12px" bg="#fafbfc" border="1px solid #EFEFEF" borderRadius="6px">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="8px">
                Search & Add Medicines
              </Text>

              <Flex gap="8px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="6px" px="8px" py="4px" mb="8px">
                <Text fontSize="13px" color="var(--hx-placeholder)">⌕</Text>
                <Input
                  variant="unstyled"
                  fontSize="13px"
                  placeholder="Type medicine name or code..."
                  value={itemSearchTerm}
                  onChange={(e) => handleSearchStockItems(e.target.value)}
                />
              </Flex>

              {searchedStockItems.length > 0 && (
                <Box maxH="140px" overflowY="auto" bg="white" border="1px solid #EFEFEF" borderRadius="6px" p="4px" mb="8px">
                  {searchedStockItems.map((it) => (
                    <Flex
                      key={it.item_id}
                      p="6px 8px"
                      justify="space-between"
                      align="center"
                      cursor="pointer"
                      _hover={{ bg: "#F1F1F1" }}
                      borderRadius="4px"
                      onClick={() => handleAddItemToRequest(it)}
                    >
                      <Box>
                        <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{it.item_name}</Text>
                        <Text fontSize="13px" color="var(--hx-muted)">Store Stock: {it.quantity}</Text>
                      </Box>
                      <Button size="2xs" h="20px" bg="var(--hx-accent)" color="white" fontSize="13px">
                        + Add
                      </Button>
                    </Flex>
                  ))}
                </Box>
              )}

              {newRequestItems.length > 0 && (
                <Table size="sm" variant="simple" bg="white" border="1px solid #EFEFEF" borderRadius="6px">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="13px" color="var(--hx-muted)">Medicine</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" w="100px">Req Qty</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" w="40px"></Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {newRequestItems.map((it, idx) => (
                      <Tr key={it.item_id} borderBottom="1px solid #f0f2f5">
                        <Td py="6px" fontSize="13px" fontWeight="500">{it.item_name}</Td>
                        <Td py="6px">
                          <NumberInput
                            size="xs"
                            min={1}
                            max={9999}
                            value={it.requested_quantity}
                            onChange={(val) => handleUpdateItemQty(idx, val)}
                          >
                            <NumberInputField textAlign="center" fontSize="13px" />
                            <NumberInputStepper>
                              <NumberIncrementStepper />
                              <NumberDecrementStepper />
                            </NumberInputStepper>
                          </NumberInput>
                        </Td>
                        <Td py="6px">
                          <IconButton
                            icon={<FaTrash fontSize="13px" />}
                            size="xs"
                            w="22px"
                            h="22px"
                            variant="ghost"
                            color="#B91C1C"
                            onClick={() => handleRemoveItem(idx)}
                            aria-label="Remove"
                          />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              )}
            </Box>

            <Box>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Clinical Remarks</Text>
              <Textarea
                fontSize="13px"
                borderRadius="6px"
                borderColor="#EFEFEF"
                placeholder="Reason for requisition..."
                value={newRequestNotes}
                onChange={(e) => setNewRequestNotes(e.target.value)}
                rows={2}
              />
            </Box>
          </ModalBody>
          <ModalFooter py="12px" px="16px" borderTop="1px solid #EFEFEF">
            <Button size="sm" h="30px" variant="ghost" fontSize="13px" mr="8px" onClick={onCreateClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              h="30px"
              bg="#111111"
              color="white"
              fontSize="13px"
              fontWeight="500"
              isLoading={createSubmitting}
              onClick={handleCreateSubmit}
              _hover={{ bg: "#262629" }}
            >
              Submit Requisition
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── DETAIL & APPROVAL MODAL ── */}
      <Modal isOpen={isDetailOpen} onClose={onDetailClose} size="2xl">
        <ModalOverlay />
        <ModalContent borderRadius="8px">
          <ModalHeader py="12px" px="16px" fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF">
            Requisition #{selectedRequest?.request_number}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px" px="16px">
            {detailLoading || !selectedRequest ? (
              <Flex justify="center" align="center" py="32px">
                <Text fontSize="13px" color="var(--hx-muted)">Loading details...</Text>
              </Flex>
            ) : (
              <Box>
                <SimpleGrid columns={4} spacing="10px" mb="14px" p="10px" bg="#fafbfc" borderRadius="6px" border="1px solid #EFEFEF">
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">Department</Text>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{selectedRequest.department_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">Priority</Text>
                    <Box mt="2px">{getPriorityPill(selectedRequest.priority)}</Box>
                  </Box>
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">Target Store</Text>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{selectedRequest.store_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">Status</Text>
                    <Box mt="2px">{getStatusPill(selectedRequest.status)}</Box>
                  </Box>
                </SimpleGrid>

                {selectedRequest.request_notes && (
                  <Box mb="12px" p="8px 10px" bg="#F0EEFE" borderRadius="6px" border="1px solid #bfdbfe">
                    <Text fontSize="13px" color="var(--hx-accent-ink)">{selectedRequest.request_notes}</Text>
                  </Box>
                )}

                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="8px">
                  Requested Medicines ({selectedRequest.items?.length || 0})
                </Text>

                <Box border="1px solid #EFEFEF" borderRadius="6px" overflow="hidden">
                  <Table size="sm" variant="simple">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Medicine</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" isNumeric>Req Qty</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" isNumeric>Approved</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" isNumeric>Dispensed</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" isNumeric>Store Stock</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {selectedRequest.items?.map((item) => (
                        <Tr key={item.id} borderBottom="1px solid #f0f2f5">
                          <Td py="8px" fontSize="13px" fontWeight="500">{item.item_name}</Td>
                          <Td py="8px" isNumeric fontSize="13px" fontWeight="600">{item.requested_quantity}</Td>
                          <Td py="8px" isNumeric fontSize="13px" fontWeight="600" color="var(--hx-ink)">{item.approved_quantity}</Td>
                          <Td py="8px" isNumeric fontSize="13px" fontWeight="600" color={item.dispensed_quantity >= item.requested_quantity ? "var(--hxp-green-ink)" : "var(--hx-ink-2)"}>
                            {item.dispensed_quantity}
                          </Td>
                          <Td py="8px" isNumeric fontSize="13px" fontWeight="600" color={item.current_store_stock > 0 ? "var(--hxp-green-ink)" : "var(--hx-danger)"}>
                            {item.current_store_stock}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </Box>
            )}
          </ModalBody>
          <ModalFooter py="12px" px="16px" borderTop="1px solid #EFEFEF">
            <Button size="sm" h="30px" variant="ghost" fontSize="13px" mr="8px" onClick={onDetailClose}>
              Close
            </Button>

            {selectedRequest?.status === "PENDING" && (
              <HStack spacing="8px">
                <Button
                  size="sm"
                  h="30px"
                  color="#B91C1C"
                  variant="outline"
                  borderColor="#fca5a5"
                  fontSize="13px"
                  onClick={onRejectOpen}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  h="30px"
                  bg="#111111"
                  color="white"
                  fontSize="13px"
                  fontWeight="500"
                  isLoading={actionSubmitting}
                  onClick={handleApproveRequest}
                  _hover={{ bg: "#262629" }}
                >
                  Approve Indent
                </Button>
              </HStack>
            )}

            {(selectedRequest?.status === "APPROVED" || selectedRequest?.status === "PARTIALLY_DISPENSED") && (
              <Button
                size="sm"
                h="30px"
                bg="#111111"
                color="white"
                fontSize="13px"
                fontWeight="500"
                leftIcon={<FaPills fontSize="13px" />}
                onClick={() => {
                  onDetailClose();
                  handleProceedToDispense(selectedRequest);
                }}
                _hover={{ bg: "#262629" }}
              >
                Dispense Medicines
              </Button>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── REJECT MODAL ── */}
      <Modal isOpen={isRejectOpen} onClose={onRejectClose} size="sm">
        <ModalOverlay />
        <ModalContent borderRadius="8px">
          <ModalHeader py="12px" px="16px" fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF">
            Reject Requisition
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px" px="16px">
            <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)" mb="6px">
              Rejection Reason *
            </Text>
            <Textarea
              fontSize="13px"
              borderRadius="6px"
              borderColor="#EFEFEF"
              placeholder="e.g. Stock unavailable, Duplicate request..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={3}
            />
          </ModalBody>
          <ModalFooter py="12px" px="16px" borderTop="1px solid #EFEFEF">
            <Button size="sm" h="30px" variant="ghost" fontSize="13px" mr="8px" onClick={onRejectClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              h="30px"
              bg="#B91C1C"
              color="white"
              fontSize="13px"
              fontWeight="500"
              isLoading={actionSubmitting}
              onClick={handleRejectRequest}
              _hover={{ bg: "#b91c1c" }}
            >
              Confirm Rejection
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PharmacyRequestManagement;
