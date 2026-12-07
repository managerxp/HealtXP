import React from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Grid,
  Heading,
  Text,
  Button,
  Card,
  CardBody,
  Badge,
  Flex,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon
} from '@chakra-ui/react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowBackIcon } from '@chakra-ui/icons';

const EmergencyAdmissionView = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const decision = location.state?.decision;

  if (!decision) {
    return (
      <Box bg="white" minH="100vh" py={6}>
        <Container maxW="container.xl">
          <Text>No admission decision data found.</Text>
        </Container>
      </Box>
    );
  }

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  const getConditionColor = (condition) => {
    const colors = {
      critical: 'red',
      unstable: 'orange',
      stable: 'green',
      serious: 'yellow'
    };
    return colors[condition?.toLowerCase()] || 'gray';
  };

  return (
    <Box bg="white" minH="100vh" py={6}>
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch" mb={8}>
          <Flex justify="space-between" align="center">
            <HStack spacing={4}>
              <Button
                leftIcon={<ArrowBackIcon />}
                variant="outline"
                onClick={() => navigate('/emergency-triage')}
              >
                Back to List
              </Button>
              <VStack align="start" spacing={2}>
                <Heading size="xl" color="gray.800" fontWeight="bold">
                  Admission Decision Details
                </Heading>
                <Text color="gray.600" fontSize="lg">
                  View admission decision for {decision.temp_patent_name}
                </Text>
              </VStack>
            </HStack>
            <Button
              colorScheme="green"
              onClick={() => navigate('/emergency-triage/new', { state: { decision } })}
            >
              Register Patient
            </Button>
          </Flex>
        </VStack>

        <Accordion defaultIndex={[0]} allowMultiple>
          <AccordionItem border="1px" borderColor="gray.200" borderRadius="md" mb={4}>
            <AccordionButton bg="gray.50" py={4}>
              <Box flex="1" textAlign="left">
                <Heading size="md" color="gray.800">
                  Patient Information
                </Heading>
              </Box>
              <AccordionIcon />
            </AccordionButton>
            <AccordionPanel pb={4}>
              <Grid templateColumns="repeat(2, 1fr)" gap={6}>
                <Box>
                  <Text fontWeight="bold" color="gray.700">Patient Name</Text>
                  <Text color="gray.800">{decision.temp_patent_name}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.700">Age</Text>
                  <Text color="gray.800">{decision.age}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.700">Gender</Text>
                  <Text color="gray.800">{decision.gender}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.700">Arrival Mode</Text>
                  <Text color="gray.800">{decision.arrival_mode}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.700">Arrival Date & Time</Text>
                  <Text color="gray.800">{formatDateTime(decision.arrival_datetime)}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.700">Decision Date</Text>
                  <Text color="gray.800">{formatDateTime(decision.decision_date)}</Text>
                </Box>
              </Grid>
            </AccordionPanel>
          </AccordionItem>

          {/* Add other accordion sections as needed */}
        </Accordion>
      </Container>
    </Box>
  );
};

export default EmergencyAdmissionView;