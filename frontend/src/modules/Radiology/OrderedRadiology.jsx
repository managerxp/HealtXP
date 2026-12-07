import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Text,
  Flex,
  Input,
  HStack,
  useToast,
  useDisclosure,
  IconButton,
  Select,
  VStack,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Textarea,
  FormControl,
  FormLabel,
  Progress,
  CircularProgress,
  CircularProgressLabel,
  Icon,
} from "@chakra-ui/react";
import {
  RepeatIcon,
  AddIcon,
  WarningIcon,
} from "@chakra-ui/icons";
import {
  FaEye,
  FaTrash,
  FaPlus,
  FaXRay,
  FaUserMd,
  FaFileUpload,
  FaFileInvoiceDollar,
} from "react-icons/fa";
import { MdOutlineUpload } from "react-icons/md";
import { useAuth } from "../../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const RadiologyOrdersPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id;

  const { isOpen: isCancelOpen, onOpen: onCancelOpen, onClose: onCancelClose } = useDisclosure();
  const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
  const { isOpen: isUploadOpen, onOpen: onUploadOpen, onClose: onUploadClose } = useDisclosure();

  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModality, setSelectedModality] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("paid"); // 'paid' by default (hides unpaid orders)
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dicomPreview, setDicomPreview] = useState(null);

  const [stats, setStats] = useState({
    total: 0,
    paid: 0,
    xray: 0,
    mri: 0,
    ct: 0,
    usg: 0,
  });

  const modalities = [
    { value: "", label: "All Modalities" },
    { value: "X-Ray", label: "X-Ray" },
    { value: "MRI", label: "MRI" },
    { value: "CT Scan", label: "CT Scan" },
    { value: "Ultrasound", label: "Ultrasound" },
    { value: "PET Scan", label: "PET Scan" },
    { value: "Mammography", label: "Mammography" },
  ];

  useEffect(() => {
    fetchOrders();
  }, [hospitalId]);

  useEffect(() => {
    filterOrders();
  }, [searchTerm, selectedModality, paymentFilter, orders]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${BaseUrl}/radiology-orders/ordered?hospital_id=${hospitalId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) throw new Error("Failed to fetch orders");

      const data = await response.json();
      console.log("Radiology orders response:", data);

      if (data.success && Array.isArray(data.data)) {
        setOrders(data.data);
        calculateStats(data.data);
      } else {
        setOrders([]);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
      toast({
        title: "Error",
        description: "Failed to load radiology orders",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (ordersData) => {
    const paidCount = ordersData.filter((o) => o.invoice_is_paid === true).length;
    const xrayCount = ordersData.filter(
      (o) =>
        o.invoice_is_paid === true &&
        o.modality &&
        o.modality.toLowerCase().includes("x-ray")
    ).length;
    const mriCount = ordersData.filter(
      (o) =>
        o.invoice_is_paid === true &&
        o.modality &&
        o.modality.toLowerCase().includes("mri")
    ).length;
    const ctCount = ordersData.filter(
      (o) =>
        o.invoice_is_paid === true &&
        o.modality &&
        (o.modality.toLowerCase().includes("ct") ||
          o.modality.toLowerCase().includes("computed"))
    ).length;
    const usgCount = ordersData.filter(
      (o) =>
        o.invoice_is_paid === true &&
        o.modality &&
        (o.modality.toLowerCase().includes("ultra") ||
          o.modality.toLowerCase().includes("usg"))
    ).length;

    setStats({
      total: ordersData.length,
      paid: paidCount,
      xray: xrayCount,
      mri: mriCount,
      ct: ctCount,
      usg: usgCount,
    });
  };

  const filterOrders = () => {
    let filtered = [...orders];

    // 1. Payment filter: By default, ONLY show orders where invoice_is_paid === true (otherwise hide it)
    if (paymentFilter === "paid") {
      filtered = filtered.filter((order) => order.invoice_is_paid === true);
    } else if (paymentFilter === "unpaid") {
      filtered = filtered.filter((order) => order.invoice_is_paid === false);
    }

    // 2. Search term filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (order) =>
          (order.radiology_name && order.radiology_name.toLowerCase().includes(term)) ||
          (order.patient_name && order.patient_name.toLowerCase().includes(term)) ||
          (order.umr_no && order.umr_no.toLowerCase().includes(term)) ||
          (order.modality && order.modality.toLowerCase().includes(term)) ||
          (order.order_id && order.order_id.toString().includes(term)) ||
          (order.invoice_number && order.invoice_number.toLowerCase().includes(term))
      );
    }

    // 3. Modality filter
    if (selectedModality) {
      filtered = filtered.filter(
        (order) =>
          order.modality &&
          order.modality.toLowerCase() === selectedModality.toLowerCase()
      );
    }

    setFilteredOrders(filtered);
  };

  const handleCancelOrder = async () => {
    if (!selectedOrder) return;

    try {
      setCancelling(true);
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${BaseUrl}/radiology-orders/${selectedOrder.order_id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            updated_by: employeeId ? parseInt(employeeId) : null,
            notes: cancelReason,
          }),
        }
      );

      if (!response.ok) throw new Error("Failed to cancel order");

      const data = await response.json();
      if (data.success) {
        toast({
          title: "Order Cancelled",
          description: `Radiology order #${selectedOrder.order_id} cancelled successfully`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        fetchOrders();
        onCancelClose();
        setSelectedOrder(null);
        setCancelReason("");
      } else {
        throw new Error(data.message || "Failed to cancel order");
      }
    } catch (error) {
      console.error("Error cancelling order:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to cancel order",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setCancelling(false);
    }
  };

  const handleUploadDicom = async () => {
    if (!selectedFile) {
      toast({
        title: "No File Selected",
        description: "Please select a DICOM file to upload",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!selectedOrder) {
      toast({
        title: "No Order Selected",
        description: "Please select an order to upload DICOM files",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setUploading(true);
      setUploadProgress(0);

      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("dicom_file", selectedFile);
      formData.append("order_id", selectedOrder.order_id);
      if (employeeId) {
        formData.append("created_by", employeeId);
      }

      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 400);

      const response = await fetch(`${BaseUrl}/radiology-files/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to upload DICOM file");
      }

      const data = await response.json();
      if (data.success) {
        toast({
          title: "Upload Successful",
          description: `DICOM file uploaded successfully for order #${selectedOrder.order_id}`,
          status: "success",
          duration: 4000,
          isClosable: true,
        });

        setSelectedFile(null);
        setDicomPreview(null);
        onUploadClose();
        fetchOrders();
      } else {
        throw new Error(data.message || "Upload failed");
      }
    } catch (error) {
      console.error("Error uploading DICOM:", error);
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload DICOM file to PACS",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      if (
        !file.name.toLowerCase().endsWith(".dcm") &&
        file.type !== "application/dicom"
      ) {
        toast({
          title: "Invalid File",
          description: "Please select a valid DICOM file (.dcm)",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      setSelectedFile(file);

      setDicomPreview({
        name: file.name,
        size: (file.size / 1024).toFixed(2),
        type: file.type || "application/dicom",
        lastModified: new Date(file.lastModified).toLocaleString(),
      });
    }
  };

  const handleViewOrder = (order) => {
    setSelectedOrder(order);
    onViewOpen();
  };

  const handleNewOrder = () => {
    navigate("/Add-radiology");
  };

  const handleUploadClick = (order) => {
    setSelectedOrder(order);
    setSelectedFile(null);
    setDicomPreview(null);
    onUploadOpen();
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getPatientAvatarColor = (id) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#dc2626"];
    return colors[(id || 0) % colors.length];
  };

  const getModalityBadge = (modality) => {
    const m = (modality || "").toLowerCase();
    if (m.includes("x-ray") || m.includes("xray")) {
      return { bg: "#fff7ed", color: "#c2410c", dot: "#ea580c" };
    }
    if (m.includes("ct")) {
      return { bg: "#ecfeff", color: "#0e7490", dot: "#06b6d4" };
    }
    if (m.includes("mri")) {
      return { bg: "#f5f3ff", color: "#6d28d9", dot: "#8b5cf6" };
    }
    if (m.includes("ultra") || m.includes("usg")) {
      return { bg: "#f0fdf4", color: "#15803d", dot: "#22c55e" };
    }
    return { bg: "#f1f5f9", color: "#475569", dot: "#94a3b8" };
  };

  const FieldRow = ({ label, value }) => (
    <Flex
      justify="space-between"
      align="baseline"
      py="8px"
      borderBottom="1px solid #f0f2f5"
    >
      <Text fontSize="12px" fontWeight="500" color="#7f8c9b" flexShrink={0} mr="16px">
        {label}
      </Text>
      <Text
        fontSize="13px"
        fontWeight="400"
        color="#2c3e50"
        textAlign="right"
        wordBreak="break-word"
        lineHeight="1.4"
      >
        {value || "—"}
      </Text>
    </Flex>
  );

  const SectionBlock = ({ label, children }) => (
    <Box mb="12px">
      <Text
        fontSize="10px"
        fontWeight="600"
        color="#b0b8c4"
        textTransform="uppercase"
        letterSpacing="0.08em"
        mb="6px"
        pb="4px"
        borderBottom="1px solid #e8ecf1"
      >
        {label}
      </Text>
      {children}
    </Box>
  );

  if (loading) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #e8ecf1"
            borderTopColor="#1a73e8"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#7f8c9b">
            Loading radiology orders…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box p="0">
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Radiology Worklist
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {filteredOrders.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Paid & verified radiology imaging orders ready for procedure execution
          </Text>
        </Box>

        <HStack spacing="8px">
          <Button
            onClick={fetchOrders}
            variant="outline"
            borderColor="#e8ecf1"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<RepeatIcon fontSize="11px" />}
            _hover={{ bg: "#f8f9fb" }}
          >
            Refresh
          </Button>

          <Button
            onClick={handleNewOrder}
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<AddIcon fontSize="10px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
          >
            New Order
          </Button>
        </HStack>
      </Flex>

      {/* ── Summary Stat Pills ── */}
      <Flex gap="12px" mb="16px" wrap="wrap">
        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="150px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#1a73e8" />
          <Box>
            <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">
              Paid Orders
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.paid}
            </Text>
          </Box>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#ea580c" />
          <Box>
            <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">
              X-Ray
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.xray}
            </Text>
          </Box>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#06b6d4" />
          <Box>
            <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">
              CT Scan
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.ct}
            </Text>
          </Box>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#8b5cf6" />
          <Box>
            <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">
              MRI
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.mri}
            </Text>
          </Box>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#22c55e" />
          <Box>
            <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em">
              Ultrasound
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.usg}
            </Text>
          </Box>
        </Flex>
      </Flex>

      {/* ── Search + Filter Toolbar (Matching Patients.jsx) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by patient, UMR, procedure, order ID, invoice..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />
        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#e8ecf1"
            color="#7f8c9b"
            fontSize="10px"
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
        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Modality Filter */}
        <Select
          size="xs"
          w="140px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          value={selectedModality}
          onChange={(e) => setSelectedModality(e.target.value)}
          cursor="pointer"
        >
          {modalities.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Payment Filter: Paid Only (Default) hides unpaid */}
        <Select
          size="xs"
          w="150px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          cursor="pointer"
        >
          <option value="paid">Paid Invoices (Default)</option>
          <option value="all">All Orders</option>
          <option value="unpaid">Unpaid Invoices</option>
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {filteredOrders.length} of {orders.length}
        </Text>
      </Flex>

      {/* ── Radiology Orders Table (Matching Patients.jsx) ── */}
      {filteredOrders.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th
                  py="10px"
                  pl="16px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Order
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Patient
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Demographics
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Procedure & Modality
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Invoice & Billing
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Status
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Ordered Date
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="110px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredOrders.map((order) => {
                const modalityStyle = getModalityBadge(order.modality);
                const isPaid = order.invoice_is_paid === true;

                return (
                  <Tr
                    key={order.order_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewOrder(order)}
                  >
                    {/* Order ID */}
                    <Td py="10px" pl="16px">
                      <Text
                        fontSize="12.5px"
                        fontWeight="600"
                        color="#1a73e8"
                        lineHeight="1.3"
                      >
                        #{order.order_id}
                      </Text>
                      {order.casesheet_id && (
                        <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                          Case #{order.casesheet_id}
                        </Text>
                      )}
                    </Td>

                    {/* Patient */}
                    <Td py="10px">
                      <HStack spacing="10px">
                        <Avatar
                          size="sm"
                          name={order.patient_name}
                          bg={getPatientAvatarColor(order.patient_id)}
                          color="white"
                          fontSize="11px"
                        />
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {order.patient_name}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            UMR {order.umr_no || order.patient_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Demographics */}
                    <Td py="10px">
                      <Text fontSize="12px" color="#2c3e50" lineHeight="1.3">
                        {order.age ? `${order.age} yrs` : "—"} /{" "}
                        {order.gender ? order.gender.charAt(0).toUpperCase() : "—"}
                      </Text>
                    </Td>

                    {/* Procedure & Modality */}
                    <Td py="10px">
                      <Text
                        fontSize="12.5px"
                        fontWeight="500"
                        color="#2c3e50"
                        lineHeight="1.3"
                      >
                        {order.radiology_name}
                      </Text>
                      <HStack spacing="6px" mt="3px">
                        <Flex
                          bg={modalityStyle.bg}
                          borderRadius="4px"
                          px="6px"
                          py="1px"
                          align="center"
                          gap="4px"
                        >
                          <Box
                            w="4px"
                            h="4px"
                            borderRadius="50%"
                            bg={modalityStyle.dot}
                          />
                          <Text
                            fontSize="10.5px"
                            fontWeight="500"
                            color={modalityStyle.color}
                          >
                            {order.modality || "Radiology"}
                          </Text>
                        </Flex>
                      </HStack>
                    </Td>

                    {/* Invoice & Billing */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#2c3e50" fontWeight="500">
                        {order.invoice_number || "—"}
                      </Text>
                      <Flex mt="3px">
                        {isPaid ? (
                          <Flex
                            bg="#ecfdf5"
                            borderRadius="4px"
                            px="6px"
                            py="1.5px"
                            align="center"
                            gap="4px"
                          >
                            <Box w="4px" h="4px" borderRadius="50%" bg="#10b981" />
                            <Text fontSize="10.5px" fontWeight="500" color="#059669">
                              Paid (₹{order.invoice_final_amount || order.invoice_total_amount || 0})
                            </Text>
                          </Flex>
                        ) : (
                          <Flex
                            bg="#fef2f2"
                            borderRadius="4px"
                            px="6px"
                            py="1.5px"
                            align="center"
                            gap="4px"
                          >
                            <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
                            <Text fontSize="10.5px" fontWeight="500" color="#dc2626">
                              Unpaid (₹{order.invoice_final_amount || order.invoice_total_amount || 0})
                            </Text>
                          </Flex>
                        )}
                      </Flex>
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Flex
                        bg="#e8f0fe"
                        borderRadius="4px"
                        px="6px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        gap="4px"
                      >
                        <Box w="4px" h="4px" borderRadius="50%" bg="#1a73e8" />
                        <Text fontSize="11px" fontWeight="500" color="#1a73e8">
                          {order.order_status}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Ordered Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(order.ordered_date)}
                      </Text>
                      <Text fontSize="10.5px" color="#7f8c9b" lineHeight="1.3">
                        {formatTime(order.ordered_date)}
                      </Text>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="4px" justify="center">
                        <Tooltip label="View Details" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="12px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                            onClick={() => handleViewOrder(order)}
                          />
                        </Tooltip>

                        <Tooltip label="Upload DICOM" hasArrow placement="top">
                          <IconButton
                            icon={<MdOutlineUpload fontSize="15px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#ecfdf5", color: "#059669" }}
                            onClick={() => handleUploadClick(order)}
                          />
                        </Tooltip>

                        {order.order_status === "ORDERED" && (
                          <Tooltip label="Cancel Order" hasArrow placement="top">
                            <IconButton
                              icon={<FaTrash fontSize="10px" />}
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color="#7f8c9b"
                              borderRadius="6px"
                              _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                              onClick={() => {
                                setSelectedOrder(order);
                                onCancelOpen();
                              }}
                            />
                          </Tooltip>
                        )}
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Flex
          direction="column"
          align="center"
          justify="center"
          py="60px"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
        >
          <Box
            w="42px"
            h="42px"
            borderRadius="50%"
            bg="#f0f4f8"
            display="flex"
            alignItems="center"
            justifyContent="center"
            mb="12px"
          >
            <FaXRay color="#7f8c9b" fontSize="18px" />
          </Box>
          <Text fontSize="14px" fontWeight="500" color="#2c3e50" mb="4px">
            No radiology orders found
          </Text>
          <Text fontSize="12px" color="#7f8c9b" maxW="380px" textAlign="center" mb="16px">
            {searchTerm || selectedModality
              ? "No orders matching your search or filters."
              : paymentFilter === "paid"
              ? "No paid orders found. Any unpaid invoice orders are hidden."
              : "No radiology orders currently recorded."}
          </Text>
          <Button
            size="sm"
            variant="outline"
            borderColor="#e8ecf1"
            fontSize="12px"
            h="32px"
            onClick={() => {
              setSearchTerm("");
              setSelectedModality("");
              setPaymentFilter("paid");
            }}
          >
            Reset Filters
          </Button>
        </Flex>
      )}

      {/* ── View Order Details Modal (Matching DialogModal structure) ── */}
      <Modal isOpen={isViewOpen} onClose={onViewClose} size="lg">
        <ModalOverlay bg="rgba(0,0,0,0.35)" />
        <ModalContent borderRadius="10px" overflow="hidden" boxShadow="0 8px 30px rgba(0,0,0,0.12)">
          <ModalHeader
            fontSize="15px"
            fontWeight="600"
            color="#2c3e50"
            borderBottom="1px solid #e8ecf1"
            py="14px"
            px="20px"
          >
            Radiology Order #{selectedOrder?.order_id}
            <ModalCloseButton top="12px" right="16px" />
          </ModalHeader>

          <ModalBody py="16px" px="20px" maxH="75vh" overflowY="auto">
            {selectedOrder && (
              <VStack align="stretch" spacing={4}>
                {/* Patient Information */}
                <SectionBlock label="Patient Information">
                  <FieldRow label="Patient Name" value={selectedOrder.patient_name} />
                  <FieldRow label="UMR Number" value={selectedOrder.umr_no || selectedOrder.patient_id} />
                  <FieldRow
                    label="Demographics"
                    value={`${selectedOrder.age ? selectedOrder.age + " yrs" : "—"} / ${
                      selectedOrder.gender || "—"
                    }`}
                  />
                  {selectedOrder.casesheet_id && (
                    <FieldRow label="Casesheet ID" value={`#${selectedOrder.casesheet_id}`} />
                  )}
                </SectionBlock>

                {/* Procedure Information */}
                <SectionBlock label="Procedure Details">
                  <FieldRow label="Procedure Name" value={selectedOrder.radiology_name} />
                  <FieldRow label="Modality" value={selectedOrder.modality} />
                  <FieldRow label="Radiology ID" value={`#${selectedOrder.radiology_id}`} />
                  {selectedOrder.notes && (
                    <FieldRow label="Order Notes" value={selectedOrder.notes} />
                  )}
                </SectionBlock>

                {/* Billing & Invoice Information */}
                <SectionBlock label="Invoice & Billing Information">
                  <FieldRow label="Invoice Number" value={selectedOrder.invoice_number} />
                  <FieldRow
                    label="Invoice Amount"
                    value={
                      selectedOrder.invoice_final_amount
                        ? `₹${selectedOrder.invoice_final_amount}`
                        : selectedOrder.invoice_total_amount
                        ? `₹${selectedOrder.invoice_total_amount}`
                        : "—"
                    }
                  />
                  <FieldRow
                    label="Payment Status"
                    value={selectedOrder.invoice_is_paid === true ? "PAID" : "UNPAID"}
                  />
                  {selectedOrder.payment_summary?.payment_mode && (
                    <FieldRow
                      label="Payment Mode"
                      value={selectedOrder.payment_summary.payment_mode.toUpperCase()}
                    />
                  )}
                  {selectedOrder.invoice_date && (
                    <FieldRow
                      label="Invoice Date"
                      value={formatDate(selectedOrder.invoice_date)}
                    />
                  )}
                </SectionBlock>

                {/* Order Status */}
                <SectionBlock label="Order Tracking">
                  <FieldRow label="Order Status" value={selectedOrder.order_status} />
                  <FieldRow
                    label="Ordered Date"
                    value={`${formatDate(selectedOrder.ordered_date)} ${formatTime(
                      selectedOrder.ordered_date
                    )}`}
                  />
                  <FieldRow
                    label="Last Updated"
                    value={`${formatDate(selectedOrder.updated_date)} ${formatTime(
                      selectedOrder.updated_date
                    )}`}
                  />
                </SectionBlock>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter borderTop="1px solid #e8ecf1" py="12px" px="20px" bg="#fafbfc">
            <Button
              variant="outline"
              borderColor="#e8ecf1"
              color="#5f6b7a"
              size="sm"
              h="32px"
              fontSize="12px"
              mr="8px"
              onClick={onViewClose}
            >
              Close
            </Button>

            <Button
              bg="#1a73e8"
              color="white"
              size="sm"
              h="32px"
              fontSize="12px"
              leftIcon={<MdOutlineUpload fontSize="14px" />}
              _hover={{ bg: "#1557b0" }}
              onClick={() => {
                onViewClose();
                handleUploadClick(selectedOrder);
              }}
            >
              Upload DICOM
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Upload DICOM Modal ── */}
      <Modal isOpen={isUploadOpen} onClose={onUploadClose} size="md">
        <ModalOverlay bg="rgba(0,0,0,0.35)" />
        <ModalContent borderRadius="10px" overflow="hidden" boxShadow="0 8px 30px rgba(0,0,0,0.12)">
          <ModalHeader
            fontSize="15px"
            fontWeight="600"
            color="#2c3e50"
            borderBottom="1px solid #e8ecf1"
            py="14px"
            px="20px"
          >
            Upload DICOM to PACS
            <ModalCloseButton top="12px" right="16px" />
          </ModalHeader>

          <ModalBody py="16px" px="20px">
            <VStack align="stretch" spacing={4}>
              {selectedOrder && (
                <Box p="12px" bg="#f8f9fb" borderRadius="6px" border="1px solid #e8ecf1">
                  <Text fontSize="12px" fontWeight="600" color="#2c3e50" mb="4px">
                    Order #{selectedOrder.order_id} — {selectedOrder.radiology_name}
                  </Text>
                  <Text fontSize="11.5px" color="#7f8c9b">
                    Patient: {selectedOrder.patient_name} (UMR {selectedOrder.umr_no || selectedOrder.patient_id})
                  </Text>
                </Box>
              )}

              {/* File Upload Box */}
              <FormControl>
                <FormLabel fontSize="12px" fontWeight="500" color="#5f6b7a">
                  Select DICOM Image File (.dcm)
                </FormLabel>
                <Box
                  border="1.5px dashed"
                  borderColor={selectedFile ? "#10b981" : "#cfd6df"}
                  borderRadius="8px"
                  p="20px"
                  textAlign="center"
                  cursor="pointer"
                  bg={selectedFile ? "#f0fdf4" : "#fafbfc"}
                  _hover={{ borderColor: "#1a73e8", bg: "#f8f9fb" }}
                  onClick={() => document.getElementById("dicom-file-input").click()}
                >
                  <input
                    id="dicom-file-input"
                    type="file"
                    accept=".dcm,application/dicom"
                    onChange={handleFileSelect}
                    style={{ display: "none" }}
                  />
                  <VStack spacing={2}>
                    <Icon
                      as={FaFileUpload}
                      boxSize={8}
                      color={selectedFile ? "#10b981" : "#94a3b8"}
                    />
                    <Text fontSize="12.5px" fontWeight="500" color="#2c3e50">
                      {selectedFile ? selectedFile.name : "Click to select DICOM (.dcm) file"}
                    </Text>
                    <Text fontSize="11px" color="#7f8c9b">
                      {selectedFile
                        ? `Size: ${(selectedFile.size / 1024).toFixed(2)} KB`
                        : "Accepted format: Standard DICOM (.dcm)"}
                    </Text>
                  </VStack>
                </Box>
              </FormControl>

              {/* Progress */}
              {uploading && (
                <Box>
                  <Text fontSize="11.5px" color="#5f6b7a" mb="4px">
                    Uploading to PACS archive ({uploadProgress}%)
                  </Text>
                  <Progress
                    value={uploadProgress}
                    size="xs"
                    colorScheme="blue"
                    borderRadius="full"
                  />
                </Box>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid #e8ecf1" py="12px" px="20px" bg="#fafbfc">
            <Button
              variant="outline"
              borderColor="#e8ecf1"
              color="#5f6b7a"
              size="sm"
              h="32px"
              fontSize="12px"
              mr="8px"
              onClick={onUploadClose}
              isDisabled={uploading}
            >
              Cancel
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              size="sm"
              h="32px"
              fontSize="12px"
              leftIcon={<MdOutlineUpload fontSize="14px" />}
              onClick={handleUploadDicom}
              isLoading={uploading}
              loadingText="Uploading..."
              isDisabled={!selectedFile || uploading}
              _hover={{ bg: "#1557b0" }}
            >
              Upload to PACS
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Cancel Order Modal ── */}
      <Modal isOpen={isCancelOpen} onClose={onCancelClose} size="sm">
        <ModalOverlay bg="rgba(0,0,0,0.35)" />
        <ModalContent borderRadius="10px" overflow="hidden" boxShadow="0 8px 30px rgba(0,0,0,0.12)">
          <ModalHeader
            fontSize="15px"
            fontWeight="600"
            color="#2c3e50"
            borderBottom="1px solid #e8ecf1"
            py="14px"
            px="20px"
          >
            Cancel Order #{selectedOrder?.order_id}
            <ModalCloseButton top="12px" right="16px" />
          </ModalHeader>

          <ModalBody py="16px" px="20px">
            <VStack align="stretch" spacing={3}>
              <Text fontSize="12.5px" color="#5f6b7a">
                Are you sure you want to cancel this order for{" "}
                <Text as="span" fontWeight="600" color="#2c3e50">
                  {selectedOrder?.patient_name}
                </Text>
                ?
              </Text>

              <FormControl>
                <FormLabel fontSize="12px" color="#7f8c9b" fontWeight="500">
                  Reason for Cancellation
                </FormLabel>
                <Textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Enter reason..."
                  rows={2}
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#e8ecf1"
                  _focus={{ borderColor: "#1a73e8" }}
                />
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid #e8ecf1" py="12px" px="20px" bg="#fafbfc">
            <Button
              variant="outline"
              borderColor="#e8ecf1"
              color="#5f6b7a"
              size="sm"
              h="32px"
              fontSize="12px"
              mr="8px"
              onClick={onCancelClose}
            >
              Keep Order
            </Button>
            <Button
              bg="#dc2626"
              color="white"
              size="sm"
              h="32px"
              fontSize="12px"
              onClick={handleCancelOrder}
              isLoading={cancelling}
              _hover={{ bg: "#b91c1c" }}
            >
              Cancel Order
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default RadiologyOrdersPage;