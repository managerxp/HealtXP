import React, { useState } from "react";
import {
  Box,
  Heading,
  Input,
  Select,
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

// Static data
const departments = ["Cardiology", "Orthopedics", "ICU", "NICU", "Oncology"];
const buildings = ["Main Block", "Cardiac Wing", "Maternity Block"];
const floors = {
  "Main Block": ["Floor 1", "Floor 2", "Basement"],
  "Cardiac Wing": ["Floor 1", "Floor 2"],
  "Maternity Block": ["Floor 1", "Basement"]
};

const initialMapping = [
  { department: "Cardiology", building: "Main Block", floor: "Floor 1", status: "Active" },
  { department: "NICU", building: "Maternity Block", floor: "Basement", status: "Active" }
];

const DepartmentFloorMapping = () => {
  const [mapping, setMapping] = useState(initialMapping);
  const [form, setForm] = useState({ department: "", building: "", floor: "", status: "Active" });
  const [editIndex, setEditIndex] = useState(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 5;

  const handleChange = (e) => {
    const { id, value } = e.target;
    setForm({ ...form, [id]: value });
    // Reset floor if building changes
    if (id === "building") setForm({ ...form, building: value, floor: "" });
  };

  const handleAdd = () => { setMapping([...mapping, form]); resetForm(); };
  const handleEdit = (index) => { setEditIndex(index); setForm(mapping[index]); };
  const handleUpdate = () => { const updated = [...mapping]; updated[editIndex] = form; setMapping(updated); resetForm(); setEditIndex(null); };
  const handleDelete = (index) => { const updated = [...mapping]; updated.splice(index, 1); setMapping(updated); if (editIndex === index) setEditIndex(null); };
  const resetForm = () => { setForm({ department: "", building: "", floor: "", status: "Active" }); };

  // Filtered data
  const filteredMapping = mapping.filter(
    (m) =>
      m.department.toLowerCase().includes(search.toLowerCase()) ||
      m.building.toLowerCase().includes(search.toLowerCase()) ||
      m.floor.toLowerCase().includes(search.toLowerCase())
  );

  // Pagination logic
  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentRows = filteredMapping.slice(indexOfFirstRow, indexOfLastRow);
  const totalPages = Math.ceil(filteredMapping.length / rowsPerPage);

  return (
    <Box p={8}>
      <Heading mb={6}>Map Department to Floors/Buildings (Static Demo)</Heading>

      {/* Form */}
      <Box bg="white" p={6} mb={6} borderRadius="md" boxShadow="md" border="1px solid" borderColor="gray.200">
        <VStack spacing={4} align="stretch">
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>Department</FormLabel>
              <Select id="department" value={form.department} onChange={handleChange} placeholder="Select Department">
                {departments.map((d, i) => <option key={i}>{d}</option>)}
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel>Building</FormLabel>
              <Select id="building" value={form.building} onChange={handleChange} placeholder="Select Building">
                {buildings.map((b, i) => <option key={i}>{b}</option>)}
              </Select>
            </FormControl>
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>Floor</FormLabel>
              <Select id="floor" value={form.floor} onChange={handleChange} placeholder="Select Floor" isDisabled={!form.building}>
                {form.building && floors[form.building].map((f, i) => <option key={i}>{f}</option>)}
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel>Status</FormLabel>
              <Select id="status" value={form.status} onChange={handleChange}>
                <option>Active</option>
                <option>Inactive</option>
              </Select>
            </FormControl>
          </SimpleGrid>

          <HStack>
            {editIndex !== null ? (
              <>
                <Button colorScheme="green" leftIcon={<CheckIcon />} onClick={handleUpdate}>Update</Button>
                <Button colorScheme="gray" leftIcon={<CloseIcon />} onClick={() => { resetForm(); setEditIndex(null); }}>Cancel</Button>
              </>
            ) : (
              <Button colorScheme="blue" leftIcon={<CheckIcon />} onClick={handleAdd}>Assign</Button>
            )}
          </HStack>
        </VStack>
      </Box>

      {/* Search */}
      <Input
        mb={4}
        placeholder="Search by Department, Building, or Floor"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
      />

      {/* Table */}
      <Box bg="white" p={4} borderRadius="md" boxShadow="md" border="1px solid" borderColor="gray.200">
        <Table variant="simple">
          <Thead>
            <Tr>
              <Th>Department</Th>
              <Th>Building</Th>
              <Th>Floor</Th>
              <Th>Status</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentRows.map((m, index) => (
              <Tr key={index}>
                <Td>{m.department}</Td>
                <Td>{m.building}</Td>
                <Td>{m.floor}</Td>
                <Td><Badge colorScheme={m.status === "Active" ? "green" : "red"}>{m.status}</Badge></Td>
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

export default DepartmentFloorMapping;
