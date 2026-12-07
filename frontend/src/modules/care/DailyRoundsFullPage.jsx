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
  Textarea,
  Select,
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

export default function DailyRoundsFullPage() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  //const { patientID } = useParams();
  const patientID = "P-1001";
  const [selectedNote, setSelectedNote] = useState(null);

  // Static patient info
  const patientInfo = {
    "P-1001": { name: "John Doe", age: 45, gender: "Male" },
    "P-1002": { name: "Jane Smith", age: 38, gender: "Female" },
  };

  // Static rounds notes
  const allNotes = [
    {
      id: "RN-101",
      patientID: "P-1001",
      date: "2025-09-16",
      time: "09:00",
      doctor: "Dr. Smith",
      nurse: "Nurse Amy",
      temperature: 37.2,
      pulse: 78,
      bloodPressure: "120/80",
      respirationRate: 18,
      oxygenSaturation: 96,
      symptoms: "None",
      observations: "Patient stable, no complaints",
      medications: "Antibiotics IV",
      ivFluids: "Normal Saline 500ml",
      nutrition: "Oral diet tolerated",
      procedures: "Chest physiotherapy",
      investigations: "CBC, LFT",
      labResults: "CBC normal, LFT normal",
      notes: "Continue monitoring",
      status: "Stable",
    },
    {
      id: "RN-102",
      patientID: "P-1001",
      date: "2025-09-17",
      time: "09:00",
      doctor: "Dr. Smith",
      nurse: "Nurse Amy",
      temperature: 37.0,
      pulse: 76,
      bloodPressure: "118/78",
      respirationRate: 18,
      oxygenSaturation: 97,
      symptoms: "Mild fatigue",
      observations: "Patient improving",
      medications: "Continue antibiotics",
      ivFluids: "None",
      nutrition: "Oral diet adequate",
      procedures: "Physiotherapy done",
      investigations: "None",
      labResults: "All labs normal",
      notes: "Patient ready for step-down",
      status: "Improving",
    },
    {
      id: "RN-103",
      patientID: "P-1002",
      date: "2025-09-16",
      time: "10:00",
      doctor: "Dr. Lee",
      nurse: "Nurse John",
      temperature: 38.1,
      pulse: 88,
      bloodPressure: "110/70",
      respirationRate: 20,
      oxygenSaturation: 94,
      symptoms: "Fever, mild headache",
      observations: "Patient febrile, mild discomfort",
      medications: "Paracetamol IV",
      ivFluids: "Dextrose 5% 500ml",
      nutrition: "Oral fluids only",
      procedures: "Vitals hourly",
      investigations: "CBC shows leukocytosis",
      labResults: "Mild leukocytosis",
      notes: "Monitor closely",
      status: "Critical",
    },
  ];

  const [notes, setNotes] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");

  const [newNote, setNewNote] = useState({
    patientID: "",
    patientName: "",
    date: "",
    time: "",
    doctor: "",
    nurse: "",
    temperature: "",
    pulse: "",
    bloodPressure: "",
    respirationRate: "",
    oxygenSaturation: "",
    symptoms: "",
    observations: "",
    medications: "",
    ivFluids: "",
    nutrition: "",
    procedures: "",
    investigations: "",
    labResults: "",
    notes: "",
    status: "Stable",
  });

  useEffect(() => {
    if (!patientID) return;
    const filtered = allNotes.filter((n) => n.patientID === patientID);
    setNotes(filtered);
    setNewNote({ ...newNote, patientID, patientName: patientInfo[patientID]?.name || "" });
  }, [patientID]);

  const handleAddNote = () => {
    if (!newNote.date || !newNote.time) {
      toast({ title: "Date & Time required", status: "warning", duration: 2000 });
      return;
    }
    const created = { id: `RN-${Math.floor(Math.random() * 900 + 100)}`, ...newNote };
    setNotes((prev) => [created, ...prev]);
    toast({ title: "Note added (static)", status: "success", duration: 1800 });
  };

  const handleRemoveNote = (id) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    toast({ title: "Removed", status: "info", duration: 1400 });
  };

  const handleViewNote = (note) => {
    setSelectedNote(note);
    onOpen();
  };

  const filteredNotes = filterStatus === "all" ? notes : notes.filter((n) => n.status === filterStatus);

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>Daily Rounds Notes — {patientInfo[patientID]?.name || patientID}</Heading>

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

      {/* Add Note Form */}
      <Card mb={6}>
        <CardBody>
          <VStack align="stretch" spacing={4}>
            <Heading size="md">Add New Round Note</Heading>
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1"><FormLabel>Date</FormLabel><Input type="date" value={newNote.date} onChange={(e)=>setNewNote({...newNote,date:e.target.value})} /></FormControl>
              <FormControl flex="1"><FormLabel>Time</FormLabel><Input type="time" value={newNote.time} onChange={(e)=>setNewNote({...newNote,time:e.target.value})} /></FormControl>
              <FormControl flex="1"><FormLabel>Doctor</FormLabel><Input value={newNote.doctor} onChange={(e)=>setNewNote({...newNote,doctor:e.target.value})} /></FormControl>
              <FormControl flex="1"><FormLabel>Nurse</FormLabel><Input value={newNote.nurse} onChange={(e)=>setNewNote({...newNote,nurse:e.target.value})} /></FormControl>
            </HStack>

            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1"><FormLabel>Temperature (°C)</FormLabel><Input value={newNote.temperature} onChange={(e)=>setNewNote({...newNote,temperature:e.target.value})} /></FormControl>
              <FormControl flex="1"><FormLabel>Pulse (bpm)</FormLabel><Input value={newNote.pulse} onChange={(e)=>setNewNote({...newNote,pulse:e.target.value})} /></FormControl>
              <FormControl flex="1"><FormLabel>Blood Pressure</FormLabel><Input value={newNote.bloodPressure} onChange={(e)=>setNewNote({...newNote,bloodPressure:e.target.value})} /></FormControl>
              <FormControl flex="1"><FormLabel>Respiration Rate</FormLabel><Input value={newNote.respirationRate} onChange={(e)=>setNewNote({...newNote,respirationRate:e.target.value})} /></FormControl>
              <FormControl flex="1"><FormLabel>Oxygen Saturation (%)</FormLabel><Input value={newNote.oxygenSaturation} onChange={(e)=>setNewNote({...newNote,oxygenSaturation:e.target.value})} /></FormControl>
            </HStack>

            <FormControl><FormLabel>Symptoms</FormLabel><Textarea value={newNote.symptoms} onChange={(e)=>setNewNote({...newNote,symptoms:e.target.value})} /></FormControl>
            <FormControl><FormLabel>Observations</FormLabel><Textarea value={newNote.observations} onChange={(e)=>setNewNote({...newNote,observations:e.target.value})} /></FormControl>
            <FormControl><FormLabel>Medications</FormLabel><Textarea value={newNote.medications} onChange={(e)=>setNewNote({...newNote,medications:e.target.value})} /></FormControl>
            <FormControl><FormLabel>IV Fluids</FormLabel><Textarea value={newNote.ivFluids} onChange={(e)=>setNewNote({...newNote,ivFluids:e.target.value})} /></FormControl>
            <FormControl><FormLabel>Nutrition</FormLabel><Textarea value={newNote.nutrition} onChange={(e)=>setNewNote({...newNote,nutrition:e.target.value})} /></FormControl>
            <FormControl><FormLabel>Procedures / Treatments</FormLabel><Textarea value={newNote.procedures} onChange={(e)=>setNewNote({...newNote,procedures:e.target.value})} /></FormControl>
            <FormControl><FormLabel>Investigations Ordered</FormLabel><Textarea value={newNote.investigations} onChange={(e)=>setNewNote({...newNote,investigations:e.target.value})} /></FormControl>
            <FormControl><FormLabel>Lab / Imaging Results</FormLabel><Textarea value={newNote.labResults} onChange={(e)=>setNewNote({...newNote,labResults:e.target.value})} /></FormControl>
            <FormControl><FormLabel>Doctor / Nurse Notes</FormLabel><Textarea value={newNote.notes} onChange={(e)=>setNewNote({...newNote,notes:e.target.value})} /></FormControl>

            <FormControl>
              <FormLabel>Status</FormLabel>
              <Select value={newNote.status} onChange={(e)=>setNewNote({...newNote,status:e.target.value})}>
                <option>Stable</option>
                <option>Improving</option>
                <option>Critical</option>
                <option>Discharged</option>
              </Select>
            </FormControl>

            <HStack justify="flex-end">
              <Button variant="ghost">Reset</Button>
              <Button colorScheme="blue" onClick={handleAddNote}>Add Note</Button>
            </HStack>
          </VStack>
        </CardBody>
      </Card>

      {/* Notes Table */}
      <Card mb={6}>
        <CardBody>
          <HStack mb={3}>
            <Heading size="md">Recent Rounds Notes</Heading>
            <Spacer />
            <Select w="200px" value={filterStatus} onChange={(e)=>setFilterStatus(e.target.value)}>
              <option value="all">All Status</option>
              <option>Stable</option>
              <option>Improving</option>
              <option>Critical</option>
              <option>Discharged</option>
            </Select>
          </HStack>
          <Table variant="simple" size="sm">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Date / Time</Th>
                <Th>Doctor / Nurse</Th>
                <Th>Status</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredNotes.map((n) => (
                <Tr key={n.id} _hover={{ bg: "gray.50" }}>
                  <Td>{n.id}</Td>
                  <Td><Text fontWeight="semibold">{n.date}</Text><Text fontSize="sm" color="gray.500">{n.time}</Text></Td>
                  <Td><Text>{n.doctor}</Text><Text fontSize="sm">{n.nurse}</Text></Td>
                  <Td><Badge colorScheme={
                    n.status === "Stable" ? "green" :
                    n.status === "Improving" ? "yellow" :
                    n.status === "Critical" ? "red" : "gray"
                  }>{n.status}</Badge></Td>
                  <Td>
                    <HStack>
                      <Button size="sm" variant="ghost" onClick={() => handleViewNote(n)}>View</Button>
                      <IconButton size="sm" icon={<SmallCloseIcon />} onClick={() => handleRemoveNote(n.id)} aria-label="delete" />
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* Modal for Note Details */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Daily Rounds Note</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedNote ? (
              <VStack align="stretch" spacing={2}>
                {Object.entries(selectedNote).map(([key,value]) => (
                  <Text key={key}><b>{key.replace(/([A-Z])/g, ' $1')}:</b> {value || '-'}</Text>
                ))}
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
