import React, { useState } from 'react';
import {
  Box,
  VStack,
  HStack,
  Text,
  Card,
  CardBody,
  Container,
  Heading,
  Flex,
  Button,
  useColorModeValue,
  Icon,
  SimpleGrid,
  useToast
} from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { FaUserInjured, FaHospitalUser, FaArrowRight } from 'react-icons/fa';

const CheckInPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [loadingCard, setLoadingCard] = useState(null); // 'patient' or 'opd' or null

  // Colors for white theme
  const cardBg = useColorModeValue('white', 'white');
  const borderColor = useColorModeValue('gray.200', 'gray.200');
  const hoverBorderColor = useColorModeValue('blue.500', 'blue.500');
  const primaryColor = 'blue.500';
  const secondaryColor = 'green.500';

  const handlePatientCheckIn = () => {
    setLoadingCard('patient');
    // Simulate API call
    setTimeout(() => {
      setLoadingCard(null);
      navigate('/patient-checkin');
      toast({
        title: 'Redirecting to Patient Check-in',
        status: 'info',
        duration: 2000,
        isClosable: true,
      });
    }, 500);
  };

  const handleOPDCheckIn = () => {
    setLoadingCard('opd');
    // Simulate API call
    setTimeout(() => {
      setLoadingCard(null);
      navigate('/opd-checkin');
      toast({
        title: 'Redirecting to OPD Check-in',
        status: 'info',
        duration: 2000,
        isClosable: true,
      });
    }, 500);
  };

  return (
    <Container maxW="6xl" py={10} minH="100vh" bg="white">
      <VStack spacing={8} align="center">
        {/* Header Section */}
        <Box textAlign="center" maxW="3xl">
          <Heading 
            size="2xl" 
            color="gray.800" 
            mb={4}
            fontWeight="bold"
          >
            Patient Check-in Portal
          </Heading>
          <Text 
            fontSize="xl" 
            color="gray.600"
            lineHeight="1.6"
          >
            Welcome to our healthcare facility. Please select the appropriate check-in method below to begin your visit.
          </Text>
        </Box>

        {/* Check-in Cards */}
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={8} w="full" maxW="4xl">
          {/* Patient Check-in Card */}
          <Card
            bg={cardBg}
            border="2px solid"
            borderColor={borderColor}
            borderRadius="xl"
            boxShadow="lg"
            _hover={{
              transform: 'translateY(-4px)',
              borderColor: hoverBorderColor,
              boxShadow: 'xl'
            }}
            transition="all 0.3s ease"
            cursor="pointer"
            onClick={handlePatientCheckIn}
          >
            <CardBody p={8}>
              <VStack spacing={6} align="center" textAlign="center">
                {/* Icon */}
                <Flex
                  w={20}
                  h={20}
                  bg={`${primaryColor}15`}
                  borderRadius="full"
                  align="center"
                  justify="center"
                >
                  <Icon as={FaUserInjured} w={10} h={10} color={primaryColor} />
                </Flex>

                {/* Content */}
                <VStack spacing={4}>
                  <Heading size="lg" color="gray.800">
                    Patient Check-in
                  </Heading>
                  <Text color="gray.600" lineHeight="1.6">
                    For patients with scheduled appointments. Check in quickly using your appointment details and patient information.
                  </Text>
                  
                  {/* Features List */}
                  <VStack spacing={2} align="start" w="full">
                    <HStack spacing={3}>
                      <Box w={2} h={2} bg={primaryColor} borderRadius="full" />
                      <Text color="gray.600" fontSize="sm">Scheduled appointments</Text>
                    </HStack>
                    <HStack spacing={3}>
                      <Box w={2} h={2} bg={primaryColor} borderRadius="full" />
                      <Text color="gray.600" fontSize="sm">Pre-registered patients</Text>
                    </HStack>
                    <HStack spacing={3}>
                      <Box w={2} h={2} bg={primaryColor} borderRadius="full" />
                      <Text color="gray.600" fontSize="sm">Fast verification</Text>
                    </HStack>
                  </VStack>
                </VStack>

                {/* Action Button */}
                <Button
                  rightIcon={<FaArrowRight />}
                  colorScheme="blue"
                  size="lg"
                  w="full"
                  isLoading={loadingCard === 'patient'}
                  loadingText="Redirecting..."
                  mt={4}
                >
                  Start Patient Check-in
                </Button>
              </VStack>
            </CardBody>
          </Card>

          {/* OPD Check-in Card */}
          <Card
            bg={cardBg}
            border="2px solid"
            borderColor={borderColor}
            borderRadius="xl"
            boxShadow="lg"
            _hover={{
              transform: 'translateY(-4px)',
              borderColor: hoverBorderColor,
              boxShadow: 'xl'
            }}
            transition="all 0.3s ease"
            cursor="pointer"
            onClick={handleOPDCheckIn}
          >
            <CardBody p={8}>
              <VStack spacing={6} align="center" textAlign="center">
                {/* Icon */}
                <Flex
                  w={20}
                  h={20}
                  bg={`${secondaryColor}15`}
                  borderRadius="full"
                  align="center"
                  justify="center"
                >
                  <Icon as={FaHospitalUser} w={10} h={10} color={secondaryColor} />
                </Flex>

                {/* Content */}
                <VStack spacing={4}>
                  <Heading size="lg" color="gray.800">
                    OPD Check-in
                  </Heading>
                  <Text color="gray.600" lineHeight="1.6">
                    For outpatient department walk-ins and emergency cases. Quick registration and immediate medical attention.
                  </Text>
                  
                  {/* Features List */}
                  <VStack spacing={2} align="start" w="full">
                    <HStack spacing={3}>
                      <Box w={2} h={2} bg={secondaryColor} borderRadius="full" />
                      <Text color="gray.600" fontSize="sm">Walk-in patients</Text>
                    </HStack>
                    <HStack spacing={3}>
                      <Box w={2} h={2} bg={secondaryColor} borderRadius="full" />
                      <Text color="gray.600" fontSize="sm">Emergency cases</Text>
                    </HStack>
                    <HStack spacing={3}>
                      <Box w={2} h={2} bg={secondaryColor} borderRadius="full" />
                      <Text color="gray.600" fontSize="sm">Quick registration</Text>
                    </HStack>
                  </VStack>
                </VStack>

                {/* Action Button */}
                <Button
                  rightIcon={<FaArrowRight />}
                  colorScheme="green"
                  size="lg"
                  w="full"
                  isLoading={loadingCard === 'opd'}
                  loadingText="Redirecting..."
                  mt={4}
                >
                  Start OPD Check-in
                </Button>
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Additional Information */}
        <Box 
          bg="gray.50" 
          p={6} 
          borderRadius="xl" 
          border="1px solid" 
          borderColor="gray.200"
          maxW="4xl"
          w="full"
        >
          <VStack spacing={4} align="start">
            <Heading size="md" color="gray.800">
              Need Assistance?
            </Heading>
            <Text color="gray.600">
              If you need help with the check-in process or have any questions, please approach our reception desk or contact our support team.
            </Text>
            <HStack spacing={6}>
              <VStack align="start" spacing={1}>
                <Text fontWeight="medium" color="gray.800">Reception</Text>
                <Text color="gray.600">Ground Floor, Main Lobby</Text>
              </VStack>
              <VStack align="start" spacing={1}>
                <Text fontWeight="medium" color="gray.800">Support</Text>
                <Text color="gray.600">+1 (555) 123-HELP</Text>
              </VStack>
            </HStack>
          </VStack>
        </Box>
      </VStack>
    </Container>
  );
};

export default CheckInPage;