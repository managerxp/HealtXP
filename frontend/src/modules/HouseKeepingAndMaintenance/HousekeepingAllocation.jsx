import {
  Box,
  Grid,
  GridItem,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Text,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  Badge,
  Flex,
  VStack,
  HStack,
  Icon,
  Progress,
  SimpleGrid,
  Avatar,
  AvatarGroup,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Heading,
  Divider,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import {
  FaUsers,
  FaMapMarkerAlt,
  FaCheckCircle,
  FaClock,
  FaBed,
  FaDoorOpen,
  FaBuilding,
  FaCalendarCheck,
  FaExclamationTriangle,
} from "react-icons/fa";
import { buildingMasterAPI, employeeAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

const HouseKeepingAllocation = () => {

  const [loading, setLoading] = useState(false);
  const [housekeeperEmpls, setHousekeeperEmpls] = useState({});
  const [totalCount, setTotalCount] = useState(null);

  useEffect(() => {
    getHousekeepigEmpls();
    getAllCount();
  }, []);

  const getHousekeepigEmpls = async () => {
    setLoading(true);
    try {
      const response = await employeeAPI.getHousekeepingEmployees(
        "Housekeeper"
      );
      // console.log(response.data);
      setHousekeeperEmpls(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //get total no of buildings, wards, rooms for Housekeeping Masterpage
  const getAllCount = async () => {
    setLoading(true);
    try {
      const response = await buildingMasterAPI.getTotalCount();
      // console.log(response.data);
      setTotalCount(response.data.totals);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      active: "green",
      available: "blue",
      break: "orange",
      "off-duty": "gray",
      "in-progress": "blue",
      completed: "green",
      "needs-attention": "orange",
      pending: "red",
    };
    return colors[status] || "gray";
  };

  const getStatusIcon = (status) => {
    const icons = {
      active: FaCheckCircle,
      available: FaClock,
      break: FaClock,
      "off-duty": FaClock,
      "in-progress": FaClock,
      completed: FaCheckCircle,
      "needs-attention": FaExclamationTriangle,
      pending: FaClock,
    };
    return icons[status] || FaClock;
  };

  if (loading) {
    return <OverlaySpinner />;
  }

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      {/* Header */}
      <VStack spacing={4} align="stretch" mb={8}>
        <Flex justify="space-between" align="center">
          <Box>
            <Heading size="lg" color="gray.800" mb={2}>
              Housekeeping Dashboard
            </Heading>
            <Text color="gray.600">
              Real-time monitoring of housekeeping staff and assignments
            </Text>
          </Box>
        </Flex>
        <Divider />
      </VStack>

      {/* Statistics Cards */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6} mb={8}>
        {/* Total Employees */}
        <Card bg="white" shadow="md" borderRadius="xl">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600">Total Employees</StatLabel>
              <StatNumber color="blue.600">
                {housekeeperEmpls?.count}
              </StatNumber>
              {/* <StatHelpText>
                <StatArrow type="increase" />2 new hires this month
              </StatHelpText> 
              */}
            </Stat>
            <HStack spacing={2} mt={4}>
              <Icon as={FaUsers} color="blue.500" />
              <Text fontSize="sm" color="gray.600">
                {housekeeperEmpls?.count} currently assigned
              </Text>
            </HStack>
          </CardBody>
        </Card>

        {/* Active Assignments */}
        <Card bg="white" shadow="md" borderRadius="xl">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600">Active Assignments</StatLabel>
              <StatNumber color="green.600">
                {housekeeperEmpls?.count}
              </StatNumber>
            </Stat>
            <HStack spacing={2} mt={4}>
              <Icon as={FaUsers} color="green.500" />
              <Text fontSize="sm" color="green.600">
                {"0"} available for assignment
              </Text>
            </HStack>
          </CardBody>
        </Card>
      </SimpleGrid>

      <Grid templateColumns={{ base: "1fr", lg: "2fr" }} gap={6} mb={8}>
        {/* Employee Assignments Table */}
        <Card bg="white" shadow="md" borderRadius="xl" h="auto">
          <CardHeader pb={4}>
            <Flex align="center" justify="space-between">
              <HStack spacing={3}>
                <Icon as={FaUsers} color="blue.500" boxSize={5} />
                <Heading size="md">Staff Assignments</Heading>
              </HStack>
              <Badge colorScheme="blue" fontSize="sm">
                {housekeeperEmpls?.count} Employees
              </Badge>
            </Flex>
          </CardHeader>
          <CardBody p={0}>
            <Table variant="simple">
              <Thead bg="gray.50">
                <Tr>
                  <Th>Employee</Th>
                  <Th>Current Assignment</Th>
                </Tr>
              </Thead>
              <Tbody>
                {housekeeperEmpls?.data?.map((employee) => (
                  <Tr key={employee.id} _hover={{ bg: "gray.50" }}>
                    <Td>
                      <HStack spacing={3}>
                        <Avatar size="sm" name={employee.name} bg="blue.500" />
                        <Box>
                          <Text fontWeight="medium">{employee.name}</Text>
                          <Text fontSize="sm" color="gray.500">
                            Updated {employee.lastUpdate}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>
                    <Td maxW="300px">
                      <Text fontSize="sm" noOfLines={2}>
                        {employee.currentAssignment}
                      </Text>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </CardBody>
        </Card>
      </Grid>

      {/* Quick Stats */}
      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={6} mb={8}>
        <Card bg="white" shadow="sm" borderRadius="lg">
          <CardBody textAlign="center">
            <VStack spacing={2}>
              <Icon as={FaBuilding} color="blue.500" boxSize={6} />
              <Text fontSize="sm" color="gray.600">
                Buildings
              </Text>
              <Text fontSize="2xl" fontWeight="bold" color="blue.600">
                {totalCount?.total_buildings}
              </Text>
            </VStack>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderRadius="lg">
          <CardBody textAlign="center">
            <VStack spacing={2}>
              <Icon as={FaDoorOpen} color="green.500" boxSize={6} />
              <Text fontSize="sm" color="gray.600">
                Wards
              </Text>
              <Text fontSize="2xl" fontWeight="bold" color="green.600">
                {totalCount?.total_wards}
              </Text>
            </VStack>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderRadius="lg">
          <CardBody textAlign="center">
            <VStack spacing={2}>
              <Icon as={FaBed} color="purple.500" boxSize={6} />
              <Text fontSize="sm" color="gray.600">
                Rooms
              </Text>
              <Text fontSize="2xl" fontWeight="bold" color="purple.600">
                {totalCount?.total_rooms}
              </Text>
            </VStack>
          </CardBody>
        </Card>

        <Card bg="white" shadow="sm" borderRadius="lg">
          <CardBody textAlign="center">
            <VStack spacing={2}>
              <Icon as={FaCalendarCheck} color="orange.500" boxSize={6} />
              <Text fontSize="sm" color="gray.600">
                Shifts Today
              </Text>
              <Text fontSize="2xl" fontWeight="bold" color="orange.600">
                {housekeeperEmpls?.count}
              </Text>
            </VStack>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Alert Section */}
      <Alert status="info" borderRadius="lg" mb={6}>
        <AlertIcon />
        <Box>
          <Text fontWeight="medium">Housekeeping Dashboard</Text>
          <Text fontSize="sm">
            This dashboard provides real-time overview of housekeeping staff
            assignments and location status. No editing or deletion actions are
            available in this view.
          </Text>
        </Box>
      </Alert>
    </Box>
  );
};

export default HouseKeepingAllocation;
