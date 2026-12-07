
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  useToast,
  Text,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText
} from '@chakra-ui/react';
import PrescriptionList from './PrescriptionList';
import CreatePrescription from './CreatePrescription';
import { getPrescriptionStats } from './prescriptionService';

const PrescriptionStats = ({ stats }) => (
  <SimpleGrid columns={4} spacing={6} mb={6}>
    <Stat bg="white" p={4} borderRadius="lg" shadow="sm" border="1px" borderColor="gray.100">
      <StatLabel color="gray.600">Total Prescriptions</StatLabel>
      <StatNumber color="blue.600">{stats.total_prescriptions || 0}</StatNumber>
    </Stat>
    <Stat bg="white" p={4} borderRadius="lg" shadow="sm" border="1px" borderColor="gray.100">
      <StatLabel color="gray.600">Unique Drugs</StatLabel>
      <StatNumber color="green.600">{stats.unique_drugs || 0}</StatNumber>
    </Stat>
    <Stat bg="white" p={4} borderRadius="lg" shadow="sm" border="1px" borderColor="gray.100">
      <StatLabel color="gray.600">Case Sheets</StatLabel>
      <StatNumber color="purple.600">{stats.unique_casesheets || 0}</StatNumber>
    </Stat>
    <Stat bg="white" p={4} borderRadius="lg" shadow="sm" border="1px" borderColor="gray.100">
      <StatLabel color="gray.600">Prescribers</StatLabel>
      <StatNumber color="orange.600">{stats.unique_prescribers || 0}</StatNumber>
    </Stat>
  </SimpleGrid>
);

const Prescriptions = () => {
  const [stats, setStats] = useState({});
  const [activeTab, setActiveTab] = useState(0);
  const toast = useToast();

  const fetchStats = async () => {
    try {
      const response = await getPrescriptionStats();
      if (response.success) {
        setStats(response.data);
      }
    } catch (error) {
      toast({
        title: 'Error fetching statistics',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handlePrescriptionCreated = () => {
    fetchStats();
    setActiveTab(0);
  };

  return (
    <Container maxW="container.xl" py={8}>
      <Box mb={8}>
        <Heading as="h1" size="xl" color="gray.700" mb={2}>
          Prescription Management
        </Heading>
        <Text color="gray.600" mb={6}>
          Manage and track all patient prescriptions
        </Text>
        <PrescriptionStats stats={stats} />
      </Box>

      <Tabs 
        index={activeTab} 
        onChange={setActiveTab}
        colorScheme="blue"
        variant="enclosed"
      >
        <TabList mb={4}>
          <Tab fontWeight="semibold">All Prescriptions</Tab>
          <Tab fontWeight="semibold">Create New</Tab>
          <Tab fontWeight="semibold">Search</Tab>
        </TabList>

        <TabPanels>
          <TabPanel px={0}>
            <PrescriptionList onPrescriptionUpdate={fetchStats} />
          </TabPanel>
          <TabPanel px={0}>
            <CreatePrescription onSuccess={handlePrescriptionCreated} />
          </TabPanel>
          <TabPanel px={0}>
            {/* Search component would go here */}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Container>
  );
};

export default Prescriptions;