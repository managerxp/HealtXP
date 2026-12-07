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
import { Calendar, CheckCircle } from 'lucide-react';

const AppointmentsTab = ({
  appointments,
  pendingAppointments,
  appointmentsLoading,
  onAppointmentCheckIn,
  isPatientCheckedIn
}) => {
  const getAppointmentPatientName = (appointment) => {
    if (appointment.patient_first_name && appointment.patient_last_name) {
      return `${appointment.patient_first_name} ${appointment.patient_last_name}`;
    }
    if (appointment.patient?.first_name && appointment.patient?.last_name) {
      return `${appointment.patient.first_name} ${appointment.patient.last_name}`;
    }
    if (appointment.patient_name) {
      return appointment.patient_name;
    }
    return 'Unknown Patient';
  };

  const getAppointmentDoctorName = (appointment) => {
    if (appointment.doctor_first_name && appointment.doctor_last_name) {
      return `Dr. ${appointment.doctor_first_name} ${appointment.doctor_last_name}`;
    }
    if (appointment.doctor?.first_name && appointment.doctor?.last_name) {
      return `Dr. ${appointment.doctor.first_name} ${appointment.doctor.last_name}`;
    }
    if (appointment.doctor_name) {
      return appointment.doctor_name;
    }
    return 'Unknown Doctor';
  };

  const getAppointmentTime = (appointment) => {
    if (!appointment.appointment_date) return 'N/A';
    const date = new Date(appointment.appointment_date);
    return date.toLocaleString();
  };

  return (
    <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
      <CardHeader>
        <Heading size="md" color="gray.800">Today's Appointments</Heading>
      </CardHeader>
      <CardBody p={0}>
        <Box overflowX="auto">
          {appointmentsLoading ? (
            <Box py={12} textAlign="center">
              <Spinner size="lg" color="blue.500" thickness="3px" mb={4} />
              <Text color="gray.600" fontSize="lg">Loading appointments...</Text>
            </Box>
          ) : (
            <>
              <Table variant="simple">
                <Thead bg="gray.50">
                  <Tr>
                    <Th color="gray.600" fontWeight="600">Patient Info</Th>
                    <Th color="gray.600" fontWeight="600">Appointment Details</Th>
                    <Th color="gray.600" fontWeight="600">Doctor & Department</Th>
                    <Th color="gray.600" fontWeight="600">Appointment Time</Th>
                    <Th color="gray.600" fontWeight="600">Status</Th>
                    <Th color="gray.600" fontWeight="600">Action</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {pendingAppointments.map((appointment) => (
                    <Tr key={appointment.appointment_id} _hover={{ bg: 'gray.50' }}>
                      <Td>
                        <HStack spacing={3}>
                          <Avatar 
                            size="sm" 
                            name={getAppointmentPatientName(appointment)}
                            bg="blue.500"
                          />
                          <Box>
                            <Text fontWeight="500" color="gray.800">
                              {getAppointmentPatientName(appointment)}
                            </Text>
                            <Text fontSize="sm" color="gray.600">
                              ID: {appointment.patient_id}
                            </Text>
                          </Box>
                        </HStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" color="blue.600" fontWeight="700">
                            {appointment.booking_number || `#${appointment.appointment_id}`}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Purpose:</strong> {appointment.purpose || 'Regular Consultation'}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" fontWeight="500">
                            {getAppointmentDoctorName(appointment)}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            {appointment.department_name || appointment.department}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" fontWeight="500">
                            {getAppointmentTime(appointment)}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <Badge 
                          colorScheme="orange"
                          variant="subtle"
                          fontSize="sm"
                          px={2}
                          py={1}
                        >
                          Scheduled
                        </Badge>
                      </Td>
                      <Td>
                        <Button
                          size="sm"
                          colorScheme="green"
                          leftIcon={<CheckCircle size={16} />}
                          onClick={() => onAppointmentCheckIn(appointment)}
                        >
                          Check In
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
              
              {pendingAppointments.length === 0 && (
                <Box py={12} textAlign="center">
                  <Icon as={Calendar} size={48} color="gray.300" mb={4} />
                  <Text color="gray.500" fontSize="lg">No appointments for today</Text>
                  <Text color="gray.400" fontSize="sm">Appointments will appear here when scheduled</Text>
                </Box>
              )}
            </>
          )}
        </Box>
      </CardBody>
    </Card>
  );
};

export default AppointmentsTab;