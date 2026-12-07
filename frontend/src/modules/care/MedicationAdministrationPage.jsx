// src/modules/care/MedicationAdministrationPage.jsx
import React, { useState, useMemo } from "react";
import {
  Box,
  Heading,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Button,
  IconButton,
  Spacer,
  useToast,
  FormControl,
  FormLabel,
  Input,
  Select,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  ModalFooter,
  Textarea,
  Stack,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { SmallCloseIcon } from "@chakra-ui/icons";
import { useParams } from "react-router-dom";

export default function MedicationAdministrationPage() {
  const { patientId } = useParams();
  const toast = useToast();

  // Mock patient with allergy
  const patient = {
    id: patientId || "P001",
    name: "Ravi Kumar",
    age: 45,
    gender: "Male",
    admissionId: "ADM1001",
    ward: "Med-Surg",
    bed: "12B",
    allergies: ["Penicillin"],
  };

  // Prescriptions with PRN + high risk meds
  const [prescriptions, setPrescriptions] = useState([
    {
      id: "RX-101",
      medication: "Amoxicillin 500mg",
      dose: "500 mg",
      frequency: "BID",
      route: "Oral",
      highRisk: false,
      requiresVitals: false,
      schedule: [
        { id: "D1", time: "2025-09-16T08:00", status: "Scheduled" },
        { id: "D2", time: "2025-09-16T20:00", status: "Scheduled" },
      ],
      notes: "Give after food",
    },
    {
      id: "RX-102",
      medication: "Morphine 2mg IV",
      dose: "2 mg",
      frequency: "Q6H PRN",
      route: "IV",
      highRisk: true,
      requiresVitals: true,
      schedule: [{ id: "D1", time: "2025-09-16T10:00", status: "Scheduled" }],
      notes: "Pain score > 7 only",
    },
  ]);

  const [records, setRecords] = useState([]);
  const [selectedDose, setSelectedDose] = useState(null);
  const [adminForm, setAdminForm] = useState({
    nurse: "",
    nurse2: "",
    time: new Date().toISOString().slice(0, 16),
    notes: "",
    vitals: "",
  });

  // Alerts
  const allergyAlert = prescriptions.some((p) =>
    patient.allergies.some((a) => p.medication.toLowerCase().includes(a.toLowerCase()))
  );

  function openAdmin(p, d) {
    setSelectedDose({ prescription: p, dose: d });
    setAdminForm({
      nurse: "",
      nurse2: "",
      time: new Date().toISOString().slice(0, 16),
      notes: "",
      vitals: "",
    });
  }

  function giveDose() {
    if (!adminForm.nurse) {
      toast({ title: "Nurse name required", status: "warning" });
      return;
    }
    if (selectedDose.prescription.highRisk && !adminForm.nurse2) {
      toast({ title: "Double sign-off required", status: "warning" });
      return;
    }
    if (selectedDose.prescription.requiresVitals && !adminForm.vitals) {
      toast({ title: "Vitals required before administration", status: "warning" });
      return;
    }

    const rec = {
      id: `REC-${Date.now()}`,
      rxId: selectedDose.prescription.id,
      medication: selectedDose.prescription.medication,
      dose: selectedDose.prescription.dose,
      nurse: adminForm.nurse,
      nurse2: adminForm.nurse2,
      time: adminForm.time,
      notes: adminForm.notes,
      vitals: adminForm.vitals,
      status: "Given",
    };
    setRecords([rec, ...records]);
    setPrescriptions((list) =>
      list.map((rx) =>
        rx.id === selectedDose.prescription.id
          ? {
              ...rx,
              schedule: rx.schedule.map((s) =>
                s.id === selectedDose.dose.id ? { ...s, status: "Given" } : s
              ),
            }
          : rx
      )
    );
    setSelectedDose(null);
    toast({ title: "Dose administered", status: "success" });
  }

  function markMissed(p, d) {
    const rec = {
      id: `REC-${Date.now()}`,
      rxId: p.id,
      medication: p.medication,
      dose: p.dose,
      nurse: "System",
      time: new Date().toISOString(),
      notes: "Missed dose",
      status: "Missed",
    };
    setRecords([rec, ...records]);
    setPrescriptions((list) =>
      list.map((rx) =>
        rx.id === p.id
          ? { ...rx, schedule: rx.schedule.map((s) => (s.id === d.id ? { ...s, status: "Missed" } : s)) }
          : rx
      )
    );
    toast({ title: "Marked missed", status: "warning" });
  }

  return (
    <Box p={6}>
      <Heading size="lg" color="medical.700">
        Medication Administration (MAR)
      </Heading>
      <Text color="gray.600" mb={4}>
        Track prescribed vs administered medicines with safety checks
      </Text>

      {/* Patient Info */}
      <Card mb={4}>
        <CardBody>
          <HStack justify="space-between">
            <VStack align="start" spacing={0}>
              <Heading size="md" color="brand.600">
                {patient.name}
              </Heading>
              <Text>
                ID: {patient.id} | Age: {patient.age} | Gender: {patient.gender}
              </Text>
              <Text>Ward: {patient.ward} • Bed: {patient.bed}</Text>
            </VStack>
            <VStack align="end">
              <Badge colorScheme="green">Active</Badge>
              {patient.allergies.length > 0 && (
                <Badge colorScheme="red">Allergies: {patient.allergies.join(", ")}</Badge>
              )}
            </VStack>
          </HStack>
        </CardBody>
      </Card>

      {/* Allergy Alert */}
      {allergyAlert && (
        <Alert status="error" mb={4}>
          <AlertIcon />
          Allergy conflict detected! Check prescriptions.
        </Alert>
      )}

      {/* Prescriptions */}
      <Card mb={6}>
        <CardBody>
          <Heading size="md" mb={3}>Prescriptions</Heading>
          <Table size="sm">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Medication</Th>
                <Th>Dose</Th>
                <Th>Route</Th>
                <Th>Schedule</Th>
                <Th>Status</Th>
                <Th>Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {prescriptions.map((p) =>
                p.schedule.map((d) => (
                  <Tr key={d.id}>
                    <Td>{p.id}</Td>
                    <Td>{p.medication}</Td>
                    <Td>{p.dose}</Td>
                    <Td>{p.route}</Td>
                    <Td>{new Date(d.time).toLocaleString()}</Td>
                    <Td>
                      <Badge
                        colorScheme={
                          d.status === "Given"
                            ? "green"
                            : d.status === "Missed"
                            ? "red"
                            : "yellow"
                        }
                      >
                        {d.status}
                      </Badge>
                    </Td>
                    <Td>
                      <HStack>
                        <Button
                          size="sm"
                          colorScheme="brand"
                          onClick={() => openAdmin(p, d)}
                          isDisabled={d.status === "Given"}
                        >
                          Give
                        </Button>
                        <Button
                          size="sm"
                          colorScheme="red"
                          variant="outline"
                          onClick={() => markMissed(p, d)}
                          isDisabled={d.status !== "Scheduled"}
                        >
                          Missed
                        </Button>
                      </HStack>
                    </Td>
                  </Tr>
                ))
              )}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* Records */}
      <Card>
        <CardBody>
          <Heading size="md" mb={3}>Administration Records</Heading>
          <Table size="sm">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Medication</Th>
                <Th>Nurse</Th>
                <Th>Time</Th>
                <Th>Status</Th>
                <Th>Notes</Th>
              </Tr>
            </Thead>
            <Tbody>
              {records.map((r) => (
                <Tr key={r.id}>
                  <Td>{r.id}</Td>
                  <Td>{r.medication}</Td>
                  <Td>{r.nurse}</Td>
                  <Td>{new Date(r.time).toLocaleString()}</Td>
                  <Td>
                    <Badge colorScheme={r.status === "Given" ? "green" : "red"}>{r.status}</Badge>
                  </Td>
                  <Td>{r.notes}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* Admin Modal */}
      {selectedDose && (
        <Modal isOpen={!!selectedDose} onClose={() => setSelectedDose(null)}>
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Administer Dose</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <Text mb={2}><b>{selectedDose.prescription.medication}</b></Text>
              <FormControl>
                <FormLabel>Nurse</FormLabel>
                <Input
                  value={adminForm.nurse}
                  onChange={(e) => setAdminForm({ ...adminForm, nurse: e.target.value })}
                />
              </FormControl>
              {selectedDose.prescription.highRisk && (
                <FormControl mt={3}>
                  <FormLabel>Second Nurse (Double Check)</FormLabel>
                  <Input
                    value={adminForm.nurse2}
                    onChange={(e) => setAdminForm({ ...adminForm, nurse2: e.target.value })}
                  />
                </FormControl>
              )}
              {selectedDose.prescription.requiresVitals && (
                <FormControl mt={3}>
                  <FormLabel>Enter Vitals (e.g., BP)</FormLabel>
                  <Input
                    value={adminForm.vitals}
                    onChange={(e) => setAdminForm({ ...adminForm, vitals: e.target.value })}
                  />
                </FormControl>
              )}
              <FormControl mt={3}>
                <FormLabel>Administered At</FormLabel>
                <Input
                  type="datetime-local"
                  value={adminForm.time}
                  onChange={(e) => setAdminForm({ ...adminForm, time: e.target.value })}
                />
              </FormControl>
              <FormControl mt={3}>
                <FormLabel>Notes</FormLabel>
                <Textarea
                  value={adminForm.notes}
                  onChange={(e) => setAdminForm({ ...adminForm, notes: e.target.value })}
                />
              </FormControl>
            </ModalBody>
            <ModalFooter>
              <Button onClick={() => setSelectedDose(null)} mr={3}>Cancel</Button>
              <Button colorScheme="brand" onClick={giveDose}>Confirm</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </Box>
  );
}
