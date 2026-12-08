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
  Text,
  Flex,
  Input,
  HStack,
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
  VStack,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalCloseButton,
  ModalBody,
  FormControl,
  FormLabel,
  Textarea,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaBoxes,
  FaTags,
  FaLayerGroup,
} from "react-icons/fa";
import axios from "axios";
import { itemsSubcategoryMasterAPI, itemsCategoryAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const ItemsSubcategoryMaster = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const toast = useToast();

  const [subcategories, setSubcategories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filteredSubcategories, setFilteredSubcategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);

  // Selected item states
  const [selectedSubcategory, setSelectedSubcategory] = useState(null);
  const [deleteSubcategoryId, setDeleteSubcategoryId] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // Modals disclosure
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();
  const {
    isOpen: isFormOpen,
    onOpen: onFormOpen,
    onClose: onFormClose,
  } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();

  const cancelDeleteRef = useRef();

  // Form state
  const [formData, setFormData] = useState({
    category_id: "",
    subcategory_name: "",
    description: "",
  });
  const [formErrors, setFormErrors] = useState({});

  // Dynamic soft color palette matching Patients.jsx
  const subcategoryColors = [
    "#111111",
    "#166534",
    "#4A3FD1",
    "#ea580c",
    "#dc2626",
    "#0284c7",
  ];

  const getSubcategoryColor = (id) => {
    if (!id) return subcategoryColors[0];
    const numericId = typeof id === "number" ? id : String(id).length || 0;
    return subcategoryColors[numericId % subcategoryColors.length];
  };

  // Fetch subcategories & categories
  const fetchData = async () => {
    setLoading(true);
    try {
      const subcatResponse =
        await itemsSubcategoryMasterAPI.getAllSubcategories(hospital_id);

      let subcatList = [];
      if (subcatResponse?.data?.success && Array.isArray(subcatResponse.data.data)) {
        subcatList = subcatResponse.data.data;
      } else if (Array.isArray(subcatResponse?.data)) {
        subcatList = subcatResponse.data;
      }
      setSubcategories(subcatList);

      // Fetch parent categories
      let catList = [];
      try {
        const catResponse = await itemsCategoryAPI.getAllCategories(hospital_id);
        if (catResponse?.data?.success && Array.isArray(catResponse.data.data)) {
          catList = catResponse.data.data;
        } else if (Array.isArray(catResponse?.data)) {
          catList = catResponse.data;
        }
      } catch (err) {
        console.warn("Direct itemsCategoryAPI failed, trying fallback axios call:", err);
        const token = localStorage.getItem("token");
        const fallbackResponse = await axios.get(
          `${import.meta.env.VITE_API_URL}/items-category/`,
          {
            params: { hospital_id },
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );
        if (fallbackResponse?.data?.success && Array.isArray(fallbackResponse.data.data)) {
          catList = fallbackResponse.data.data;
        } else if (Array.isArray(fallbackResponse?.data)) {
          catList = fallbackResponse.data;
        }
      }

      const formattedCategories = catList.map((cat) => ({
        category_id: cat.category_id,
        category_name: cat.category_name,
      }));
      setCategories(formattedCategories);
    } catch (error) {
      console.error("Error fetching subcategory data:", error);
      if (error.response?.status === 401) {
        toast({
          title: "Authentication Error",
          description: "Your session has expired. Please login again.",
          status: "error",
          duration: 4000,
          isClosable: true,
        });
      } else {
        toast({
          title: "Error fetching data",
          description:
            error.response?.data?.message ||
            error.message ||
            "Failed to fetch subcategories",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospital_id]);

  useEffect(() => {
    filterSubcategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subcategories, searchTerm, selectedCategoryFilter]);

  const filterSubcategories = () => {
    let filtered = [...subcategories];

    if (searchTerm && searchTerm.trim() !== "") {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (subcat) =>
          subcat.subcategory_name?.toLowerCase().includes(lower) ||
          subcat.description?.toLowerCase().includes(lower) ||
          String(subcat.subcategory_id).includes(lower)
      );
    }

    if (selectedCategoryFilter) {
      filtered = filtered.filter(
        (subcat) => String(subcat.category_id) === String(selectedCategoryFilter)
      );
    }

    setFilteredSubcategories(filtered);
  };

  const getCategoryName = (categoryId) => {
    const category = categories.find(
      (cat) => String(cat.category_id) === String(categoryId)
    );
    return category ? category.category_name : "General";
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setIsEditing(false);
    setSelectedSubcategory(null);
    setFormData({
      category_id: categories.length > 0 ? categories[0].category_id : "",
      subcategory_name: "",
      description: "",
    });
    setFormErrors({});
    onFormOpen();
  };

  // Open Edit Modal
  const handleOpenEdit = (subcategory) => {
    setIsEditing(true);
    setSelectedSubcategory(subcategory);
    setFormData({
      category_id: subcategory.category_id,
      subcategory_name: subcategory.subcategory_name || "",
      description: subcategory.description || "",
    });
    setFormErrors({});
    if (isViewOpen) {
      onViewClose();
    }
    onFormOpen();
  };

  // Open View Modal
  const handleOpenView = (subcategory) => {
    setSelectedSubcategory(subcategory);
    onViewOpen();
  };

  // Open Delete Dialog
  const handleOpenDelete = (subcategory) => {
    setSelectedSubcategory(subcategory);
    setDeleteSubcategoryId(subcategory.subcategory_id);
    onDeleteOpen();
  };

  // Input change handler
  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({
        ...prev,
        [field]: "",
      }));
    }
  };

  // Form validation
  const validateForm = () => {
    const errors = {};
    if (!formData.category_id) {
      errors.category_id = "Parent category is required";
    }
    if (!formData.subcategory_name.trim()) {
      errors.subcategory_name = "Subcategory name is required";
    } else if (formData.subcategory_name.length > 150) {
      errors.subcategory_name = "Subcategory name must be under 150 characters";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save (Create / Update) Subcategory
  const handleSaveSubcategory = async () => {
    if (!validateForm()) return;
    setFormLoading(true);

    try {
      const payload = {
        ...formData,
        hospital_id,
        created_by: user?.id || user?.username || "admin",
        updated_by: user?.id || user?.username || "admin",
      };

      let response;
      if (isEditing && selectedSubcategory) {
        response = await itemsSubcategoryMasterAPI.updateSubcategory(
          selectedSubcategory.subcategory_id,
          payload
        );
      } else {
        response = await itemsSubcategoryMasterAPI.createSubcategory(payload);
      }

      if (response?.data?.success || response?.status === 200 || response?.status === 201) {
        toast({
          title: isEditing ? "Subcategory updated" : "Subcategory created",
          description:
            response.data?.message ||
            (isEditing
              ? "Subcategory details updated successfully."
              : "New subcategory created successfully."),
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        onFormClose();
        fetchData();
      } else {
        throw new Error(response.data?.message || "Failed to save subcategory");
      }
    } catch (error) {
      console.error("Error saving subcategory:", error);
      toast({
        title: "Error saving subcategory",
        description:
          error?.response?.data?.message ||
          error.message ||
          "Failed to save subcategory",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setFormLoading(false);
    }
  };

  // Delete Subcategory
  const handleDeleteSubcategory = async () => {
    if (!deleteSubcategoryId) return;
    setFormLoading(true);
    try {
      const response = await itemsSubcategoryMasterAPI.deleteSubcategory(
        deleteSubcategoryId
      );

      if (response?.data?.success || response?.status === 200) {
        setSubcategories((prev) =>
          prev.filter((subcat) => subcat.subcategory_id !== deleteSubcategoryId)
        );
        toast({
          title: "Subcategory removed",
          description:
            response.data?.message || "Record deleted successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        throw new Error(response.data?.message || "Failed to delete subcategory");
      }
    } catch (error) {
      console.error("Error deleting subcategory:", error);
      toast({
        title: "Error deleting subcategory",
        description:
          error.response?.data?.message ||
          error.message ||
          "Failed to delete subcategory",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setFormLoading(false);
      setDeleteSubcategoryId(null);
      onDeleteClose();
    }
  };

  // Loading state matching Patients.jsx
  if (loading) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #EFEFEF"
            borderTopColor="#111111"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#969696">
            Loading subcategory records…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#161616"
              lineHeight="1.2"
            >
              Items Subcategories
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#111111">
                {subcategories.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Manage item subcategories and their parent classifications
          </Text>
        </Box>

        <Button
          bg="#111111"
          color="white"
          size="sm"
          h="32px"
          px="14px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          leftIcon={<FaPlus fontSize="10px" />}
          _hover={{ bg: "#262629" }}
          _active={{ bg: "#111111" }}
          transition="background 0.1s"
          onClick={handleOpenCreate}
          isDisabled={!hospital_id}
        >
          New Subcategory
        </Button>
      </Flex>

      {/* ── Search + Filters ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by subcategory name, description, ID…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />
        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#EFEFEF"
            color="#969696"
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
        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />

        {/* Category Filter */}
        <Select
          size="xs"
          w="140px"
          h="26px"
          fontSize="11.5px"
          color="#5f6b7a"
          borderColor="#EFEFEF"
          borderRadius="6px"
          value={selectedCategoryFilter}
          onChange={(e) => setSelectedCategoryFilter(e.target.value)}
          _focus={{ borderColor: "#111111" }}
          cursor="pointer"
        >
          <option value="">All Categories</option>
          {categories.map((category) => (
            <option key={category.category_id} value={category.category_id}>
              {category.category_name}
            </option>
          ))}
        </Select>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
        <Text
          fontSize="11px"
          color="#969696"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {filteredSubcategories.length} of {subcategories.length}
        </Text>
      </Flex>

      {/* ── Subcategories Table ── */}
      {filteredSubcategories.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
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
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Subcategory
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Parent Category
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Description
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Created Date
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="100px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredSubcategories.map((subcategory) => {
                const color = getSubcategoryColor(subcategory.subcategory_id);
                const parentCatName = getCategoryName(subcategory.category_id);

                return (
                  <Tr
                    key={subcategory.subcategory_id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleOpenView(subcategory)}
                  >
                    {/* Subcategory Name & ID */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        <Flex
                          w="30px"
                          h="30px"
                          borderRadius="6px"
                          bg={`${color}15`}
                          color={color}
                          align="center"
                          justify="center"
                          flexShrink={0}
                        >
                          <FaLayerGroup fontSize="12px" />
                        </Flex>
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#161616"
                            lineHeight="1.3"
                          >
                            {subcategory.subcategory_name}
                          </Text>
                          <Text fontSize="11px" color="#969696" lineHeight="1.3">
                            ID #{subcategory.subcategory_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Parent Category */}
                    <Td py="10px">
                      <Flex
                        bg="#F0EEFE"
                        borderRadius="4px"
                        px="7px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        gap="4px"
                      >
                        <Box w="3px" h="3px" borderRadius="50%" bg="#111111" />
                        <Text fontSize="11px" fontWeight="500" color="#111111">
                          {parentCatName}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Description */}
                    <Td py="10px">
                      <Text
                        fontSize="12px"
                        color="#5f6b7a"
                        lineHeight="1.4"
                        noOfLines={1}
                        maxW="340px"
                      >
                        {subcategory.description || "—"}
                      </Text>
                    </Td>

                    {/* Created Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(subcategory.created_at || subcategory.CreatedAt)}
                      </Text>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#F0EEFE", color: "#111111" }}
                            onClick={() => handleOpenView(subcategory)}
                            aria-label="View"
                          />
                        </Tooltip>
                        <Tooltip label="Edit" hasArrow placement="top">
                          <IconButton
                            icon={<FaEdit fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef3c7", color: "#d97706" }}
                            onClick={() => handleOpenEdit(subcategory)}
                            aria-label="Edit"
                          />
                        </Tooltip>
                        <Tooltip label="Delete" hasArrow placement="top">
                          <IconButton
                            icon={<FaTrash fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleOpenDelete(subcategory)}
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
          border="1px solid #EFEFEF"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #EFEFEF"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaBoxes} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm || selectedCategoryFilter
                ? "No subcategories match your filters"
                : "No subcategories yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm || selectedCategoryFilter
                ? "Try adjusting your search terms or category selection"
                : "Add your first item subcategory to get started"}
            </Text>
            {!searchTerm && !selectedCategoryFilter && (
              <Button
                onClick={handleOpenCreate}
                bg="#111111"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#262629" }}
                mt="8px"
              >
                New Subcategory
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── View Subcategory Modal (Dialog Modal Pattern) ── */}
      <Modal isOpen={isViewOpen} onClose={onViewClose} isCentered size="md">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          overflow="hidden"
          maxW="560px"
          w="calc(100% - 32px)"
        >
          {/* Header */}
          <Flex
            px="20px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="12px"
          >
            <Flex
              w="36px"
              h="36px"
              borderRadius="8px"
              bg="#F0EEFE"
              color="#111111"
              align="center"
              justify="center"
              flexShrink={0}
            >
              <FaLayerGroup fontSize="16px" />
            </Flex>
            <Box flex="1" minW="0">
              <Text
                fontSize="15px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
                noOfLines={1}
              >
                {selectedSubcategory?.subcategory_name || "Subcategory Details"}
              </Text>
              <Text fontSize="11.5px" color="#969696" lineHeight="1.3" mt="2px">
                ID #{selectedSubcategory?.subcategory_id}
              </Text>
            </Box>

            {selectedSubcategory && (
              <Flex
                bg="#F0EEFE"
                borderRadius="4px"
                px="8px"
                py="2px"
                align="center"
                gap="4px"
              >
                <Text fontSize="11px" fontWeight="500" color="#111111">
                  {getCategoryName(selectedSubcategory.category_id)}
                </Text>
              </Flex>
            )}

            <ModalCloseButton
              position="static"
              size="sm"
              w="28px"
              h="28px"
              ml="4px"
              color="#969696"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#161616" }}
            />
          </Flex>

          {/* Body */}
          <ModalBody px="20px" py="18px">
            {selectedSubcategory && (
              <VStack spacing="14px" align="stretch">
                {/* Summary bar */}
                <Flex
                  gap="18px"
                  px="14px"
                  py="10px"
                  bg="#F1F1F1"
                  borderRadius="8px"
                  border="1px solid #EFEFEF"
                  align="center"
                  wrap="wrap"
                >
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Category
                    </Text>
                    <Text fontSize="12px" color="#161616" fontWeight="500">
                      {getCategoryName(selectedSubcategory.category_id)}
                    </Text>
                  </Flex>

                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Created
                    </Text>
                    <Text fontSize="12px" color="#161616" fontWeight="500">
                      {formatDate(
                        selectedSubcategory.created_at ||
                          selectedSubcategory.CreatedAt
                      )}
                    </Text>
                  </Flex>
                </Flex>

                {/* Details Section */}
                <Box>
                  <Text
                    fontSize="10px"
                    fontWeight="600"
                    color="#b0b8c4"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    mb="6px"
                    pb="6px"
                    borderBottom="1px solid #EFEFEF"
                  >
                    Information
                  </Text>

                  {/* Subcategory Name */}
                  <Flex
                    justify="space-between"
                    align="baseline"
                    py="8px"
                    borderBottom="1px solid #f0f2f5"
                  >
                    <Text
                      fontSize="12px"
                      fontWeight="500"
                      color="#969696"
                      flexShrink={0}
                      mr="16px"
                    >
                      Subcategory Name
                    </Text>
                    <Text
                      fontSize="12.5px"
                      fontWeight="500"
                      color="#161616"
                      textAlign="right"
                      wordBreak="break-word"
                    >
                      {selectedSubcategory.subcategory_name}
                    </Text>
                  </Flex>

                  {/* Parent Category */}
                  <Flex
                    justify="space-between"
                    align="baseline"
                    py="8px"
                    borderBottom="1px solid #f0f2f5"
                  >
                    <Text
                      fontSize="12px"
                      fontWeight="500"
                      color="#969696"
                      flexShrink={0}
                      mr="16px"
                    >
                      Parent Category
                    </Text>
                    <Text
                      fontSize="12.5px"
                      fontWeight="500"
                      color="#111111"
                      textAlign="right"
                    >
                      {getCategoryName(selectedSubcategory.category_id)}
                    </Text>
                  </Flex>

                  {/* Description */}
                  <Flex
                    justify="space-between"
                    align="baseline"
                    py="8px"
                    borderBottom="1px solid #f0f2f5"
                  >
                    <Text
                      fontSize="12px"
                      fontWeight="500"
                      color="#969696"
                      flexShrink={0}
                      mr="16px"
                    >
                      Description
                    </Text>
                    <Text
                      fontSize="12.5px"
                      fontWeight="400"
                      color="#161616"
                      textAlign="right"
                      wordBreak="break-word"
                      maxW="340px"
                    >
                      {selectedSubcategory.description || "—"}
                    </Text>
                  </Flex>

                  {/* Subcategory ID */}
                  <Flex
                    justify="space-between"
                    align="baseline"
                    py="8px"
                    borderBottom="1px solid #f0f2f5"
                  >
                    <Text
                      fontSize="12px"
                      fontWeight="500"
                      color="#969696"
                      flexShrink={0}
                      mr="16px"
                    >
                      Subcategory ID
                    </Text>
                    <Text
                      fontSize="12.5px"
                      fontWeight="400"
                      color="#161616"
                      textAlign="right"
                    >
                      #{selectedSubcategory.subcategory_id}
                    </Text>
                  </Flex>
                </Box>
              </VStack>
            )}
          </ModalBody>

          {/* Footer */}
          <Flex
            px="20px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="8px"
          >
            <Button
              variant="outline"
              onClick={onViewClose}
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
            >
              Close
            </Button>
            <Button
              bg="#111111"
              color="white"
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              leftIcon={<FaEdit fontSize="11px" />}
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              onClick={() => handleOpenEdit(selectedSubcategory)}
            >
              Edit Subcategory
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ── Create / Edit Subcategory Modal ── */}
      <Modal isOpen={isFormOpen} onClose={onFormClose} isCentered size="md">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          overflow="hidden"
          maxW="500px"
          w="calc(100% - 32px)"
        >
          {/* Header */}
          <Flex
            px="20px"
            py="14px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            justify="space-between"
          >
            <Text fontSize="14px" fontWeight="600" color="#161616">
              {isEditing ? "Edit Subcategory" : "New Subcategory"}
            </Text>
            <ModalCloseButton
              position="static"
              size="sm"
              w="26px"
              h="26px"
              color="#969696"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#161616" }}
            />
          </Flex>

          {/* Body */}
          <ModalBody px="20px" py="18px">
            <VStack spacing="14px" align="stretch">
              {/* Category Select */}
              <FormControl isRequired isInvalid={!!formErrors.category_id}>
                <FormLabel
                  fontSize="12px"
                  fontWeight="500"
                  color="#5f6b7a"
                  mb="6px"
                >
                  Parent Category
                </FormLabel>
                <Select
                  placeholder="Select Category"
                  value={formData.category_id}
                  onChange={(e) =>
                    handleInputChange("category_id", e.target.value)
                  }
                  fontSize="12.5px"
                  h="34px"
                  borderRadius="6px"
                  borderColor={formErrors.category_id ? "#e53e3e" : "#d0d5dd"}
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                  cursor="pointer"
                >
                  {categories.map((category) => (
                    <option
                      key={category.category_id}
                      value={category.category_id}
                    >
                      {category.category_name}
                    </option>
                  ))}
                </Select>
                {formErrors.category_id && (
                  <Text color="#e53e3e" fontSize="11px" mt="4px">
                    {formErrors.category_id}
                  </Text>
                )}
              </FormControl>

              {/* Subcategory Name */}
              <FormControl isRequired isInvalid={!!formErrors.subcategory_name}>
                <FormLabel
                  fontSize="12px"
                  fontWeight="500"
                  color="#5f6b7a"
                  mb="6px"
                >
                  Subcategory Name
                </FormLabel>
                <Input
                  name="subcategory_name"
                  value={formData.subcategory_name}
                  onChange={(e) =>
                    handleInputChange("subcategory_name", e.target.value)
                  }
                  placeholder="e.g. Laparoscopic Instruments, Gauze"
                  fontSize="12.5px"
                  h="34px"
                  borderRadius="6px"
                  borderColor={
                    formErrors.subcategory_name ? "#e53e3e" : "#d0d5dd"
                  }
                  _placeholder={{ color: "#b0b8c4" }}
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                  maxLength={150}
                />
                <Flex justify="space-between" mt="4px">
                  {formErrors.subcategory_name ? (
                    <Text color="#e53e3e" fontSize="11px">
                      {formErrors.subcategory_name}
                    </Text>
                  ) : (
                    <Box />
                  )}
                  <Text fontSize="11px" color="#94a3b8">
                    {formData.subcategory_name?.length || 0}/150
                  </Text>
                </Flex>
              </FormControl>

              {/* Description */}
              <FormControl>
                <FormLabel
                  fontSize="12px"
                  fontWeight="500"
                  color="#5f6b7a"
                  mb="6px"
                >
                  Description
                </FormLabel>
                <Textarea
                  name="description"
                  value={formData.description}
                  onChange={(e) =>
                    handleInputChange("description", e.target.value)
                  }
                  placeholder="Enter subcategory description..."
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  rows={3}
                  _placeholder={{ color: "#b0b8c4" }}
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                />
              </FormControl>
            </VStack>
          </ModalBody>

          {/* Footer */}
          <Flex
            px="20px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="8px"
          >
            <Button
              variant="outline"
              onClick={onFormClose}
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
            >
              Cancel
            </Button>
            <Button
              bg="#111111"
              color="white"
              size="sm"
              h="30px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              onClick={handleSaveSubcategory}
              isLoading={formLoading}
            >
              {isEditing ? "Save Changes" : "Create Subcategory"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation Dialog (Matching Patients.jsx AlertDialog) ── */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #EFEFEF"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#161616"
              pb="8px"
            >
              Delete Subcategory
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete the subcategory "
              {selectedSubcategory?.subcategory_name}"? This action cannot be
              undone and all associated items will be affected.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={onDeleteClose}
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
                _hover={{ bg: "#b91c1c" }}
                onClick={handleDeleteSubcategory}
                isLoading={formLoading}
                ml="8px"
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

export default ItemsSubcategoryMaster;