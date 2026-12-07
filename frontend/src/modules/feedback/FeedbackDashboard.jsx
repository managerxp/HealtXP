import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  Box,
  Container,
  Flex,
  Grid,
  Heading,
  Text,
  Input,
  Select,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Alert,
  AlertIcon,
  Spinner,
  FormLabel,
  FormControl,
  HStack,
  VStack,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Progress,
  useToast,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
} from "@chakra-ui/react";
import { HamburgerIcon, ChevronDownIcon } from "@chakra-ui/icons";
import { employeeAPI, feedbackApi, masterDataAPI } from "../../utils/api";

const getRatingColor = (rating) => {
  if (rating >= 4) return "green";
  if (rating >= 3) return "orange";
  return "red";
};

const getRatingBg = (rating) => {
  if (rating >= 4) return "green.50";
  if (rating >= 3) return "orange.50";
  return "red.50";
};

export default function FeedbackDashboard() {
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    doctor_id: "",
    department: "",
    visitType: "",
  });
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);

  const fetchReport = useCallback(async (overrideFilters) => {
    setLoading(true);
    setError("");
    try {
      const activeFilters = overrideFilters ?? filters;

      const params = Object.fromEntries(
        Object.entries(activeFilters).filter(([, v]) => v),
      );
      // console.log(params);
      const res = await feedbackApi.getReport(params);
      // console.log(res.data.data);

      setReport(res.data.data);
    } catch (e) {
      setError(e.message);
      toast({
        title: "Error loading report",
        description: e.message,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  const getDoctors = async () => {
    setLoading(true);
    try {
      const response = await employeeAPI.getDoctorsFromEmployees();
      const formattedDoctors = response.data.doctors.map((d) => ({
        employee_id: d.employee_id,
        name: d.first_name + " " + d.last_name,
        specialization: d.specialization,
      }));
      setDoctors(formattedDoctors);
      //   console.log(formattedDoctors);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const response = await masterDataAPI.getAllDepartments();
      const data = response.data?.departments || response.data || [];
      setDepartments(data);
    } catch (error) {
      console.error("Error fetching departments:", error);
      toast({
        title: "Error",
        description: "Failed to fetch departments",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
    getDoctors();
    fetchReport();
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchReport();
  };

  const clearFilters = () => {
    const cleared = {
      startDate: "",
      endDate: "",
      doctor_id: "",
      department: "",
      visitType: "",
    };

    setFilters(cleared);
    fetchReport(cleared); // pass explicitly
  };

  const StatCard = ({ label, value, icon, accent, sub }) => (
    <Box
      bg="white"
      p={6}
      borderRadius="lg"
      borderWidth="1px"
      borderColor="gray.200"
      shadow="sm"
      transition="all 0.2s"
      _hover={{ shadow: "md", transform: "translateY(-2px)" }}
    >
      <Flex align="center" justify="space-between" mb={3}>
        <Text fontSize="2xl">{icon}</Text>
        <Badge colorScheme={accent} variant="subtle" fontSize="xs">
          {sub}
        </Badge>
      </Flex>
      <Stat>
        <StatLabel fontSize="sm" color="gray.600" fontWeight="medium">
          {label}
        </StatLabel>
        <StatNumber fontSize="2xl" fontWeight="bold" color={`${accent}.600`}>
          {value}
        </StatNumber>
        {sub && <StatHelpText fontSize="xs">{sub}</StatHelpText>}
      </Stat>
    </Box>
  );

  const RatingBar = ({ label, value }) => (
    <Box>
      <Flex justify="space-between" mb={2}>
        <Text fontSize="sm" fontWeight="500" color="gray.600">
          {label}
        </Text>
        <Text
          fontSize="sm"
          fontWeight="bold"
          color={`${getRatingColor(value)}.600`}
        >
          {value || "—"}
        </Text>
      </Flex>
      <Progress
        value={(value / 5) * 100}
        size="sm"
        borderRadius="full"
        colorScheme={getRatingColor(value)}
        bg="gray.100"
      />
    </Box>
  );

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box
        bg="white"
        borderBottom="1px solid"
        borderColor="gray.200"
        position="sticky"
        top={0}
        zIndex={10}
        boxShadow="sm"
      >
        <Container maxW="container.xl" py={4}>
          <Flex align="center" justify="space-between">
            <Flex align="center" gap={3}>
              <Box
                w="40px"
                h="40px"
                bg="blue.600"
                borderRadius="lg"
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <Text fontSize="xl" color="white">
                  🏥
                </Text>
              </Box>
              <Box>
                <Heading size="md" color="gray.800" fontWeight="semibold">
                  Feedback Management
                </Heading>
                <Text fontSize="xs" color="gray.500" mt={0.5}>
                  Monitor patient satisfaction and service quality
                </Text>
              </Box>
            </Flex>
          </Flex>
        </Container>
      </Box>

      <Container maxW="container.xl" py={8}>
        {/* Filters Card */}
        <Box
          bg="white"
          p={6}
          borderRadius="lg"
          borderWidth="1px"
          borderColor="gray.200"
          shadow="sm"
          mb={6}
        >
          <form onSubmit={handleFilter}>
            <Text
              fontSize="xs"
              fontWeight="bold"
              textTransform="uppercase"
              letterSpacing="wider"
              color="gray.500"
              mb={4}
            >
              Filter Reports
            </Text>
            <Grid
              templateColumns={{
                base: "1fr",
                md: "repeat(2, 1fr)",
                lg: "repeat(5, 1fr)",
              }}
              gap={4}
            >
              <FormControl>
                <FormLabel fontSize="xs" fontWeight="medium" color="gray.600">
                  From Date
                </FormLabel>
                <Input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, startDate: e.target.value }))
                  }
                  size="sm"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="xs" fontWeight="medium" color="gray.600">
                  To Date
                </FormLabel>
                <Input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, endDate: e.target.value }))
                  }
                  size="sm"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="xs" fontWeight="medium" color="gray.600">
                  Doctor Name
                </FormLabel>
                <Select
                  name="doctor_id"
                  value={filters.doctor_id}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, doctor_id: e.target.value }))
                  }
                  size="sm"
                  placeholder="Select doctor"
                >
                  {doctors.map((doctor) => (
                    <option key={doctor.employee_id} value={doctor.employee_id}>
                      {doctor.name} ({doctor.specialization})
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="xs" fontWeight="medium" color="gray.600">
                  Department
                </FormLabel>
                <Select
                  name="department_id"
                  value={filters.department}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, department: e.target.value }))
                  }
                  size="sm"
                  placeholder="Select department"
                >
                  {departments.map((dept) => (
                    <option key={dept.dept_id} value={dept.department}>
                      {dept.department}
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="xs" fontWeight="medium" color="gray.600">
                  Visit Type
                </FormLabel>
                <Select
                  value={filters.visitType}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, visitType: e.target.value }))
                  }
                  size="sm"
                >
                  <option value="">All Types</option>
                  <option value="OPD">OPD</option>
                  <option value="IPD">IPD</option>
                </Select>
              </FormControl>
            </Grid>

            <HStack spacing={3} mt={4}>
              <Button
                type="submit"
                colorScheme="blue"
                size="sm"
                isLoading={loading}
                loadingText="Applying..."
              >
                Apply Filters
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFilters}
              >
                Clear
              </Button>
            </HStack>
          </form>
        </Box>

        {/* Error Alert */}
        {error && (
          <Alert status="error" mb={6} borderRadius="md">
            <AlertIcon />
            {error}
          </Alert>
        )}

        {/* Loading State */}
        {loading && !report && (
          <Flex justify="center" align="center" py={16}>
            <Spinner size="xl" color="blue.500" thickness="3px" />
          </Flex>
        )}

        {/* Report Content */}
        {report && (
          <VStack spacing={6} align="stretch">
            {/* Summary Stats Grid */}
            <Grid
              templateColumns={{
                base: "1fr",
                sm: "repeat(2, 1fr)",
                lg: "repeat(5, 1fr)",
              }}
              gap={4}
            >
              <StatCard
                label="Total Feedback"
                value={report.summary.total}
                icon="📋"
                accent="blue"
              />
              <StatCard
                label="Avg Overall"
                value={`${report.summary.avgOverall}/5`}
                icon="⭐"
                accent={getRatingColor(report.summary.avgOverall)}
              />
              <StatCard
                label="Avg Doctor"
                value={`${report.summary.avgDoctor}/5`}
                icon="👨‍⚕️"
                accent="teal"
              />
              <StatCard
                label="Recommend"
                value={`${report.summary.total ? Math.round((report.summary.recommendYes / report.summary.total) * 100) : 0}%`}
                icon="👍"
                accent="green"
              />
              <StatCard
                label="Low Ratings (&lt;3)"
                value={report.summary.lowRatings}
                icon="⚠️"
                accent="red"
                sub="Needs attention"
              />
            </Grid>

            {/* Rating Averages Card */}
            <Box
              bg="white"
              p={6}
              borderRadius="lg"
              borderWidth="1px"
              borderColor="gray.200"
              shadow="sm"
            >
              <Heading size="sm" mb={4}>
                Average Ratings by Category
              </Heading>
              <Grid
                templateColumns={{
                  base: "1fr",
                  md: "repeat(2, 1fr)",
                  lg: "repeat(5, 1fr)",
                }}
                gap={5}
              >
                {[
                  { key: "avgDoctor", label: "Doctor" },
                  { key: "avgStaff", label: "Staff" },
                  { key: "avgCleanliness", label: "Cleanliness" },
                  { key: "avgWaitingTime", label: "Waiting Time" },
                  { key: "avgOverall", label: "Overall" },
                ].map(({ key, label }) => (
                  <RatingBar
                    key={key}
                    label={label}
                    value={report.summary[key]}
                  />
                ))}
              </Grid>
            </Box>

            {/* Charts Row */}
            <Grid
              templateColumns={{ base: "1fr", lg: "repeat(2, 1fr)" }}
              gap={6}
            >
              {/* Monthly Trend Chart */}
              <Box
                bg="white"
                p={6}
                borderRadius="lg"
                borderWidth="1px"
                borderColor="gray.200"
                shadow="sm"
              >
                <Heading size="sm" mb={4}>
                  Monthly Feedback Trend
                </Heading>
                {report.monthlyTrend.length === 0 ? (
                  <Text
                    color="gray.500"
                    fontSize="sm"
                    textAlign="center"
                    py={8}
                  >
                    No data available
                  </Text>
                ) : (
                  <Box h="220px">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={report.monthlyTrend}
                        margin={{ top: 4, right: 8, bottom: 0, left: -20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 11, fill: "#4A5568" }}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "#4A5568" }}
                          yAxisId="left"
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "#4A5568" }}
                          yAxisId="right"
                          orientation="right"
                          domain={[0, 5]}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 8,
                            border: "1px solid #E2E8F0",
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line
                          type="monotone"
                          dataKey="count"
                          name="Responses"
                          stroke="#3182CE"
                          strokeWidth={2}
                          dot={{ r: 4 }}
                          yAxisId="left"
                        />
                        <Line
                          type="monotone"
                          dataKey="avg_overall"
                          name="Avg Rating"
                          stroke="#38A169"
                          strokeWidth={2}
                          dot={{ r: 4 }}
                          yAxisId="right"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </Box>
                )}
              </Box>

              {/* Department Breakdown Chart */}
              <Box
                bg="white"
                p={6}
                borderRadius="lg"
                borderWidth="1px"
                borderColor="gray.200"
                shadow="sm"
              >
                <Heading size="sm" mb={4}>
                  Department Ratings
                </Heading>
                {report.departmentBreakdown.length === 0 ? (
                  <Text
                    color="gray.500"
                    fontSize="sm"
                    textAlign="center"
                    py={8}
                  >
                    No data available
                  </Text>
                ) : (
                  <Box h="220px">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={report.departmentBreakdown}
                        margin={{ top: 4, right: 8, bottom: 0, left: -20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="department"
                          tick={{ fontSize: 10, fill: "#4A5568" }}
                        />
                        <YAxis
                          domain={[0, 5]}
                          tick={{ fontSize: 11, fill: "#4A5568" }}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 8,
                            border: "1px solid #E2E8F0",
                            fontSize: 12,
                          }}
                        />
                        <Bar
                          dataKey="avg_overall"
                          name="Avg Rating"
                          fill="#3182CE"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                )}
              </Box>
            </Grid>

            {/* Feedback Table */}
            <Box
              bg="white"
              borderRadius="lg"
              borderWidth="1px"
              borderColor="gray.200"
              overflow="hidden"
              shadow="sm"
            >
              <Flex
                justify="space-between"
                align="center"
                p={4}
                borderBottomWidth="1px"
                borderColor="gray.200"
              >
                <Box>
                  <Heading size="sm">Feedback Responses</Heading>
                  <Text fontSize="xs" color="gray.500" mt={1}>
                    {report.feedbackList.length} records
                  </Text>
                </Box>
              </Flex>

              {report.feedbackList.length === 0 ? (
                <Box py={12} textAlign="center">
                  <Text color="gray.500">
                    No feedback found for the selected filters.
                  </Text>
                </Box>
              ) : (
                <Box overflowX="auto">
                  <Table variant="striped" size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        {[
                          "Date",
                          "Patient",
                          "Type",
                          "Department",
                          "Doctor",
                          "Doc.",
                          "Staff",
                          "Clean.",
                          "Wait",
                          "Overall",
                          "Recommend",
                          "Comments",
                        ].map((header) => (
                          <Th
                            key={header}
                            fontSize="xs"
                            fontWeight="bold"
                            color="gray.600"
                            textTransform="uppercase"
                            letterSpacing="wider"
                            whiteSpace="nowrap"
                          >
                            {header}
                          </Th>
                        ))}
                      </Tr>
                    </Thead>
                    <Tbody>
                      {report.feedbackList.map((feedback, idx) => (
                        <Tr key={feedback.id}>
                          <Td
                            whiteSpace="nowrap"
                            fontSize="sm"
                            color="gray.600"
                          >
                            {new Date(feedback.submitted_at).toLocaleDateString(
                              "en-IN",
                            )}
                          </Td>
                          <Td fontWeight="500" fontSize="sm">
                            {feedback.patient_name}
                          </Td>
                          <Td>
                            <Badge
                              colorScheme={
                                feedback.visit_type === "OPD"
                                  ? "blue"
                                  : "purple"
                              }
                              size="sm"
                            >
                              {feedback.visit_type}
                            </Badge>
                          </Td>
                          <Td fontSize="sm" color="gray.600">
                            {feedback.department}
                          </Td>
                          <Td
                            fontSize="sm"
                            color="gray.600"
                            whiteSpace="nowrap"
                          >
                            {feedback.doctor_name}
                          </Td>
                          {[
                            feedback.doctor_rating,
                            feedback.staff_rating,
                            feedback.cleanliness_rating,
                            feedback.waiting_time_rating,
                            feedback.overall_rating,
                          ].map((rating, idx) => (
                            <Td key={idx} textAlign="center">
                              <Badge
                                colorScheme={getRatingColor(rating)}
                                variant="subtle"
                                px={2}
                                py={1}
                                borderRadius="md"
                                fontSize="xs"
                                fontWeight="bold"
                              >
                                {rating}
                              </Badge>
                            </Td>
                          ))}
                          <Td textAlign="center" fontSize="lg">
                            {feedback.recommend ? "👍" : "👎"}
                          </Td>
                          <Td maxW="200px" color="gray.600" fontSize="sm">
                            {feedback.comments ? (
                              <Text noOfLines={2} title={feedback.comments}>
                                {feedback.comments}
                              </Text>
                            ) : (
                              <Text color="gray.400">—</Text>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              )}
            </Box>
          </VStack>
        )}
      </Container>
    </Box>
  );
}
