import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Heading,
  useToast,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Stack,
  HStack,
  Text,
  Card,
  CardBody,
  Badge,
  Switch,
  FormHelperText,
} from "@chakra-ui/react";
import { AddIcon, EditIcon, DeleteIcon } from "@chakra-ui/icons";
import { CategoryMasterAPI } from "../../../utils/api.js";

const PAGE_SIZE = 8;

const CategoryMasterPage = () => {
  const toast = useToast();
  const modal = useDisclosure();
  const deleteModal = useDisclosure();

  const [list, setList] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [editId, setEditId] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  // form fields
  const [categoryName, setCategoryName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  // fetch categories
  const fetchCategories = async () => {
    try {
      const res = await CategoryMasterAPI.getAllStockCategories();
      setList(res.data);
    } catch (err) {
      toast({
        title: "Failed to load categories",
        status: "error",
        position: "top-right",
      });
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  // 📌 FIXED FILTER — safe for null / undefined values
  const filtered = list.filter((c) =>
    (c?.category_name ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  const goToPage = (p) => {
    if (p >= 1 && p <= totalPages) setPage(p);
  };

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, list]);

  // open add
  const openAdd = () => {
    setEditId(null);
    clearForm();
    modal.onOpen();
  };

  // open edit
  const openEdit = (c) => {
    setEditId(c.category_id);
    setCategoryName(c.category_name || "");
    setDescription(c.description || "");
    setIsActive(c.is_active ?? true);
    modal.onOpen();
  };

  // confirm delete
  const confirmDelete = (id) => {
    setDeleteId(id);
    deleteModal.onOpen();
  };

  const handleDelete = async () => {
    try {
      const res = await CategoryMasterAPI.deleteStockCategory(deleteId);
      if (res.status === 200) {
        deleteModal.onClose();
        toast({ title: "Category deleted", status: "success", position: "top-right" });
        fetchCategories();
      }
    } catch (err) {
      deleteModal.onClose();
      toast({ title: "Error deleting category", status: "error", position: "top-right" });
    }
  };

  const clearForm = () => {
    setCategoryName("");
    setDescription("");
    setIsActive(true);
  };

  // validation
  const validateForm = () => {
    if (!categoryName.trim()) {
      toast({ title: "Category name is required", status: "warning", position: "top-right" });
      return false;
    }
    return true;
  };

  // save
  const handleSubmit = async () => {
    if (!validateForm()) return;

    const payload = {
      category_name: categoryName.trim(),
      description: description.trim() || null,
      is_active: isActive,
    };

    try {
      if (editId) {
        const res = await CategoryMasterAPI.updateStockCategory(editId, payload);
        if (res.status === 200) {
          modal.onClose();
          toast({ title: "Category updated", status: "success", position: "top-right" });
          fetchCategories();
        }
      } else {
        const res = await CategoryMasterAPI.createStockCategory(payload);
        if (res.status === 201 || res.status === 200) {
          modal.onClose();
          toast({ title: "Category added", status: "success", position: "top-right" });
          fetchCategories();
        }
      }
    } catch (err) {
      modal.onClose();
      toast({
        title: "Error saving category",
        description: err.response?.data?.message || "Please try again",
        status: "error",
        position: "top-right",
      });
    }
  };

  return (
    <Box p={8} bg="#f6f9fc" minH="100vh">
      <Flex justify="space-between" align="center" mb={6}>
        <Heading fontSize="2xl" color="#2a4365">
          Category Master
        </Heading>

        <Button
          leftIcon={<AddIcon />}
          bg="#2b6cb0"
          color="white"
          _hover={{ bg: "#2c5282" }}
          px={5}
          borderRadius="lg"
          onClick={openAdd}
        >
          Add Category
        </Button>
      </Flex>

      <Input
        placeholder="Search categories..."
        width="360px"
        bg="white"
        borderRadius="lg"
        mb={4}
        onChange={(e) => setSearch(e.target.value)}
      />

      <Card borderRadius="lg" shadow="sm" bg="white">
        <CardBody p={0}>
          <Table variant="simple" size="md">
            <Thead bg="#eef2f7">
              <Tr>
                <Th>#</Th>
                <Th>Category Name</Th>
                <Th>Description</Th>
                <Th>Active</Th>
                <Th textAlign="center">Actions</Th>
              </Tr>
            </Thead>

            <Tbody>
              {paginated.length === 0 ? (
                <Tr>
                  <Td colSpan={5} py={8} textAlign="center" color="gray.500">
                    No categories found
                  </Td>
                </Tr>
              ) : (
                paginated.map((c, idx) => (
                  <Tr key={c.category_id} _hover={{ bg: "#F1F1F1" }}>
                    <Td>{(page - 1) * PAGE_SIZE + idx + 1}</Td>
                    <Td>
                      <Text fontWeight="600">{c.category_name}</Text>
                    </Td>
                    <Td>
                      <Text fontSize="sm" color="gray.600">
                        {c.description || "-"}
                      </Text>
                    </Td>
                    <Td>
                      <Badge colorScheme={c.is_active ? "green" : "red"}>
                        {c.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </Td>
                    <Td textAlign="center">
                      <HStack spacing={3} justify="center">
                        <IconButton
                          icon={<EditIcon />}
                          colorScheme="yellow"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(c)}
                          aria-label="Edit"
                        />
                        <IconButton
                          icon={<DeleteIcon />}
                          colorScheme="red"
                          variant="ghost"
                          size="sm"
                          onClick={() => confirmDelete(c.category_id)}
                          aria-label="Delete"
                        />
                      </HStack>
                    </Td>
                  </Tr>
                ))
              )}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      <Flex justify="center" mt={6} gap={3}>
        <Button size="sm" borderRadius="full" disabled={page === 1} onClick={() => goToPage(page - 1)}>
          Prev
        </Button>
        <Text fontWeight="600">
          Page {page} of {totalPages}
        </Text>
        <Button size="sm" borderRadius="full" disabled={page === totalPages} onClick={() => goToPage(page + 1)}>
          Next
        </Button>
      </Flex>

      {/* ADD / EDIT MODAL */}
      <Modal isOpen={modal.isOpen} onClose={modal.onClose} isCentered size="lg">
        <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(3px)" />
        <ModalContent borderRadius="lg">
          <ModalHeader>{editId ? "Edit Category" : "Add Category"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Stack spacing={4}>
              {/* Row 1 */}
              <Flex gap={5} direction={{ base: "column", md: "row" }}>
                <FormControl isRequired flex={1}>
                  <FormLabel>Category Name</FormLabel>
                  <Input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
                </FormControl>

                <FormControl flex={0.35} display="flex" alignItems="center">
                  <FormLabel mb="0" mr={4}>
                    Active
                  </FormLabel>
                  <Switch isChecked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                </FormControl>
              </Flex>

              {/* Row 2 */}
              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description (optional)"
                  rows={3}
                />
                <FormHelperText>Optional — helps classification</FormHelperText>
              </FormControl>
            </Stack>
          </ModalBody>

          <ModalFooter>
            <Button variant="outline" mr={3} onClick={modal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleSubmit}>
              {editId ? "Update" : "Save"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* DELETE CONFIRM */}
      <Modal isOpen={deleteModal.isOpen} onClose={deleteModal.onClose} isCentered size="sm">
        <ModalOverlay />
        <ModalContent borderRadius="md">
          <ModalHeader>Delete Category</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text>Are you sure you want to delete this category?</Text>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" mr={3} onClick={deleteModal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="red" onClick={handleDelete}>
              Delete
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default CategoryMasterPage;
