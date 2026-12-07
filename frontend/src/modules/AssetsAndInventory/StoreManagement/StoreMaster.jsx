import React, { useState, useEffect, useRef } from "react";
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
  VStack,
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  IconButton,
  Icon,
  Select,
  Tooltip,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Switch,
  Grid,
  GridItem,
  Divider,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaWarehouse,
  FaDoorOpen,
  FaBuilding,
  FaTag,
  FaHospital,
  FaCalendarAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaBoxes,
  FaChevronLeft,
  FaChevronRight,
  FaInfoCircle,
} from "react-icons/fa";
import { storeMasterAPI, api } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

// Standard store categories
const STORE_TYPES = [
  "Central Store",
  "Pharmacy",
  "Laboratory",
  "Operation Theatre",
  "Dietary",
  "ICU Store",
  "Emergency Store",
  "Radiology Store",
  "Ward Store",
  "CSSD",
  "Linen Store",
  "Admin Store",
  "General Store",
  "Other",
];

const StoreMasterPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || user?.hospitalId || 1;
  const currentUserId = user?.employee_id || user?.id || user?.user_id || null;

  const toast = useToast();

  // Stores & Rooms state
  const [stores, setStores] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Pagination state
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [roomFilter, setRoomFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // View Details Modal state
  const [selectedStore, setSelectedStore] = useState(null);
  const {
    isOpen: isViewOpen,
    onOpen: onOpenView,
    onClose: onCloseView,
  } = useDisclosure();

  // Add / Edit Modal state
  const {
    isOpen: isFormOpen,
    onOpen: onOpenForm,
    onClose: onCloseForm,
  } = useDisclosure();
  const [isEditMode, setIsEditMode] = useState(false);
  const [formData, setFormData] = useState({
    store_id: null,
    store_name: "",
    store_code: "",
    store_type: "",
    room_id: "",
    is_active: true,
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Alert state
  const {
    isOpen: isDeleteOpen,
    onOpen: onOpenDelete,
    onClose: onCloseDelete,
  } = useDisclosure();
  const [storeToDelete, setStoreToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const cancelDeleteRef = useRef();

  /* ------------------------------------------------------------
     1. FETCH STORE ROOMS (http://localhost:6100/api/rooms-master/store-rooms)
  ------------------------------------------------------------ */
  const fetchStoreRooms = async () => {
    try {
      const res = await api.get("/rooms-master/store-rooms");
      const roomList = Array.isArray(res.data)
        ? res.data
        : res.data?.data || [];
      setRooms(roomList);
    } catch (err) {
      console.error("Error fetching store rooms:", err);
    }
  };

  /* ------------------------------------------------------------
     2. FETCH STORES (StoreMaster Controller with hospital_id)
  ------------------------------------------------------------ */
  const fetchStores = async () => {
    if (!hospital_id) return;
    setLoading(true);
    try {
      const params = {
        hospital_id,
        page,
        limit,
      };

      if (searchTerm.trim()) {
        params.search = searchTerm.trim();
      }
      if (typeFilter !== "all") {
        params.store_type = typeFilter;
      }
      if (roomFilter !== "all") {
        params.room_id = roomFilter;
      }
      if (statusFilter !== "all") {
        params.is_active = statusFilter === "active";
      }

      const response = await storeMasterAPI.getAllStores(params);
      const resData = response.data;
      const storeList = resData?.data || (Array.isArray(resData) ? resData : []);
      const pagination = resData?.pagination;

      setStores(storeList);
      if (pagination) {
        setTotalCount(pagination.total ?? storeList.length);
        setTotalPages(pagination.pages || 1);
      } else {
        setTotalCount(storeList.length);
        setTotalPages(Math.max(1, Math.ceil(storeList.length / limit)));
      }
    } catch (err) {
      console.error("Error fetching stores:", err);
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to fetch stores",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchStoreRooms();
  }, []);

  // Fetch when filters or page change
  useEffect(() => {
    fetchStores();
  }, [hospital_id, page, typeFilter, roomFilter, statusFilter]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      fetchStores();
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  /* ------------------------------------------------------------
     HELPERS & FORMATTERS
  ------------------------------------------------------------ */
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStoreAvatar = (store) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#dc2626"];
    const color = colors[(store.store_id || 0) % colors.length];
    return (
      <Avatar
        size="sm"
        name={store.store_name}
        bg={color}
        color="white"
        icon={<FaWarehouse fontSize="14px" />}
      />
    );
  };

  const getStoreTypeBadgeStyle = (type) => {
    switch (type) {
      case "Pharmacy":
        return { bg: "#ecfdf5", color: "#059669", border: "#a7f3d0" };
      case "Central Store":
        return { bg: "#f5f3ff", color: "#7c3aed", border: "#ddd6fe" };
      case "Laboratory":
        return { bg: "#fffbeb", color: "#d97706", border: "#fde68a" };
      case "Operation Theatre":
        return { bg: "#fef2f2", color: "#dc2626", border: "#fecaca" };
      case "Emergency Store":
        return { bg: "#fff1f2", color: "#e11d48", border: "#fecdd3" };
      case "ICU Store":
        return { bg: "#fdf2f8", color: "#db2777", border: "#fbcfe8" };
      default:
        return { bg: "#eff6ff", color: "#2563eb", border: "#bfdbfe" };
    }
  };

  /* ------------------------------------------------------------
     VIEW DETAILS MODAL
  ------------------------------------------------------------ */
  const handleViewStore = (store) => {
    setSelectedStore(store);
    onOpenView();
  };

  /* ------------------------------------------------------------
     ADD / EDIT FORM HANDLERS
  ------------------------------------------------------------ */
  const handleOpenAddModal = () => {
    setIsEditMode(false);
    setFormData({
      store_id: null,
      store_name: "",
      store_code: "",
      store_type: "",
      room_id: "",
      is_active: true,
    });
    setFormErrors({});
    onOpenForm();
  };

  const handleOpenEditModal = (store) => {
    setIsEditMode(true);
    setFormData({
      store_id: store.store_id,
      store_name: store.store_name || "",
      store_code: store.store_code || "",
      store_type: store.store_type || "",
      room_id: store.room_id ? String(store.room_id) : "",
      is_active: store.is_active ?? true,
    });
    setFormErrors({});
    if (isViewOpen) {
      onCloseView();
    }
    onOpenForm();
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.store_name.trim()) {
      errors.store_name = "Store name is required";
    }
    if (!formData.store_type) {
      errors.store_type = "Store type is required";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitForm = async (e) => {
    if (e) e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        store_name: formData.store_name.trim(),
        store_code: formData.store_code.trim() || null,
        store_type: formData.store_type,
        room_id: formData.room_id ? parseInt(formData.room_id, 10) : null,
        is_active: formData.is_active,
      };

      if (isEditMode) {
        payload.updated_by = currentUserId;
        await storeMasterAPI.updateStore(formData.store_id, payload);
        toast({
          title: "Store Updated",
          description: `"${formData.store_name}" updated successfully`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        payload.hospital_id = parseInt(hospital_id, 10);
        payload.created_by = currentUserId;
        await storeMasterAPI.addStore(payload);
        toast({
          title: "Store Created",
          description: `"${formData.store_name}" created successfully`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      onCloseForm();
      fetchStores();
    } catch (err) {
      console.error("Error saving store:", err);
      toast({
        title: "Error",
        description:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to save store",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ------------------------------------------------------------
     DELETE STORE HANDLERS
  ------------------------------------------------------------ */
  const handleOpenDelete = (store) => {
    setStoreToDelete(store);
    onOpenDelete();
  };

  const handleDeleteConfirm = async () => {
    if (!storeToDelete) return;
    setIsDeleting(true);
    try {
      await storeMasterAPI.deleteStore(storeToDelete.store_id);
      toast({
        title: "Store Deleted",
        description: `"${storeToDelete.store_name}" has been removed.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onCloseDelete();
      setStoreToDelete(null);
      fetchStores();
    } catch (err) {
      console.error("Error deleting store:", err);
      toast({
        title: "Delete Failed",
        description:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to delete store. It may be referenced by other records.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  /* ------------------------------------------------------------
     RENDER: LOADING SPINNER
  ------------------------------------------------------------ */
  if (loading && stores.length === 0) {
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
            Loading stores…
          </Text>
        </VStack>
      </Flex>
    );
  }

  /* ------------------------------------------------------------
     MAIN COMPONENT RENDER
  ------------------------------------------------------------ */
  return (
    <Box>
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
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.2"
            >
              Store Master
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
                {totalCount}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Manage hospital stores, inventory locations, and room mappings
          </Text>
        </Box>

        <Button
          bg="#1a73e8"
          color="white"
          size="sm"
          h="32px"
          px="14px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          leftIcon={<FaPlus fontSize="10px" />}
          _hover={{ bg: "#1557b0" }}
          _active={{ bg: "#0d47a1" }}
          transition="background 0.1s"
          onClick={handleOpenAddModal}
        >
          New Store
        </Button>
      </Flex>

      {/* ── Search + Filters Toolbar ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        wrap={{ base: "wrap", md: "nowrap" }}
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
          placeholder="Search by store name, code, type…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="180px"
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

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Store Type Filter */}
        <Select
          size="sm"
          w={{ base: "100%", md: "160px" }}
          h="30px"
          borderRadius="6px"
          borderColor="#e8ecf1"
          fontSize="12px"
          color="#2c3e50"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          _focus={{ borderColor: "#1a73e8" }}
        >
          <option value="all">All Types</option>
          {STORE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>

        {/* Room Filter */}
        <Select
          size="sm"
          w={{ base: "100%", md: "170px" }}
          h="30px"
          borderRadius="6px"
          borderColor="#e8ecf1"
          fontSize="12px"
          color="#2c3e50"
          value={roomFilter}
          onChange={(e) => {
            setRoomFilter(e.target.value);
            setPage(1);
          }}
          _focus={{ borderColor: "#1a73e8" }}
        >
          <option value="all">All Rooms</option>
          {rooms.map((r) => (
            <option key={r.room_id} value={r.room_id}>
              {r.room_name} ({r.room_code || `ID ${r.room_id}`})
            </option>
          ))}
        </Select>

        {/* Status Filter */}
        <Select
          size="sm"
          w={{ base: "100%", md: "125px" }}
          h="30px"
          borderRadius="6px"
          borderColor="#e8ecf1"
          fontSize="12px"
          color="#2c3e50"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          _focus={{ borderColor: "#1a73e8" }}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {stores.length} of {totalCount}
        </Text>
      </Flex>

      {/* ── Store Table ── */}
      {stores.length > 0 ? (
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
                  Store
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Code
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Store Type
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Assigned Room
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Hospital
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
                  Created
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="100px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {stores.map((store) => {
                const typeStyle = getStoreTypeBadgeStyle(store.store_type);
                const isActive = store.is_active;

                return (
                  <Tr
                    key={store.store_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewStore(store)}
                  >
                    {/* Store Name & Avatar */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getStoreAvatar(store)}
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {store.store_name}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            ID #{store.store_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Store Code */}
                    <Td py="10px">
                      {store.store_code ? (
                        <Text
                          fontSize="11.5px"
                          fontWeight="500"
                          color="#4a5568"
                          fontFamily="monospace"
                        >
                          {store.store_code}
                        </Text>
                      ) : (
                        <Text fontSize="11px" color="#b0b8c4">
                          —
                        </Text>
                      )}
                    </Td>

                    {/* Store Type Badge */}
                    <Td py="10px">
                      <Flex
                        bg={typeStyle.bg}
                        border={`1px solid ${typeStyle.border}`}
                        borderRadius="4px"
                        px="7px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        gap="4px"
                      >
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={typeStyle.color}
                        >
                          {store.store_type || "Store"}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Assigned Room */}
                    <Td py="10px">
                      {store.room_name || store.room_id ? (
                        <Box>
                          <HStack spacing="4px">
                            <Icon as={FaDoorOpen} fontSize="11px" color="#7f8c9b" />
                            <Text
                              fontSize="12px"
                              fontWeight="500"
                              color="#2c3e50"
                              lineHeight="1.3"
                            >
                              {store.room_name || `Room #${store.room_id}`}
                            </Text>
                          </HStack>
                          {(store.floor || store.building || store.room_number) && (
                            <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                              {[
                                store.building && `Bldg: ${store.building}`,
                                store.floor && `Floor: ${store.floor}`,
                                store.room_number && `No: ${store.room_number}`,
                              ]
                                .filter(Boolean)
                                .join(" • ")}
                            </Text>
                          )}
                        </Box>
                      ) : (
                        <Text fontSize="11px" color="#b0b8c4">
                          Unassigned
                        </Text>
                      )}
                    </Td>

                    {/* Hospital Info */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {store.hospital_name || `Hospital #${store.hospital_id}`}
                      </Text>
                      {store.hospital_code && (
                        <Text fontSize="10.5px" color="#7f8c9b">
                          {store.hospital_code}
                        </Text>
                      )}
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Flex align="center" gap="4px">
                        <Box
                          w="5px"
                          h="5px"
                          borderRadius="50%"
                          bg={isActive ? "#27ae60" : "#b0b8c4"}
                        />
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={isActive ? "#27ae60" : "#7f8c9b"}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Created Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(store.created_at)}
                      </Text>
                      {store.updated_at && store.updated_at !== store.created_at && (
                        <Text fontSize="10px" color="#7f8c9b">
                          Rev: {formatDate(store.updated_at)}
                        </Text>
                      )}
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View details" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                            onClick={() => handleViewStore(store)}
                            aria-label="View"
                          />
                        </Tooltip>
                        <Tooltip label="Edit store" hasArrow placement="top">
                          <IconButton
                            icon={<FaEdit fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#fef3c7", color: "#d97706" }}
                            onClick={() => handleOpenEditModal(store)}
                            aria-label="Edit"
                          />
                        </Tooltip>
                        <Tooltip label="Delete store" hasArrow placement="top">
                          <IconButton
                            icon={<FaTrash fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleOpenDelete(store)}
                            aria-label="Delete"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        /* ── Empty State ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #e8ecf1"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaWarehouse} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm || typeFilter !== "all" || roomFilter !== "all" || statusFilter !== "all"
                ? "No stores match your search"
                : "No stores registered yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm || typeFilter !== "all" || roomFilter !== "all" || statusFilter !== "all"
                ? "Try adjusting your search terms or filters"
                : "Add your first hospital store to get started"}
            </Text>
            {!(searchTerm || typeFilter !== "all" || roomFilter !== "all" || statusFilter !== "all") && (
              <Button
                bg="#1a73e8"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#1557b0" }}
                mt="8px"
                onClick={handleOpenAddModal}
              >
                New Store
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── Pagination Bar ── */}
      {totalCount > 0 && (
        <Flex
          justify="space-between"
          align="center"
          mt="16px"
          px="4px"
          wrap="wrap"
          gap="10px"
        >
          <Text fontSize="11.5px" color="#7f8c9b">
            Showing{" "}
            <Text as="span" fontWeight="600" color="#2c3e50">
              {(page - 1) * limit + 1}
            </Text>{" "}
            to{" "}
            <Text as="span" fontWeight="600" color="#2c3e50">
              {Math.min(page * limit, totalCount)}
            </Text>{" "}
            of{" "}
            <Text as="span" fontWeight="600" color="#2c3e50">
              {totalCount}
            </Text>{" "}
            stores
          </Text>

          <HStack spacing="4px">
            <Button
              size="xs"
              h="28px"
              px="8px"
              borderRadius="6px"
              fontSize="11.5px"
              fontWeight="500"
              variant="outline"
              borderColor="#e8ecf1"
              color="#5f6b7a"
              isDisabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              leftIcon={<FaChevronLeft fontSize="9px" />}
              _hover={{ bg: "#f5f7fa" }}
            >
              Previous
            </Button>

            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNumber = i + 1;
              if (totalPages > 5) {
                if (page > 3 && page < totalPages - 1) {
                  pageNumber = page - 2 + i;
                } else if (page >= totalPages - 1) {
                  pageNumber = totalPages - 4 + i;
                }
              }

              return (
                <Button
                  key={pageNumber}
                  size="xs"
                  w="28px"
                  h="28px"
                  minW="28px"
                  borderRadius="6px"
                  fontSize="11.5px"
                  fontWeight={page === pageNumber ? "600" : "500"}
                  bg={page === pageNumber ? "#1a73e8" : "white"}
                  color={page === pageNumber ? "white" : "#5f6b7a"}
                  border="1px solid"
                  borderColor={page === pageNumber ? "#1a73e8" : "#e8ecf1"}
                  _hover={page === pageNumber ? { bg: "#1557b0" } : { bg: "#f5f7fa" }}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </Button>
              );
            })}

            <Button
              size="xs"
              h="28px"
              px="8px"
              borderRadius="6px"
              fontSize="11.5px"
              fontWeight="500"
              variant="outline"
              borderColor="#e8ecf1"
              color="#5f6b7a"
              isDisabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              rightIcon={<FaChevronRight fontSize="9px" />}
              _hover={{ bg: "#f5f7fa" }}
            >
              Next
            </Button>
          </HStack>
        </Flex>
      )}

      {/* ── View Details Modal ── */}
      <Modal isOpen={isViewOpen} onClose={onCloseView} size="md" isCentered>
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent
          borderRadius="10px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #e8ecf1"
          overflow="hidden"
        >
          <ModalHeader
            fontSize="14px"
            fontWeight="600"
            color="#2c3e50"
            py="12px"
            px="16px"
            borderBottom="1px solid #e8ecf1"
            bg="#fafbfc"
          >
            <Flex justify="space-between" align="center" pr="24px">
              <HStack spacing="8px">
                <Icon as={FaWarehouse} color="#1a73e8" fontSize="13px" />
                <Text>Store Information</Text>
              </HStack>
              {selectedStore && (
                <Flex align="center" gap="4px">
                  <Box
                    w="5px"
                    h="5px"
                    borderRadius="50%"
                    bg={selectedStore.is_active ? "#27ae60" : "#b0b8c4"}
                  />
                  <Text
                    fontSize="10.5px"
                    fontWeight="500"
                    color={selectedStore.is_active ? "#27ae60" : "#7f8c9b"}
                  >
                    {selectedStore.is_active ? "Active" : "Inactive"}
                  </Text>
                </Flex>
              )}
            </Flex>
          </ModalHeader>
          <ModalCloseButton top="10px" right="12px" fontSize="10px" color="#7f8c9b" />

          {selectedStore && (
            <ModalBody p="18px">
              <VStack align="stretch" spacing="14px">
                {/* Store Top Card */}
                <Box
                  p="12px"
                  bg="#f8f9fb"
                  borderRadius="8px"
                  border="1px solid #e8ecf1"
                >
                  <Flex align="center" gap="12px">
                    {getStoreAvatar(selectedStore)}
                    <Box flex="1">
                      <Text
                        fontSize="14px"
                        fontWeight="600"
                        color="#2c3e50"
                        lineHeight="1.2"
                      >
                        {selectedStore.store_name}
                      </Text>
                      <HStack spacing="8px" mt="3px">
                        {selectedStore.store_code && (
                          <Text
                            fontSize="11px"
                            color="#7f8c9b"
                            fontFamily="monospace"
                          >
                            Code: {selectedStore.store_code}
                          </Text>
                        )}
                        <Text fontSize="11px" color="#7f8c9b">
                          Store ID: #{selectedStore.store_id}
                        </Text>
                      </HStack>
                    </Box>
                    <Flex
                      bg={getStoreTypeBadgeStyle(selectedStore.store_type).bg}
                      border={`1px solid ${getStoreTypeBadgeStyle(selectedStore.store_type).border}`}
                      borderRadius="4px"
                      px="8px"
                      py="3px"
                    >
                      <Text
                        fontSize="11px"
                        fontWeight="600"
                        color={getStoreTypeBadgeStyle(selectedStore.store_type).color}
                      >
                        {selectedStore.store_type}
                      </Text>
                    </Flex>
                  </Flex>
                </Box>

                {/* Details Grid */}
                <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="2px">
                      Assigned Room
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                      {selectedStore.room_name || "None / Unassigned"}
                    </Text>
                    {selectedStore.room_number && (
                      <Text fontSize="11px" color="#7f8c9b">
                        Room No: {selectedStore.room_number}
                      </Text>
                    )}
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="2px">
                      Floor & Building
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                      {selectedStore.building || selectedStore.floor
                        ? [selectedStore.building, selectedStore.floor].filter(Boolean).join(" - ")
                        : "—"}
                    </Text>
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="2px">
                      Hospital
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                      {selectedStore.hospital_name || `Hospital #${selectedStore.hospital_id}`}
                    </Text>
                    {selectedStore.hospital_code && (
                      <Text fontSize="11px" color="#7f8c9b">
                        Code: {selectedStore.hospital_code}
                      </Text>
                    )}
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="2px">
                      Registration Date
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                      {formatDate(selectedStore.created_at)}
                    </Text>
                    {selectedStore.created_by && (
                      <Text fontSize="11px" color="#7f8c9b">
                        Created By: User #{selectedStore.created_by}
                      </Text>
                    )}
                  </GridItem>
                </Grid>

                {selectedStore.updated_at && (
                  <Box px="2px">
                    <Text fontSize="10.5px" color="#7f8c9b">
                      Last modified: {formatDateTime(selectedStore.updated_at)}
                      {selectedStore.updated_by ? ` by User #${selectedStore.updated_by}` : ""}
                    </Text>
                  </Box>
                )}
              </VStack>
            </ModalBody>
          )}

          <ModalFooter
            py="10px"
            px="16px"
            borderTop="1px solid #e8ecf1"
            bg="#fafbfc"
          >
            <HStack spacing="8px" w="100%" justify="flex-end">
              <Button
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                onClick={onCloseView}
                _hover={{ bg: "#f5f7fa" }}
              >
                Close
              </Button>
              <Button
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#1a73e8"
                color="white"
                leftIcon={<FaEdit fontSize="10px" />}
                _hover={{ bg: "#1557b0" }}
                onClick={() => handleOpenEditModal(selectedStore)}
              >
                Edit Store
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Add / Edit Store Modal ── */}
      <Modal isOpen={isFormOpen} onClose={onCloseForm} size="lg" isCentered>
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent
          as="form"
          onSubmit={handleSubmitForm}
          borderRadius="10px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #e8ecf1"
        >
          <ModalHeader
            fontSize="14px"
            fontWeight="600"
            color="#2c3e50"
            py="12px"
            px="16px"
            borderBottom="1px solid #e8ecf1"
            bg="#fafbfc"
          >
            <HStack spacing="8px">
              <Icon
                as={isEditMode ? FaEdit : FaPlus}
                color="#1a73e8"
                fontSize="12px"
              />
              <Text>{isEditMode ? "Edit Store Location" : "New Store Registration"}</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton top="10px" right="12px" fontSize="10px" color="#7f8c9b" />

          <ModalBody p="20px">
            <VStack spacing="16px" align="stretch">
              <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="14px">
                {/* Store Name */}
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <FormControl isRequired isInvalid={!!formErrors.store_name}>
                    <FormLabel
                      fontSize="12px"
                      fontWeight="500"
                      color="#5f6b7a"
                      mb="4px"
                    >
                      Store Name
                    </FormLabel>
                    <Input
                      placeholder="e.g. Central Medical Store, ICU Pharmacy"
                      value={formData.store_name}
                      onChange={(e) => {
                        setFormData({ ...formData, store_name: e.target.value });
                        if (formErrors.store_name) {
                          setFormErrors({ ...formErrors, store_name: "" });
                        }
                      }}
                      fontSize="12.5px"
                      borderRadius="6px"
                      borderColor="#d0d5dd"
                      _focus={{ borderColor: "#1a73e8" }}
                    />
                    {formErrors.store_name && (
                      <Text fontSize="11px" color="#dc2626" mt="2px">
                        {formErrors.store_name}
                      </Text>
                    )}
                  </FormControl>
                </GridItem>

                {/* Store Code */}
                <GridItem>
                  <FormControl>
                    <FormLabel
                      fontSize="12px"
                      fontWeight="500"
                      color="#5f6b7a"
                      mb="4px"
                    >
                      Store Code
                    </FormLabel>
                    <Input
                      placeholder="e.g. CST-001, PHARM-01"
                      value={formData.store_code}
                      onChange={(e) =>
                        setFormData({ ...formData, store_code: e.target.value })
                      }
                      fontSize="12.5px"
                      borderRadius="6px"
                      borderColor="#d0d5dd"
                      _focus={{ borderColor: "#1a73e8" }}
                    />
                  </FormControl>
                </GridItem>

                {/* Store Type */}
                <GridItem>
                  <FormControl isRequired isInvalid={!!formErrors.store_type}>
                    <FormLabel
                      fontSize="12px"
                      fontWeight="500"
                      color="#5f6b7a"
                      mb="4px"
                    >
                      Store Type
                    </FormLabel>
                    <Select
                      placeholder="Select Store Type"
                      value={formData.store_type}
                      onChange={(e) => {
                        setFormData({ ...formData, store_type: e.target.value });
                        if (formErrors.store_type) {
                          setFormErrors({ ...formErrors, store_type: "" });
                        }
                      }}
                      fontSize="12.5px"
                      borderRadius="6px"
                      borderColor="#d0d5dd"
                      _focus={{ borderColor: "#1a73e8" }}
                    >
                      {STORE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </Select>
                    {formErrors.store_type && (
                      <Text fontSize="11px" color="#dc2626" mt="2px">
                        {formErrors.store_type}
                      </Text>
                    )}
                  </FormControl>
                </GridItem>

                {/* Assigned Room (from /api/rooms-master/store-rooms) */}
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <FormControl>
                    <FormLabel
                      fontSize="12px"
                      fontWeight="500"
                      color="#5f6b7a"
                      mb="4px"
                    >
                      Assigned Room Location
                    </FormLabel>
                    <Select
                      placeholder="-- Select a Store Room (Optional) --"
                      value={formData.room_id}
                      onChange={(e) =>
                        setFormData({ ...formData, room_id: e.target.value })
                      }
                      fontSize="12.5px"
                      borderRadius="6px"
                      borderColor="#d0d5dd"
                      _focus={{ borderColor: "#1a73e8" }}
                    >
                      {rooms.map((room) => (
                        <option key={room.room_id} value={room.room_id}>
                          {room.room_name} {room.room_code ? `(${room.room_code})` : ""}
                          {room.floor_code ? ` - Floor: ${room.floor_code}` : ""}
                          {room.capacity ? ` [Capacity: ${room.capacity}]` : ""}
                        </option>
                      ))}
                    </Select>
                    <Text fontSize="11px" color="#7f8c9b" mt="3px">
                      Rooms filtered with room type "Store" from Rooms Master
                    </Text>
                  </FormControl>
                </GridItem>

                {/* Active Status */}
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <Flex
                    align="center"
                    justify="space-between"
                    p="10px 12px"
                    bg="#fafbfc"
                    border="1px solid #e8ecf1"
                    borderRadius="6px"
                  >
                    <Box>
                      <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                        Active Store Status
                      </Text>
                      <Text fontSize="11px" color="#7f8c9b">
                        Inactive stores will be hidden from new inventory transactions
                      </Text>
                    </Box>
                    <Switch
                      colorScheme="blue"
                      isChecked={formData.is_active}
                      onChange={(e) =>
                        setFormData({ ...formData, is_active: e.target.checked })
                      }
                    />
                  </Flex>
                </GridItem>
              </Grid>
            </VStack>
          </ModalBody>

          <ModalFooter
            py="10px"
            px="16px"
            borderTop="1px solid #e8ecf1"
            bg="#fafbfc"
          >
            <HStack spacing="8px">
              <Button
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                onClick={onCloseForm}
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                h="30px"
                px="16px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#1a73e8"
                color="white"
                _hover={{ bg: "#1557b0" }}
                isLoading={isSubmitting}
                loadingText={isEditMode ? "Saving…" : "Creating…"}
              >
                {isEditMode ? "Save Changes" : "Create Store"}
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation Alert Dialog ── */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={onCloseDelete}
        isCentered
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #e8ecf1"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#2c3e50"
              pb="8px"
            >
              Delete Store
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete{" "}
              <Text as="span" fontWeight="600" color="#2c3e50">
                "{storeToDelete?.store_name}"
              </Text>
              ? This action cannot be undone and may fail if the store is linked to
              existing items, stock, or ledger transactions.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={onCloseDelete}
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              <Button
                bg="#dc2626"
                color="white"
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                onClick={handleDeleteConfirm}
                isLoading={isDeleting}
                loadingText="Deleting…"
                ml={3}
                _hover={{ bg: "#b91c1c" }}
              >
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default StoreMasterPage;