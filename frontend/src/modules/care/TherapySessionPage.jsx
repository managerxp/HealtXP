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
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "../../components/rechartsCompat";

export default function TherapyDashboard() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  //const { patientID } = useParams();
  const patientID = "P-1001"; // Replace with the actual patient patientID
  const [selectedSession, setSelectedSession] = useState(null);

  // Static patient info
  const patientInfo = {
    "P-1001": { name: "John Doe", age: 45, gender: "Male" },
    "P-1002": { name: "Jane Smith", age: 38, gender: "Female" },
  };

  // Static therapy sessions
  const allSessions = [
    {
      id: "TS-101",
      patientID: "P-1001",
      date: "2025-09-16",
      time: "10:00",
      therapist: "PT John",
      type: "PT",
      duration: 30,
      observations: "Assisted walking 50m, breathing exercises, patient tolerated well.",
      status: "Completed",
    },
    {
      id: "TS-102",
      patientID: "P-1001",
      date: "2025-09-16",
      time: "11:00",
      therapist: "OT Mary",
      type: "OT",
      duration: 20,
      observations: "Self-feeding practice, improved hand coordination.",
      status: "Completed",
    },
    {
      id: "TS-103",
      patientID: "P-1001",
      date: "2025-09-16",
      time: "15:00",
      therapist: "ST Alice",
      type: "ST",
      duration: 25,
      observations: "Speech clarity exercises, patient able to pronounce target words.",
      status: "Planned",
    },
    {
      id: "TS-104",
      patientID: "P-1001",
      date: "2025-09-17",
      time: "09:30",
      therapist: "PT John",
      type: "PT",
      duration: 35,
      observations: "Balance exercises, patient slightly fatigued.",
      status: "Completed",
    },
  ];

  const [sessions, setSessions] = useState([]);
  const [filterType, setFilterType] = useState("all");

  const [newSession, setNewSession] = useState({
    patientID: "",
    patientName: "",
    date: "",
    time: "",
    therapist: "",
    type: "PT",
    duration: "",
    observations: "",
    status: "Planned",
  });

  useEffect(() => {
    if (!patientID) return;

    const filtered = allSessions.filter((s) => s.patientID === patientID);
    setSessions(filtered);

    setNewSession({
      patientID,
      patientName: patientInfo[patientID]?.name || "",
      date: "",
      time: "",
      therapist: "",
      type: "PT",
      duration: "",
      observations: "",
      status: "Planned",
    });
  }, [patientID]);

  const handleAddSession = () => {
    if (!newSession.date || !newSession.time || !newSession.therapist) {
      toast({ title: "Date, Time & Therapist required", status: "warning", duration: 2000 });
      return;
    }
    const created = { id: `TS-${Math.floor(Math.random() * 900 + 100)}`, ...newSession };
    setSessions((prev) => [created, ...prev]);
    setNewSession({ ...newSession, date: "", time: "", therapist: "", duration: "", observations: "", type: "PT", status: "Planned" });
    toast({ title: "Session added (static)", status: "success", duration: 1800 });
  };

  const handleRemoveSession = (id) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    toast({ title: "Removed", status: "info", duration: 1400 });
  };

  const handleViewSession = (session) => {
    setSelectedSession(session);
    onOpen();
  };

  const filteredSessions = filterType === "all" ? sessions : sessions.filter((s) => s.type === filterType);

  // Chart Data
  const durationTrend = filteredSessions
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((s) => ({ date: s.date, duration: s.duration }));

  const typeDistribution = ["PT", "OT", "ST", "Other"].map((t) => ({
    type: t,
    count: filteredSessions.filter((s) => s.type === t).length,
  }));

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>Therapy Dashboard — {patientInfo[patientID]?.name || patientID}</Heading>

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
            <Heading size="md" mb={3}>Session Duration Trend</Heading>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={durationTrend}>
                <CartesianGrid stroke="#f5f5f5" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="duration" name="Duration (min)" stroke="#8884d8" dot={true} />
              </LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card flex="1" minW="300px">
          <CardBody>
            <Heading size="md" mb={3}>Therapy Type Distribution</Heading>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={typeDistribution}>
                <CartesianGrid stroke="#f5f5f5" />
                <XAxis dataKey="type" />
                <YAxis allowDecimals={false}/>
                <Tooltip />
                <Legend />
                <Bar dataKey="count" name="Sessions" fill="#82ca9d" />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </HStack>

      {/* Add Therapy Session Form */}
      <Card mb={6}>
        <CardBody>
          <VStack align="stretch" spacing={4}>
            <Heading size="md">Add Therapy Session</Heading>
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1">
                <FormLabel>Date</FormLabel>
                <Input type="date" value={newSession.date} onChange={(e) => setNewSession({ ...newSession, date: e.target.value })} />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Time</FormLabel>
                <Input type="time" value={newSession.time} onChange={(e) => setNewSession({ ...newSession, time: e.target.value })} />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Therapist</FormLabel>
                <Input value={newSession.therapist} onChange={(e) => setNewSession({ ...newSession, therapist: e.target.value })} placeholder="Enter therapist name" />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Therapy Type</FormLabel>
                <Select value={newSession.type} onChange={(e) => setNewSession({ ...newSession, type: e.target.value })}>
                  <option>PT</option>
                  <option>OT</option>
                  <option>ST</option>
                  <option>Other</option>
                </Select>
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Duration (min)</FormLabel>
                <Input value={newSession.duration} onChange={(e) => setNewSession({ ...newSession, duration: e.target.value })} />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Status</FormLabel>
                <Select value={newSession.status} onChange={(e) => setNewSession({ ...newSession, status: e.target.value })}>
                  <option>Planned</option>
                  <option>Completed</option>
                  <option>Delayed</option>
                </Select>
              </FormControl>
            </HStack>
            <FormControl>
              <FormLabel>Observations / Notes</FormLabel>
              <Textarea value={newSession.observations} onChange={(e) => setNewSession({ ...newSession, observations: e.target.value })} placeholder="Session details and patient response..." />
            </FormControl>
            <HStack justify="flex-end">
              <Button variant="ghost">Reset</Button>
              <Button colorScheme="blue" onClick={handleAddSession}>Add Session</Button>
            </HStack>
          </VStack>
        </CardBody>
      </Card>

      {/* Sessions Table */}
      <Card mb={6}>
        <CardBody>
          <HStack mb={3}>
            <Heading size="md">Therapy Sessions</Heading>
            <Spacer />
            <Select w="200px" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="all">All Types</option>
              <option value="PT">PT</option>
              <option value="OT">OT</option>
              <option value="ST">ST</option>
              <option value="Other">Other</option>
            </Select>
          </HStack>
          <Table variant="simple" size="sm">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Date / Time</Th>
                <Th>Therapist</Th>
                <Th>Type</Th>
                <Th>Duration</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredSessions.map((s) => (
                <Tr key={s.id} _hover={{ bg: "gray.50" }}>
                  <Td>{s.id}</Td>
                  <Td>
                    <Text fontWeight="semibold">{s.date}</Text>
                    <Text fontSize="sm" color="gray.500">{s.time}</Text>
                  </Td>
                  <Td>{s.therapist}</Td>
                  <Td>{s.type}</Td>
                  <Td>{s.duration} min</Td>
                  <Td>
                    <Badge colorScheme={s.status === "Completed" ? "green" : s.status === "Planned" ? "blue" : "yellow"}>
                      {s.status}
                    </Badge>
                  </Td>
                  <Td>
                    <HStack>
                      <Button size="sm" variant="ghost" onClick={() => handleViewSession(s)}>View</Button>
                      <IconButton size="sm" icon={<SmallCloseIcon />} onClick={() => handleRemoveSession(s.id)} aria-label="delete" />
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* Session Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{selectedSession?.patientName || "Therapy Session"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedSession ? (
              <VStack align="stretch" spacing={2}>
                <Text><b>ID:</b> {selectedSession.id}</Text>
                <Text><b>Date:</b> {selectedSession.date}</Text>
                <Text><b>Time:</b> {selectedSession.time}</Text>
                <Text><b>Therapist:</b> {selectedSession.therapist}</Text>
                <Text><b>Type:</b> {selectedSession.type}</Text>
                <Text><b>Duration:</b> {selectedSession.duration} min</Text>
                <Text><b>Status:</b> {selectedSession.status}</Text>
                <Text><b>Observations:</b> {selectedSession.observations}</Text>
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
