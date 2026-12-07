import React, { useState, useEffect } from "react";
import {
  Box,
  Heading,
  VStack,
  HStack,
  Card,
  CardBody,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  Text,
  Spacer,
  useToast,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  SimpleGrid,
} from "@chakra-ui/react";
import { SmallCloseIcon, ViewIcon } from "@chakra-ui/icons";

export default function PatientEducationPage() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedMaterial, setSelectedMaterial] = useState(null);

  // Static patient info
  const patientInfo = { id: "P-1001", name: "John Doe" };

  // Static materials data
  const allMaterials = [
    {
      id: "MAT-001",
      title: "Discharge Instructions – Knee Surgery",
      type: "Discharge Prep",
      description: "Instructions for home care after knee surgery.",
      uploadedBy: "Nurse A",
      date: "2025-09-15",
      access: "Patient Only",
      file: "discharge_knee.pdf",
    },
    {
      id: "MAT-002",
      title: "Physiotherapy Exercise Plan",
      type: "Therapy",
      description: "Daily exercises to regain mobility.",
      uploadedBy: "Therapist B",
      date: "2025-09-16",
      access: "Patient Only",
      file: "exercise_plan.pdf",
    },
    {
      id: "MAT-003",
      title: "Dietary Guidelines Post-Surgery",
      type: "Diet",
      description: "Recommended meals and supplements after surgery.",
      uploadedBy: "Dietician C",
      date: "2025-09-17",
      access: "Patient Only",
      file: "dietary_guidelines.pdf",
    },
    {
      id: "MAT-004",
      title: "Medication Instructions",
      type: "Medication",
      description: "Instructions for taking prescribed medications.",
      uploadedBy: "Doctor D",
      date: "2025-09-17",
      access: "Patient Only",
      file: "med_instructions.pdf",
    },
  ];

  const [materials, setMaterials] = useState(allMaterials);
  const [filterType, setFilterType] = useState("all");
  const [searchKeyword, setSearchKeyword] = useState("");

  const [newMaterial, setNewMaterial] = useState({
    title: "",
    type: "Discharge Prep",
    description: "",
    uploadedBy: "",
    date: "",
    access: "Patient Only",
    file: "",
  });

  // Filtered & searched materials
  const filteredMaterials = materials.filter((m) => {
    const matchesType = filterType === "all" || m.type === filterType;
    const matchesSearch =
      m.title.toLowerCase().includes(searchKeyword.toLowerCase()) ||
      m.description.toLowerCase().includes(searchKeyword.toLowerCase());
    return matchesType && matchesSearch;
  });

  const handleAddMaterial = () => {
    if (!newMaterial.title || !newMaterial.file) {
      toast({ title: "Title & File are required", status: "warning", duration: 2000 });
      return;
    }
    const created = { id: `MAT-${Math.floor(Math.random() * 900 + 100)}`, ...newMaterial };
    setMaterials((prev) => [created, ...prev]);
    setNewMaterial({
      title: "",
      type: "Discharge Prep",
      description: "",
      uploadedBy: "",
      date: "",
      access: "Patient Only",
      file: "",
    });
    toast({ title: "Material added (static)", status: "success", duration: 1800 });
  };

  const handleRemoveMaterial = (id) => {
    setMaterials((prev) => prev.filter((m) => m.id !== id));
    toast({ title: "Removed", status: "info", duration: 1400 });
  };

  const handleViewMaterial = (material) => {
    setSelectedMaterial(material);
    onOpen();
  };

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>
        Patient Education Dashboard — {patientInfo.name}
      </Heading>

      {/* Dashboard Cards */}
      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} mb={6}>
        <Card bg="blue.50">
          <CardBody>
            <Text>Total Materials</Text>
            <Heading size="md">{materials.length}</Heading>
          </CardBody>
        </Card>
        <Card bg="green.50">
          <CardBody>
            <Text>Discharge Prep</Text>
            <Heading size="md">{materials.filter((m) => m.type === "Discharge Prep").length}</Heading>
          </CardBody>
        </Card>
        <Card bg="yellow.50">
          <CardBody>
            <Text>Therapy Guides</Text>
            <Heading size="md">{materials.filter((m) => m.type === "Therapy").length}</Heading>
          </CardBody>
        </Card>
        <Card bg="pink.50">
          <CardBody>
            <Text>Diet / Medication</Text>
            <Heading size="md">{materials.filter((m) => m.type === "Diet" || m.type === "Medication").length}</Heading>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Upload Form */}
      <Card mb={6}>
        <CardBody>
          <VStack align="stretch" spacing={4}>
            <Heading size="md">Upload New Material</Heading>
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1">
                <FormLabel>Title</FormLabel>
                <Input
                  value={newMaterial.title}
                  onChange={(e) => setNewMaterial({ ...newMaterial, title: e.target.value })}
                />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Type</FormLabel>
                <Select
                  value={newMaterial.type}
                  onChange={(e) => setNewMaterial({ ...newMaterial, type: e.target.value })}
                >
                  <option>Discharge Prep</option>
                  <option>Therapy</option>
                  <option>Diet</option>
                  <option>Medication</option>
                  <option>Video</option>
                </Select>
              </FormControl>
            </HStack>
            <FormControl>
              <FormLabel>Description / Notes</FormLabel>
              <Textarea
                value={newMaterial.description}
                onChange={(e) => setNewMaterial({ ...newMaterial, description: e.target.value })}
              />
            </FormControl>
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1">
                <FormLabel>Uploaded By</FormLabel>
                <Input
                  value={newMaterial.uploadedBy}
                  onChange={(e) => setNewMaterial({ ...newMaterial, uploadedBy: e.target.value })}
                />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Date</FormLabel>
                <Input
                  type="date"
                  value={newMaterial.date}
                  onChange={(e) => setNewMaterial({ ...newMaterial, date: e.target.value })}
                />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Access</FormLabel>
                <Select
                  value={newMaterial.access}
                  onChange={(e) => setNewMaterial({ ...newMaterial, access: e.target.value })}
                >
                  <option>Patient Only</option>
                  <option>Staff Only</option>
                  <option>Public</option>
                </Select>
              </FormControl>
            </HStack>
            <FormControl>
              <FormLabel>File Name</FormLabel>
              <Input
                placeholder="Enter file name (e.g., discharge.pdf)"
                value={newMaterial.file}
                onChange={(e) => setNewMaterial({ ...newMaterial, file: e.target.value })}
              />
            </FormControl>
            <HStack justify="flex-end">
              <Button variant="ghost">Reset</Button>
              <Button colorScheme="blue" onClick={handleAddMaterial}>
                Upload Material
              </Button>
            </HStack>
          </VStack>
        </CardBody>
      </Card>

      {/* Filter & Search */}
      <HStack mb={3}>
        <Heading size="md">Recent Materials</Heading>
        <Spacer />
        <Select w="200px" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
          <option value="all">All Types</option>
          <option value="Discharge Prep">Discharge Prep</option>
          <option value="Therapy">Therapy</option>
          <option value="Diet">Diet</option>
          <option value="Medication">Medication</option>
          <option value="Video">Video</option>
        </Select>
        <Input
          w="250px"
          placeholder="Search materials..."
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
        />
      </HStack>

      {/* Materials Table */}
      <Card>
        <CardBody>
          <Table variant="simple" size="sm">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Title</Th>
                <Th>Type</Th>
                <Th>Uploaded By</Th>
                <Th>Date</Th>
                <Th>Access</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredMaterials.map((m) => (
                <Tr key={m.id} _hover={{ bg: "gray.50" }}>
                  <Td>{m.id}</Td>
                  <Td>{m.title}</Td>
                  <Td>{m.type}</Td>
                  <Td>{m.uploadedBy}</Td>
                  <Td>{m.date}</Td>
                  <Td>
                    <Badge colorScheme={m.access === "Patient Only" ? "green" : m.access === "Staff Only" ? "blue" : "purple"}>
                      {m.access}
                    </Badge>
                  </Td>
                  <Td>
                    <HStack>
                      <IconButton size="sm" icon={<ViewIcon />} onClick={() => handleViewMaterial(m)} aria-label="view" />
                      <IconButton size="sm" icon={<SmallCloseIcon />} onClick={() => handleRemoveMaterial(m.id)} aria-label="delete" />
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* Modal for material details */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{selectedMaterial?.title || "Material Details"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedMaterial ? (
              <VStack align="stretch" spacing={2}>
                <Text><b>ID:</b> {selectedMaterial.id}</Text>
                <Text><b>Type:</b> {selectedMaterial.type}</Text>
                <Text><b>Description:</b> {selectedMaterial.description}</Text>
                <Text><b>Uploaded By:</b> {selectedMaterial.uploadedBy}</Text>
                <Text><b>Date:</b> {selectedMaterial.date}</Text>
                <Text><b>Access:</b> {selectedMaterial.access}</Text>
                <Text><b>File:</b> {selectedMaterial.file}</Text>
              </VStack>
            ) : <Text>No details available.</Text>}
          </ModalBody>
          <ModalFooter>
            <Button onClick={onClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
