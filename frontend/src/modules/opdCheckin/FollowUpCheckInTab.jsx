import { API_ORIGIN } from '../../utils/apiOrigin';
import React from 'react';
import {
  Box,
  Card,
  CardHeader,
  CardBody,
  Heading,
  Text,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Badge,
  Button,
  VStack,
  HStack,
  Icon,
  Spinner,
} from '@chakra-ui/react';
import { RefreshCw } from 'lucide-react';

const FollowUpCheckInTab = ({ 
  followUpPatients, 
  followUpLoading, 
  onCheckIn,
  isPatientCheckedIn 
}) => {
  const getFollowUpPatientName = (patient) => {
    if (patient.first_name && patient.last_name) {
      return `${patient.first_name} ${patient.last_name}`;
    }
    if (patient.patient_name) {
      return patient.patient_name;
    }
    return 'Unknown Patient';
  };

  const getAvatarUrl = (photoUrl, name) => {
    if (photoUrl && !photoUrl.includes('null')) {
      return `${API_ORIGIN}${photoUrl}`;
    }
    return null;
  };

  const getFollowUpDate = (patient) => {
    if (!patient.follow_up_date) return 'N/A';
    const date = new Date(patient.follow_up_date);
    return date.toLocaleDateString();
  };

  const getFollowUpReason = (patient) => {
    return patient.notes || patient.chief_complaint || 'Routine follow-up consultation';
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return 'N/A';
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  };

  const getGenderDisplay = (gender) => {
    if (!gender) return 'N/A';
    return gender.charAt(0).toUpperCase() + gender.slice(1);
  };

  const getButtonVariant = (patient) => {
    // Always show check-in button for follow-up patients
    // Don't check against checked-in table
    if (patient.status === 'completed') {
      return {
        colorScheme: 'gray',
        label: 'Visit Completed',
        isDisabled: true
      };
    }
    
    return {
      colorScheme: 'purple',
      label: patient.status === 'confirmed' ? 'Check In' : 'Schedule Check-in',
      isDisabled: false
    };
  };

  if (followUpLoading) {
    return (
      <Box py={12} textAlign="center">
        <Spinner size="lg" color="purple.500" thickness="3px" mb={4} />
        <Text color="gray.600" fontSize="lg">Loading follow-up patients...</Text>
      </Box>
    );
  }

  return (
    <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
      <CardHeader>
        <VStack align="start" spacing={2}>
          <Heading size="md" color="gray.800">Follow-up Visits</Heading>
          <Text color="gray.600" fontSize="sm">
            Patients returning for follow-up consultations after previous visits
          </Text>
        </VStack>
      </CardHeader>
      <CardBody p={0}>
        <Box overflowX="auto">
          <Table variant="simple">
            <Thead bg="gray.50">
              <Tr>
                <Th color="gray.600" fontWeight="600">Patient Info</Th>
                <Th color="gray.600" fontWeight="600">Follow-up Date</Th>
                <Th color="gray.600" fontWeight="600">Follow-up Reason</Th>
                <Th color="gray.600" fontWeight="600">Medical Details</Th>
                <Th color="gray.600" fontWeight="600">Status</Th>
                <Th color="gray.600" fontWeight="600">Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {followUpPatients.map((patient) => {
                const buttonConfig = getButtonVariant(patient);
                
                return (
                  <Tr key={patient.follow_up_id} _hover={{ bg: 'gray.50' }}>
                    <Td>
                      <HStack spacing={3}>
                        <Avatar 
                          size="sm" 
                          name={getFollowUpPatientName(patient)}
                          src={getAvatarUrl(patient.photo_url, getFollowUpPatientName(patient))}
                          bg="purple.500"
                        />
                        <Box>
                          <Text fontWeight="500" color="gray.800">
                            {getFollowUpPatientName(patient)}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            ID: {patient.patient_id}
                          </Text>
                          <Text fontSize="sm" color="gray.500">
                            Age: {calculateAge(patient.date_of_birth)}, {getGenderDisplay(patient.gender)}
                          </Text>
                          <Badge colorScheme="purple" variant="subtle" fontSize="sm">
                            Follow-up
                          </Badge>
                        </Box>
                      </HStack>
                    </Td>
                    <Td>
                      <VStack align="start" spacing={1}>
                        <Text fontSize="sm" fontWeight="500">
                          {getFollowUpDate(patient)}
                        </Text>
                        <Text fontSize="sm" color="gray.500">
                          Scheduled
                        </Text>
                      </VStack>
                    </Td>
                    <Td>
                      <Text fontSize="sm" maxW="200px">
                        {getFollowUpReason(patient)}
                      </Text>
                    </Td>
                    <Td>
                      <VStack align="start" spacing={1}>
                        <Text fontSize="sm">
                          <strong>Case Sheet:</strong> #{patient.casesheet_id || 'N/A'}
                        </Text>
                        <Text fontSize="sm">
                          <strong>Type:</strong> {patient.check_in_type || 'OPD'}
                        </Text>
                        {patient.medications && (
                          <Text fontSize="sm" color="gray.600" fontStyle="italic">
                            Meds: {patient.medications}
                          </Text>
                        )}
                      </VStack>
                    </Td>
                    <Td>
                      <Badge 
                        colorScheme={
                          patient.status === 'confirmed' ? 'purple' : 
                          patient.status === 'completed' ? 'green' : 'gray'
                        }
                        variant="subtle"
                        fontSize="sm"
                        px={2}
                        py={1}
                        textTransform="capitalize"
                      >
                        {patient.status || 'scheduled'}
                      </Badge>
                    </Td>
                    <Td>
                      <Button
                        size="sm"
                        colorScheme={buttonConfig.colorScheme}
                        leftIcon={<RefreshCw size={16} />}
                        onClick={() => onCheckIn(patient)}
                        isDisabled={buttonConfig.isDisabled}
                      >
                        {buttonConfig.label}
                      </Button>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
          
          {followUpPatients.length === 0 && (
            <Box py={12} textAlign="center">
              <Icon as={RefreshCw} size={48} color="gray.300" mb={4} />
              <Text color="gray.500" fontSize="lg">No follow-up patients</Text>
              <Text color="gray.400" fontSize="sm">
                Patients with scheduled follow-up visits will appear here
              </Text>
            </Box>
          )}
        </Box>
      </CardBody>
    </Card>
  );
};

export default FollowUpCheckInTab;