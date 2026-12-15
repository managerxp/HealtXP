import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Card,
  CardBody,
  CardHeader,
  Heading,
  Text,
  Button,
  Badge,
  Divider,
  VStack,
  HStack,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  ModalFooter,
  Spinner,
  useToast,
  Flex,
  Progress,
  Tag,
  TagLabel,
  Checkbox,
  Textarea,
  FormControl,
  FormLabel,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
} from '@chakra-ui/react';
import {
  CheckCircleIcon,
  TimeIcon,
  WarningIcon,
} from '@chakra-ui/icons';

const MARAdministration = () => {
  const [marTickets, setMarTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stagesUpdate, setStagesUpdate] = useState({});
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  // Fetch MAR data from API
  useEffect(() => {
    fetchMarData();
  }, []);

  const fetchMarData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_ORIGIN}/api/tasks/mar-administration`);
      const data = await response.json();
      if (data.success) {
        setMarTickets(data.data);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch MAR data',
        status: 'error',
        duration: 5,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTicketSelect = (ticket) => {
    setSelectedTicket(ticket);
    setStagesUpdate({});
    onOpen();
  };

  const handleStageCheck = (stageId) => {
    setStagesUpdate((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  };

  const handleStageSubmit = async (stageId) => {
    try {
      // API call to update stage status
      const response = await fetch(`${API_ORIGIN}/api/tasks/${stageId}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emp_id: 2 }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // Update the main tickets list
        setMarTickets((prevTickets) =>
          prevTickets.map((ticket) => ({
            ...ticket,
            stages: ticket.stages.map((stage) =>
              stage.stage_id === stageId
                ? { ...stage, status: 'COMPLETED', changed_at: new Date().toISOString() }
                : stage
            ),
          }))
        );

        // Update the selected ticket in the modal
        setSelectedTicket((prevTicket) => ({
          ...prevTicket,
          stages: prevTicket.stages.map((stage) =>
            stage.stage_id === stageId
              ? { ...stage, status: 'COMPLETED', changed_at: new Date().toISOString() }
              : stage
          ),
        }));

        // Clear the checkbox after successful submission
        setStagesUpdate((prev) => ({
          ...prev,
          [stageId]: false,
        }));

        toast({
          title: 'Success',
          description: 'Stage marked as completed',
          status: 'success',
          duration: 3,
          isClosable: true,
        });
      } else {
        throw new Error('Failed to update stage');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update stage',
        status: 'error',
        duration: 5,
        isClosable: true,
      });
    }
  };

  const handleStageDecline = async (stageId, stageName) => {
    try {
      // API call to update stage status to declined
      const response = await fetch(`${API_ORIGIN}/api/stages/${stageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'DECLINED' }),
      });

      if (response.ok) {
        toast({
          title: 'Stage Declined',
          description: `${stageName} has been declined`,
          status: 'warning',
          duration: 3,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to decline stage',
        status: 'error',
        duration: 5,
        isClosable: true,
      });
    }
  };

  const handleCloseTicket = async () => {
    if (!selectedTicket) return;

    try {
      const response = await fetch(`${API_ORIGIN}/api/tasks/${selectedTicket.ticket_id}/close`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emp_id: 2 }),
      });

      const result = await response.json();

      if (result.success) {
        // Update the main tickets list
        setMarTickets((prevTickets) =>
          prevTickets.map((ticket) =>
            ticket.ticket_id === selectedTicket.ticket_id
              ? { ...ticket, status: 'CLOSED', updated_at: new Date().toISOString() }
              : ticket
          )
        );

        // Update the selected ticket
        setSelectedTicket((prevTicket) => ({
          ...prevTicket,
          status: 'CLOSED',
          updated_at: new Date().toISOString()
        }));

        toast({
          title: 'Success',
          description: 'Ticket closed successfully',
          status: 'success',
          duration: 3,
          isClosable: true,
        });

        // Close modal after 1 second
        setTimeout(() => {
          onClose();
        }, 1000);
      } else {
        throw new Error(result.message || 'Failed to close ticket');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message,
        status: 'error',
        duration: 5,
        isClosable: true,
      });
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      PENDING: 'yellow',
      COMPLETED: 'green',
      OPEN: 'blue',
      IN_PROGRESS: 'orange',
    };
    return colors[status] || 'gray';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircleIcon color="green.500" />;
      case 'PENDING':
        return <TimeIcon color="yellow.500" />;
      case 'IN_PROGRESS':
        return <TimeIcon color="orange.500" />;
      default:
        return <WarningIcon color="gray.500" />;
    }
  };

  const getPriorityColor = (priority) => {
    const priorityMap = {
      S1: 'red',
      S2: 'orange',
      S3: 'yellow',
      S4: 'blue',
    };
    return priorityMap[priority] || 'gray';
  };

  const calculateProgress = (stages) => {
    const completed = stages.filter((s) => s.status === 'COMPLETED').length;
    return Math.round((completed / stages.length) * 100);
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" h="100vh">
        <Spinner size="xl" color="blue.500" />
      </Flex>
    );
  }

  return (
    <Container maxW="7xl" py={8}>
      <VStack spacing={8} align="stretch">
        {/* Header */}
        <Box>
          <Heading size="2xl" color="blue.700" mb={2}>
            Medication Administration Records (MAR)
          </Heading>
          <Text color="gray.600" fontSize="md">
            Manage and record patient medication administration
          </Text>
        </Box>

        {/* Summary Cards */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
          <Card bg="blue.50" border="2px" borderColor="blue.200">
            <CardBody>
              <VStack spacing={2}>
                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                  Total Records
                </Text>
                <Heading size="lg" color="blue.700">
                  {marTickets.length}
                </Heading>
              </VStack>
            </CardBody>
          </Card>

          <Card bg="yellow.50" border="2px" borderColor="yellow.200">
            <CardBody>
              <VStack spacing={2}>
                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                  Pending
                </Text>
                <Heading size="lg" color="yellow.700">
                  {marTickets.filter((t) => t.status === 'OPEN').length}
                </Heading>
              </VStack>
            </CardBody>
          </Card>

          <Card bg="purple.50" border="2px" borderColor="purple.200">
            <CardBody>
              <VStack spacing={2}>
                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                  Total Medications
                </Text>
                <Heading size="lg" color="purple.700">
                  {marTickets.reduce(
                    (sum, t) => sum + (t.logs?.medications?.length || 0),
                    0
                  )}
                </Heading>
              </VStack>
            </CardBody>
          </Card>

          <Card bg="green.50" border="2px" borderColor="green.200">
            <CardBody>
              <VStack spacing={2}>
                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                  Assigned Role
                </Text>
                <Heading size="lg" color="green.700">
                  Nurse
                </Heading>
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Upcoming Assignments Section */}
        <Box>
          <Heading size="lg" mb={6} color="blue.700">
            Upcoming Assignments
          </Heading>
          <Accordion allowToggle>
            <AccordionItem
              border="1px"
              borderColor="gray.200"
              borderRadius="lg"
              bg="white"
              _hover={{ borderColor: 'blue.400', shadow: 'md' }}
              transition="all 0.3s"
            >
              {({ isExpanded }) => (
                <>
                  <AccordionButton
                    py={4}
                    px={6}
                    bg={isExpanded ? 'blue.50' : 'white'}
                    _hover={{ bg: 'blue.50' }}
                  >
                    <HStack flex="1" spacing={3} align="center">
                      <Box
                        bg="blue.600"
                        color="white"
                        borderRadius="full"
                        w="8"
                        h="8"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        fontWeight="bold"
                        fontSize="sm"
                      >
                        {marTickets.flatMap((ticket) =>
                          ticket.stages?.filter((stage) => stage.status === 'PENDING' && stage.stage_time) || []
                        ).length}
                      </Box>
                      <VStack align="start" spacing={0}>
                        <Heading size="sm" color="blue.700">
                          Scheduled for Next 24 Hours
                        </Heading>
                        <Text fontSize="sm" color="gray.600">
                          Pending medication administrations
                        </Text>
                      </VStack>
                    </HStack>
                    <AccordionIcon ml={4} />
                  </AccordionButton>

                  <AccordionPanel pb={6} px={6}>
                    <VStack spacing={3} align="stretch">
                      {marTickets.flatMap((ticket) =>
                        ticket.stages
                          ?.filter((stage) => stage.status === 'PENDING' && stage.stage_time)
                          ?.sort((a, b) => new Date(a.stage_time) - new Date(b.stage_time))
                          ?.map((stage) => (
                            <Box
                              key={stage.stage_id}
                              p={4}
                              bg="white"
                              borderRadius="md"
                              border="1px"
                              borderColor="gray.200"
                              _hover={{ shadow: 'md', borderColor: 'blue.300' }}
                              transition="all 0.2s"
                            >
                              <VStack align="start" spacing={2}>
                                <HStack justify="space-between" w="100%">
                                  <VStack align="start" spacing={1} flex={1}>
                                    <Heading size="sm" color="blue.700">
                                      {stage.stage_name}
                                    </Heading>
                                    <Text fontSize="sm" color="gray.600">
                                      Patient: {ticket.logs?.patient_name}
                                    </Text>
                                  </VStack>
                                  <Badge colorScheme="yellow" fontSize="sm">
                                    Pending
                                  </Badge>
                                </HStack>
                                <HStack spacing={8} fontSize="sm" w="100%">
                                  <Box>
                                    <Text color="gray.600" fontWeight="bold" fontSize="sm">
                                      Scheduled:
                                    </Text>
                                    <Text fontWeight="bold" color="red.600">
                                      {new Date(stage.stage_time).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </Text>
                                  </Box>
                                  <Box>
                                    <Text color="gray.600" fontWeight="bold" fontSize="sm">
                                      Duration:
                                    </Text>
                                    <Text fontWeight="bold">{stage.logs?.estimated_duration} min</Text>
                                  </Box>
                                </HStack>
                              </VStack>
                            </Box>
                          )) || null
                      )}
                      {marTickets.flatMap((ticket) =>
                        ticket.stages?.filter((stage) => stage.status === 'PENDING' && stage.stage_time) || []
                      ).length === 0 && (
                        <Text color="gray.500" textAlign="center" py={8}>
                          No upcoming assignments
                        </Text>
                      )}
                    </VStack>
                  </AccordionPanel>
                </>
              )}
            </AccordionItem>
          </Accordion>
        </Box>

        {/* MAR List - Accordion Style */}
        <Box>
          <Heading size="lg" mb={6} color="blue.700">
            MAR Administration Tasks
          </Heading>
          <Accordion allowToggle>
            {marTickets.map((ticket, idx) => (
              <AccordionItem
                key={ticket.ticket_id}
                border="1px"
                borderColor="gray.200"
                borderRadius="lg"
                mb={3}
                bg="white"
                _hover={{ borderColor: 'blue.400', shadow: 'md' }}
                transition="all 0.3s"
              >
                {({ isExpanded }) => (
                  <>
                    <AccordionButton
                      py={5}
                      px={6}
                      bg={isExpanded ? 'blue.50' : 'white'}
                      _hover={{ bg: 'blue.50' }}
                    >
                      <HStack flex="1" spacing={4} align="center">
                        {/* Serial Number */}
                        <Box
                          bg="blue.600"
                          color="white"
                          borderRadius="full"
                          w="8"
                          h="8"
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          fontWeight="bold"
                          fontSize="sm"
                          flexShrink={0}
                        >
                          {idx + 1}
                        </Box>

                        {/* Patient and Task Info */}
                        <VStack align="start" spacing={1} flex={1}>
                          <HStack spacing={3} align="center">
                            <Heading size="sm" color="blue.700">
                              {ticket.logs?.patient_name}
                            </Heading>
                            <Badge colorScheme={getPriorityColor(ticket.priority)}>
                              {ticket.priority}
                            </Badge>
                            <Badge colorScheme={getStatusColor(ticket.status)}>
                              {ticket.status}
                            </Badge>
                          </HStack>
                          <HStack spacing={4} fontSize="sm" color="gray.600">
                            <Text>
                              <span style={{ fontWeight: 'bold' }}>Patient ID:</span> {ticket.logs?.patient_id}
                            </Text>
                            <Text>
                              <span style={{ fontWeight: 'bold' }}>Ticket ID:</span> {ticket.ticket_id}
                            </Text>
                            <Text>
                              <span style={{ fontWeight: 'bold' }}>Medications:</span> {ticket.logs?.medications?.length || 0}
                            </Text>
                          </HStack>
                        </VStack>

                        {/* Progress Indicator */}
                        <Box minW="120px" textAlign="right">
                          <Text fontSize="sm" color="gray.600" mb={1}>
                            Progress
                          </Text>
                          <Progress
                            value={calculateProgress(ticket.stages)}
                            size="sm"
                            colorScheme="blue"
                            borderRadius="full"
                          />
                          <Text fontSize="sm" fontWeight="bold" color="blue.700" mt={1}>
                            {calculateProgress(ticket.stages)}%
                          </Text>
                        </Box>
                      </HStack>

                      <AccordionIcon ml={4} />
                    </AccordionButton>

                    <AccordionPanel pb={6} px={6}>
                      <VStack spacing={6} align="stretch">
                        {/* Patient Information */}
                        <Card bg="blue.50" border="1px" borderColor="blue.200">
                          <CardHeader pb={3}>
                            <Heading size="sm" color="blue.700">
                              Patient Information
                            </Heading>
                          </CardHeader>
                          <Divider />
                          <CardBody>
                            <SimpleGrid columns={2} spacing={6}>
                              <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                                  Patient Name
                                </Text>
                                <Text fontSize="md" fontWeight="bold">
                                  {ticket.logs?.patient_name}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                                  Patient ID
                                </Text>
                                <Text fontSize="md" fontWeight="bold" color="blue.700">
                                  {ticket.logs?.patient_id}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                                  Ticket ID
                                </Text>
                                <Text fontSize="md" fontWeight="bold" color="blue.700">
                                  {ticket.ticket_id}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                                  Assigned Role
                                </Text>
                                <Text fontSize="md" fontWeight="bold">
                                  {ticket.logs?.assigned_role}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                                  Start Date
                                </Text>
                                <Text fontSize="sm" fontWeight="bold">
                                  {new Date(ticket.logs?.start_date).toLocaleString()}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="bold">
                                  End Date
                                </Text>
                                <Text fontSize="sm" fontWeight="bold">
                                  {ticket.logs?.end_date
                                    ? new Date(ticket.logs.end_date).toLocaleString()
                                    : 'N/A'}
                                </Text>
                              </Box>
                            </SimpleGrid>
                          </CardBody>
                        </Card>

                        {/* Medications Section */}
                        <Box>
                          <Heading size="sm" mb={4} color="blue.700">
                            Medications ({ticket.logs?.medications?.length || 0})
                          </Heading>
                          <TableContainer>
                            <Table size="sm">
                              <Thead>
                                <Tr bg="gray.100">
                                  <Th>Medicine Name</Th>
                                  <Th>Type</Th>
                                  <Th>Dosage</Th>
                                  <Th>Interval</Th>
                                  <Th isNumeric>Doses</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {ticket.logs?.medications?.map((med, idx) => (
                                  <Tr key={idx} _hover={{ bg: 'gray.50' }}>
                                    <Td fontWeight="bold">{med.name}</Td>
                                    <Td>
                                      <Badge colorScheme="purple">{med.type}</Badge>
                                    </Td>
                                    <Td>{med.dosage}</Td>
                                    <Td fontSize="sm">{med.interval}</Td>
                                    <Td isNumeric fontWeight="bold">
                                      {med.number_of_doses}
                                    </Td>
                                  </Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </TableContainer>
                        </Box>

                        {/* Stages Button */}
                        <Button
                          colorScheme="blue"
                          size="lg"
                          w="100%"
                          onClick={() => handleTicketSelect(ticket)}
                        >
                          View Administration Stages
                        </Button>
                      </VStack>
                    </AccordionPanel>
                  </>
                )}
              </AccordionItem>
            ))}
          </Accordion>
        </Box>
      </VStack>

      {/* Detail Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="4xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader bg="blue.700" color="white">
            <VStack align="start" spacing={2}>
              <Text>{selectedTicket?.title}</Text>
              <HStack spacing={2}>
                <Badge colorScheme={getStatusColor(selectedTicket?.status)}>
                  {selectedTicket?.status}
                </Badge>
                <Badge colorScheme={getPriorityColor(selectedTicket?.priority)}>
                  {selectedTicket?.priority}
                </Badge>
              </HStack>
            </VStack>
          </ModalHeader>
          <ModalCloseButton color="white" />

          <ModalBody py={6}>
            {selectedTicket && (
              <VStack spacing={6} align="stretch">
                {/* Medication Summary */}
                <Box>
                  <Heading size="md" mb={4} color="blue.700">
                    Medications to Administer
                  </Heading>
                  <TableContainer>
                    <Table size="sm">
                      <Thead>
                        <Tr bg="gray.100">
                          <Th>Medicine Name</Th>
                          <Th>Type</Th>
                          <Th>Dosage</Th>
                          <Th>Interval</Th>
                          <Th isNumeric>Doses</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {selectedTicket.logs?.medications?.map((med, idx) => (
                          <Tr key={idx}>
                            <Td fontWeight="bold">{med.name}</Td>
                            <Td>
                              <Badge colorScheme="purple">{med.type}</Badge>
                            </Td>
                            <Td>{med.dosage}</Td>
                            <Td fontSize="sm">{med.interval}</Td>
                            <Td isNumeric fontWeight="bold">
                              {med.number_of_doses}
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </Box>

                <Divider />

                {/* Stages Timeline */}
                <Box>
                  <Heading size="md" mb={4} color="blue.700">
                    Administration Stages
                  </Heading>

                  <VStack spacing={4} align="stretch">
                    {selectedTicket.stages?.map((stage, idx) => (
                      <Box
                        key={stage.stage_id}
                        border="1px"
                        borderColor="gray.200"
                        borderRadius="lg"
                        p={4}
                        bg={
                          stage.status === 'COMPLETED'
                            ? 'green.50'
                            : stage.status === 'IN_PROGRESS'
                            ? 'blue.50'
                            : 'gray.50'
                        }
                        _hover={{ shadow: 'sm', borderColor: 'blue.300' }}
                      >
                        <VStack spacing={3} align="stretch">
                          {/* Stage Header */}
                          <HStack justify="space-between" align="start">
                            <HStack spacing={3} flex={1}>
                              <Box
                                bg={
                                  stage.status === 'COMPLETED'
                                    ? 'green.500'
                                    : 'yellow.400'
                                }
                                color="white"
                                w="8"
                                h="8"
                                borderRadius="full"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                fontWeight="bold"
                                fontSize="sm"
                              >
                                {idx + 1}
                              </Box>

                              <VStack spacing={1} align="start" flex={1}>
                                <HStack>
                                  <Heading size="sm" color="blue.700">
                                    {stage.stage_name}
                                  </Heading>
                                  {getStatusIcon(stage.status)}
                                </HStack>
                                <Badge
                                  colorScheme={getStatusColor(stage.status)}
                                  fontSize="sm"
                                >
                                  {stage.status}
                                </Badge>
                              </VStack>
                            </HStack>
                          </HStack>

                          {/* Stage Details */}
                          <Box pl={11}>
                            <SimpleGrid columns={2} spacing={4} fontSize="sm">
                              {stage.stage_time && (
                                <Box bg="orange.50" p={3} borderRadius="md" borderLeft="1px" borderColor="orange.400">
                                  <Text color="gray.600" fontWeight="bold" mb={1}>
                                    Decline Deadline
                                  </Text>
                                  <Text fontWeight="bold" color="orange.700">
                                    {new Date(stage.stage_time).toLocaleString()}
                                  </Text>
                                </Box>
                              )}
                              {stage.logs?.estimated_duration && (
                                <Box>
                                  <Text color="gray.600" fontWeight="bold">
                                    Est. Duration
                                  </Text>
                                  <Text>{stage.logs.estimated_duration} min</Text>
                                </Box>
                              )}
                              <Box gridColumn="1 / -1">
                                <Text color="gray.600" fontWeight="bold">
                                  Remarks
                                </Text>
                                <Text color="gray.700">{stage.remarks}</Text>
                              </Box>
                            </SimpleGrid>
                          </Box>

                          {/* Stage Action */}
                          {stage.status !== 'COMPLETED' && (
                            <Box pl={11}>
                              <VStack spacing={2} align="stretch">
                                <HStack>
                                  <Checkbox
                                    isChecked={stagesUpdate[stage.stage_id] || false}
                                    onChange={() =>
                                      handleStageCheck(stage.stage_id)
                                    }
                                  >
                                    <Text fontSize="sm">
                                      Mark as completed
                                    </Text>
                                  </Checkbox>
                                </HStack>

                                {stagesUpdate[stage.stage_id] && (
                                  <FormControl>
                                    <FormLabel fontSize="sm">
                                      Additional Notes (Optional)
                                    </FormLabel>
                                    <Textarea
                                      placeholder="Enter any additional notes..."
                                      size="sm"
                                      rows={2}
                                    />
                                  </FormControl>
                                )}

                                <HStack spacing={2} pt={2}>
                                  <Button
                                    size="sm"
                                    flex={1}
                                    colorScheme={
                                      stagesUpdate[stage.stage_id]
                                        ? 'green'
                                        : 'gray'
                                    }
                                    isDisabled={!stagesUpdate[stage.stage_id]}
                                    onClick={() =>
                                      handleStageSubmit(stage.stage_id)
                                    }
                                  >
                                    {stagesUpdate[stage.stage_id]
                                      ? 'Confirm Completion'
                                      : 'Mark Complete'}
                                  </Button>
                                  <Button
                                    size="sm"
                                    flex={1}
                                    colorScheme="red"
                                    variant="outline"
                                    onClick={() =>
                                      handleStageDecline(stage.stage_id, stage.stage_name)
                                    }
                                  >
                                    Decline
                                  </Button>
                                </HStack>
                              </VStack>
                            </Box>
                          )}

                          {/* Completed Status */}
                          {stage.status === 'COMPLETED' && (
                            <Box pl={11}>
                              <HStack color="green.600" spacing={2}>
                                <CheckCircleIcon />
                                <Text fontSize="sm" fontWeight="bold">
                                  Completed at{' '}
                                  {new Date(stage.changed_at).toLocaleString()}
                                </Text>
                              </HStack>
                            </Box>
                          )}
                        </VStack>
                      </Box>
                    ))}
                  </VStack>
                </Box>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter>
            <HStack spacing={2} width="full" justify="space-between">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <HStack spacing={2}>
                {selectedTicket?.status !== 'CLOSED' && (
                  <Button
                    colorScheme="red"
                    variant="outline"
                    onClick={handleCloseTicket}
                  >
                    Close Ticket
                  </Button>
                )}
                <Button colorScheme="blue" onClick={onClose}>
                  Done
                </Button>
              </HStack>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default MARAdministration;
