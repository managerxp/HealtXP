import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Switch,
  useToast,
  Badge,
  Card,
  CardBody,
  HStack,
  VStack,
  InputGroup,
  InputLeftElement,
  Select,
  Tooltip,
  Tag,
  TagLabel,
  TagLeftIcon,
  Text,
  Stack,
  Grid,
  GridItem,
  Divider,
  Alert,
  AlertIcon,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaSearch,
  FaCalendarAlt,
  FaFilter,
  FaToggleOn,
  FaToggleOff,
  FaSort,
  FaSortUp,
  FaSortDown,
  FaExclamationTriangle,
} from "react-icons/fa";
import { pmFrequencyAPI } from "../../../utils/api";

const PMFrequencySetup = () => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();

  // Alert dialog for delete confirmation
  const {
    isOpen: isDeleteAlertOpen,
    onOpen: onDeleteAlertOpen,
    onClose: onDeleteAlertClose,
  } = useDisclosure();
  const cancelRef = React.useRef();

  const [frequencies, setFrequencies] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'ascending' });
  const [currentPage, setCurrentPage] = useState(1);
  const [frequencyToDelete, setFrequencyToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const itemsPerPage = 10;
  const isMounted = useRef(true);

  const [form, setForm] = useState({
    frequency_name: "",
    frequency_interval: "",
    description: "",
    status: true,
  });

  const loadFrequencies = async () => {
    if (!isMounted.current) return;
    setLoading(true);
    try {
      const res = await pmFrequencyAPI.getAll();
      if (!isMounted.current) return;
      setFrequencies(res?.data || []);
    } catch (err) {
      if (!isMounted.current) return;
      showToast(
        "Failed to load frequencies",
        err?.response?.data?.message || "Please try again later",
        "error"
      );
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    loadFrequencies();
    return () => { isMounted.current = false; };
  }, []);

  // Helper function for showing toasts
  const showToast = (title, description, status) => {
    toast({
      title,
      description,
      status,
      duration: 3000,
      isClosable: true,
      position: "top-right",
    });
  };

  // Filter and sort frequencies
  const filteredFrequencies = useMemo(() => {
    let filtered = frequencies.filter(freq => {
      const matchesSearch = searchTerm === "" ||
        freq.frequency_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        freq.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        freq.frequency_interval.toString().includes(searchTerm);

      const matchesStatus = statusFilter === "all" ||
        (statusFilter === "active" && freq.status) ||
        (statusFilter === "inactive" && !freq.status);

      return matchesSearch && matchesStatus;
    });

    if (sortConfig.key) {
      filtered.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === 'ascending' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === 'ascending' ? 1 : -1;
        }
        return 0;
      });
    }

    return filtered;
  }, [frequencies, searchTerm, statusFilter, sortConfig]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredFrequencies.length / itemsPerPage);
  const paginatedFrequencies = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredFrequencies.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredFrequencies, currentPage]);

  const handleSort = (key) => {
    let direction = 'ascending';
    if (sortConfig.key === key && sortConfig.direction === 'ascending') {
      direction = 'descending';
    }
    setSortConfig({ key, direction });
  };

  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) return <FaSort style={{ opacity: 0.3 }} />;
    return sortConfig.direction === 'ascending' ? <FaSortUp /> : <FaSortDown />;
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      frequency_name: "",
      frequency_interval: "",
      description: "",
      status: true,
    });
    onOpen();
  };

  const openEditModal = (row) => {
    setEditingId(row.frequency_id);
    setForm({
      frequency_name: row.frequency_name,
      frequency_interval: row.frequency_interval,
      description: row.description || "",
      status: row.status,
    });
    onOpen();
  };

  const handleSave = async () => {
    if (!form.frequency_name.trim()) {
      showToast("Frequency Name is required", "", "warning");
      return;
    }

    if (!form.frequency_interval || form.frequency_interval <= 0) {
      showToast(
        "Valid Interval is required",
        "Please enter a positive number of days",
        "warning"
      );
      return;
    }

    try {
      setIsSaving(true);
      if (editingId) {
        await pmFrequencyAPI.update(editingId, form);
        showToast(
          "Frequency Updated",
          "Frequency has been updated successfully",
          "success"
        );
      } else {
        await pmFrequencyAPI.add(form);
        showToast(
          "Frequency Added",
          "New frequency has been added successfully",
          "success"
        );
      }

      onClose();
      loadFrequencies();
    } catch (err) {
      showToast(
        "Operation Failed",
        err?.response?.data?.error || "Please try again",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const toggleStatus = async (row) => {
    try {
      await pmFrequencyAPI.toggleStatus(row.frequency_id, {
        status: !row.status,
      });

      showToast(
        `Frequency ${row.status ? "Deactivated" : "Activated"}`,
        `Frequency "${row.frequency_name}" has been ${row.status ? "deactivated" : "activated"}`,
        "success"
      );

      loadFrequencies();
    } catch (err) {
      showToast("Failed to update status", "", "error");
    }
  };

  // Open delete confirmation dialog
  const openDeleteDialog = (row) => {
    setFrequencyToDelete(row);
    onDeleteAlertOpen();
  };

  // Handle delete after confirmation
  const handleDeleteConfirm = async () => {
    if (!frequencyToDelete) return;

    setIsDeleting(true);
    try {
      await pmFrequencyAPI.delete(frequencyToDelete.frequency_id);
      
      showToast(
        "Frequency Deleted",
        `Frequency "${frequencyToDelete.frequency_name}" has been deleted successfully`,
        "success"
      );
      
      loadFrequencies();
    } catch (err) {
      showToast(
        "Delete Failed",
        err?.response?.data?.error || "Failed to delete frequency",
        "error"
      );
    } finally {
      setIsDeleting(false);
      onDeleteAlertClose();
      setFrequencyToDelete(null);
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setSortConfig({ key: null, direction: 'ascending' });
    setCurrentPage(1);
  };

  return (
    <Box p={{ base: 4, md: 6 }}>
      {/* Header Section */}
      <Card mb={6} variant="outline" boxShadow="sm">
        <CardBody>
          <VStack align="stretch" spacing={4}>
            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
              <Box>
                <Heading size="lg" color="gray.700" mb={2}>
                  PM Frequency Setup
                </Heading>
                <Text color="gray.500" fontSize="sm">
                  Manage preventive maintenance frequencies and intervals
                </Text>
              </Box>
              <Button
                colorScheme="blue"
                leftIcon={<FaPlus />}
                onClick={openAddModal}
                size="lg"
                px={6}
                _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
                transition="all 0.2s"
              >
                Add Frequency
              </Button>
            </Flex>

            {/* Stats Cards */}
            <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={4}>
              <Card bg="blue.50" border="1px" borderColor="blue.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Total Frequencies</Text>
                      <Heading size="lg">{frequencies.length}</Heading>
                    </Box>
                    <Box color="blue.500" fontSize="2xl">
                      <FaCalendarAlt />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>

              <Card bg="green.50" border="1px" borderColor="green.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Active</Text>
                      <Heading size="lg">
                        {frequencies.filter(f => f.status).length}
                      </Heading>
                    </Box>
                    <Box color="green.500" fontSize="2xl">
                      <FaToggleOn />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>

              <Card bg="orange.50" border="1px" borderColor="orange.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Showing</Text>
                      <Heading size="lg">{filteredFrequencies.length}</Heading>
                    </Box>
                    <Box color="orange.500" fontSize="2xl">
                      <FaFilter />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>
            </Grid>
          </VStack>
        </CardBody>
      </Card>

      {/* Filter and Search Section */}
      <Card mb={6} variant="outline">
        <CardBody>
          <Grid templateColumns={{ base: "1fr", md: "2fr 1fr auto" }} gap={4} alignItems="flex-end">
            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="medium" color="gray.600">
                  Search Frequencies
                </FormLabel>
                <InputGroup size="lg">
                  <InputLeftElement pointerEvents="none">
                    <FaSearch color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by name, interval, or description..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    bg="white"
                    _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                  />
                </InputGroup>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="medium" color="gray.600">
                  Status Filter
                </FormLabel>
                <Select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  size="lg"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive Only</option>
                </Select>
              </FormControl>
            </GridItem>

            <GridItem>
              <Button
                variant="outline"
                onClick={resetFilters}
                size="lg"
                width="full"
                leftIcon={<FaFilter />}
              >
                Reset Filters
              </Button>
            </GridItem>
          </Grid>
        </CardBody>
      </Card>

      {/* Table Section */}
      <Card variant="outline" boxShadow="sm" overflow="hidden">
        <CardBody p={0}>
          {loading ? (
            <Box p={8} textAlign="center">
              <Text color="gray.500">Loading frequencies...</Text>
            </Box>
          ) : paginatedFrequencies.length === 0 ? (
            <Alert status="info" variant="subtle" m={4}>
              <AlertIcon />
              No frequencies found. Try adjusting your search or add a new frequency.
            </Alert>
          ) : (
            <>
              <Box overflowX="auto">
                <Table variant="simple" size="md">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th
                        py={4}
                        cursor="pointer"
                        onClick={() => handleSort('frequency_name')}
                      >
                        <Flex align="center" gap={2}>
                          Name
                          <SortIcon columnKey="frequency_name" />
                        </Flex>
                      </Th>
                      <Th
                        py={4}
                        cursor="pointer"
                        onClick={() => handleSort('frequency_interval')}
                      >
                        <Flex align="center" gap={2}>
                          Interval (Days)
                          <SortIcon columnKey="frequency_interval" />
                        </Flex>
                      </Th>
                      <Th py={4}>Description</Th>
                      <Th py={4}>Status</Th>
                      <Th py={4} textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {paginatedFrequencies.map((row) => (
                      <Tr
                        key={row.frequency_id}
                        _hover={{ bg: "gray.50" }}
                        transition="background 0.2s"
                      >
                        <Td fontWeight="medium" py={4}>
                          {row.frequency_name}
                        </Td>
                        <Td py={4}>
                          <Tag size="lg" colorScheme="blue" borderRadius="full">
                            <TagLeftIcon as={FaCalendarAlt} />
                            <TagLabel>{row.frequency_interval} days</TagLabel>
                          </Tag>
                        </Td>
                        <Td py={4} maxW="300px">
                          <Text noOfLines={2} color="gray.600">
                            {row.description || "No description"}
                          </Text>
                        </Td>
                        <Td py={4}>
                          <Badge
                            size="lg"
                            colorScheme={row.status ? "green" : "red"}
                            px={3}
                            py={1}
                            borderRadius="full"
                            fontSize="sm"
                          >
                            {row.status ? (
                              <Flex align="center" gap={2}>
                                <FaToggleOn /> Active
                              </Flex>
                            ) : (
                              <Flex align="center" gap={2}>
                                <FaToggleOff /> Inactive
                              </Flex>
                            )}
                          </Badge>
                        </Td>
                        <Td py={4}>
                          <Flex justify="center" gap={2}>
                            <Tooltip label="Toggle Status" placement="top">
                              <IconButton
                                icon={row.status ? <FaToggleOff /> : <FaToggleOn />}
                                onClick={() => toggleStatus(row)}
                                colorScheme={row.status ? "orange" : "green"}
                                variant="outline"
                                size="sm"
                                aria-label="Toggle status"
                              />
                            </Tooltip>

                            <Tooltip label="Edit" placement="top">
                              <IconButton
                                icon={<FaEdit />}
                                onClick={() => openEditModal(row)}
                                colorScheme="blue"
                                variant="outline"
                                size="sm"
                                aria-label="Edit frequency"
                              />
                            </Tooltip>

                            <Tooltip label="Delete" placement="top">
                              <IconButton
                                icon={<FaTrash />}
                                onClick={() => openDeleteDialog(row)}
                                colorScheme="red"
                                variant="outline"
                                size="sm"
                                aria-label="Delete frequency"
                              />
                            </Tooltip>
                          </Flex>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>

              {/* Pagination */}
              {totalPages > 1 && (
                <Box borderTop="1px" borderColor="gray.200" p={4}>
                  <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                    <Text color="gray.600" fontSize="sm">
                      Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredFrequencies.length)} of {filteredFrequencies.length} frequencies
                    </Text>
                    <HStack spacing={2}>
                      <Button
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        isDisabled={currentPage === 1}
                        variant="outline"
                      >
                        Previous
                      </Button>
                      
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        
                        return (
                          <Button
                            key={pageNum}
                            size="sm"
                            onClick={() => setCurrentPage(pageNum)}
                            colorScheme={currentPage === pageNum ? "blue" : "gray"}
                            variant={currentPage === pageNum ? "solid" : "outline"}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                      
                      <Button
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        isDisabled={currentPage === totalPages}
                        variant="outline"
                      >
                        Next
                      </Button>
                    </HStack>
                  </Flex>
                </Box>
              )}
            </>
          )}
        </CardBody>
      </Card>

      {/* Add/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
        <ModalOverlay backdropFilter="blur(2px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader bg="gray.50" borderTopRadius="xl">
            <Flex align="center" gap={3}>
              <Box color="blue.500">
                <FaCalendarAlt />
              </Box>
              <Box>
                <Heading size="md">
                  {editingId ? "Update Frequency" : "Add New Frequency"}
                </Heading>
                <Text fontSize="sm" color="gray.500" mt={1}>
                  {editingId ? "Modify frequency details" : "Create a new maintenance frequency"}
                </Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={6}>
            <Stack spacing={5}>
              <FormControl isRequired>
                <FormLabel fontWeight="medium" color="gray.700">
                  Frequency Name
                </FormLabel>
                <Input
                  size="lg"
                  placeholder="e.g., Monthly, Quarterly, Annual"
                  value={form.frequency_name}
                  onChange={(e) =>
                    setForm({ ...form, frequency_name: e.target.value })
                  }
                  _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontWeight="medium" color="gray.700">
                  Interval (Days)
                </FormLabel>
                <Input
                  size="lg"
                  type="number"
                  min={1}
                  placeholder="e.g., 30, 90, 365"
                  value={form.frequency_interval}
                  onChange={(e) =>
                    setForm({ ...form, frequency_interval: parseInt(e.target.value) || "" })
                  }
                  _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="medium" color="gray.700">
                  Description
                  <Text fontSize="sm" color="gray.500" fontWeight="normal">
                    Optional - Add notes about this frequency
                  </Text>
                </FormLabel>
                <Textarea
                  size="lg"
                  placeholder="Enter description here..."
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                />
              </FormControl>

              <FormControl>
                <Flex align="center" justify="space-between" p={4} bg="gray.50" borderRadius="lg">
                  <Box>
                    <FormLabel fontWeight="medium" color="gray.700" mb={0}>
                      Status
                    </FormLabel>
                    <Text fontSize="sm" color="gray.500">
                      Active frequencies are available for use
                    </Text>
                  </Box>
                  <Switch
                    size="lg"
                    colorScheme="blue"
                    isChecked={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.checked })
                    }
                  />
                </Flex>
              </FormControl>
            </Stack>
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor="gray.200" pt={4}>
            <Button variant="outline" mr={3} onClick={onClose} size="lg">
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={handleSave}
              size="lg"
              px={8}
              isLoading={isSaving}
              loadingText="Saving..."
            >
              {editingId ? "Update Frequency" : "Save Frequency"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteAlertOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteAlertClose}
        isCentered
      >
        <AlertDialogOverlay backdropFilter="blur(2px)">
          <AlertDialogContent borderRadius="xl" mx={4}>
            <AlertDialogHeader borderBottom="1px" borderColor="gray.200" pb={3}>
              <Flex align="center" gap={3}>
                <Box color="red.500">
                  <FaExclamationTriangle size={24} />
                </Box>
                <Box>
                  <Heading size="md">Delete Frequency</Heading>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    This action cannot be undone
                  </Text>
                </Box>
              </Flex>
            </AlertDialogHeader>

            <AlertDialogBody py={6}>
              <VStack align="stretch" spacing={4}>
                <Text>
                  Are you sure you want to delete the frequency{" "}
                  <strong>"{frequencyToDelete?.frequency_name}"</strong>?
                </Text>
                
                {frequencyToDelete && (
                  <Card variant="outline" bg="red.50" borderColor="red.200">
                    <CardBody>
                      <VStack align="stretch" spacing={2}>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Interval:</Text>
                          <Text>{frequencyToDelete.frequency_interval} days</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Status:</Text>
                          <Badge colorScheme={frequencyToDelete.status ? "green" : "red"}>
                            {frequencyToDelete.status ? "Active" : "Inactive"}
                          </Badge>
                        </Flex>
                        {frequencyToDelete.description && (
                          <>
                            <Divider />
                            <Text fontWeight="medium" mb={1}>Description:</Text>
                            <Text fontSize="sm" color="gray.600">
                              {frequencyToDelete.description}
                            </Text>
                          </>
                        )}
                      </VStack>
                    </CardBody>
                  </Card>
                )}

                <Alert status="warning" variant="subtle" borderRadius="md">
                  <AlertIcon />
                  <Text fontSize="sm">
                    This will permanently remove the frequency from the system. Any associated maintenance schedules may be affected.
                  </Text>
                </Alert>
              </VStack>
            </AlertDialogBody>

            <AlertDialogFooter borderTop="1px" borderColor="gray.200" pt={4}>
              <Button
                ref={cancelRef}
                onClick={onDeleteAlertClose}
                variant="outline"
                mr={3}
                size="lg"
              >
                Cancel
              </Button>
              <Button
                colorScheme="red"
                onClick={handleDeleteConfirm}
                isLoading={isDeleting}
                loadingText="Deleting..."
                size="lg"
                leftIcon={<FaTrash />}
              >
                Delete Frequency
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default PMFrequencySetup;