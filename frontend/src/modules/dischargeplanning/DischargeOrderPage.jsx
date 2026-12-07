import React, { useState } from "react";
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
  Spacer,
  useToast,
  IconButton,
  Text,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Checkbox,
} from "@chakra-ui/react";
import { SmallCloseIcon } from "@chakra-ui/icons";

export default function DischargeOrderPage() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Static discharge orders
  const mockOrders = [
    {
      id: "DO-101",
      patientName: "John Doe",
      patientID: "P-1001",
      ward: "General Medicine",
      attendingDoctor: "Dr. Smith",
      dischargeType: "Planned",
      dischargeDate: "2025-09-20",
      reason: "Stable recovery from pneumonia",
      instructions: "Continue oral antibiotics, soft diet, bed rest.",
      modeOfDischarge: "Home",
      transport: "Wheelchair",
      followUpDate: "2025-09-27",
      status: "Pending Approval",
    },
    {
      id: "DO-102",
      patientName: "Jane Smith",
      patientID: "P-1002",
      ward: "Cardiology",
      attendingDoctor: "Dr. Lee",
      dischargeType: "Against Medical Advice (AMA)",
      dischargeDate: "2025-09-18",
      reason: "Patient refused further care",
      instructions: "Explained risks, family informed.",
      modeOfDischarge: "Home",
      transport: "Private Vehicle",
      followUpDate: "",
      status: "Approved",
    },
  ];

  const [orders, setOrders] = useState(mockOrders);

  const [newOrder, setNewOrder] = useState({
    patientName: "",
    patientID: "",
    ward: "",
    attendingDoctor: "",
    dischargeType: "Planned",
    dischargeDate: "",
    reason: "",
    instructions: "",
    modeOfDischarge: "",
    transport: "",
    followUpDate: "",
    additionalNotes: "",
    requireCounseling: false,
    status: "Pending Approval",
  });

  const handleAddOrder = () => {
    if (!newOrder.patientName || !newOrder.patientID || !newOrder.dischargeDate) {
      toast({
        title: "Please fill patient name, ID and discharge date",
        status: "warning",
        duration: 2000,
      });
      return;
    }
    const created = { id: `DO-${Math.floor(Math.random() * 900 + 100)}`, ...newOrder };
    setOrders((prev) => [created, ...prev]);
    setNewOrder({
      patientName: "",
      patientID: "",
      ward: "",
      attendingDoctor: "",
      dischargeType: "Planned",
      dischargeDate: "",
      reason: "",
      instructions: "",
      modeOfDischarge: "",
      transport: "",
      followUpDate: "",
      additionalNotes: "",
      requireCounseling: false,
      status: "Pending Approval",
    });
    toast({ title: "Discharge Order created", status: "success", duration: 1800 });
  };

  const handleRemoveOrder = (id) => {
    setOrders((prev) => prev.filter((o) => o.id !== id));
    toast({ title: "Removed", status: "info", duration: 1400 });
  };

  const handleViewOrder = (order) => {
    setSelectedOrder(order);
    onOpen();
  };

  return (
    <Box p={6}>
      <Heading size="lg" mb={6}>Discharge Order</Heading>

      {/* Create Discharge Order */}
      <Card mb={6}>
        <CardBody>
          <VStack align="stretch" spacing={4}>
            <HStack>
              <Heading size="md">Place New Discharge Order</Heading>
              <Spacer />
              <Badge colorScheme="purple">Demo Mode</Badge>
            </HStack>

            {/* Patient details */}
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1">
                <FormLabel>Patient Name</FormLabel>
                <Input
                  value={newOrder.patientName}
                  onChange={(e) => setNewOrder({ ...newOrder, patientName: e.target.value })}
                />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Patient ID</FormLabel>
                <Input
                  value={newOrder.patientID}
                  onChange={(e) => setNewOrder({ ...newOrder, patientID: e.target.value })}
                />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Ward/Unit</FormLabel>
                <Input
                  value={newOrder.ward}
                  onChange={(e) => setNewOrder({ ...newOrder, ward: e.target.value })}
                />
              </FormControl>
            </HStack>

            {/* Doctor & Type */}
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1">
                <FormLabel>Attending Doctor</FormLabel>
                <Input
                  value={newOrder.attendingDoctor}
                  onChange={(e) => setNewOrder({ ...newOrder, attendingDoctor: e.target.value })}
                />
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Discharge Type</FormLabel>
                <Select
                  value={newOrder.dischargeType}
                  onChange={(e) => setNewOrder({ ...newOrder, dischargeType: e.target.value })}
                >
                  <option>Planned</option>
                  <option>Emergency</option>
                  <option>Against Medical Advice (AMA)</option>
                  <option>Transfer to Another Facility</option>
                  <option>LAMA (Left Against Medical Advice)</option>
                  <option>Other</option>
                </Select>
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Discharge Date</FormLabel>
                <Input
                  type="date"
                  value={newOrder.dischargeDate}
                  onChange={(e) => setNewOrder({ ...newOrder, dischargeDate: e.target.value })}
                />
              </FormControl>
            </HStack>

            {/* Reason & Instructions */}
            <FormControl>
              <FormLabel>Reason for Discharge</FormLabel>
              <Textarea
                value={newOrder.reason}
                onChange={(e) => setNewOrder({ ...newOrder, reason: e.target.value })}
              />
            </FormControl>

            <FormControl>
              <FormLabel>Discharge Instructions</FormLabel>
              <Textarea
                value={newOrder.instructions}
                onChange={(e) => setNewOrder({ ...newOrder, instructions: e.target.value })}
              />
            </FormControl>

            {/* Mode of Discharge */}
            <HStack spacing={4} flexWrap="wrap">
              <FormControl flex="1">
                <FormLabel>Mode of Discharge</FormLabel>
                <Select
                  value={newOrder.modeOfDischarge}
                  onChange={(e) => setNewOrder({ ...newOrder, modeOfDischarge: e.target.value })}
                >
                  <option>Home</option>
                  <option>Rehabilitation Center</option>
                  <option>Nursing Facility</option>
                  <option>Transfer to Other Hospital</option>
                </Select>
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Transport Arrangement</FormLabel>
                <Select
                  value={newOrder.transport}
                  onChange={(e) => setNewOrder({ ...newOrder, transport: e.target.value })}
                >
                  <option>Ambulance</option>
                  <option>Wheelchair</option>
                  <option>Private Vehicle</option>
                  <option>Other</option>
                </Select>
              </FormControl>
              <FormControl flex="1">
                <FormLabel>Follow-Up Date</FormLabel>
                <Input
                  type="date"
                  value={newOrder.followUpDate}
                  onChange={(e) => setNewOrder({ ...newOrder, followUpDate: e.target.value })}
                />
              </FormControl>
            </HStack>

            {/* Additional */}
            <FormControl>
              <FormLabel>Additional Notes</FormLabel>
              <Textarea
                value={newOrder.additionalNotes}
                onChange={(e) => setNewOrder({ ...newOrder, additionalNotes: e.target.value })}
              />
            </FormControl>
            <Checkbox
              isChecked={newOrder.requireCounseling}
              onChange={(e) => setNewOrder({ ...newOrder, requireCounseling: e.target.checked })}
            >
              Family Counseling Required
            </Checkbox>

            <HStack justify="flex-end">
              <Button variant="ghost">Reset</Button>
              <Button colorScheme="blue" onClick={handleAddOrder}>Submit Discharge Order</Button>
            </HStack>
          </VStack>
        </CardBody>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardBody>
          <Heading size="md" mb={4}>Discharge Orders</Heading>
          <Table size="sm" variant="simple">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Patient</Th>
                <Th>Ward</Th>
                <Th>Doctor</Th>
                <Th>Date</Th>
                <Th>Status</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {orders.map((o) => (
                <Tr key={o.id}>
                  <Td>{o.id}</Td>
                  <Td>
                    <Text fontWeight="semibold">{o.patientName}</Text>
                    <Text fontSize="sm" color="gray.500">{o.patientID}</Text>
                  </Td>
                  <Td>{o.ward}</Td>
                  <Td>{o.attendingDoctor}</Td>
                  <Td>{o.dischargeDate}</Td>
                  <Td>
                    <Badge colorScheme={
                      o.status === "Approved" ? "green" : "yellow"
                    }>
                      {o.status}
                    </Badge>
                  </Td>
                  <Td>
                    <HStack>
                      <Button size="sm" variant="ghost" onClick={() => handleViewOrder(o)}>View</Button>
                      <IconButton
                        size="sm"
                        icon={<SmallCloseIcon />}
                        onClick={() => handleRemoveOrder(o.id)}
                        aria-label="delete"
                      />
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
          <ModalHeader>Discharge Order Details</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedOrder ? (
              <VStack align="stretch" spacing={2}>
                {Object.entries(selectedOrder).map(([key, value]) => (
                  <Text key={key}><b>{key.replace(/([A-Z])/g, " $1")}:</b> {value?.toString() || "—"}</Text>
                ))}
              </VStack>
            ) : (
              <Text>No details</Text>
            )}
          </ModalBody>
          <ModalFooter>
            <Button onClick={onClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
