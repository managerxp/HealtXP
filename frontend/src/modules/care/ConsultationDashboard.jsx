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
} from "@chakra-ui/react";
import { SmallCloseIcon } from "@chakra-ui/icons";
import { useParams } from "react-router-dom";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "../../components/rechartsCompat";

const BaseUrl = import .meta.env.VITE_API_URL;

export default function ConsultationDashboard() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
 // const { patientID } = useParams();
 const patientID = "P-1001";
  const [selectedConsult, setSelectedConsult] = useState(null);

  // Static patient info
  const patientInfo = {
    "P-1001": { name: "John Doe", age: 45, gender: "Male" },
    "P-1002": { name: "Jane Smith", age: 38, gender: "Female" },
  };

  // Static consultation requests
  const allConsults = [
    {
      id: "CONS-101",
      patientID: "P-1001",
      date: "2025-09-16",
      time: "09:00",
      requestedBy: "Dr. Smith",
      specialist: "Cardiology",
      urgency: "Routine",
      reason: "Follow-up for chest pain",
      notes: "Monitor ECG and BP closely",
      attachments: "",
      status: "Pending",
    },
    {
      id: "CONS-102",
      patientID: "P-1001",
      date: "2025-09-16",
      time: "11:00",
      requestedBy: "Dr. Smith",
      specialist: "Pulmonology",
      urgency: "Urgent",
      reason: "Shortness of breath",
      notes: "Check oxygen saturation",
      attachments: "",
      status: "Completed",
    },
    {
      id: "CONS-103",
      patientID: "P-1001",
      date: "2025-09-17",
      time: "10:30",
      requestedBy: "Dr. John",
      specialist: "Neurology",
      urgency: "Routine",
      reason: "Headache evaluation",
      notes: "Schedule MRI if needed",
      attachments: "",
      status: "Pending",
    },
  ];

  const [consults, setConsults] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterSpecialist, setFilterSpecialist] = useState("all");

  const [newConsult, setNewConsult] = useState({
    patientID: "",
    patientName: "",
    date: "",
    time: "",
    requestedBy: "",
    specialist: "",
    urgency: "Routine",
    reason: "",
    notes: "",
    attachments: "",
    status: "Pending",
  });

  useEffect(() => {
    if (!patientID) return;

    const filtered = allConsults.filter((c) => c.patientID === patientID);
    setConsults(filtered);

    setNewConsult({
      patientID,
      patientName: patientInfo[patientID]?.name || "",
      date: "",
      time: "",
      requestedBy: "",
      specialist: "",
      urgency: "Routine",
      reason: "",
      notes: "",
      attachments: "",
      status: "Pending",
    });
  }, [patientID]);

  const handleAddConsult = () => {
    if (!newConsult.date || !newConsult.time || !newConsult.requestedBy || !newConsult.specialist) {
      toast({ title: "Date, Time, Requester & Specialist required", status: "warning", duration: 2000 });
      return;
    }
    const created = { id: `CONS-${Math.floor(Math.random() * 900 + 100)}`, ...newConsult };
    setConsults((prev) => [created, ...prev]);
    setNewConsult({ ...newConsult, date: "", time: "", requestedBy: "", specialist: "", reason: "", notes: "", attachments: "", urgency: "Routine", status: "Pending" });
    toast({ title: "Consultation request added (static)", status: "success", duration: 1800 });
  };

  const handleRemoveConsult = (id) => {
    setConsults((prev) => prev.filter((c) => c.id !== id));
    toast({ title: "Removed", status: "info", duration: 1400 });
  };

  const handleViewConsult = (consult) => {
    setSelectedConsult(consult);
    onOpen();
  };

  const filteredConsults = consults
    .filter((c) => filterStatus === "all" || c.status === filterStatus)
    .filter((c) => filterSpecialist === "all" || c.specialist === filterSpecialist);

  const pieData = [
    { name: "Pending", value: filteredConsults.filter((c) => c.status === "Pending").length },
    { name: "Completed", value: filteredConsults.filter((c) => c.status === "Completed").length },
    { name: "Delayed", value: filteredConsults.filter((c) => c.status === "Delayed").length },
  ];

  const COLORS = ["var(--hx-ink, #111111)", "#A39AF5", "#A6E89B", "#666670", "#D4D0FA", "#D6F4D1"];

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>Consultation Requests — {patientInfo[patientID]?.name || patientID}</Heading>

      {/* Patient Info */}
      <Card mb={6}>
        <CardBody>
          <HStack spacing={8}>
            <Text><b>Patient ID:</b> {patientID}</Text>
            <Text><b>Name:</b> {patientInfo[patientID]?.name || "-"}</Text>
            <Text><b>Age:</b> {patientInfo[patientID]?.age || "-"}</Text>
            <Text><b>Gender:</b> {patientInfo[patientID]?.gender || "-"}</Text>
          </HStack>
        </CardBody>
      </Card>

      {/* Charts */}
      <HStack spacing={6} mb={6} flexWrap="wrap">
        <Card flex="1" minW="300px">
          <CardBody>
            <Heading size="md" mb={3}>Consultation Status Distribution</Heading>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {pieData.map((entry, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </HStack>

      {/* Add Consultation Form */}
      <Card mb={6}>
        <CardBody>
          <VStack align="stretch" spacing={4}>
            <Heading size="md">Add Consultation Request</Heading>
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1">
                <FormLabel>Date</FormLabel>
                <Input type="date" value={newConsult.date} onChange={(e) => setNewConsult({ ...newConsult, date: e.target.value })} />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Time</FormLabel>
                <Input type="time" value={newConsult.time} onChange={(e) => setNewConsult({ ...newConsult, time: e.target.value })} />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Requested By</FormLabel>
                <Input value={newConsult.requestedBy} onChange={(e) => setNewConsult({ ...newConsult, requestedBy: e.target.value })} placeholder="Doctor/Nurse Name" />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Specialist</FormLabel>
                <Input value={newConsult.specialist} onChange={(e) => setNewConsult({ ...newConsult, specialist: e.target.value })} placeholder="Specialist / Department" />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Urgency</FormLabel>
                <Select value={newConsult.urgency} onChange={(e) => setNewConsult({ ...newConsult, urgency: e.target.value })}>
                  <option>Routine</option>
                  <option>Urgent</option>
                  <option>Emergency</option>
                </Select>
              </FormControl>
            </HStack>
            <FormControl>
              <FormLabel>Reason / Notes</FormLabel>
              <Textarea value={newConsult.reason} onChange={(e) => setNewConsult({ ...newConsult, reason: e.target.value })} placeholder="Reason for consult" />
            </FormControl>
            <FormControl>
              <FormLabel>Additional Notes</FormLabel>
              <Textarea value={newConsult.notes} onChange={(e) => setNewConsult({ ...newConsult, notes: e.target.value })} placeholder="Observations / instructions" />
            </FormControl>
            <HStack justify="flex-end">
              <Button variant="ghost">Reset</Button>
              <Button colorScheme="blue" onClick={handleAddConsult}>Add Request</Button>
            </HStack>
          </VStack>
        </CardBody>
      </Card>

      {/* Consultation Requests Table */}
      <Card mb={6}>
        <CardBody>
          <HStack mb={3}>
            <Heading size="md">Consultation Requests</Heading>
            <Spacer />
            <Select w="150px" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="all">All Status</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
              <option value="Delayed">Delayed</option>
            </Select>
            <Select w="150px" value={filterSpecialist} onChange={(e) => setFilterSpecialist(e.target.value)}>
              <option value="all">All Specialists</option>
              <option value="Cardiology">Cardiology</option>
              <option value="Pulmonology">Pulmonology</option>
              <option value="Neurology">Neurology</option>
            </Select>
          </HStack>
          <Table variant="simple" size="sm">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Date / Time</Th>
                <Th>Requested By</Th>
                <Th>Specialist</Th>
                <Th>Urgency</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredConsults.map((c) => (
                <Tr key={c.id} _hover={{ bg: "gray.50" }}>
                  <Td>{c.id}</Td>
                  <Td>
                    <Text fontWeight="semibold">{c.date}</Text>
                    <Text fontSize="sm" color="gray.500">{c.time}</Text>
                  </Td>
                  <Td>{c.requestedBy}</Td>
                  <Td>{c.specialist}</Td>
                  <Td>{c.urgency}</Td>
                  <Td>
                    <Badge colorScheme={c.status === "Completed" ? "green" : c.status === "Pending" ? "yellow" : "red"}>{c.status}</Badge>
                  </Td>
                  <Td>
                    <HStack>
                      <Button size="sm" variant="ghost" onClick={() => handleViewConsult(c)}>View</Button>
                      <IconButton size="sm" icon={<SmallCloseIcon />} onClick={() => handleRemoveConsult(c.id)} aria-label="delete" />
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{selectedConsult?.patientName || "Consultation Request"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedConsult ? (
              <VStack align="stretch" spacing={2}>
                <Text><b>ID:</b> {selectedConsult.id}</Text>
                <Text><b>Date:</b> {selectedConsult.date}</Text>
                <Text><b>Time:</b> {selectedConsult.time}</Text>
                <Text><b>Requested By:</b> {selectedConsult.requestedBy}</Text>
                <Text><b>Specialist:</b> {selectedConsult.specialist}</Text>
                <Text><b>Urgency:</b> {selectedConsult.urgency}</Text>
                <Text><b>Status:</b> {selectedConsult.status}</Text>
                <Text><b>Reason:</b> {selectedConsult.reason}</Text>
                <Text><b>Notes:</b> {selectedConsult.notes}</Text>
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
