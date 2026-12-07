// src/components/prescriptions/PrescriptionDetails.js
import React from 'react';
import {
  Box,
  Grid,
  GridItem,
  Text,
  Badge,
  VStack,
  HStack,
  Divider,
  Heading,
  Card,
  CardBody,
  CardHeader,
  SimpleGrid
} from '@chakra-ui/react';
const BaseUrl = import .meta.env.VITE_API_URL;

const PrescriptionDetails = ({ prescription }) => {
  // Parse medicine data (could be array or object)
  const getMedicines = () => {
    if (!prescription.medicine) return [];
    
    try {
      if (Array.isArray(prescription.medicine)) {
        return prescription.medicine;
      } else if (typeof prescription.medicine === 'object') {
        return [prescription.medicine];
      } else if (typeof prescription.medicine === 'string') {
        return JSON.parse(prescription.medicine);
      }
    } catch (error) {
      console.error('Error parsing medicine data:', error);
    }
    
    return [];
  };

  // Parse medications data (diagnosis, rx, tx)
  const getMedicationsData = () => {
    if (!prescription.medications) {
      return {
        diagnosis: prescription.diagnosis || '',
        rx: prescription.rx || '',
        tx: prescription.tx || ''
      };
    }
    
    try {
      if (typeof prescription.medications === 'object') {
        return prescription.medications;
      } else if (typeof prescription.medications === 'string') {
        return JSON.parse(prescription.medications);
      }
    } catch (error) {
      console.error('Error parsing medications data:', error);
    }
    
    return {
      diagnosis: '',
      rx: '',
      tx: ''
    };
  };

  const medicines = getMedicines();
  const medicationsData = getMedicationsData();

  return (
    <VStack spacing={6} align="stretch">
      {/* Header */}
      <Box>
        <Heading size="md" mb={2}>Prescription #{prescription.prescription_id}</Heading>
        <Text color="gray.600" fontSize="sm">
          Created on {new Date(prescription.prescription_date).toLocaleDateString()} at {new Date(prescription.prescription_date).toLocaleTimeString()}
        </Text>
      </Box>

      <Divider />

      {/* Patient Information */}
      <Box>
        <Heading size="sm" mb={4} color="gray.700">Patient Information</Heading>
        <Grid templateColumns="repeat(2, 1fr)" gap={4}>
          <GridItem>
            <Text fontWeight="medium" color="gray.600">Patient Name</Text>
            <Text fontSize="lg" fontWeight="medium">
              {prescription.patient_first_name} {prescription.patient_last_name}
            </Text>
          </GridItem>
          <GridItem>
            <Text fontWeight="medium" color="gray.600">Case Sheet ID</Text>
            <Text fontWeight="medium" color="blue.600">#{prescription.casesheet_id}</Text>
          </GridItem>
          {prescription.patient_age && (
            <GridItem>
              <Text fontWeight="medium" color="gray.600">Age</Text>
              <Text>{prescription.patient_age} years</Text>
            </GridItem>
          )}
          {prescription.patient_gender && (
            <GridItem>
              <Text fontWeight="medium" color="gray.600">Gender</Text>
              <Text>{prescription.patient_gender}</Text>
            </GridItem>
          )}
          <GridItem colSpan={2}>
            <Text fontWeight="medium" color="gray.600">Chief Complaint</Text>
            <Text bg="blue.50" p={3} borderRadius="md">{prescription.chief_complaint}</Text>
          </GridItem>
        </Grid>
      </Box>

      <Divider />

      {/* Diagnosis, RX, TX */}
      <Box>
        <Heading size="sm" mb={4} color="gray.700">Medical Assessment</Heading>
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
          <Card bg="orange.50" border="1px" borderColor="orange.200">
            <CardHeader pb={2}>
              <Heading size="xs" color="orange.700">DIAGNOSIS</Heading>
            </CardHeader>
            <CardBody pt={0}>
              <Text fontSize="sm" color="gray.700">
                {medicationsData.diagnosis || 'No diagnosis provided'}
              </Text>
            </CardBody>
          </Card>

          <Card bg="green.50" border="1px" borderColor="green.200">
            <CardHeader pb={2}>
              <Heading size="xs" color="green.700">PRESCRIPTION (RX)</Heading>
            </CardHeader>
            <CardBody pt={0}>
              <Text fontSize="sm" color="gray.700">
                {medicationsData.rx || 'No prescription details'}
              </Text>
            </CardBody>
          </Card>

          <Card bg="purple.50" border="1px" borderColor="purple.200">
            <CardHeader pb={2}>
              <Heading size="xs" color="purple.700">TREATMENT (TX)</Heading>
            </CardHeader>
            <CardBody pt={0}>
              <Text fontSize="sm" color="gray.700">
                {medicationsData.tx || 'No treatment details'}
              </Text>
            </CardBody>
          </Card>
        </SimpleGrid>
      </Box>

      <Divider />

      {/* Medicines Section */}
      <Box>
        <HStack justify="space-between" mb={4}>
          <Heading size="sm" color="gray.700">Prescribed Medicines</Heading>
          <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
            {medicines.length} Medicine{medicines.length !== 1 ? 's' : ''}
          </Badge>
        </HStack>

        {medicines.length === 0 ? (
          <Text color="gray.500" fontStyle="italic" textAlign="center" py={4}>
            No medicines prescribed
          </Text>
        ) : (
          <VStack spacing={4} align="stretch">
            {medicines.map((medicine, index) => (
              <Card key={index} border="1px" borderColor="gray.200" shadow="sm">
                <CardHeader pb={3}>
                  <HStack justify="space-between">
                    <Heading size="md" color="blue.600">
                      {medicine.brand_name || medicine.drug_name}
                    </Heading>
                    <Badge colorScheme="green" fontSize="sm">
                      Medicine #{index + 1}
                    </Badge>
                  </HStack>
                  {medicine.generic_name && (
                    <Text fontSize="sm" color="gray.600" mt={1}>
                      Generic: {medicine.generic_name}
                    </Text>
                  )}
                </CardHeader>
                <CardBody pt={0}>
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                    {medicine.dosage && (
                      <Box>
                        <Text fontWeight="medium" color="gray.600" fontSize="sm">Dosage</Text>
                        <Text fontSize="md">{medicine.dosage}</Text>
                      </Box>
                    )}
                    {medicine.frequency && (
                      <Box>
                        <Text fontWeight="medium" color="gray.600" fontSize="sm">Frequency</Text>
                        <Text fontSize="md">{medicine.frequency}</Text>
                      </Box>
                    )}
                    {medicine.quantity && (
                      <Box>
                        <Text fontWeight="medium" color="gray.600" fontSize="sm">Quantity</Text>
                        <Text fontSize="md">{medicine.quantity}</Text>
                      </Box>
                    )}
                    {medicine.no_of_days && (
                      <Box>
                        <Text fontWeight="medium" color="gray.600" fontSize="sm">Duration</Text>
                        <Text fontSize="md">{medicine.no_of_days} day{medicine.no_of_days !== 1 ? 's' : ''}</Text>
                      </Box>
                    )}
                    {medicine.food_timing && (
                      <Box>
                        <Text fontWeight="medium" color="gray.600" fontSize="sm">Timing</Text>
                        <Badge colorScheme="orange" fontSize="sm">
                          {medicine.food_timing}
                        </Badge>
                      </Box>
                    )}
                  </SimpleGrid>
                  
                  {medicine.instructions && (
                    <Box mt={4}>
                      <Text fontWeight="medium" color="gray.600" fontSize="sm">Special Instructions</Text>
                      <Text fontSize="sm" bg="gray.50" p={2} borderRadius="md" mt={1}>
                        {medicine.instructions}
                      </Text>
                    </Box>
                  )}
                </CardBody>
              </Card>
            ))}
          </VStack>
        )}
      </Box>

      {prescription.instructions && (
        <>
          <Divider />
          <Box>
            <Heading size="sm" mb={3} color="gray.700">Additional Instructions</Heading>
            <Text bg="yellow.50" p={4} borderRadius="md" border="1px" borderColor="yellow.200">
              {prescription.instructions}
            </Text>
          </Box>
        </>
      )}

      <Divider />

      {/* Prescriber Information */}
      <Box>
        <Heading size="sm" mb={4} color="gray.700">Prescriber Information</Heading>
        <Grid templateColumns="repeat(2, 1fr)" gap={4}>
          <GridItem>
            <Text fontWeight="medium" color="gray.600">Prescribed By</Text>
            <Text fontSize="lg" fontWeight="medium">
              Dr. {prescription.prescribed_by_first_name} {prescription.prescribed_by_last_name}
            </Text>
          </GridItem>
          <GridItem>
            <Text fontWeight="medium" color="gray.600">Designation</Text>
            <Text>{prescription.prescribed_by_designation}</Text>
          </GridItem>
        </Grid>
      </Box>
    </VStack>
  );
};

export default PrescriptionDetails;