// AnalyticsDashboard.jsx
import React, { useEffect, useState, useRef } from 'react';
import {
  Box, Grid, Heading, VStack, HStack, Card, CardBody, Text, Button, Spinner,
  Center, Badge, useToast, Alert, AlertIcon,
} from "@chakra-ui/react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend,
} from '../../../components/rechartsCompat';
import { FiRefreshCw } from 'react-icons/fi';
import { analyticsAPI } from '../../../utils/api.js';

const COLORS = ["var(--hx-ink, #111111)", "#A39AF5", "#A6E89B", "#666670", "#D4D0FA", "#D6F4D1"];

const KPI = ({ label, value, sub }) => (
  <Card bg="white" shadow="sm">
    <CardBody>
      <Text fontSize="sm" color="gray.600">{label}</Text>
      <Text fontSize="2xl" fontWeight="bold" color="gray.800">{value}</Text>
      {sub && <Text fontSize="sm" color="gray.500">{sub}</Text>}
    </CardBody>
  </Card>
);

const EmptyChart = ({ height = 300 }) => (
  <Center h={`${height}px`} color="gray.400">
    <Text fontSize="sm">No data available</Text>
  </Center>
);

const AnalyticsDashboard = () => {
  const toast = useToast();
  const isMounted = useRef(true);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [summary, setSummary] = useState({
    total_stock_value: 0,
    total_items_in_stock: 0,
    expired_batches: 0,
    near_expiry_batches: 0,
    non_moving_count: 0,
    low_stock_count: 0,
  });
  const [catData, setCatData] = useState([]);
  const [storeData, setStoreData] = useState([]);
  const [fastMoving, setFastMoving] = useState([]);
  const [nonMoving, setNonMoving] = useState([]);
  const [monthlyGRN, setMonthlyGRN] = useState([]);
  const [monthlyIssues, setMonthlyIssues] = useState([]);

  const loadAll = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [sumRes, catRes, storeRes, fastRes, nonRes, grnRes, issueRes] = await Promise.all([
        analyticsAPI.getAnalyticsSummary(),
        analyticsAPI.getCategoryStockValue(),
        analyticsAPI.getStoreStockValue(),
        analyticsAPI.getTopFastMoving(),
        analyticsAPI.getTopNonMoving(),
        analyticsAPI.getMonthlyGRN(),
        analyticsAPI.getMonthlyIssues(),
      ]);

      if (!isMounted.current) return;

      setSummary(sumRes.data?.data || {});
      setCatData(catRes.data?.data || []);
      setStoreData(storeRes.data?.data || []);
      setFastMoving(fastRes.data?.data || []);
      setNonMoving(nonRes.data?.data || []);
      setMonthlyGRN(grnRes.data?.data || []);
      setMonthlyIssues(issueRes.data?.data || []);
    } catch (err) {
      console.error("Analytics load error", err);
      if (!isMounted.current) return;
      setLoadError(true);
      toast({
        title: "Failed to load analytics",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "top",
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    loadAll();
    return () => { isMounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <Center h="60vh">
        <VStack>
          <Spinner size="lg" />
          <Text>Loading analytics...</Text>
        </VStack>
      </Center>
    );
  }

  const safeArray = (x) => Array.isArray(x) ? x : [];

  const catChart = safeArray(catData).map(d => ({
    name: d.category_name,
    value: Number(d.stock_value || 0),
  }));

  const storeChart = safeArray(storeData).map(d => ({
    name: d.store_name,
    value: Number(d.stock_value || 0),
  }));

  const fastChart = safeArray(fastMoving);

  // Normalize null days_since_issue so recharts never receives null
  const nonChart = safeArray(nonMoving).map(d => ({
    ...d,
    days_since_issue: Number(d.days_since_issue || 0),
  }));

  // Merge GRN + Issues by month key — safe even if array lengths differ
  const grnArr = safeArray(monthlyGRN);
  const issuesArr = safeArray(monthlyIssues);
  const issuesMap = Object.fromEntries(
    issuesArr.map(i => [i.month, Number(i.total_issued_qty || 0)])
  );
  const monthlyCombined = grnArr.map(g => ({
    month: g.month,
    grn: Number(g.total_accepted_qty || 0),
    issues: issuesMap[g.month] ?? 0,
  }));

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      <VStack align="stretch" spacing={6}>
        <HStack justify="space-between">
          <Heading size="lg">Analytics Dashboard</Heading>
          <HStack>
            <Button
              leftIcon={<FiRefreshCw />}
              onClick={loadAll}
              variant="outline"
              isLoading={loading}
              loadingText="Refreshing"
            >
              Refresh
            </Button>
            <Badge colorScheme="blue">Snapshot</Badge>
          </HStack>
        </HStack>

        {loadError && (
          <Alert status="error" borderRadius="md">
            <AlertIcon />
            Failed to load analytics data. Click Refresh to try again.
          </Alert>
        )}

        {/* KPIs */}
        <Grid templateColumns={["1fr", "repeat(3, 1fr)", "repeat(6, 1fr)"]} gap={4}>
          <KPI label="Total Stock Value" value={`₹ ${Number(summary.total_stock_value || 0).toLocaleString('en-IN')}`} />
          <KPI label="Total Items" value={Number(summary.total_items_in_stock || 0).toLocaleString('en-IN')} />
          <KPI label="Expired Batches" value={summary.expired_batches || 0} />
          <KPI label="Near Expiry" value={summary.near_expiry_batches || 0} />
          <KPI label="Non-Moving" value={summary.non_moving_count || 0} />
          <KPI label="Low Stock" value={summary.low_stock_count || 0} />
        </Grid>

        {/* Category bar + Store pie */}
        <Grid templateColumns={["1fr", "2fr 1fr"]} gap={4}>
          <Card>
            <CardBody>
              <Text fontWeight="600" mb={2}>Category-wise Stock Value</Text>
              {catChart.length === 0 ? <EmptyChart /> : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={catChart}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(v) => `₹ ${Number(v).toLocaleString('en-IN')}`} />
                    <Bar dataKey="value" name="Stock Value">
                      {catChart.map((_, idx) => (
                        <Cell key={`c-${idx}`} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <Text fontWeight="600" mb={2}>Store-wise Stock Value</Text>
              {storeChart.length === 0 ? <EmptyChart /> : (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie data={storeChart} dataKey="value" nameKey="name" outerRadius={80} label>
                      {storeChart.map((_, idx) => (
                        <Cell key={`s-${idx}`} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => `₹ ${Number(v).toLocaleString('en-IN')}`} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardBody>
          </Card>
        </Grid>

        {/* Fast moving & Non-moving */}
        <Grid templateColumns={["1fr", "1fr 1fr"]} gap={4}>
          <Card>
            <CardBody>
              <Text fontWeight="600" mb={2}>Fast Moving (30 Days)</Text>
              {fastChart.length === 0 ? <EmptyChart height={250} /> : (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={fastChart}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="item_name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="issued_qty" fill="#63B3ED" name="Issued Qty" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <Text fontWeight="600" mb={2}>Top Non-Moving</Text>
              {nonChart.length === 0 ? <EmptyChart height={250} /> : (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={nonChart}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="item_name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="days_since_issue" fill="#FC8181" name="Days Since Issue" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardBody>
          </Card>
        </Grid>

        {/* Monthly Trends */}
        <Card>
          <CardBody>
            <Text fontWeight="600" mb={2}>Monthly GRN vs Issues</Text>
            {monthlyCombined.length === 0 ? <EmptyChart /> : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={monthlyCombined}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="grn" stroke="#4FD1C5" name="GRN Received" dot={false} />
                  <Line type="monotone" dataKey="issues" stroke="#63B3ED" name="Issues" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardBody>
        </Card>

        {/* Quick links */}
        {/* <Grid templateColumns={["1fr", "1fr 1fr"]} gap={4}>
          <Card>
            <CardBody>
              <Text fontWeight="600" mb={2}>Low Stock (Top 5)</Text>
              <Text color="gray.500">View full Reorder Level report.</Text>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <Text fontWeight="600" mb={2}>Near Expiry (Top 5)</Text>
              <Text color="gray.500">View full Expiry report.</Text>
            </CardBody>
          </Card>
        </Grid> */}
      </VStack>
    </Box>
  );
};

export default AnalyticsDashboard;
