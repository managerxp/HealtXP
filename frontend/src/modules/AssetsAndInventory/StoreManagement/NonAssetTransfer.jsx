import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Grid,
  GridItem,
  Button,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Badge,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormHelperText,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Textarea,
  Tooltip,
  useToast,
  useDisclosure,
  Icon,
  Spinner,
  Divider,
  Tag,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
} from "@chakra-ui/react";
import {
  FaExchangeAlt,
  FaBoxes,
  FaWarehouse,
  FaSearch,
  FaFilter,
  FaRedo,
  FaHistory,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaPlus,
  FaEye,
  FaArrowRight,
  FaTrash,
  FaFileInvoice,
  FaPrint,
  FaLayerGroup,
  FaCheck,
  FaBan,
  FaExclamationTriangle,
  FaTag,
  FaCalendarAlt,
} from "react-icons/fa";
import { nonAssetTransferAPI, storeMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const NonAssetTransferPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const currentUserName = user?.name || user?.username || "Store User";
  const toast = useToast();

  // ── Tab state: 0 = Requests, 1 = Movement History, 2 = Store Stock Explorer ──
  const [activeTabIndex, setActiveTabIndex] = useState(0);

  // ── Master data states ──
  const [stores, setStores] = useState([]);

  // ── Metrics ──
  const [metrics, setMetrics] = useState({
    total_requests: 0,
    pending_requests: 0,
    approved_requests: 0,
    rejected_requests: 0,
    total_units_transferred: 0,
    total_unique_items_moved: 0,
  });

  // ── Transfer Requests List State ──
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [reqStatusFilter, setReqStatusFilter] = useState("all");
  const [reqFromStoreFilter, setReqFromStoreFilter] = useState("all");
  const [reqToStoreFilter, setReqToStoreFilter] = useState("all");
  const [reqSearchTerm, setReqSearchTerm] = useState("");
  const [reqDateFrom, setReqDateFrom] = useState("");
  const [reqDateTo, setReqDateTo] = useState("");
  const [reqPage, setReqPage] = useState(1);
  const [reqTotalPages, setReqTotalPages] = useState(1);
  const [reqTotalCount, setReqTotalCount] = useState(0);

  // ── Movement History State ──
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [histActionFilter, setHistActionFilter] = useState("all");
  const [histFromStoreFilter, setHistFromStoreFilter] = useState("all");
  const [histToStoreFilter, setHistToStoreFilter] = useState("all");
  const [histSearchTerm, setHistSearchTerm] = useState("");
  const [histDateFrom, setHistDateFrom] = useState("");
  const [histDateTo, setHistDateTo] = useState("");
  const [histPage, setHistPage] = useState(1);
  const [histTotalPages, setHistTotalPages] = useState(1);
  const [histTotalCount, setHistTotalCount] = useState(0);

  // ── Stock Explorer State ──
  const [explorerStoreId, setExplorerStoreId] = useState("");
  const [explorerStock, setExplorerStock] = useState([]);
  const [loadingExplorerStock, setLoadingExplorerStock] = useState(false);
  const [explorerSearch, setExplorerSearch] = useState("");

  // ── Modals Disclosure ──
  const raiseModal = useDisclosure();
  const approveModal = useDisclosure();
  const rejectModal = useDisclosure();
  const detailsModal = useDisclosure();

  // ── Raise Request Form State ──
  const [newFromStore, setNewFromStore] = useState("");
  const [newToStore, setNewToStore] = useState("");
  const [newRequestReason, setNewRequestReason] = useState("");
  const [availableItemsForFromStore, setAvailableItemsForFromStore] = useState([]);
  const [loadingAvailableItems, setLoadingAvailableItems] = useState(false);
  const [selectedStockId, setSelectedStockId] = useState("");
  const [addItemQty, setAddItemQty] = useState(1);
  const [stagedItems, setStagedItems] = useState([]);
  const [isSubmittingRaise, setIsSubmittingRaise] = useState(false);

  // ── Action Target (Approve/Reject/Details) ──
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [approvalRemarks, setApprovalRemarks] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // ── Load Stores ──
  const fetchStores = useCallback(async () => {
    try {
      const res = await (storeMasterAPI.getAllStores
        ? storeMasterAPI.getAllStores({ hospital_id, limit: 1000 })
        : storeMasterAPI.getStores({ hospital_id, limit: 1000 }));
      const data = res?.data;
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : [];
      setStores(list);
      if (list.length > 0 && !explorerStoreId) {
        setExplorerStoreId(String(list[0].store_id));
      }
    } catch (err) {
      console.warn("Error fetching stores:", err);
    }
  }, [hospital_id, explorerStoreId]);

  // ── Fetch Metrics ──
  const fetchMetrics = useCallback(async () => {
    try {
      const res = await nonAssetTransferAPI.getMetrics({ hospital_id });
      if (res.data?.success && res.data.data) {
        setMetrics(res.data.data);
      }
    } catch (err) {
      console.error("Error fetching transfer metrics:", err);
    }
  }, [hospital_id]);

  // ── Fetch Transfer Requests ──
  const fetchTransferRequests = useCallback(async () => {
    setLoadingRequests(true);
    try {
      const params = {
        hospital_id,
        status: reqStatusFilter !== "all" ? reqStatusFilter : undefined,
        from_store_id: reqFromStoreFilter !== "all" ? reqFromStoreFilter : undefined,
        to_store_id: reqToStoreFilter !== "all" ? reqToStoreFilter : undefined,
        date_from: reqDateFrom || undefined,
        date_to: reqDateTo || undefined,
        search: reqSearchTerm.trim() || undefined,
        page: reqPage,
        limit: 15,
      };
      const res = await nonAssetTransferAPI.getTransferRequests(params);
      if (res.data?.success) {
        setRequests(res.data.data || []);
        setReqTotalCount(res.data.pagination?.total || 0);
        setReqTotalPages(res.data.pagination?.totalPages || 1);
      } else {
        setRequests([]);
      }
    } catch (err) {
      console.error("Error fetching transfer requests:", err);
      toast({
        title: "Failed to load requests",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
      setRequests([]);
    } finally {
      setLoadingRequests(false);
    }
  }, [
    hospital_id,
    reqStatusFilter,
    reqFromStoreFilter,
    reqToStoreFilter,
    reqDateFrom,
    reqDateTo,
    reqSearchTerm,
    reqPage,
    toast,
  ]);

  // ── Fetch Movement History ──
  const fetchMovementHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const params = {
        hospital_id,
        action: histActionFilter !== "all" ? histActionFilter : undefined,
        from_store_id: histFromStoreFilter !== "all" ? histFromStoreFilter : undefined,
        to_store_id: histToStoreFilter !== "all" ? histToStoreFilter : undefined,
        date_from: histDateFrom || undefined,
        date_to: histDateTo || undefined,
        search: histSearchTerm.trim() || undefined,
        page: histPage,
        limit: 20,
      };
      const res = await nonAssetTransferAPI.getMovementHistory(params);
      if (res.data?.success) {
        setHistory(res.data.data || []);
        setHistTotalCount(res.data.pagination?.total || 0);
        setHistTotalPages(res.data.pagination?.totalPages || 1);
      } else {
        setHistory([]);
      }
    } catch (err) {
      console.error("Error fetching movement history:", err);
      toast({
        title: "Failed to load history",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [
    hospital_id,
    histActionFilter,
    histFromStoreFilter,
    histToStoreFilter,
    histDateFrom,
    histDateTo,
    histSearchTerm,
    histPage,
    toast,
  ]);

  // ── Fetch Explorer Stock for a Store ──
  const fetchExplorerStock = useCallback(async (storeId) => {
    if (!storeId) return;
    setLoadingExplorerStock(true);
    try {
      const res = await nonAssetTransferAPI.getAvailableStock(storeId, {
        hospital_id,
      });
      if (res.data?.success) {
        setExplorerStock(res.data.data || []);
      } else {
        setExplorerStock([]);
      }
    } catch (err) {
      console.error("Error fetching explorer stock:", err);
      setExplorerStock([]);
    } finally {
      setLoadingExplorerStock(false);
    }
  }, [hospital_id]);

  // Initial load
  useEffect(() => {
    fetchStores();
    fetchMetrics();
  }, [fetchStores, fetchMetrics]);

  // Reload when tab or filters change
  useEffect(() => {
    if (activeTabIndex === 0) {
      fetchTransferRequests();
    } else if (activeTabIndex === 1) {
      fetchMovementHistory();
    } else if (activeTabIndex === 2 && explorerStoreId) {
      fetchExplorerStock(explorerStoreId);
    }
  }, [
    activeTabIndex,
    fetchTransferRequests,
    fetchMovementHistory,
    fetchExplorerStock,
    explorerStoreId,
  ]);

  // ── When Source Store changes in Raise Modal, load available non-asset stock ──
  const loadAvailableForSourceStore = async (storeId) => {
    if (!storeId) {
      setAvailableItemsForFromStore([]);
      setSelectedStockId("");
      return;
    }
    setLoadingAvailableItems(true);
    try {
      const res = await nonAssetTransferAPI.getAvailableStock(storeId, { hospital_id });
      if (res.data?.success) {
        setAvailableItemsForFromStore(res.data.data || []);
      } else {
        setAvailableItemsForFromStore([]);
      }
    } catch (err) {
      console.error("Error loading available stock for store:", err);
      setAvailableItemsForFromStore([]);
    } finally {
      setLoadingAvailableItems(false);
    }
  };

  const handleSourceStoreChange = (storeId) => {
    setNewFromStore(storeId);
    setStagedItems([]);
    setSelectedStockId("");
    setAddItemQty(1);
    loadAvailableForSourceStore(storeId);
  };

  // Find currently picked stock batch in modal
  const currentlyPickedStock = useMemo(() => {
    if (!selectedStockId) return null;
    return (
      availableItemsForFromStore.find(
        (s) => String(s.stock_id) === String(selectedStockId)
      ) || null
    );
  }, [selectedStockId, availableItemsForFromStore]);

  // Add Item to Staged Items list
  const handleAddItemToRequest = () => {
    if (!currentlyPickedStock) {
      toast({
        title: "Select an Item & Batch",
        description: "Please choose an available item and batch from the dropdown.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const qty = parseInt(addItemQty, 10);
    if (isNaN(qty) || qty <= 0) {
      toast({
        title: "Invalid Quantity",
        description: "Quantity must be at least 1 unit.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (qty > currentlyPickedStock.available_quantity) {
      toast({
        title: "Quantity Exceeds Available Stock",
        description: `Only ${currentlyPickedStock.available_quantity} units available for batch ${currentlyPickedStock.batch_no}.`,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    // Check if same item & batch already added
    const existingIndex = stagedItems.findIndex(
      (it) => String(it.source_stock_id) === String(currentlyPickedStock.stock_id)
    );

    if (existingIndex !== -1) {
      toast({
        title: "Item & Batch Already Added",
        description: "This batch is already added to the request. You can remove it first to re-add.",
        status: "info",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const newItem = {
      source_stock_id: currentlyPickedStock.stock_id,
      item_id: currentlyPickedStock.item_id,
      item_name: currentlyPickedStock.item_name,
      item_code: currentlyPickedStock.item_code,
      item_varient_id: currentlyPickedStock.item_varient_id,
      varient_name: currentlyPickedStock.varient_name,
      sku_code: currentlyPickedStock.sku_code,
      pack_size: currentlyPickedStock.pack_size,
      batch_no: currentlyPickedStock.batch_no,
      expiry_date: currentlyPickedStock.expiry_date,
      available_quantity: currentlyPickedStock.available_quantity,
      requested_quantity: qty,
      selling_price: currentlyPickedStock.selling_price || 0,
      uom_name: currentlyPickedStock.uom_name,
    };

    setStagedItems((prev) => [...prev, newItem]);
    setSelectedStockId("");
    setAddItemQty(1);
  };

  const handleRemoveStagedItem = (index) => {
    setStagedItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit Raise Request
  const handleSubmitRaiseRequest = async () => {
    if (!newFromStore) {
      toast({
        title: "Source Store Required",
        description: "Please select the supplying store.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!newToStore) {
      toast({
        title: "Destination Store Required",
        description: "Please select the requesting store.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (newFromStore === newToStore) {
      toast({
        title: "Invalid Store Selection",
        description: "Source store and Destination store cannot be the same.",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    if (stagedItems.length === 0) {
      toast({
        title: "No Items Added",
        description: "Please add at least one non-asset item to transfer.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmittingRaise(true);
    try {
      const payload = {
        hospital_id,
        from_store_id: parseInt(newFromStore, 10),
        to_store_id: parseInt(newToStore, 10),
        request_reason: newRequestReason.trim(),
        requested_by: user?.id || null,
        requested_by_name: currentUserName,
        items: stagedItems.map((item) => ({
          item_id: item.item_id,
          item_varient_id: item.item_varient_id,
          source_stock_id: item.source_stock_id,
          batch_no: item.batch_no,
          expiry_date: item.expiry_date,
          requested_quantity: item.requested_quantity,
          selling_price: item.selling_price,
        })),
      };

      const res = await nonAssetTransferAPI.createTransferRequest(payload);
      if (res.data?.success) {
        toast({
          title: "Transfer Request Raised Successfully!",
          description: `${res.data.message || `Request ${res.data.data?.transfer_number} is now Pending Approval.`}`,
          status: "success",
          duration: 5000,
          isClosable: true,
        });

        // Reset and close
        raiseModal.onClose();
        setNewFromStore("");
        setNewToStore("");
        setNewRequestReason("");
        setStagedItems([]);
        setSelectedStockId("");
        setAddItemQty(1);

        // Refresh metrics and list
        fetchMetrics();
        fetchTransferRequests();
      }
    } catch (err) {
      console.error("Error creating transfer request:", err);
      toast({
        title: "Failed to Raise Request",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 4500,
        isClosable: true,
      });
    } finally {
      setIsSubmittingRaise(false);
    }
  };

  // ── Open Approval Modal ──
  const handleOpenApproveModal = (transfer) => {
    setSelectedTransfer(transfer);
    setApprovalRemarks("");
    approveModal.onOpen();
  };

  // ── Confirm Approval & Stock Transfer ──
  const handleConfirmApproval = async () => {
    if (!selectedTransfer) return;
    setIsProcessingAction(true);
    try {
      const payload = {
        approved_by: user?.id || null,
        approved_by_name: currentUserName,
        approval_remarks: approvalRemarks.trim(),
      };
      const res = await nonAssetTransferAPI.approveTransferRequest(
        selectedTransfer.id,
        payload
      );
      if (res.data?.success) {
        toast({
          title: "Transfer Approved & Stock Moved!",
          description:
            res.data.message ||
            `Items transferred from ${selectedTransfer.from_store_name} to ${selectedTransfer.to_store_name}.`,
          status: "success",
          duration: 5000,
          isClosable: true,
        });

        approveModal.onClose();
        setSelectedTransfer(null);
        fetchMetrics();
        fetchTransferRequests();
      }
    } catch (err) {
      console.error("Error approving transfer:", err);
      toast({
        title: "Approval Failed",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 4500,
        isClosable: true,
      });
    } finally {
      setIsProcessingAction(false);
    }
  };

  // ── Open Rejection Modal ──
  const handleOpenRejectModal = (transfer) => {
    setSelectedTransfer(transfer);
    setRejectionReason("");
    rejectModal.onOpen();
  };

  // ── Confirm Rejection ──
  const handleConfirmRejection = async () => {
    if (!selectedTransfer) return;
    if (!rejectionReason.trim()) {
      toast({
        title: "Rejection Reason Required",
        description: "Please specify why this transfer request is being rejected.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsProcessingAction(true);
    try {
      const payload = {
        rejection_reason: rejectionReason.trim(),
        approved_by: user?.id || null,
        approved_by_name: currentUserName,
      };
      const res = await nonAssetTransferAPI.rejectTransferRequest(
        selectedTransfer.id,
        payload
      );
      if (res.data?.success) {
        toast({
          title: "Transfer Request Rejected",
          description: `Transfer ${selectedTransfer.transfer_number} was marked as rejected. No stock was moved.`,
          status: "info",
          duration: 4000,
          isClosable: true,
        });

        rejectModal.onClose();
        setSelectedTransfer(null);
        fetchMetrics();
        fetchTransferRequests();
      }
    } catch (err) {
      console.error("Error rejecting transfer:", err);
      toast({
        title: "Rejection Failed",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsProcessingAction(false);
    }
  };

  // ── View Details Modal ──
  const handleViewDetails = async (transfer) => {
    try {
      const res = await nonAssetTransferAPI.getTransferRequestById(transfer.id);
      if (res.data?.success && res.data.data) {
        setSelectedTransfer(res.data.data);
      } else {
        setSelectedTransfer(transfer);
      }
      detailsModal.onOpen();
    } catch (err) {
      console.warn("Could not fetch full details, showing preview:", err);
      setSelectedTransfer(transfer);
      detailsModal.onOpen();
    }
  };

  // ── Helper: Format Dates ──
  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // ── Helper: Status Badge ──
  const renderStatusBadge = (status) => {
    switch (status) {
      case "PENDING":
        return (
          <Badge
            colorScheme="yellow"
            px={3}
            py={1}
            borderRadius="full"
            fontSize="xs"
            fontWeight="bold"
            display="inline-flex"
            alignItems="center"
            gap={1}
            boxShadow="0 0 0 1px rgba(214, 158, 46, 0.4)"
          >
            <Icon as={FaClock} /> PENDING APPROVAL
          </Badge>
        );
      case "APPROVED":
        return (
          <Badge
            colorScheme="green"
            px={3}
            py={1}
            borderRadius="full"
            fontSize="xs"
            fontWeight="bold"
            display="inline-flex"
            alignItems="center"
            gap={1}
            boxShadow="0 0 0 1px rgba(56, 161, 105, 0.4)"
          >
            <Icon as={FaCheckCircle} /> APPROVED & TRANSFERRED
          </Badge>
        );
      case "REJECTED":
        return (
          <Badge
            colorScheme="red"
            px={3}
            py={1}
            borderRadius="full"
            fontSize="xs"
            fontWeight="bold"
            display="inline-flex"
            alignItems="center"
            gap={1}
          >
            <Icon as={FaTimesCircle} /> REJECTED
          </Badge>
        );
      default:
        return (
          <Badge colorScheme="gray" px={2} py={1} borderRadius="full">
            {status || "UNKNOWN"}
          </Badge>
        );
    }
  };

  // ── Helper: Action Badge in Movement History ──
  const renderActionBadge = (action) => {
    switch (action) {
      case "APPROVED_AND_TRANSFERRED":
        return (
          <Tag colorScheme="green" size="sm" fontWeight="bold">
            <Icon as={FaExchangeAlt} mr={1} /> Stock Transferred
          </Tag>
        );
      case "REQUEST_RAISED":
        return (
          <Tag colorScheme="blue" size="sm" fontWeight="bold">
            <Icon as={FaClock} mr={1} /> Request Raised
          </Tag>
        );
      case "REQUEST_REJECTED":
        return (
          <Tag colorScheme="red" size="sm" fontWeight="bold">
            <Icon as={FaBan} mr={1} /> Request Rejected
          </Tag>
        );
      default:
        return (
          <Tag colorScheme="gray" size="sm">
            {action}
          </Tag>
        );
    }
  };

  // Filtered explorer stock list
  const filteredExplorerStock = useMemo(() => {
    if (!explorerSearch.trim()) return explorerStock;
    const s = explorerSearch.toLowerCase();
    return explorerStock.filter(
      (item) =>
        item.item_name?.toLowerCase().includes(s) ||
        item.item_code?.toLowerCase().includes(s) ||
        item.varient_name?.toLowerCase().includes(s) ||
        item.batch_no?.toLowerCase().includes(s)
    );
  }, [explorerStock, explorerSearch]);

  return (
    <Box p={{ base: 4, md: 6 }} bg="gray.50" minH="100vh">
      {/* ── Top Header Banner ── */}
      <Flex
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "stretch", md: "center" }}
        mb={6}
        gap={4}
        p={5}
        bg="white"
        borderRadius="xl"
        boxShadow="sm"
        border="1px solid"
        borderColor="gray.200"
      >
        <Box>
          <HStack spacing={3} mb={1}>
            <Box
              p={2.5}
              bg="teal.500"
              color="white"
              borderRadius="lg"
              boxShadow="0 4px 12px rgba(49, 151, 149, 0.3)"
            >
              <Icon as={FaExchangeAlt} boxSize={5} />
            </Box>
            <Box>
              <Heading size="lg" color="gray.800" fontWeight="extrabold">
                Non-Asset Store Transfers
              </Heading>
              <Text fontSize="sm" color="gray.500">
                Inter-store non-asset transfer requests, approval workflow, and full stock movement history
              </Text>
            </Box>
          </HStack>
        </Box>

        <HStack spacing={3} wrap="wrap">
          <Button
            leftIcon={<FaRedo />}
            variant="outline"
            size="md"
            colorScheme="gray"
            onClick={() => {
              fetchMetrics();
              if (activeTabIndex === 0) fetchTransferRequests();
              if (activeTabIndex === 1) fetchMovementHistory();
              if (activeTabIndex === 2) fetchExplorerStock(explorerStoreId);
            }}
          >
            Refresh
          </Button>

          <Button
            leftIcon={<FaPlus />}
            colorScheme="teal"
            size="md"
            boxShadow="0 4px 14px rgba(49, 151, 149, 0.4)"
            _hover={{ bg: "teal.600", transform: "translateY(-1px)" }}
            onClick={() => {
              // Pre-clear form and open
              setNewFromStore("");
              setNewToStore("");
              setNewRequestReason("");
              setStagedItems([]);
              setSelectedStockId("");
              setAddItemQty(1);
              raiseModal.onOpen();
            }}
          >
            Raise Transfer Request
          </Button>
        </HStack>
      </Flex>

      {/* ── KPI Metric Cards ── */}
      <Grid
        templateColumns={{ base: "repeat(2, 1fr)", md: "repeat(4, 1fr)" }}
        gap={4}
        mb={6}
      >
        <GridItem>
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.200"
            boxShadow="xs"
            borderLeft="4px solid"
            borderLeftColor="blue.500"
          >
            <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
              Total Transfers
            </Text>
            <HStack justify="space-between" mt={2}>
              <Heading size="md" color="gray.800">
                {metrics.total_requests}
              </Heading>
              <Icon as={FaFileInvoice} color="blue.400" boxSize={5} />
            </HStack>
          </Box>
        </GridItem>

        <GridItem>
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.200"
            boxShadow="xs"
            borderLeft="4px solid"
            borderLeftColor="yellow.400"
          >
            <Text fontSize="xs" fontWeight="bold" color="yellow.600" textTransform="uppercase">
              Pending Approvals
            </Text>
            <HStack justify="space-between" mt={2}>
              <Heading size="md" color="yellow.600">
                {metrics.pending_requests}
              </Heading>
              <Icon as={FaClock} color="yellow.400" boxSize={5} />
            </HStack>
          </Box>
        </GridItem>

        <GridItem>
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.200"
            boxShadow="xs"
            borderLeft="4px solid"
            borderLeftColor="green.500"
          >
            <Text fontSize="xs" fontWeight="bold" color="green.600" textTransform="uppercase">
              Approved & Transferred
            </Text>
            <HStack justify="space-between" mt={2}>
              <Heading size="md" color="green.600">
                {metrics.approved_requests}
              </Heading>
              <Icon as={FaCheckCircle} color="green.400" boxSize={5} />
            </HStack>
          </Box>
        </GridItem>

        <GridItem>
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.200"
            boxShadow="xs"
            borderLeft="4px solid"
            borderLeftColor="purple.500"
          >
            <Text fontSize="xs" fontWeight="bold" color="purple.600" textTransform="uppercase">
              Units Transferred
            </Text>
            <HStack justify="space-between" mt={2}>
              <Heading size="md" color="purple.600">
                {metrics.total_units_transferred}
              </Heading>
              <Icon as={FaBoxes} color="purple.400" boxSize={5} />
            </HStack>
          </Box>
        </GridItem>
      </Grid>

      {/* ── Main Tab Navigation ── */}
      <Box bg="white" borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.200">
        <Tabs
          index={activeTabIndex}
          onChange={(index) => setActiveTabIndex(index)}
          colorScheme="teal"
          isLazy
        >
          <TabList px={4} pt={3} borderBottom="1px solid" borderColor="gray.200">
            <Tab fontWeight="bold" fontSize="sm" gap={2} pb={3}>
              <Icon as={FaBoxes} />
              Transfer Requests & Approvals
              {metrics.pending_requests > 0 && (
                <Badge colorScheme="yellow" borderRadius="full" px={2}>
                  {metrics.pending_requests} Pending
                </Badge>
              )}
            </Tab>

            <Tab fontWeight="bold" fontSize="sm" gap={2} pb={3}>
              <Icon as={FaHistory} />
              Movement History Ledger
            </Tab>

            <Tab fontWeight="bold" fontSize="sm" gap={2} pb={3}>
              <Icon as={FaWarehouse} />
              Store Stock Explorer
            </Tab>
          </TabList>

          <TabPanels>
            {/* ════════════════════════════════════════════════════════════
                TAB 1: TRANSFER REQUESTS & APPROVALS
               ════════════════════════════════════════════════════════════ */}
            <TabPanel p={5}>
              {/* Filter controls */}
              <Grid
                templateColumns={{
                  base: "1fr",
                  md: "repeat(2, 1fr)",
                  lg: "repeat(5, 1fr) auto",
                }}
                gap={3}
                mb={5}
                alignItems="center"
              >
                <GridItem>
                  <InputGroup size="sm">
                    <InputLeftElement pointerEvents="none">
                      <FaSearch color="gray" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search transfer #, requester..."
                      value={reqSearchTerm}
                      onChange={(e) => setReqSearchTerm(e.target.value)}
                      borderRadius="md"
                    />
                  </InputGroup>
                </GridItem>

                <GridItem>
                  <Select
                    size="sm"
                    value={reqStatusFilter}
                    onChange={(e) => setReqStatusFilter(e.target.value)}
                    borderRadius="md"
                  >
                    <option value="all">All Statuses</option>
                    <option value="PENDING">Pending Approval</option>
                    <option value="APPROVED">Approved & Transferred</option>
                    <option value="REJECTED">Rejected</option>
                  </Select>
                </GridItem>

                <GridItem>
                  <Select
                    size="sm"
                    value={reqFromStoreFilter}
                    onChange={(e) => setReqFromStoreFilter(e.target.value)}
                    borderRadius="md"
                  >
                    <option value="all">All Source Stores</option>
                    {stores.map((st) => (
                      <option key={`from_${st.store_id}`} value={st.store_id}>
                        From: {st.store_name}
                      </option>
                    ))}
                  </Select>
                </GridItem>

                <GridItem>
                  <Select
                    size="sm"
                    value={reqToStoreFilter}
                    onChange={(e) => setReqToStoreFilter(e.target.value)}
                    borderRadius="md"
                  >
                    <option value="all">All Destination Stores</option>
                    {stores.map((st) => (
                      <option key={`to_${st.store_id}`} value={st.store_id}>
                        To: {st.store_name}
                      </option>
                    ))}
                  </Select>
                </GridItem>

                <GridItem>
                  <HStack spacing={1}>
                    <Input
                      type="date"
                      size="sm"
                      value={reqDateFrom}
                      onChange={(e) => setReqDateFrom(e.target.value)}
                      borderRadius="md"
                    />
                    <Text fontSize="xs" color="gray.500">to</Text>
                    <Input
                      type="date"
                      size="sm"
                      value={reqDateTo}
                      onChange={(e) => setReqDateTo(e.target.value)}
                      borderRadius="md"
                    />
                  </HStack>
                </GridItem>

                <GridItem>
                  <Button
                    size="sm"
                    variant="ghost"
                    colorScheme="gray"
                    onClick={() => {
                      setReqSearchTerm("");
                      setReqStatusFilter("all");
                      setReqFromStoreFilter("all");
                      setReqToStoreFilter("all");
                      setReqDateFrom("");
                      setReqDateTo("");
                      setReqPage(1);
                    }}
                  >
                    Clear Filters
                  </Button>
                </GridItem>
              </Grid>

              {/* Requests Table */}
              {loadingRequests ? (
                <Flex justify="center" align="center" py={12}>
                  <Spinner size="xl" color="teal.500" thickness="4px" />
                </Flex>
              ) : requests.length === 0 ? (
                <Box
                  textAlign="center"
                  py={12}
                  px={4}
                  border="2px dashed"
                  borderColor="gray.200"
                  borderRadius="lg"
                  bg="gray.50"
                >
                  <Icon as={FaBoxes} boxSize={10} color="gray.400" mb={3} />
                  <Heading size="sm" color="gray.600" mb={1}>
                    No Transfer Requests Found
                  </Heading>
                  <Text fontSize="sm" color="gray.500" mb={4}>
                    {reqSearchTerm || reqStatusFilter !== "all"
                      ? "No records matched your search filters."
                      : "No store transfer requests have been raised yet."}
                  </Text>
                  <Button
                    size="sm"
                    colorScheme="teal"
                    leftIcon={<FaPlus />}
                    onClick={() => raiseModal.onOpen()}
                  >
                    Raise First Transfer Request
                  </Button>
                </Box>
              ) : (
                <Box overflowX="auto" border="1px solid" borderColor="gray.200" borderRadius="lg">
                  <Table variant="simple" size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th py={3}>Transfer #</Th>
                        <Th py={3}>Requested Date</Th>
                        <Th py={3}>Source (From Store)</Th>
                        <Th py={3} textAlign="center"><Icon as={FaArrowRight} color="gray.400" /></Th>
                        <Th py={3}>Destination (To Store)</Th>
                        <Th py={3}>Items & Qty</Th>
                        <Th py={3}>Requested By</Th>
                        <Th py={3}>Status</Th>
                        <Th py={3} textAlign="center">Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {requests.map((reqItem) => (
                        <Tr
                          key={reqItem.id}
                          _hover={{ bg: "gray.50" }}
                          transition="background 0.15s"
                        >
                          <Td fontWeight="bold" color="teal.600">
                            {reqItem.transfer_number}
                          </Td>
                          <Td fontSize="xs" color="gray.600">
                            {formatDate(reqItem.requested_at)}
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="semibold" fontSize="sm">
                                {reqItem.from_store_name || `Store #${reqItem.from_store_id}`}
                              </Text>
                              {reqItem.from_store_code && (
                                <Text fontSize="xs" color="gray.500">
                                  {reqItem.from_store_code}
                                </Text>
                              )}
                            </VStack>
                          </Td>
                          <Td textAlign="center">
                            <Icon as={FaArrowRight} color="teal.500" />
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="semibold" fontSize="sm">
                                {reqItem.to_store_name || `Store #${reqItem.to_store_id}`}
                              </Text>
                              {reqItem.to_store_code && (
                                <Text fontSize="xs" color="gray.500">
                                  {reqItem.to_store_code}
                                </Text>
                              )}
                            </VStack>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="medium" fontSize="xs">
                                {reqItem.total_items_count} item{reqItem.total_items_count !== 1 ? "s" : ""}
                              </Text>
                              <Badge colorScheme="blue" variant="subtle" fontSize="2xs">
                                {reqItem.total_requested_quantity} units total
                              </Badge>
                            </VStack>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontSize="xs" fontWeight="medium">
                                {reqItem.requested_by_name || "Store User"}
                              </Text>
                              {reqItem.request_reason && (
                                <Text fontSize="2xs" color="gray.500" noOfLines={1} maxW="150px">
                                  {reqItem.request_reason}
                                </Text>
                              )}
                            </VStack>
                          </Td>
                          <Td>{renderStatusBadge(reqItem.status)}</Td>
                          <Td textAlign="center">
                            <HStack spacing={2} justify="center">
                              {reqItem.status === "PENDING" && (
                                <>
                                  <Tooltip label="Approve & Execute Stock Transfer" hasArrow>
                                    <Button
                                      size="xs"
                                      colorScheme="green"
                                      leftIcon={<FaCheck />}
                                      onClick={() => handleOpenApproveModal(reqItem)}
                                    >
                                      Approve
                                    </Button>
                                  </Tooltip>
                                  <Tooltip label="Reject Transfer Request" hasArrow>
                                    <Button
                                      size="xs"
                                      colorScheme="red"
                                      variant="outline"
                                      leftIcon={<FaTimesCircle />}
                                      onClick={() => handleOpenRejectModal(reqItem)}
                                    >
                                      Reject
                                    </Button>
                                  </Tooltip>
                                </>
                              )}
                              <Tooltip label="View Details & Items Breakdown" hasArrow>
                                <IconButton
                                  size="xs"
                                  icon={<FaEye />}
                                  variant="ghost"
                                  colorScheme="blue"
                                  aria-label="View Details"
                                  onClick={() => handleViewDetails(reqItem)}
                                />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              )}

              {/* Pagination */}
              {reqTotalPages > 1 && (
                <Flex justify="space-between" align="center" mt={4} pt={2}>
                  <Text fontSize="xs" color="gray.500">
                    Showing page {reqPage} of {reqTotalPages} ({reqTotalCount} total records)
                  </Text>
                  <HStack spacing={2}>
                    <Button
                      size="xs"
                      onClick={() => setReqPage((p) => Math.max(1, p - 1))}
                      isDisabled={reqPage <= 1}
                    >
                      Previous
                    </Button>
                    <Button
                      size="xs"
                      onClick={() => setReqPage((p) => Math.min(reqTotalPages, p + 1))}
                      isDisabled={reqPage >= reqTotalPages}
                    >
                      Next
                    </Button>
                  </HStack>
                </Flex>
              )}
            </TabPanel>

            {/* ════════════════════════════════════════════════════════════
                TAB 2: MOVEMENT HISTORY LEDGER (AUDIT TRAIL)
               ════════════════════════════════════════════════════════════ */}
            <TabPanel p={5}>
              <Box mb={4}>
                <Heading size="sm" color="gray.700" mb={1}>
                  Non-Asset Stock Movement Ledger
                </Heading>
                <Text fontSize="xs" color="gray.500">
                  Comprehensive audit trail recording every inter-store transfer request, approval, and stock dispatch.
                </Text>
              </Box>

              {/* History Filter Bar */}
              <Grid
                templateColumns={{
                  base: "1fr",
                  md: "repeat(2, 1fr)",
                  lg: "repeat(5, 1fr) auto",
                }}
                gap={3}
                mb={5}
                alignItems="center"
              >
                <GridItem>
                  <InputGroup size="sm">
                    <InputLeftElement pointerEvents="none">
                      <FaSearch color="gray" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search item, batch, transfer #..."
                      value={histSearchTerm}
                      onChange={(e) => setHistSearchTerm(e.target.value)}
                      borderRadius="md"
                    />
                  </InputGroup>
                </GridItem>

                <GridItem>
                  <Select
                    size="sm"
                    value={histActionFilter}
                    onChange={(e) => setHistActionFilter(e.target.value)}
                    borderRadius="md"
                  >
                    <option value="all">All Events / Actions</option>
                    <option value="APPROVED_AND_TRANSFERRED">Stock Transferred (Approved)</option>
                    <option value="REQUEST_RAISED">Request Raised</option>
                    <option value="REQUEST_REJECTED">Request Rejected</option>
                  </Select>
                </GridItem>

                <GridItem>
                  <Select
                    size="sm"
                    value={histFromStoreFilter}
                    onChange={(e) => setHistFromStoreFilter(e.target.value)}
                    borderRadius="md"
                  >
                    <option value="all">All Source Stores</option>
                    {stores.map((st) => (
                      <option key={`h_from_${st.store_id}`} value={st.store_id}>
                        From: {st.store_name}
                      </option>
                    ))}
                  </Select>
                </GridItem>

                <GridItem>
                  <Select
                    size="sm"
                    value={histToStoreFilter}
                    onChange={(e) => setHistToStoreFilter(e.target.value)}
                    borderRadius="md"
                  >
                    <option value="all">All Destination Stores</option>
                    {stores.map((st) => (
                      <option key={`h_to_${st.store_id}`} value={st.store_id}>
                        To: {st.store_name}
                      </option>
                    ))}
                  </Select>
                </GridItem>

                <GridItem>
                  <HStack spacing={1}>
                    <Input
                      type="date"
                      size="sm"
                      value={histDateFrom}
                      onChange={(e) => setHistDateFrom(e.target.value)}
                      borderRadius="md"
                    />
                    <Text fontSize="xs" color="gray.500">to</Text>
                    <Input
                      type="date"
                      size="sm"
                      value={histDateTo}
                      onChange={(e) => setHistDateTo(e.target.value)}
                      borderRadius="md"
                    />
                  </HStack>
                </GridItem>

                <GridItem>
                  <Button
                    size="sm"
                    variant="ghost"
                    colorScheme="gray"
                    onClick={() => {
                      setHistSearchTerm("");
                      setHistActionFilter("all");
                      setHistFromStoreFilter("all");
                      setHistToStoreFilter("all");
                      setHistDateFrom("");
                      setHistDateTo("");
                      setHistPage(1);
                    }}
                  >
                    Clear Filters
                  </Button>
                </GridItem>
              </Grid>

              {/* History Table */}
              {loadingHistory ? (
                <Flex justify="center" align="center" py={12}>
                  <Spinner size="xl" color="teal.500" thickness="4px" />
                </Flex>
              ) : history.length === 0 ? (
                <Box
                  textAlign="center"
                  py={12}
                  px={4}
                  border="2px dashed"
                  borderColor="gray.200"
                  borderRadius="lg"
                  bg="gray.50"
                >
                  <Icon as={FaHistory} boxSize={10} color="gray.400" mb={3} />
                  <Heading size="sm" color="gray.600" mb={1}>
                    No Movement History Logged Yet
                  </Heading>
                  <Text fontSize="sm" color="gray.500">
                    Movement history logs will appear here automatically whenever requests are raised, approved, or stock is transferred between stores.
                  </Text>
                </Box>
              ) : (
                <Box overflowX="auto" border="1px solid" borderColor="gray.200" borderRadius="lg">
                  <Table variant="simple" size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th py={3}>Timestamp</Th>
                        <Th py={3}>Transfer #</Th>
                        <Th py={3}>Action / Event</Th>
                        <Th py={3}>Non-Asset Item & Variant</Th>
                        <Th py={3}>Batch & Expiry</Th>
                        <Th py={3}>Movement Route</Th>
                        <Th py={3} textAlign="right">Qty Moved</Th>
                        <Th py={3}>Performed By</Th>
                        <Th py={3}>Remarks</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {history.map((hItem) => (
                        <Tr
                          key={hItem.movement_id}
                          _hover={{ bg: "gray.50" }}
                          transition="background 0.15s"
                        >
                          <Td fontSize="xs" color="gray.600" whiteSpace="nowrap">
                            {formatDate(hItem.created_at)}
                          </Td>
                          <Td fontWeight="bold" fontSize="xs" color="teal.600">
                            {hItem.transfer_number || "—"}
                          </Td>
                          <Td>{renderActionBadge(hItem.action)}</Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="semibold" fontSize="xs">
                                {hItem.item_name}
                              </Text>
                              <Text fontSize="2xs" color="gray.500">
                                {hItem.varient_name} ({hItem.item_code})
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Badge colorScheme="purple" variant="outline" fontSize="2xs">
                                Batch: {hItem.batch_no}
                              </Badge>
                              {hItem.expiry_date && (
                                <Text fontSize="2xs" color="gray.500">
                                  Exp: {formatShortDate(hItem.expiry_date)}
                                </Text>
                              )}
                            </VStack>
                          </Td>
                          <Td>
                            <HStack spacing={1.5} fontSize="xs">
                              <Text fontWeight="medium" color="blue.700">
                                {hItem.from_store_name}
                              </Text>
                              <Icon as={FaArrowRight} color="gray.400" boxSize={2.5} />
                              <Text fontWeight="medium" color="teal.700">
                                {hItem.to_store_name}
                              </Text>
                            </HStack>
                          </Td>
                          <Td textAlign="right">
                            <Badge
                              colorScheme={
                                hItem.action === "APPROVED_AND_TRANSFERRED"
                                  ? "green"
                                  : "blue"
                              }
                              fontSize="xs"
                              px={2}
                              py={0.5}
                              borderRadius="md"
                            >
                              {hItem.quantity} {hItem.uom_unit || "units"}
                            </Badge>
                          </Td>
                          <Td fontSize="xs" color="gray.700">
                            {hItem.performed_by_name || "System"}
                          </Td>
                          <Td fontSize="2xs" color="gray.500" maxW="200px" noOfLines={2}>
                            {hItem.remarks || "—"}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              )}

              {/* History Pagination */}
              {histTotalPages > 1 && (
                <Flex justify="space-between" align="center" mt={4} pt={2}>
                  <Text fontSize="xs" color="gray.500">
                    Showing page {histPage} of {histTotalPages} ({histTotalCount} total records)
                  </Text>
                  <HStack spacing={2}>
                    <Button
                      size="xs"
                      onClick={() => setHistPage((p) => Math.max(1, p - 1))}
                      isDisabled={histPage <= 1}
                    >
                      Previous
                    </Button>
                    <Button
                      size="xs"
                      onClick={() => setHistPage((p) => Math.min(histTotalPages, p + 1))}
                      isDisabled={histPage >= histTotalPages}
                    >
                      Next
                    </Button>
                  </HStack>
                </Flex>
              )}
            </TabPanel>

            {/* ════════════════════════════════════════════════════════════
                TAB 3: STORE STOCK EXPLORER (NON-ASSET STOCK BY STORE)
               ════════════════════════════════════════════════════════════ */}
            <TabPanel p={5}>
              <Flex
                direction={{ base: "column", md: "row" }}
                justify="space-between"
                align={{ base: "stretch", md: "center" }}
                gap={3}
                mb={5}
              >
                <HStack spacing={3} wrap="wrap">
                  <Text fontWeight="bold" fontSize="sm" color="gray.700" whiteSpace="nowrap">
                    Select Store to Inspect:
                  </Text>
                  <Select
                    size="sm"
                    maxW="260px"
                    value={explorerStoreId}
                    onChange={(e) => {
                      setExplorerStoreId(e.target.value);
                      fetchExplorerStock(e.target.value);
                    }}
                    fontWeight="semibold"
                    borderRadius="md"
                  >
                    {stores.map((st) => (
                      <option key={`exp_${st.store_id}`} value={st.store_id}>
                        {st.store_name} ({st.store_code || "STORE"})
                      </option>
                    ))}
                  </Select>
                </HStack>

                <InputGroup size="sm" maxW={{ base: "100%", md: "300px" }}>
                  <InputLeftElement pointerEvents="none">
                    <FaSearch color="gray" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search item, variant, batch..."
                    value={explorerSearch}
                    onChange={(e) => setExplorerSearch(e.target.value)}
                    borderRadius="md"
                  />
                </InputGroup>
              </Flex>

              {loadingExplorerStock ? (
                <Flex justify="center" align="center" py={12}>
                  <Spinner size="xl" color="teal.500" thickness="4px" />
                </Flex>
              ) : filteredExplorerStock.length === 0 ? (
                <Box
                  textAlign="center"
                  py={12}
                  px={4}
                  border="2px dashed"
                  borderColor="gray.200"
                  borderRadius="lg"
                  bg="gray.50"
                >
                  <Icon as={FaBoxes} boxSize={8} color="gray.400" mb={2} />
                  <Heading size="xs" color="gray.600">
                    No Non-Asset Stock Found in this Store
                  </Heading>
                  <Text fontSize="xs" color="gray.500" mt={1}>
                    This store currently has zero non-asset items in stock.
                  </Text>
                </Box>
              ) : (
                <Box overflowX="auto" border="1px solid" borderColor="gray.200" borderRadius="lg">
                  <Table variant="simple" size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th py={3}>Item Name & Code</Th>
                        <Th py={3}>Variant & Pack</Th>
                        <Th py={3}>Category</Th>
                        <Th py={3}>Batch Number</Th>
                        <Th py={3}>Expiry Date</Th>
                        <Th py={3} textAlign="right">Available Stock</Th>
                        <Th py={3} textAlign="center">Action</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredExplorerStock.map((stockItem) => (
                        <Tr key={stockItem.stock_id} _hover={{ bg: "gray.50" }}>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="semibold" fontSize="xs">
                                {stockItem.item_name}
                              </Text>
                              <Text fontSize="2xs" color="gray.500">
                                {stockItem.item_code}
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontSize="xs">{stockItem.varient_name}</Text>
                              {stockItem.pack_size && (
                                <Text fontSize="2xs" color="gray.500">
                                  Pack: {stockItem.pack_size}
                                </Text>
                              )}
                            </VStack>
                          </Td>
                          <Td fontSize="xs" color="gray.600">
                            {stockItem.category_name || "General"}
                          </Td>
                          <Td>
                            <Badge colorScheme="purple" fontSize="2xs" px={2} py={0.5}>
                              {stockItem.batch_no}
                            </Badge>
                          </Td>
                          <Td fontSize="xs" color="gray.600">
                            {formatShortDate(stockItem.expiry_date)}
                          </Td>
                          <Td textAlign="right">
                            <Badge
                              colorScheme="green"
                              variant="solid"
                              fontSize="xs"
                              px={2.5}
                              py={0.5}
                              borderRadius="full"
                            >
                              {stockItem.available_quantity} {stockItem.uom_unit || "units"}
                            </Badge>
                          </Td>
                          <Td textAlign="center">
                            <Button
                              size="xs"
                              colorScheme="teal"
                              variant="outline"
                              leftIcon={<FaExchangeAlt />}
                              onClick={() => {
                                // Prepopulate Raise Request Modal with this source store and item!
                                setNewFromStore(String(explorerStoreId));
                                setNewToStore("");
                                setNewRequestReason("");
                                setStagedItems([
                                  {
                                    source_stock_id: stockItem.stock_id,
                                    item_id: stockItem.item_id,
                                    item_name: stockItem.item_name,
                                    item_code: stockItem.item_code,
                                    item_varient_id: stockItem.item_varient_id,
                                    varient_name: stockItem.varient_name,
                                    sku_code: stockItem.sku_code,
                                    pack_size: stockItem.pack_size,
                                    batch_no: stockItem.batch_no,
                                    expiry_date: stockItem.expiry_date,
                                    available_quantity: stockItem.available_quantity,
                                    requested_quantity: 1,
                                    selling_price: stockItem.selling_price || 0,
                                    uom_name: stockItem.uom_name,
                                  },
                                ]);
                                loadAvailableForSourceStore(String(explorerStoreId));
                                raiseModal.onOpen();
                              }}
                            >
                              Transfer This
                            </Button>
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
      </Box>

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL 1: RAISE TRANSFER REQUEST
         ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={raiseModal.isOpen}
        onClose={raiseModal.onClose}
        size="2xl"
        closeOnOverlayClick={false}
      >
        <ModalOverlay backdropFilter="blur(3px)" />
        <ModalContent borderRadius="xl" overflow="hidden">
          <ModalHeader bg="teal.600" color="white" py={4}>
            <HStack spacing={2}>
              <Icon as={FaExchangeAlt} />
              <Text fontSize="lg" fontWeight="bold">
                Raise Non-Asset Transfer Request
              </Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />

          <ModalBody p={6}>
            <VStack spacing={5} align="stretch">
              <Alert status="info" borderRadius="md" py={2} px={3}>
                <AlertIcon />
                <Text fontSize="xs">
                  Transfers must be requested from a source store holding stock and approved by an authorized in-charge before stock is deducted and credited.
                </Text>
              </Alert>

              {/* Store Selection Grid */}
              <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4}>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="semibold">
                    Source Store (From Store)
                  </FormLabel>
                  <Select
                    placeholder="-- Select Supplying Store --"
                    value={newFromStore}
                    onChange={(e) => handleSourceStoreChange(e.target.value)}
                    borderRadius="md"
                  >
                    {stores.map((st) => (
                      <option
                        key={`modal_from_${st.store_id}`}
                        value={st.store_id}
                        disabled={String(st.store_id) === String(newToStore)}
                      >
                        {st.store_name} ({st.store_code || "STORE"})
                      </option>
                    ))}
                  </Select>
                  <FormHelperText fontSize="2xs">
                    Store from which stock will be dispatched.
                  </FormHelperText>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="semibold">
                    Destination Store (To Store)
                  </FormLabel>
                  <Select
                    placeholder="-- Select Requesting Store --"
                    value={newToStore}
                    onChange={(e) => setNewToStore(e.target.value)}
                    borderRadius="md"
                  >
                    {stores.map((st) => (
                      <option
                        key={`modal_to_${st.store_id}`}
                        value={st.store_id}
                        disabled={String(st.store_id) === String(newFromStore)}
                      >
                        {st.store_name} ({st.store_code || "STORE"})
                      </option>
                    ))}
                  </Select>
                  <FormHelperText fontSize="2xs">
                    Store receiving the items.
                  </FormHelperText>
                </FormControl>
              </Grid>

              {/* Item Selection Box (enabled only when source store is picked) */}
              <Box
                p={4}
                bg="gray.50"
                borderRadius="lg"
                border="1px solid"
                borderColor="gray.200"
              >
                <Text fontSize="xs" fontWeight="bold" color="gray.700" mb={3} textTransform="uppercase">
                  Add Non-Asset Items to Requisition
                </Text>

                {!newFromStore ? (
                  <Text fontSize="xs" color="gray.500" fontStyle="italic">
                    Please select a Source Store above to view available non-asset items and batches.
                  </Text>
                ) : loadingAvailableItems ? (
                  <Flex align="center" gap={2} py={3}>
                    <Spinner size="sm" color="teal.500" />
                    <Text fontSize="xs" color="gray.600">Loading available store stock...</Text>
                  </Flex>
                ) : availableItemsForFromStore.length === 0 ? (
                  <Alert status="warning" borderRadius="md" py={2}>
                    <AlertIcon />
                    <Text fontSize="xs">
                      No positive non-asset stock found in this source store. Please choose another store.
                    </Text>
                  </Alert>
                ) : (
                  <VStack spacing={3} align="stretch">
                    <Grid templateColumns={{ base: "1fr", md: "2.5fr 1fr auto" }} gap={3} align="end">
                      <FormControl isRequired>
                        <FormLabel fontSize="xs" fontWeight="semibold">
                          Select Item & Batch
                        </FormLabel>
                        <Select
                          size="sm"
                          placeholder="-- Pick Available Item & Batch --"
                          value={selectedStockId}
                          onChange={(e) => {
                            setSelectedStockId(e.target.value);
                            setAddItemQty(1);
                          }}
                          borderRadius="md"
                        >
                          {availableItemsForFromStore.map((stk) => (
                            <option key={`stock_${stk.stock_id}`} value={stk.stock_id}>
                              {stk.item_name} ({stk.varient_name}) — Batch: {stk.batch_no} [Avail: {stk.available_quantity} {stk.uom_unit || "units"}]
                            </option>
                          ))}
                        </Select>
                      </FormControl>

                      <FormControl isRequired>
                        <FormLabel fontSize="xs" fontWeight="semibold">
                          Quantity
                        </FormLabel>
                        <NumberInput
                          size="sm"
                          min={1}
                          max={currentlyPickedStock ? currentlyPickedStock.available_quantity : 9999}
                          value={addItemQty}
                          onChange={(v) => setAddItemQty(parseInt(v, 10) || 1)}
                          borderRadius="md"
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </FormControl>

                      <Button
                        size="sm"
                        colorScheme="teal"
                        leftIcon={<FaPlus />}
                        onClick={handleAddItemToRequest}
                        isDisabled={!selectedStockId}
                      >
                        Add
                      </Button>
                    </Grid>

                    {currentlyPickedStock && (
                      <HStack spacing={4} fontSize="2xs" color="gray.600" bg="white" p={2} borderRadius="md" border="1px dashed" borderColor="teal.300">
                        <Text><strong>Item Code:</strong> {currentlyPickedStock.item_code}</Text>
                        <Text><strong>Expiry Date:</strong> {formatShortDate(currentlyPickedStock.expiry_date)}</Text>
                        <Text><strong>Available in Store:</strong> {currentlyPickedStock.available_quantity} units</Text>
                      </HStack>
                    )}
                  </VStack>
                )}

                {/* Staged Items Table */}
                {stagedItems.length > 0 && (
                  <Box mt={4} border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                    <Table size="sm" variant="simple">
                      <Thead bg="teal.50">
                        <Tr>
                          <Th py={2}>Item & Variant</Th>
                          <Th py={2}>Batch</Th>
                          <Th py={2} textAlign="right">Requested Qty</Th>
                          <Th py={2} textAlign="center">Remove</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {stagedItems.map((item, idx) => (
                          <Tr key={`staged_${idx}`}>
                            <Td fontSize="xs" fontWeight="medium">
                              {item.item_name} ({item.varient_name})
                            </Td>
                            <Td fontSize="xs">
                              <Badge colorScheme="purple" fontSize="2xs">
                                {item.batch_no}
                              </Badge>
                            </Td>
                            <Td fontSize="xs" textAlign="right" fontWeight="bold" color="teal.700">
                              {item.requested_quantity} {item.uom_name || "units"}
                            </Td>
                            <Td textAlign="center">
                              <IconButton
                                size="xs"
                                colorScheme="red"
                                variant="ghost"
                                icon={<FaTrash />}
                                aria-label="Remove item"
                                onClick={() => handleRemoveStagedItem(idx)}
                              />
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                )}
              </Box>

              {/* Request Reason */}
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="semibold">
                  Reason for Transfer / Requisition Notes
                </FormLabel>
                <Textarea
                  placeholder="e.g. Ward emergency replenishment, department internal indent, stock balancing..."
                  value={newRequestReason}
                  onChange={(e) => setNewRequestReason(e.target.value)}
                  rows={2}
                  borderRadius="md"
                />
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter bg="gray.50" borderTop="1px solid" borderColor="gray.200">
            <Button variant="ghost" mr={3} onClick={raiseModal.onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="teal"
              leftIcon={<FaCheck />}
              isLoading={isSubmittingRaise}
              loadingText="Submitting..."
              onClick={handleSubmitRaiseRequest}
              isDisabled={stagedItems.length === 0 || !newFromStore || !newToStore}
            >
              Raise Request (Pending Approval)
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL 2: APPROVE TRANSFER REQUEST
         ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={approveModal.isOpen}
        onClose={approveModal.onClose}
        size="lg"
        closeOnOverlayClick={false}
      >
        <ModalOverlay backdropFilter="blur(3px)" />
        <ModalContent borderRadius="xl" overflow="hidden">
          <ModalHeader bg="green.600" color="white" py={4}>
            <HStack spacing={2}>
              <Icon as={FaCheckCircle} />
              <Text fontSize="lg" fontWeight="bold">
                Approve Transfer & Dispatch Stock
              </Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />

          <ModalBody p={6}>
            {selectedTransfer && (
              <VStack spacing={4} align="stretch">
                <Alert status="warning" borderRadius="md">
                  <AlertIcon />
                  <Box fontSize="xs">
                    <AlertTitle>Important Action</AlertTitle>
                    <AlertDescription>
                      Approving this request will immediately deduct the specified batches from{" "}
                      <strong>{selectedTransfer.from_store_name}</strong> and add them into{" "}
                      <strong>{selectedTransfer.to_store_name}</strong>.
                    </AlertDescription>
                  </Box>
                </Alert>

                <Box bg="gray.50" p={3} borderRadius="md" border="1px solid" borderColor="gray.200">
                  <Grid templateColumns="repeat(2, 1fr)" gap={2} fontSize="xs">
                    <Text><strong>Transfer #:</strong> {selectedTransfer.transfer_number}</Text>
                    <Text><strong>Requested Date:</strong> {formatDate(selectedTransfer.requested_at)}</Text>
                    <Text><strong>From Store:</strong> {selectedTransfer.from_store_name}</Text>
                    <Text><strong>To Store:</strong> {selectedTransfer.to_store_name}</Text>
                    <Text><strong>Requester:</strong> {selectedTransfer.requested_by_name || "Store User"}</Text>
                    <Text><strong>Reason:</strong> {selectedTransfer.request_reason || "None"}</Text>
                  </Grid>
                </Box>

                {/* Items to transfer */}
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.700" mb={2}>
                    Items to be Transferred:
                  </Text>
                  <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                    <Table size="sm" variant="simple">
                      <Thead bg="gray.100">
                        <Tr>
                          <Th py={2}>Item Name</Th>
                          <Th py={2}>Batch</Th>
                          <Th py={2} textAlign="right">Approved Qty</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {(selectedTransfer.items || []).map((it, idx) => (
                          <Tr key={`app_it_${idx}`}>
                            <Td fontSize="xs" fontWeight="medium">
                              {it.item_name} ({it.varient_name || it.item_code})
                            </Td>
                            <Td fontSize="xs">
                              <Badge colorScheme="purple" fontSize="2xs">
                                {it.batch_no}
                              </Badge>
                            </Td>
                            <Td fontSize="xs" textAlign="right" fontWeight="bold" color="green.700">
                              {it.requested_quantity} units
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                </Box>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="semibold">
                    Approval Remarks / Notes (Optional)
                  </FormLabel>
                  <Textarea
                    placeholder="e.g. Stock verified, items dispatched via hospital runner..."
                    value={approvalRemarks}
                    onChange={(e) => setApprovalRemarks(e.target.value)}
                    rows={2}
                    borderRadius="md"
                  />
                </FormControl>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter bg="gray.50" borderTop="1px solid" borderColor="gray.200">
            <Button variant="ghost" mr={3} onClick={approveModal.onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="green"
              leftIcon={<FaCheck />}
              isLoading={isProcessingAction}
              loadingText="Processing Transfer..."
              onClick={handleConfirmApproval}
            >
              Approve & Transfer Stock
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL 3: REJECT TRANSFER REQUEST
         ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={rejectModal.isOpen}
        onClose={rejectModal.onClose}
        size="md"
        closeOnOverlayClick={false}
      >
        <ModalOverlay backdropFilter="blur(3px)" />
        <ModalContent borderRadius="xl" overflow="hidden">
          <ModalHeader bg="red.600" color="white" py={4}>
            <HStack spacing={2}>
              <Icon as={FaTimesCircle} />
              <Text fontSize="lg" fontWeight="bold">
                Reject Transfer Request
              </Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />

          <ModalBody p={6}>
            {selectedTransfer && (
              <VStack spacing={4} align="stretch">
                <Text fontSize="sm" color="gray.600">
                  Are you sure you want to reject transfer request{" "}
                  <strong>{selectedTransfer.transfer_number}</strong>? No inventory stock will be moved.
                </Text>

                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="semibold">
                    Rejection Reason
                  </FormLabel>
                  <Textarea
                    placeholder="e.g. Stock reserved for OT, requisition quantity too high, invalid destination store..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    rows={3}
                    borderRadius="md"
                  />
                  <FormHelperText fontSize="2xs">
                    Please provide an explanation for the requesting store.
                  </FormHelperText>
                </FormControl>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter bg="gray.50" borderTop="1px solid" borderColor="gray.200">
            <Button variant="ghost" mr={3} onClick={rejectModal.onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="red"
              leftIcon={<FaBan />}
              isLoading={isProcessingAction}
              loadingText="Rejecting..."
              onClick={handleConfirmRejection}
              isDisabled={!rejectionReason.trim()}
            >
              Confirm Rejection
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL 4: TRANSFER DETAILS & AUDIT LOG
         ═══════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={detailsModal.isOpen}
        onClose={detailsModal.onClose}
        size="2xl"
      >
        <ModalOverlay backdropFilter="blur(3px)" />
        <ModalContent borderRadius="xl" overflow="hidden">
          <ModalHeader bg="gray.800" color="white" py={4}>
            <Flex justify="space-between" align="center" pr={8}>
              <HStack spacing={2}>
                <Icon as={FaFileInvoice} />
                <Text fontSize="md" fontWeight="bold">
                  Transfer Details: {selectedTransfer?.transfer_number}
                </Text>
              </HStack>
              {selectedTransfer && renderStatusBadge(selectedTransfer.status)}
            </Flex>
          </ModalHeader>
          <ModalCloseButton color="white" />

          <ModalBody p={6}>
            {selectedTransfer && (
              <VStack spacing={5} align="stretch">
                {/* Route Header */}
                <Flex
                  justify="space-between"
                  align="center"
                  p={4}
                  bg="teal.50"
                  borderRadius="lg"
                  border="1px solid"
                  borderColor="teal.200"
                >
                  <Box>
                    <Text fontSize="2xs" textTransform="uppercase" fontWeight="bold" color="teal.600">
                      Supplying Store
                    </Text>
                    <Heading size="sm" color="gray.800">
                      {selectedTransfer.from_store_name}
                    </Heading>
                    <Text fontSize="xs" color="gray.500">{selectedTransfer.from_store_code}</Text>
                  </Box>

                  <Icon as={FaArrowRight} boxSize={5} color="teal.500" />

                  <Box textAlign="right">
                    <Text fontSize="2xs" textTransform="uppercase" fontWeight="bold" color="teal.600">
                      Receiving Store
                    </Text>
                    <Heading size="sm" color="gray.800">
                      {selectedTransfer.to_store_name}
                    </Heading>
                    <Text fontSize="xs" color="gray.500">{selectedTransfer.to_store_code}</Text>
                  </Box>
                </Flex>

                {/* Metadata Grid */}
                <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={3} p={3} bg="gray.50" borderRadius="md">
                  <Box>
                    <Text fontSize="2xs" color="gray.500">Requested By:</Text>
                    <Text fontSize="xs" fontWeight="semibold">{selectedTransfer.requested_by_name || "—"}</Text>
                    <Text fontSize="2xs" color="gray.400">{formatDate(selectedTransfer.requested_at)}</Text>
                  </Box>

                  <Box>
                    <Text fontSize="2xs" color="gray.500">Status Actioned By:</Text>
                    <Text fontSize="xs" fontWeight="semibold">{selectedTransfer.approved_by_name || "Pending"}</Text>
                    {selectedTransfer.actioned_at && (
                      <Text fontSize="2xs" color="gray.400">{formatDate(selectedTransfer.actioned_at)}</Text>
                    )}
                  </Box>

                  <Box>
                    <Text fontSize="2xs" color="gray.500">Reason / Notes:</Text>
                    <Text fontSize="xs" color="gray.700">
                      {selectedTransfer.request_reason || "None specified"}
                    </Text>
                    {selectedTransfer.rejection_reason && (
                      <Text fontSize="xs" color="red.600" fontWeight="semibold">
                        Rejection: {selectedTransfer.rejection_reason}
                      </Text>
                    )}
                  </Box>
                </Grid>

                {/* Items Breakdown */}
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.700" mb={2} textTransform="uppercase">
                    Transferred Items Breakdown
                  </Text>
                  <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                    <Table size="sm" variant="simple">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th py={2}>Item Details</Th>
                          <Th py={2}>Batch & Expiry</Th>
                          <Th py={2} textAlign="right">Requested</Th>
                          <Th py={2} textAlign="right">Transferred</Th>
                          <Th py={2}>Item Status</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {(selectedTransfer.items || []).map((it, idx) => (
                          <Tr key={`det_it_${idx}`}>
                            <Td>
                              <VStack align="start" spacing={0}>
                                <Text fontWeight="semibold" fontSize="xs">
                                  {it.item_name}
                                </Text>
                                <Text fontSize="2xs" color="gray.500">
                                  {it.varient_name} ({it.item_code})
                                </Text>
                              </VStack>
                            </Td>
                            <Td>
                              <VStack align="start" spacing={0}>
                                <Badge colorScheme="purple" fontSize="2xs">
                                  {it.batch_no}
                                </Badge>
                                {it.expiry_date && (
                                  <Text fontSize="2xs" color="gray.500">
                                    Exp: {formatShortDate(it.expiry_date)}
                                  </Text>
                                )}
                              </VStack>
                            </Td>
                            <Td textAlign="right" fontSize="xs" fontWeight="medium">
                              {it.requested_quantity}
                            </Td>
                            <Td textAlign="right" fontSize="xs" fontWeight="bold" color={it.status === "TRANSFERRED" ? "green.600" : "gray.600"}>
                              {it.transferred_quantity || 0}
                            </Td>
                            <Td>
                              <Badge
                                size="sm"
                                colorScheme={
                                  it.status === "TRANSFERRED"
                                    ? "green"
                                    : it.status === "REJECTED"
                                    ? "red"
                                    : "yellow"
                                }
                                fontSize="2xs"
                              >
                                {it.status}
                              </Badge>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                </Box>

                {/* Audit Movement Trail if available */}
                {selectedTransfer.history && selectedTransfer.history.length > 0 && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="gray.700" mb={2} textTransform="uppercase">
                      Movement Audit Logs
                    </Text>
                    <VStack spacing={2} align="stretch">
                      {selectedTransfer.history.map((h, i) => (
                        <Flex
                          key={`th_${i}`}
                          justify="space-between"
                          align="center"
                          p={2}
                          bg="gray.50"
                          borderRadius="md"
                          fontSize="2xs"
                          borderLeft="3px solid"
                          borderLeftColor={
                            h.action === "APPROVED_AND_TRANSFERRED"
                              ? "green.500"
                              : h.action === "REQUEST_REJECTED"
                              ? "red.500"
                              : "blue.500"
                          }
                        >
                          <Box>
                            <Text fontWeight="semibold">{h.action}</Text>
                            <Text color="gray.500">{h.remarks}</Text>
                          </Box>
                          <Box textAlign="right">
                            <Text fontWeight="medium">{h.performed_by_name}</Text>
                            <Text color="gray.400">{formatDate(h.created_at)}</Text>
                          </Box>
                        </Flex>
                      ))}
                    </VStack>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>

          <ModalFooter bg="gray.50" borderTop="1px solid" borderColor="gray.200">
            <Button variant="outline" size="sm" mr={2} leftIcon={<FaPrint />} onClick={() => window.print()}>
              Print Voucher
            </Button>
            <Button size="sm" colorScheme="gray" onClick={detailsModal.onClose}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default NonAssetTransferPage;
