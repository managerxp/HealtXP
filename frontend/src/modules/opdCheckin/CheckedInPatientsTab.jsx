import React from 'react';
import {
  Box, Heading, Text, Table, Thead, Tbody, Tr, Th, Td,
  Avatar, VStack, HStack, Spinner, Flex, Button
} from '@chakra-ui/react';
import { Users, Clock, Printer, Eye } from 'lucide-react';

const CheckedInPatientsTab = ({
  checkedInPatients,
  checkInLoading,
  activeVisits = [],
  activeVisitsLoading = false,
  onPrintReceipt = null,
  onViewVisit = null,
}) => {
  const getCheckedInPatientName = (checkIn) => {
    if (checkIn.patient_first_name && checkIn.patient_last_name) {
      return `${checkIn.patient_first_name} ${checkIn.patient_last_name}`;
    }
    if (checkIn.patient_name) {
      return checkIn.patient_name;
    }
    return 'Unknown Patient';
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-IN', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  const getStatusBadge = (daysRemaining) => {
    if (daysRemaining === null) return null;
    let bg = '', color = '', text = '';
    
    if (daysRemaining < 0) { bg = '#fef2f2'; color = '#B91C1C'; text = 'Expired'; }
    else if (daysRemaining === 0) { bg = '#fff7ed'; color = '#C2410C'; text = 'Expires Today'; }
    else if (daysRemaining <= 3) { bg = '#fffbeb'; color = '#92400E'; text = 'Expiring Soon'; }
    else { bg = '#f0fdf4'; color = '#166534'; text = 'Active'; }
    
    return (
      <Flex bg={bg} borderRadius="4px" px="8px" py="4px" display="inline-flex">
        <Text fontSize="13px" fontWeight="500" color={color}>{text}</Text>
      </Flex>
    );
  };

  // Combine checked-in patients and active visits
  const getDisplayData = () => {
    if (activeVisits && activeVisits.length > 0) {
      return activeVisits.map(visit => ({
        id: visit.visit_id,
        patient_id: visit.patient_id,
        patient_first_name: visit.patient_first_name,
        patient_last_name: visit.patient_last_name,
        patient_name: visit.patient_name,
        visit_id: visit.visit_id,
        visit_date: visit.visit_date,
        valid_date: visit.valid_date,
        days_remaining: visit.days_remaining,
        is_expiring_soon: visit.is_expiring_soon,
        expires_today: visit.expires_today,
        valid_date_formatted: visit.valid_date_formatted,
        chief_complaint: visit.cheif_complaint,
        department: visit.preferred_departments && visit.preferred_departments.length > 0 
          ? visit.preferred_departments[0].department_name 
          : 'N/A',
        doctor: visit.created_by_name || 'N/A',
        type: 'active_visit',
        umr_no: visit.umr_no,
        created_at: visit.created_at,
        qr_code_value: visit.qr_code_value,
        // For receipt data
        age: visit.age || 'N/A',
        gender: visit.gender || 'N/A',
        doctor_name: visit.created_by_name || 'N/A',
        department_name: visit.preferred_departments && visit.preferred_departments.length > 0 
          ? visit.preferred_departments[0].department_name 
          : 'N/A',
        total_amount: 0,
        payment_mode: 'N/A',
        invoice_number: 'N/A',
        seq_number: visit.seq_number || null,
        flow_mode: visit.flow_mode || null,
        queue_stage: visit.queue_stage || null,
        nurse_queue_no: visit.nurse_queue_no || null,
        doctor_queue_no: visit.doctor_queue_no || null,
      }));
    }
    
    return checkedInPatients.map(checkIn => ({
      id: checkIn.check_in_id,
      patient_id: checkIn.patient_id,
      patient_first_name: checkIn.patient_first_name,
      patient_last_name: checkIn.patient_last_name,
      patient_name: getCheckedInPatientName(checkIn),
      check_in_time: checkIn.check_in_time,
      notes: checkIn.notes,
      case_sheet_id: checkIn.case_sheet_id || checkIn.casesheet_id,
      booking_number: checkIn.booking_number,
      type: 'checked_in',
      umr_no: checkIn.umr_no,
      created_at: checkIn.created_at,
    }));
  };

  const displayData = getDisplayData();
  const isLoading = checkInLoading || activeVisitsLoading;

  // Handle print receipt
  const handlePrintReceipt = (visit) => {
    if (onPrintReceipt) {
      onPrintReceipt(visit);
    }
  };

  // Handle view visit
  const handleViewVisit = (visit) => {
    if (onViewVisit) {
      onViewVisit(visit);
    }
  };

  return (
    <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
      {/* Header */}
      <Flex justify="space-between" align="center" px="20px" py="16px" borderBottom="1px solid #EFEFEF" bg="white">
        <Heading fontSize="14px" fontWeight="600" color="#161616">Active Visits</Heading>
        {activeVisits && activeVisits.length > 0 && (
          <Flex bg="#f0fdf4" borderRadius="6px" px="10px" py="6px" align="center">
            <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">{activeVisits.length} Active</Text>
          </Flex>
        )}
      </Flex>

      <Box overflowX="auto">
        {isLoading ? (
          <Flex py="80px" justify="center" align="center" flexDirection="column">
            <Spinner size="xl" color="#111111" thickness="4px" />
            <Text mt="16px" fontSize="13px" color="var(--hx-muted)">Loading active visits...</Text>
          </Flex>
        ) : (
          <>
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Patient Info</Th>
                  <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Visit Details</Th>
                  <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Valid Until</Th>
                  <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Department</Th>
                  <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Status</Th>
                  <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="center">Action</Th>
                </Tr>
              </Thead>
              <Tbody>
                {displayData.map((item) => {
                  const daysRemaining = item.days_remaining !== undefined ? item.days_remaining : null;
                  const isActiveVisit = item.type === 'active_visit';
                  
                  return (
                    <Tr key={item.id || item.visit_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                      <Td>
                        <HStack spacing="12px">
                          <Avatar 
                            size="sm" 
                            name={item.patient_name || getCheckedInPatientName(item)}
                            bg="#F0EEFE" 
                            color="#111111"
                          />
                          <Box>
                            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              {item.patient_name || getCheckedInPatientName(item)}
                            </Text>
                            <Text fontSize="13px" color="var(--hx-placeholder)">
                              UMR: {item.umr_no || 'N/A'}, ID: {item.patient_id}
                            </Text>
                          </Box>
                        </HStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing="4px">
                          <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                            Visit ID: {item.visit_id || item.id}
                          </Text>
                          {item.chief_complaint && (
                            <Text fontSize="13px" color="var(--hx-muted)">
                              CC: {item.chief_complaint}
                            </Text>
                          )}
                          <HStack spacing="4px">
                            <Clock size={10} color="#b0b8c4" />
                            <Text fontSize="13px" color="var(--hx-muted)">
                              {formatDateTime(item.visit_date || item.created_at)}
                            </Text>
                          </HStack>
                        </VStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing="4px">
                          {item.valid_date ? (
                            <>
                              <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                                {formatDate(item.valid_date)}
                              </Text>
                              {daysRemaining !== null && (
                                <Text fontSize="13px" color={daysRemaining <= 3 ? 'var(--hx-warning-ink)' : 'var(--hx-placeholder)'}>
                                  {daysRemaining > 0 
                                    ? `${daysRemaining} days remaining` 
                                    : daysRemaining === 0 
                                      ? 'Expires today' 
                                      : 'Expired'}
                                </Text>
                              )}
                            </>
                          ) : (
                            <Text fontSize="13px" color="var(--hx-placeholder)">N/A</Text>
                          )}
                        </VStack>
                      </Td>
                      <Td>
                        <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                          {item.department || 'N/A'}
                        </Text>
                        {item.doctor && (
                          <Text fontSize="13px" color="var(--hx-placeholder)">
                            Dr. {item.doctor}
                          </Text>
                        )}
                      </Td>
                      <Td>
                        <VStack align="start" spacing="4px">
                          {isActiveVisit ? (
                            getStatusBadge(daysRemaining)
                          ) : (
                            <Flex bg="#F0EEFE" borderRadius="4px" px="8px" py="4px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">Checked In</Text>
                            </Flex>
                          )}
                          {item.queue_stage === 'nurse_queue' && (
                            <Flex bg="#FFFBEB" borderRadius="4px" px="7px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-warning-ink)">
                                Nurse Queue {item.nurse_queue_no ? `N-${String(item.nurse_queue_no).padStart(2, '0')}` : ''}
                              </Text>
                            </Flex>
                          )}
                          {item.queue_stage === 'doctor_queue' && item.doctor_queue_no && (
                            <Flex bg="#EAF9E7" borderRadius="4px" px="7px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                                Doctor Queue D-{String(item.doctor_queue_no).padStart(2, '0')}
                              </Text>
                            </Flex>
                          )}
                        </VStack>
                      </Td>
                      <Td>
                        <HStack spacing="8px" justify="center">
                          {isActiveVisit && (
                            <>
                              {/* Print Receipt Button */}
                              <Button
                                size="xs"
                                h="28px"
                                px="10px"
                                borderRadius="6px"
                                fontSize="13px"
                                fontWeight="500"
                                bg="#166534"
                                color="white"
                                _hover={{ bg: "#14532D" }}
                                leftIcon={<Printer size={12} />}
                                onClick={() => handlePrintReceipt(item)}
                              >
                                Print
                              </Button>
                              {/* View Details Button */}
                              <Button
                                size="xs"
                                h="28px"
                                px="10px"
                                borderRadius="6px"
                                fontSize="13px"
                                fontWeight="500"
                                bg="#111111"
                                color="white"
                                _hover={{ bg: "#262629" }}
                                leftIcon={<Eye size={12} />}
                                onClick={() => handleViewVisit(item)}
                              >
                                View
                              </Button>
                            </>
                          )}
                          {item.qr_code_value && !isActiveVisit && (
                            <Flex bg="#f5f3ff" borderRadius="4px" px="8px" py="4px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">QR: {item.qr_code_value}</Text>
                            </Flex>
                          )}
                          {!isActiveVisit && !item.qr_code_value && (
                            <Text fontSize="13px" color="var(--hx-placeholder)">—</Text>
                          )}
                        </HStack>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
            
            {displayData.length === 0 && (
              <Flex py="80px" justify="center" align="center" flexDirection="column" bg="#F1F1F1">
                <Users size={24} color="#b0b8c4" />
                <Text mt="12px" fontSize="13px" color="#6B6B75" fontWeight="500">No active visits</Text>
                <Text mt="4px" fontSize="13px" color="var(--hx-placeholder)">Active visits will appear here</Text>
              </Flex>
            )}
          </>
        )}
      </Box>
    </Box>
  );
};

export default CheckedInPatientsTab;