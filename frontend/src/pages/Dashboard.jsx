import { Link } from 'react-router-dom';
import { RefreshCw, Users } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Flex, SimpleGrid,
  Spinner, useToast, Progress, Table, Thead, Tbody, Tr, Th, Td,
  TableContainer, Icon, Divider
} from '@chakra-ui/react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { 
  FiUsers, FiActivity, FiBriefcase, FiDollarSign, FiTrendingUp, 
  FiPieChart, FiBarChart2, FiTag, FiCalendar, FiClock, FiAlertCircle
} from 'react-icons/fi';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend 
} from 'recharts';

const BaseUrl = import.meta.env.VITE_API_URL;

// Default state for My Clinic Today if API returns 404 (No records found)
const getDefaultMyClinicData = () => ({
  stats: {
    total_visits: 0,
    total_patients: 0,
    departments: [],
    visit_types: { new: 0, followup: 0 },
    follow_up_stats: {
      total_follow_ups_today: 0,
      shown_as_follow_up: 0,
      visit_date_today: 0
    }
  },
  count: 0,
  data: []
});

// Custom Tooltip for Recharts to match the EMR theme
const CustomChartTooltip = ({ active, payload, label, formatter, labelFormatter }) => {
  if (active && payload && payload.length) {
    return (
      <Box bg="white" p="10px" border="1px solid #e8ecf1" borderRadius="6px" boxShadow="md">
        {label && <Text fontSize="11px" color="#7f8c9b" fontWeight="600" mb="4px">{labelFormatter ? labelFormatter(label) : label}</Text>}
        {payload.map((entry, index) => (
          <Text key={index} fontSize="12px" color="#2c3e50" fontWeight="500">
            {entry.name}: {formatter ? formatter(entry.value) : entry.value}
          </Text>
        ))}
      </Box>
    );
  }
  return null;
};

const ComprehensiveDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.employee_id || user?.id;
  const role = user?.role;
  const toast = useToast();

  // Admin check (case-insensitive)
  const isAdmin = role?.toLowerCase() === 'admin' || role?.toLowerCase() === 'super admin';

  const [loading, setLoading] = useState(true);
  const [patientData, setPatientData] = useState(null);
  const [employeeData, setEmployeeData] = useState(null);
  const [billingData, setBillingData] = useState(null);
  const [myClinicData, setMyClinicData] = useState(getDefaultMyClinicData());
  const [refresh, setRefresh] = useState(0);
  const [dashboardAccess, setDashboardAccess] = useState([]);

  useEffect(() => {
    const fetchAllData = async () => {
      if (!hospitalId) return;
      setLoading(true);
      try {
        const endpoints = [
          axios.get(`${BaseUrl}/patients/analytics?hospital_id=${hospitalId}`),
          axios.get(`${BaseUrl}/employees/analytics?hospital_id=${hospitalId}`),
          axios.get(`${BaseUrl}/new-billing/invoice-statistics?hospital_id=${hospitalId}`)
        ];

        // Fetch My Clinic Data only if the user has an employee ID
        if (employeeId) {
          endpoints.push(axios.get(`${BaseUrl}/preferred-departments/preferred-employee/${employeeId}?hospital_id=${hospitalId}`));
        }

        // Fetch Dashboard Access rules if the user is NOT an admin
        if (!isAdmin) {
          endpoints.push(axios.get(`${BaseUrl}/dashboard-access?hospital_id=${hospitalId}`));
        }

        const responses = await Promise.allSettled(endpoints);

        if (responses[0].status === 'fulfilled' && responses[0].value.data.success) setPatientData(responses[0].value.data.data);
        if (responses[1].status === 'fulfilled' && responses[1].value.data.success) setEmployeeData(responses[1].value.data.data);
        if (responses[2].status === 'fulfilled' && responses[2].value.data.success) setBillingData(responses[2].value.data.data);
        
        // Handle My Clinic Data (or fallback to zeros if 404)
        if (responses[3] && responses[3].status === 'fulfilled' && responses[3].value.data.success) {
          setMyClinicData(responses[3].value.data);
        } else {
          setMyClinicData(getDefaultMyClinicData());
        }

        // Handle Dashboard Access Data
        if (!isAdmin && responses[4] && responses[4].status === 'fulfilled' && responses[4].value.data.success) {
          setDashboardAccess(responses[4].value.data.data || []);
        }

      } catch (error) {
        toast({
          title: 'Error fetching dashboard data',
          description: error.message,
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, [hospitalId, employeeId, isAdmin, toast, refresh]);

  // Helper to check if a non-admin user has valid access to a specific dashboard section
  const hasAccess = (dashboardName) => {
    if (isAdmin) return true; // Admins have access to everything (except My Clinic which is hidden explicitly)
    return dashboardAccess.some(item => item.dashboard_name === dashboardName && item.is_valid);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  };

  // Parse data safely for Recharts
  const sortedBillingTrend = billingData?.daily_summary ? [...billingData.daily_summary].sort((a, b) => new Date(a.date) - new Date(b.date)) : [];
  const sortedPatientTrend = patientData?.trends?.daily_visits ? [...patientData.trends.daily_visits].sort((a, b) => new Date(a.visit_date) - new Date(b.visit_date)) : [];
  
  const genderData = patientData?.patient_demographics?.gender_distribution?.map(g => ({ name: g.gender, value: parseInt(g.count) })) || [];
  const ageData = patientData?.patient_demographics?.age_distribution?.map(a => ({ name: a.age_group, count: parseInt(a.count), percentage: parseFloat(a.percentage) })) || [];
  const empDeptData = employeeData?.distribution?.by_department?.map(d => ({ name: d.department, count: parseInt(d.count) })) || [];
  const visitFreqData = patientData?.visit_analytics?.patient_visit_frequency?.map(v => ({ name: v.visit_frequency, count: parseInt(v.patient_count) })) || [];
  const paymentModeData = billingData ? Object.entries(billingData.payment_modes).map(([key, val]) => ({ name: key.charAt(0).toUpperCase() + key.slice(1), value: val.count })) : [];
  const discountData = billingData?.discount_stats?.filter(d => d.usage_count > 0) || [];

  // Data for My Clinic Today Chart
  const myClinicChartData = [
    { name: 'Assigned', count: myClinicData?.stats?.follow_up_stats?.visit_date_today || 0, fill: '#1a73e8' },
    { name: 'New Visits', count: myClinicData?.stats?.visit_types?.new || 0, fill: '#0d9488' },
    { name: 'Follow-ups', count: myClinicData?.stats?.follow_up_stats?.total_follow_ups_today || 0, fill: '#7c3aed' },
    { name: 'Pending', count: myClinicData?.stats?.follow_up_stats?.shown_as_follow_up || 0, fill: '#ea580c' }
  ];

  const PIE_COLORS = ['#1a73e8', '#0d9488', '#7c3aed', '#ea580c', '#d97706', '#dc2626'];

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F8FAFC">
        <VStack spacing={4}>
          <Spinner size="xl" color="#1a73e8" thickness="4px" />
          <Text color="#7f8c9b" fontSize="md">Loading hospital intelligence...</Text>
        </VStack>
      </Flex>
    );
  }

  // Determine section visibility
  const showMyClinic = !isAdmin && hasAccess('my_clinic_today');
  const showPatientAnalytics = hasAccess('patient_analytics');
  const showWorkforceAnalytics = hasAccess('workforce_analytics');
  const showFinancialAnalytics = hasAccess('financial_billing');

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Container maxW="1760px" p={0}>
        <VStack spacing="24px" align="stretch">
          
          <header className="ws-welcome">
            <div><div className="ws-crumb">Clinical operations <span>/</span> <b>{user?.hospital_name || "Operations dashboard"}</b></div>
            <h1>Welcome, {user?.name || user?.role || "Administrator"}</h1>
            <p>{user?.role} <span>&middot;</span> {new Date().toLocaleDateString(undefined,{dateStyle:"long"})}</p></div>
            <div className="ws-actions"><button className="ws-secondary" onClick={() => setRefresh(n => n+1)}><RefreshCw size={16}/>Refresh</button>
            {isAdmin && <Link className="ws-primary" to="/patients"><Users size={16}/>Manage patients</Link>}</div>
          </header>
          {isAdmin && <div className="ws-metrics">{[
            [FiUsers,"Registered patients",patientData?.summary?.total_patients,"blue", (patientData?.summary?.patients_registered_today ?? 0) + " new today"],
            [FiBriefcase,"Active staff",employeeData?.summary?.active_employees,"purple",(employeeData?.summary?.total_employees ?? 0) + " total registered"],
            [FiActivity,"Visits today",patientData?.summary?.total_visits_today,"green",(patientData?.summary?.new_visits_today ?? 0) + " new visits"],
            [FiDollarSign,"Outstanding balance",billingData ? formatCurrency(billingData.summary?.total_unpaid_amount) : null,"orange",(billingData?.summary?.unpaid_invoices ?? 0) + " unpaid invoices"]
          ].map(([Icon,label,value,tone,detail]) => <article className="ws-metric" key={label}>
            <div><p>{label}</p><strong>{value ?? "\u2014"}</strong></div><span className={"ws-icon "+tone}><Icon size={20}/></span>
            <footer>{value == null ? "Data unavailable" : detail}</footer>
          </article>)}</div>}

          {/* ================= SECTION: MY CLINIC TODAY ================= */}
          {/* Only renders if NOT admin AND user has access */}
          {showMyClinic && (
            <VStack spacing="16px" align="stretch">
              <Flex align="center" gap="10px" mt="8px">
                <Icon as={FiCalendar} color="#dc2626" boxSize={5} />
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">My Clinic Today</Heading>
                <Divider borderColor="#e8ecf1" />
              </Flex>

              <SimpleGrid columns={{ base: 1, lg: 3 }} spacing="16px">
                {/* Left Side: KPI Widgets */}
                <SimpleGrid columns={{ base: 2 }} spacing="16px" gridColumn={{ base: '1', lg: 'span 2' }}>
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                    <Flex justify="space-between" align="start">
                      <Box>
                        <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Assigned Today</Text>
                        <Text fontSize="24px" fontWeight="700" color="#2c3e50" mt="6px">{myClinicData?.stats?.follow_up_stats?.visit_date_today || 0}</Text>
                      </Box>
                      <Icon as={FiUsers} color="#1a73e8" boxSize={5} />
                    </Flex>
                    <Text fontSize="12px" color="#b0b8c4" mt="8px" fontWeight="500">Total patients scheduled</Text>
                  </Box>

                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                    <Flex justify="space-between" align="start">
                      <Box>
                        <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">New Visits</Text>
                        <Text fontSize="24px" fontWeight="700" color="#0d9488" mt="6px">{myClinicData?.stats?.visit_types?.new || 0}</Text>
                      </Box>
                      <Icon as={FiActivity} color="#0d9488" boxSize={5} />
                    </Flex>
                    <Text fontSize="12px" color="#b0b8c4" mt="8px" fontWeight="500">First-time consultations</Text>
                  </Box>

                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                    <Flex justify="space-between" align="start">
                      <Box>
                        <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Follow-ups Today</Text>
                        <Text fontSize="24px" fontWeight="700" color="#7c3aed" mt="6px">{myClinicData?.stats?.follow_up_stats?.total_follow_ups_today || 0}</Text>
                      </Box>
                      <Icon as={FiClock} color="#7c3aed" boxSize={5} />
                    </Flex>
                    <Text fontSize="12px" color="#b0b8c4" mt="8px" fontWeight="500">Scheduled reviews</Text>
                  </Box>

                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                    <Flex justify="space-between" align="start">
                      <Box>
                        <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Pending Follow-ups</Text>
                        <Text fontSize="24px" fontWeight="700" color="#ea580c" mt="6px">{myClinicData?.stats?.follow_up_stats?.shown_as_follow_up || 0}</Text>
                      </Box>
                      <Icon as={FiAlertCircle} color="#ea580c" boxSize={5} />
                    </Flex>
                    <Text fontSize="12px" color="#b0b8c4" mt="8px" fontWeight="500">Requires scheduling</Text>
                  </Box>
                </SimpleGrid>

                {/* Right Side: My Clinic Today Bar Chart */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" mb="16px">Today's Workload Breakdown</Text>
                  <Box h="240px">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={myClinicChartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#7f8c9b' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#7f8c9b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                        <RechartsTooltip content={<CustomChartTooltip />} cursor={{ fill: '#f8f9fb' }} />
                        <Bar dataKey="count" name="Patient Count" radius={[4, 4, 0, 0]} barSize={32} />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </Box>
              </SimpleGrid>
            </VStack>
          )}

          {/* ================= SECTION 1: PATIENT ANALYTICS ================= */}
          {showPatientAnalytics && (
            <VStack spacing="16px" align="stretch">
              <Flex align="center" gap="10px" mt="8px">
                <Icon as={FiUsers} color="#1a73e8" boxSize={5} />
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Patient Analytics</Heading>
                <Divider borderColor="#e8ecf1" />
              </Flex>

              <SimpleGrid columns={{ base: 1, lg: 3 }} spacing="16px">
                {/* Widget: Visit Trend Chart */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm" gridColumn={{ base: '1', lg: 'span 2' }}>
                  <Flex justify="space-between" align="center" mb="16px">
                    <Text fontSize="14px" fontWeight="600" color="#2c3e50">Patient Visit Trends</Text>
                    <HStack spacing="4px"><Box w="8px" h="8px" bg="#1a73e8" borderRadius="2px"></Box><Text fontSize="11px" color="#7f8c9b">Total Visits</Text></HStack>
                  </Flex>
                  <Box h="240px">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={sortedPatientTrend} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1a73e8" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#1a73e8" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                        <XAxis dataKey="visit_date" tick={{ fontSize: 11, fill: '#7f8c9b' }} tickFormatter={formatDate} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#7f8c9b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                        <RechartsTooltip content={<CustomChartTooltip labelFormatter={formatDate} />} />
                        <Area type="monotone" dataKey="total_visits" name="Total Visits" stroke="#1a73e8" strokeWidth={2.5} fillOpacity={1} fill="url(#colorVisits)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                </Box>

                {/* Widget: Gender Donut Chart */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" mb="16px">Gender Demographics</Text>
                  <Box h="240px" display="flex" alignItems="center" justifyContent="center">
                    {genderData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={genderData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={45} paddingAngle={3}>
                            {genderData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#1a73e8' : '#0d9488'} />
                            ))}
                          </Pie>
                          <RechartsTooltip content={<CustomChartTooltip />} />
                          <Legend wrapperStyle={{ fontSize: '12px', color: '#7f8c9b' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : <Text fontSize="12px" color="#b0b8c4">No data available</Text>}
                  </Box>
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="16px">
                {/* Widget: Age Distribution */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" mb="16px">Age Distribution</Text>
                  <VStack spacing="16px" align="stretch" mt="10px">
                    {ageData.length > 0 ? ageData.map((age, index) => (
                      <Box key={index}>
                        <Flex justify="space-between" mb="6px">
                          <Text fontSize="12px" color="#5f6b7a" fontWeight="500">{age.name}</Text>
                          <Text fontSize="12px" color="#2c3e50" fontWeight="600">{age.count} <Text as="span" fontSize="10px" color="#b0b8c4">({age.percentage}%)</Text></Text>
                        </Flex>
                        <Progress value={age.percentage} size="sm" colorScheme="blue" bg="#f0f2f5" borderRadius="full" />
                      </Box>
                    )) : <Text fontSize="12px" color="#b0b8c4">No data available</Text>}
                  </VStack>
                </Box>

                {/* Widget: Patient Visit Frequency */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" mb="16px">Visit Frequency Analysis</Text>
                  <Box h="200px">
                    {visitFreqData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={visitFreqData} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                          <XAxis type="number" tick={{ fontSize: 11, fill: '#7f8c9b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                          <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: '#7f8c9b' }} width={80} axisLine={false} tickLine={false} />
                          <RechartsTooltip content={<CustomChartTooltip />} cursor={{ fill: '#f8f9fb' }} />
                          <Bar dataKey="count" name="Patient Count" fill="#0d9488" radius={[0, 4, 4, 0]} barSize={18} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <Text fontSize="12px" color="#b0b8c4">No data available</Text>}
                  </Box>
                </Box>
              </SimpleGrid>
            </VStack>
          )}

          {/* ================= SECTION 2: WORKFORCE ANALYTICS ================= */}
          {showWorkforceAnalytics && (
            <VStack spacing="16px" align="stretch">
              <Flex align="center" gap="10px" mt="8px">
                <Icon as={FiBriefcase} color="#7c3aed" boxSize={5} />
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Workforce Analytics</Heading>
                <Divider borderColor="#e8ecf1" />
              </Flex>

              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="16px">
                {/* Widget: Staff by Department */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" mb="16px">Staff by Department</Text>
                  <Box h="240px">
                    {empDeptData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={empDeptData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#7f8c9b' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: '#7f8c9b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                          <RechartsTooltip content={<CustomChartTooltip />} cursor={{ fill: '#f8f9fb' }} />
                          <Bar dataKey="count" name="Staff Count" fill="#7c3aed" radius={[4, 4, 0, 0]} barSize={32} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <Text fontSize="12px" color="#b0b8c4">No data available</Text>}
                  </Box>
                </Box>

                {/* Widget: Role Distribution */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" mb="16px">Role Distribution</Text>
                  <VStack spacing="16px" align="stretch" mt="10px">
                    {employeeData?.distribution?.by_role?.map((role, index) => (
                      <Box key={index}>
                        <Flex justify="space-between" mb="6px">
                          <Text fontSize="12px" color="#5f6b7a" fontWeight="500" textTransform="capitalize">{role.role}</Text>
                          <Text fontSize="12px" color="#2c3e50" fontWeight="600">{role.count} <Text as="span" fontSize="10px" color="#b0b8c4">({role.percentage}%)</Text></Text>
                        </Flex>
                        <Progress value={parseFloat(role.percentage)} size="sm" colorScheme="purple" bg="#f0f2f5" borderRadius="full" />
                      </Box>
                    ))}
                  </VStack>
                </Box>
              </SimpleGrid>
            </VStack>
          )}

          {/* ================= SECTION 3: FINANCIAL ANALYTICS ================= */}
          {showFinancialAnalytics && (
            <VStack spacing="16px" align="stretch">
              <Flex align="center" gap="10px" mt="8px">
                <Icon as={FiDollarSign} color="#0d9488" boxSize={5} />
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Financial & Billing Insights</Heading>
                <Divider borderColor="#e8ecf1" />
              </Flex>

              {/* Financial Summary Widgets - Mapped Exactly to API Fields */}
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing="16px">
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                  <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Billed Amount</Text>
                  <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="6px">{formatCurrency(billingData?.summary?.total_billed_amount)}</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="4px">{billingData?.summary?.total_invoices} Total Invoices</Text>
                </Box>
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                  <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Payments Received</Text>
                  <Text fontSize="18px" fontWeight="700" color="#0d9488" mt="6px">{formatCurrency(billingData?.summary?.total_payment_amount)}</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="4px">{billingData?.summary?.total_payments} Transactions</Text>
                </Box>
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                  <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Outstanding Balance</Text>
                  <Text fontSize="18px" fontWeight="700" color="#dc2626" mt="6px">{formatCurrency(billingData?.summary?.total_unpaid_amount)}</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="4px">{billingData?.summary?.unpaid_invoices} Unpaid Invoices</Text>
                </Box>
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="16px" boxShadow="sm">
                  <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Avg Invoice Value</Text>
                  <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="6px">{formatCurrency(billingData?.summary?.avg_invoice_amount)}</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="4px">Collection Eff: {billingData?.summary?.collection_efficiency?.toFixed(0)}%</Text>
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, lg: 3 }} spacing="16px">
                {/* Widget: Revenue Trend Chart */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm" gridColumn={{ base: '1', lg: 'span 2' }}>
                  <Flex justify="space-between" align="center" mb="16px">
                    <Text fontSize="14px" fontWeight="600" color="#2c3e50">Revenue vs Collected (Daily)</Text>
                    <HStack spacing="12px">
                      <HStack spacing="4px"><Box w="8px" h="8px" bg="#1a73e8" borderRadius="2px"></Box><Text fontSize="11px" color="#7f8c9b">Billed</Text></HStack>
                      <HStack spacing="4px"><Box w="8px" h="8px" bg="#0d9488" borderRadius="2px"></Box><Text fontSize="11px" color="#7f8c9b">Collected</Text></HStack>
                    </HStack>
                  </Flex>
                  <Box h="260px">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={sortedBillingTrend} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorPaidChart" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#0d9488" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorBilledChart" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1a73e8" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#1a73e8" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#7f8c9b' }} tickFormatter={formatDate} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#7f8c9b' }} tickFormatter={(val) => `₹${val > 999 ? `${(val/1000).toFixed(0)}k` : val}`} axisLine={false} tickLine={false} />
                        <RechartsTooltip content={<CustomChartTooltip formatter={formatCurrency} labelFormatter={formatDate} />} />
                        <Area type="monotone" dataKey="total_amount" name="Billed Amount" stroke="#1a73e8" strokeWidth={2.5} fillOpacity={1} fill="url(#colorBilledChart)" />
                        <Area type="monotone" dataKey="paid_amount" name="Collected Amount" stroke="#0d9488" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPaidChart)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                </Box>

                {/* Widget: Payment Methods Donut */}
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" mb="16px">Payment Methods</Text>
                  <Box h="260px" display="flex" alignItems="center" justifyContent="center">
                    {paymentModeData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={paymentModeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={45} paddingAngle={3}>
                            {paymentModeData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip content={<CustomChartTooltip />} />
                          <Legend wrapperStyle={{ fontSize: '12px', color: '#7f8c9b' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : <Text fontSize="12px" color="#b0b8c4">No data available</Text>}
                  </Box>
                </Box>
              </SimpleGrid>

              {/* Widget: Discount Utilization Table */}
              <Box bg="white" border="1px solid #e8ecf1" borderRadius="10px" p="20px" boxShadow="sm">
                <Flex align="center" gap="8px" mb="16px">
                  <Icon as={FiTag} color="#7c3aed" boxSize={4} />
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50">Discount Utilization</Text>
                </Flex>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Code</Th>
                        <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Type</Th>
                        <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Usage</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {discountData.length > 0 ? discountData.map((d) => (
                        <Tr key={d.discount_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                          <Td>
                            <Text fontSize="12px" color="#2c3e50" fontWeight="600">{d.discount_code}</Text>
                            <Text fontSize="11px" color="#b0b8c4">{d.discount_name}</Text>
                          </Td>
                          <Td>
                            <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="11px" fontWeight="500" color="#7c3aed">{d.discount_value}% OFF</Text>
                            </Flex>
                          </Td>
                          <Td fontSize="12px" color="#2c3e50" fontWeight="500" textAlign="right">{d.usage_count} times</Td>
                        </Tr>
                      )) : (
                        <Tr><Td colSpan={3} textAlign="center" py="16px"><Text fontSize="12px" color="#7f8c9b">No discounts utilized</Text></Td></Tr>
                      )}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>

            </VStack>
          )}
        </VStack>
      </Container>
    </Box>
  );
};

export default ComprehensiveDashboard;