import React, { useState, useEffect } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Icon,
  Input,
  Select,
  useToast,
  Divider,
  SimpleGrid,
} from "@chakra-ui/react";
import {
  FaChartLine,
  FaFileDownload,
  FaPills,
  FaUndoAlt,
  FaMoneyBillWave,
  FaReceipt,
} from "react-icons/fa";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";

const BaseUrl = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

const PharmacyReports = () => {
  const { user } = useAuth();
  const toast = useToast();
  const hospitalId = user?.hospital_id || 1;

  // Auto-selected Store based on logged-in user
  const {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
  } = usePharmacyStore();

  // Date Filters
  const todayStr = new Date().toISOString().split("T")[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0];
  const [startDate, setStartDate] = useState(firstDayOfMonth);
  const [endDate, setEndDate] = useState(todayStr);

  // Active Report Type: 0 = Daily Sales, 1 = Consumption, 2 = Returns
  const [activeReportType, setActiveReportType] = useState(0);

  // Data States
  const [salesReport, setSalesReport] = useState([]);
  const [consumptionReport, setConsumptionReport] = useState([]);
  const [returnsReport, setReturnsReport] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchReportData();
  }, [activeReportType, hospitalId, selectedStoreId, startDate, endDate]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      if (activeReportType === 0) {
        let url = `${BaseUrl}/pharmacy/reports/daily-sales?hospital_id=${hospitalId}&start_date=${startDate}&end_date=${endDate}`;
        if (selectedStoreId) url += `&store_id=${selectedStoreId}`;
        const res = await axios.get(url);
        if (res.data.success) {
          setSalesReport(res.data.data || []);
        }
      } else if (activeReportType === 1) {
        let url = `${BaseUrl}/pharmacy/reports/medicine-consumption?hospital_id=${hospitalId}&start_date=${startDate}&end_date=${endDate}`;
        if (selectedStoreId) url += `&store_id=${selectedStoreId}`;
        const res = await axios.get(url);
        if (res.data.success) {
          setConsumptionReport(res.data.data || []);
        }
      } else if (activeReportType === 2) {
        let url = `${BaseUrl}/pharmacy/reports/returns?hospital_id=${hospitalId}&start_date=${startDate}&end_date=${endDate}`;
        const res = await axios.get(url);
        if (res.data.success) {
          setReturnsReport(res.data.data || []);
        }
      }
    } catch (err) {
      console.error("Report fetch error:", err);
      toast({ title: "Failed to generate report", status: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    let headers = [];
    let rows = [];
    let filename = "";

    if (activeReportType === 0) {
      headers = ["Sale Date", "Store Name", "Total Bills", "Gross Sales (₹)", "Discounts (₹)", "Taxes (₹)", "Net Sales (₹)", "Paid Bills", "Cash Collected (₹)"];
      rows = salesReport.map((r) => [
        r.sale_date?.split("T")[0],
        `"${r.store_name}"`,
        r.total_bills,
        r.gross_sales,
        r.total_discounts,
        r.total_taxes,
        r.net_sales,
        r.paid_bills_count,
        r.cash_collected,
      ]);
      filename = `pharmacy_sales_${startDate}_to_${endDate}.csv`;
    } else if (activeReportType === 1) {
      headers = ["Medicine Name", "Item Code", "UOM", "Total Units Dispensed", "Total Revenue (₹)", "Prescriptions Served", "Unique Patients"];
      rows = consumptionReport.map((r) => [
        `"${r.item_name}"`,
        r.item_code,
        r.uom_name || "Units",
        r.total_units_dispensed,
        r.total_revenue,
        r.total_prescriptions_served,
        r.unique_patients,
      ]);
      filename = `pharmacy_consumption_${startDate}_to_${endDate}.csv`;
    } else {
      headers = ["Return #", "Dispense Ref #", "Patient UMR", "Reason", "Condition", "Refund Amount (₹)", "Processed By", "Return Date"];
      rows = returnsReport.map((r) => [
        r.return_number,
        r.dispense_number,
        r.umr_no || "N/A",
        `"${r.return_reason}"`,
        r.product_condition,
        r.total_refund_amount,
        `"${r.processed_by_name || "Pharmacist"}"`,
        r.created_at,
      ]);
      filename = `pharmacy_returns_${startDate}_to_${endDate}.csv`;
    }

    if (rows.length === 0) {
      toast({ title: "No data to export", status: "info" });
      return;
    }

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalSalesRevenue = salesReport.reduce((acc, r) => acc + parseFloat(r.net_sales || 0), 0);
  const totalBillsCount = salesReport.reduce((acc, r) => acc + parseInt(r.total_bills || 0, 10), 0);
  const totalUnitsDispensed = consumptionReport.reduce((acc, r) => acc + parseInt(r.total_units_dispensed || 0, 10), 0);
  const totalReturnsAmount = returnsReport.reduce((acc, r) => acc + parseFloat(r.total_refund_amount || 0), 0);

  return (
    <Box p={{ base: "16px", md: "24px" }}>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Pharmacy Analytics & Audit Reports
            </Heading>
            <Flex bg="#e8f0fe" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                ₹{totalSalesRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })} Period Revenue
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Audit daily dispensing sales, top drug consumption reach, and patient return credits
          </Text>
        </Box>

        <HStack spacing="10px">
          {selectedStore && (
            <Flex
              bg="#f0fdf4"
              border="1px solid #bbf7d0"
              borderRadius="6px"
              px="10px"
              h="32px"
              align="center"
              gap="6px"
            >
              <Box w="6px" h="6px" borderRadius="50%" bg="#15803d" />
              <Text fontSize="11.5px" fontWeight="600" color="#15803d">
                {selectedStore.store_name}
              </Text>
            </Flex>
          )}

          {stores.length > 0 && (
            <Select
              size="sm"
              h="32px"
              w="180px"
              fontSize="12px"
              borderRadius="6px"
              borderColor="#e8ecf1"
              bg="white"
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
            >
              <option value="">All Stores</option>
              {stores.map((s) => (
                <option key={s.store_id} value={s.store_id}>{s.store_name}</option>
              ))}
            </Select>
          )}

          <Button
            size="sm"
            h="32px"
            variant="outline"
            borderColor="#e8ecf1"
            fontSize="12px"
            fontWeight="500"
            color="#5f6b7a"
            leftIcon={<FaFileDownload fontSize="10px" />}
            onClick={handleExportCSV}
            _hover={{ bg: "#f8f9fb" }}
          >
            Export CSV
          </Button>
        </HStack>
      </Flex>

      {/* ── KPI Summary Cards ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing="16px" mb="24px">
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="16px">
          <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
            Period Sales Revenue
          </Text>
          <Heading fontSize="20px" fontWeight="600" color="#2c3e50" mt="6px">
            ₹{totalSalesRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </Heading>
          <Text fontSize="11px" color="#7f8c9b" mt="4px">{totalBillsCount} dispensing bills</Text>
        </Box>

        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="16px">
          <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
            Medicines Dispensed
          </Text>
          <Heading fontSize="20px" fontWeight="600" color="#2c3e50" mt="6px">
            {totalUnitsDispensed.toLocaleString()} units
          </Heading>
          <Text fontSize="11px" color="#7f8c9b" mt="4px">Total units consumed</Text>
        </Box>

        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="16px">
          <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
            Returns & Credit Notes
          </Text>
          <Heading fontSize="20px" fontWeight="600" color="#b45309" mt="6px">
            ₹{totalReturnsAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </Heading>
          <Text fontSize="11px" color="#7f8c9b" mt="4px">{returnsReport.length} return transactions</Text>
        </Box>

        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="16px">
          <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
            Net Cash Collected
          </Text>
          <Heading fontSize="20px" fontWeight="600" color="#15803d" mt="6px">
            ₹{salesReport.reduce((acc, r) => acc + parseFloat(r.cash_collected || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </Heading>
          <Text fontSize="11px" color="#7f8c9b" mt="4px">Direct counter collection</Text>
        </Box>
      </SimpleGrid>

      {/* ── Report Type Selector & Date Filter (Patients.jsx Style) ── */}
      <Flex
        mb="16px"
        bg="white"
        p="12px 16px"
        borderRadius="8px"
        border="1px solid #e8ecf1"
        justify="space-between"
        align="center"
        flexWrap="wrap"
        gap="12px"
      >
        <Flex gap="6px" align="center" flexWrap="wrap">
          <Button
            size="sm"
            h="30px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg={activeReportType === 0 ? "#1a73e8" : "transparent"}
            color={activeReportType === 0 ? "white" : "#5f6b7a"}
            _hover={{ bg: activeReportType === 0 ? "#1557b0" : "#f8f9fb" }}
            onClick={() => setActiveReportType(0)}
          >
            Daily Pharmacy Sales
          </Button>

          <Button
            size="sm"
            h="30px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg={activeReportType === 1 ? "#1a73e8" : "transparent"}
            color={activeReportType === 1 ? "white" : "#5f6b7a"}
            _hover={{ bg: activeReportType === 1 ? "#1557b0" : "#f8f9fb" }}
            onClick={() => setActiveReportType(1)}
          >
            Medicine Consumption & Reach
          </Button>

          <Button
            size="sm"
            h="30px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg={activeReportType === 2 ? "#1a73e8" : "transparent"}
            color={activeReportType === 2 ? "white" : "#5f6b7a"}
            _hover={{ bg: activeReportType === 2 ? "#1557b0" : "#f8f9fb" }}
            onClick={() => setActiveReportType(2)}
          >
            Returns & Credit Notes Audit
          </Button>
        </Flex>

        <HStack spacing="10px">
          <HStack spacing="4px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b">From:</Text>
            <Input
              type="date"
              size="sm"
              h="30px"
              w="135px"
              fontSize="11.5px"
              borderRadius="6px"
              borderColor="#e8ecf1"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </HStack>

          <HStack spacing="4px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b">To:</Text>
            <Input
              type="date"
              size="sm"
              h="30px"
              w="135px"
              fontSize="11.5px"
              borderRadius="6px"
              borderColor="#e8ecf1"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </HStack>

          <Button size="sm" h="30px" bg="#1a73e8" color="white" fontSize="11.5px" onClick={fetchReportData}>
            Apply
          </Button>
        </HStack>
      </Flex>

      {/* ── Report Table (Patients.jsx Style) ── */}
      <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
        {activeReportType === 0 ? (
          salesReport.length === 0 ? (
            <Box textAlign="center" py="48px">
              <Icon as={FaChartLine} boxSize="36px" color="#d0d5dd" mb="12px" />
              <Heading fontSize="14px" fontWeight="600" color="#2c3e50">No Sales Recorded for Selected Range</Heading>
            </Box>
          ) : (
            <Table variant="simple" size="sm">
              <Thead>
                <Tr bg="#fafbfc">
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Sale Date
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Store Location
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Bills Count
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Gross (₹)
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Discounts (₹)
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Taxes (₹)
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Net Sales (₹)
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Cash Collected (₹)
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {salesReport.map((row, idx) => (
                  <Tr key={idx} _hover={{ bg: "#f8f9fb" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                    <Td py="10px" pl="16px">
                      <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                        {new Date(row.sale_date).toLocaleDateString()}
                      </Text>
                    </Td>
                    <Td py="10px" fontSize="12px" color="#5f6b7a">{row.store_name}</Td>
                    <Td py="10px" isNumeric fontSize="12px" fontWeight="600">{row.total_bills}</Td>
                    <Td py="10px" isNumeric fontSize="11.5px">₹{parseFloat(row.gross_sales || 0).toFixed(2)}</Td>
                    <Td py="10px" isNumeric fontSize="11.5px" color="#dc2626">-₹{parseFloat(row.total_discounts || 0).toFixed(2)}</Td>
                    <Td py="10px" isNumeric fontSize="11.5px">₹{parseFloat(row.total_taxes || 0).toFixed(2)}</Td>
                    <Td py="10px" isNumeric fontSize="12px" fontWeight="600" color="#1a73e8">
                      ₹{parseFloat(row.net_sales || 0).toFixed(2)}
                    </Td>
                    <Td py="10px" isNumeric fontSize="12px" fontWeight="600" color="#15803d">
                      ₹{parseFloat(row.cash_collected || 0).toFixed(2)}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )
        ) : activeReportType === 1 ? (
          consumptionReport.length === 0 ? (
            <Box textAlign="center" py="48px">
              <Icon as={FaPills} boxSize="36px" color="#d0d5dd" mb="12px" />
              <Heading fontSize="14px" fontWeight="600" color="#2c3e50">No Consumption Data for Selected Range</Heading>
            </Box>
          ) : (
            <Table variant="simple" size="sm">
              <Thead>
                <Tr bg="#fafbfc">
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Medicine Name
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Item Code
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    UOM
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Units Dispensed
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Revenue Generated
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Prescriptions
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Unique Patients
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {consumptionReport.map((row, idx) => (
                  <Tr key={idx} _hover={{ bg: "#f8f9fb" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                    <Td py="10px" pl="16px">
                      <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">{row.item_name}</Text>
                    </Td>
                    <Td py="10px" fontSize="11.5px" color="#7f8c9b">{row.item_code}</Td>
                    <Td py="10px" fontSize="11.5px">{row.uom_name || "Units"}</Td>
                    <Td py="10px" isNumeric fontSize="12px" fontWeight="600">{row.total_units_dispensed}</Td>
                    <Td py="10px" isNumeric fontSize="12px" fontWeight="600" color="#1a73e8">₹{parseFloat(row.total_revenue || 0).toFixed(2)}</Td>
                    <Td py="10px" isNumeric fontSize="11.5px">{row.total_prescriptions_served}</Td>
                    <Td py="10px" isNumeric fontSize="11.5px" fontWeight="600">{row.unique_patients}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )
        ) : (
          returnsReport.length === 0 ? (
            <Box textAlign="center" py="48px">
              <Icon as={FaUndoAlt} boxSize="36px" color="#d0d5dd" mb="12px" />
              <Heading fontSize="14px" fontWeight="600" color="#2c3e50">No Return Events for Selected Range</Heading>
            </Box>
          ) : (
            <Table variant="simple" size="sm">
              <Thead>
                <Tr bg="#fafbfc">
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Return Ref #
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Dispense #
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Patient / UMR
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Return Reason
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                    Refund Amount
                  </Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                    Date
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {returnsReport.map((row) => (
                  <Tr key={row.return_id} _hover={{ bg: "#f8f9fb" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                    <Td py="10px" pl="16px">
                      <Text fontSize="12.5px" fontWeight="600" color="#1a73e8">{row.return_number}</Text>
                    </Td>
                    <Td py="10px" fontSize="12px">{row.dispense_number}</Td>
                    <Td py="10px" fontSize="12px">
                      {row.first_name ? `${row.first_name} ${row.last_name || ""}` : "OTC"} ({row.umr_no || "N/A"})
                    </Td>
                    <Td py="10px" fontSize="12px" color="#5f6b7a">{row.return_reason}</Td>
                    <Td py="10px" isNumeric fontSize="12px" fontWeight="600" color="#1a73e8">
                      ₹{parseFloat(row.total_refund_amount || 0).toFixed(2)}
                    </Td>
                    <Td py="10px" fontSize="11.5px" color="#7f8c9b">{new Date(row.created_at).toLocaleDateString()}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )
        )}
      </Box>
    </Box>
  );
};

export default PharmacyReports;
