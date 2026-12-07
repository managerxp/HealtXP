import React, { useState } from "react";
import {
  Box,
  Heading,
  Input,
  NumberInput,
  NumberInputField,
  Select,
  Textarea,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  VStack,
  HStack,
  Badge,
  FormControl,
  FormLabel,
  SimpleGrid,
} from "@chakra-ui/react";
import { EditIcon, DeleteIcon, CheckIcon, CloseIcon } from "@chakra-ui/icons";

// Static initial department data
const initialDepartments = [
  { name: "Cardiology", code: "CARD001", description: "Heart & Vascular", status: "Active", staff: 15 },
  { name: "Orthopedics", code: "ORTH001", description: "Bones & Joints", status: "Active", staff: 12 },
  { name: "ICU", code: "ICU001", description: "Critical care unit", status: "Active", staff: 8 },
  { name: "NICU", code: "NICU001", description: "Neonatal care", status: "Active", staff: 10 },
  { name: "Oncology", code: "ONCO001", description: "Cancer treatment", status: "Active", staff: 7 },
];

const DepartmentMaster = () => {
  const [departments, setDepartments] = useState(initialDepartments);
  const [form, setForm] = useState({ name: "", code: "", description: "", status: "Active", staff: 0 });
  const [editIndex, setEditIndex] = useState(null);
  const [search, setSearch] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 5;

  const handleChange = (e) => {
    const { id, value } = e.target;
    setForm({ ...form, [id]: value });
  };

  const handleAdd = () => { setDepartments([...departments, form]); resetForm(); };
  const handleEdit = (index) => { setEditIndex(index); setForm(departments[index]); };
  const handleUpdate = () => { const updated = [...departments]; updated[editIndex] = form; setDepartments(updated); resetForm(); setEditIndex(null); };
  const handleDelete = (index) => { const updated = [...departments]; updated.splice(index, 1); setDepartments(updated); if (editIndex === index) setEditIndex(null); };
  const resetForm = () => { setForm({ name: "", code: "", description: "", status: "Active", staff: 0 }); };

  // Filtered data
  const filteredDepartments = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.code.toLowerCase().includes(search.toLowerCase()) ||
      d.description.toLowerCase().includes(search.toLowerCase())
  );

  // Pagination logic
  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentRows = filteredDepartments.slice(indexOfFirstRow, indexOfLastRow);
  const totalPages = Math.ceil(filteredDepartments.length / rowsPerPage);

  return (
    <Box p={8}>
      <Heading mb={6}>Department Master (Static Data Demo)</Heading>

      {/* Form */}
      <Box bg="white" p={6} mb={6} borderRadius="md" boxShadow="md" border="1px solid" borderColor="gray.200">
        <VStack spacing={4} align="stretch">

          {/* Row 1: Department Name + Code */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>Department Name</FormLabel>
              <Input id="name" value={form.name} onChange={handleChange} placeholder="Cardiology, Orthopedics..." />
            </FormControl>
            <FormControl>
              <FormLabel>Department Code</FormLabel>
              <Input id="code" value={form.code} onChange={handleChange} placeholder="Unique code e.g. CARD001" />
            </FormControl>
          </SimpleGrid>

          {/* Row 2: Status + Number of Staff */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>Status</FormLabel>
              <Select id="status" value={form.status} onChange={handleChange}>
                <option>Active</option>
                <option>Inactive</option>
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel>Number of Staff</FormLabel>
              <NumberInput min={0} max={100}>
                <NumberInputField id="staff" value={form.staff} onChange={handleChange} />
              </NumberInput>
            </FormControl>
          </SimpleGrid>

          {/* Row 3: Description (full width) */}
          <FormControl>
            <FormLabel>Description</FormLabel>
            <Textarea id="description" value={form.description} onChange={handleChange} placeholder="Description of the department" />
          </FormControl>

          {/* Add/Update Buttons */}
          <HStack>
            {editIndex !== null ? (
              <>
                <Button colorScheme="green" leftIcon={<CheckIcon />} onClick={handleUpdate}>Update</Button>
                <Button colorScheme="gray" leftIcon={<CloseIcon />} onClick={() => { resetForm(); setEditIndex(null); }}>Cancel</Button>
              </>
            ) : (
              <Button colorScheme="blue" leftIcon={<CheckIcon />} onClick={handleAdd}>Add Department</Button>
            )}
          </HStack>
        </VStack>
      </Box>

      {/* Search */}
      <Input
        mb={4}
        placeholder="Search by Name, Code, or Description"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
      />

      {/* Table */}
      <Box bg="white" p={4} borderRadius="md" boxShadow="md" border="1px solid" borderColor="gray.200">
        <Table variant="simple">
          <Thead>
            <Tr>
              <Th>Name</Th>
              <Th>Code</Th>
              <Th>Description</Th>
              <Th>Staff</Th>
              <Th>Status</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentRows.map((d, index) => (
              <Tr key={index}>
                <Td>{d.name}</Td>
                <Td>{d.code}</Td>
                <Td>{d.description}</Td>
                <Td>{d.staff}</Td>
                <Td><Badge colorScheme={d.status === "Active" ? "green" : "red"}>{d.status}</Badge></Td>
                <Td>
                  <HStack spacing={2}>
                    <IconButton icon={<EditIcon />} colorScheme="yellow" onClick={() => handleEdit(indexOfFirstRow + index)} />
                    <IconButton icon={<DeleteIcon />} colorScheme="red" onClick={() => handleDelete(indexOfFirstRow + index)} />
                  </HStack>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>

        {/* Pagination */}
        <HStack justify="center" mt={4} spacing={2}>
          <Button disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)}>Previous</Button>
          {Array.from({ length: totalPages }, (_, i) => (
            <Button key={i} colorScheme={currentPage === i + 1 ? "blue" : "gray"} onClick={() => setCurrentPage(i + 1)}>{i + 1}</Button>
          ))}
          <Button disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)}>Next</Button>
        </HStack>
      </Box>
    </Box>
  );
};

export default DepartmentMaster;
