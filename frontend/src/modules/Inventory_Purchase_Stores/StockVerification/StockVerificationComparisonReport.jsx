import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  Box,
  Card,
  CardBody,
  Flex,
  Heading,
  Select,
  Text,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  VStack,
  HStack,
  Spinner,
  useToast,
  IconButton,
  Tooltip,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  Container,
  Alert,
  AlertIcon,
  SimpleGrid,
  useColorModeValue,
  Tag,
  TagLabel,
  TagLeftIcon,
} from "@chakra-ui/react";
import {
  ChevronDownIcon,
  RepeatIcon,
  CalendarIcon,
  CheckCircleIcon,
  WarningIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  MinusIcon,
  DownloadIcon,
} from "@chakra-ui/icons";
import { FiPackage, FiActivity, FiHome } from "react-icons/fi";
import { stockVerificationAPI, storeMasterAPI } from "../../../utils/api";

const StockVerificationComparisonReport = () => {
  const toast = useToast();
  const isMounted = useRef(true);
  const [loading, setLoading] = useState(false);
  const [stores, setStores] = useState([]);
  const [selectedStore, setSelectedStore] = useState("");
  const [verifications, setVerifications] = useState([]);
  const [currentSV, setCurrentSV] = useState("");
  const [previousSV, setPreviousSV] = useState("");
  const [comparison, setComparison] = useState([]);

  // Color mode values for better theming
  const cardBg = useColorModeValue("white", "gray.800");
  const headerBg = useColorModeValue("blue.50", "blue.900");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  // Calculate summary statistics
  const summaryStats = useMemo(() => {
    if (!comparison.length) return null;
    
    const improved = comparison.filter(item => Math.abs(item.cur_variance) < Math.abs(item.prev_variance)).length;
    const worsened = comparison.filter(item => Math.abs(item.cur_variance) > Math.abs(item.prev_variance)).length;
    const unchanged = comparison.filter(item => Math.abs(item.cur_variance) === Math.abs(item.prev_variance)).length;
    const totalVarianceReduction = comparison.reduce((sum, item) => sum + (Math.abs(item.prev_variance) - Math.abs(item.cur_variance)), 0);
    
    return {
      totalItems: comparison.length,
      improved,
      worsened,
      unchanged,
      totalVarianceReduction,
      improvementRate: ((improved / comparison.length) * 100).toFixed(1)
    };
  }, [comparison]);

  useEffect(() => {
    isMounted.current = true;
    loadStores();
    return () => { isMounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedStore) {
      // Clear stale state from previous store before loading new data
      setVerifications([]);
      setCurrentSV("");
      setPreviousSV("");
      setComparison([]);
      loadVerifications(selectedStore);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStore]);

  useEffect(() => {
    if (currentSV && previousSV) loadItems(currentSV, previousSV);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSV, previousSV]);

  const loadStores = async () => {
    try {
      const res = await storeMasterAPI.getAllStores();
      if (!isMounted.current) return;
      setStores(
        res.data?.data || res.data?.stores || (Array.isArray(res.data) ? res.data : []) || []
      );
    } catch {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load stores",
        status: "error",
        duration: 3000,
        position: "top-right",
      });
    }
  };

  const loadVerifications = async (storeId) => {
    try {
      const res = await stockVerificationAPI.getAll({ store_id: storeId });
      if (!isMounted.current) return;
      const list = res.data?.data || [];
      setVerifications(list);

      if (list.length >= 2) {
        setCurrentSV(String(list[0].sv_id));
        setPreviousSV(String(list[1].sv_id));
      } else if (list.length === 1) {
        setCurrentSV(String(list[0].sv_id));
        setPreviousSV("");
      }
    } catch {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load verification data",
        status: "error",
        duration: 3000,
        position: "top-right",
      });
    }
  };

  const loadItems = async (curId, prevId) => {
    if (!curId || !prevId) return;
    if (!isMounted.current) return;
    setLoading(true);
    try {
      const [curRes, prevRes] = await Promise.all([
        stockVerificationAPI.getById(curId),
        stockVerificationAPI.getById(prevId),
      ]);
      if (!isMounted.current) return;

      const curItems = curRes.data?.items || [];
      const prevItems = prevRes.data?.items || [];

      generateComparison(curItems, prevItems);
    } catch {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load stock verification details",
        status: "error",
        duration: 3000,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const generateComparison = (cur, prev) => {
    const mapPrev = new Map();
    prev.forEach((it) => mapPrev.set(it.item_id, it));

    const result = cur.map((it) => {
      const p = mapPrev.get(it.item_id) || {
        physical_qty: 0,
        system_qty: 0,
        variance: 0,
      };

      const physicalDiff = Number(it.physical_qty) - Number(p.physical_qty);
      const curVar = Number(it.variance) || 0;
      const prevVar = Number(p.variance) || 0;
      const varianceDiff = curVar - prevVar;

      return {
        item_id: it.item_id,
        item_name: it.item_name,
        specifications: it.specifications,
        item_code: it.item_code,
        uom: it.uom_name || it.uom || "pcs",

        cur_system: it.system_qty,
        prev_system: p.system_qty,

        cur_physical: it.physical_qty,
        prev_physical: p.physical_qty,

        cur_variance: curVar,
        prev_variance: prevVar,

        physical_diff: physicalDiff,
        variance_diff: varianceDiff,

        physical_status: physicalDiff > 0 ? "increase" : physicalDiff < 0 ? "decrease" : "same",
        variance_status:
          Math.abs(curVar) < Math.abs(prevVar) ? "improved" :
          Math.abs(curVar) > Math.abs(prevVar) ? "worsened" : "same",
      };
    });

    // Sort: most-improved first (largest reduction in absolute variance)
    result.sort((a, b) =>
      (Math.abs(b.prev_variance) - Math.abs(b.cur_variance)) -
      (Math.abs(a.prev_variance) - Math.abs(a.cur_variance))
    );

    setComparison(result);
  };

  const exportToCSV = () => {
    if (!comparison.length) return;
    const headers = [
      "Item", "Item Code", "Prev Physical", "Curr Physical", "Diff",
      "Prev Variance", "Curr Variance", "Variance Δ", "Status",
    ];
    const rows = comparison.map((it) => [
      `"${it.item_name || ""}"`,
      `"${it.item_code || ""}"`,
      it.prev_physical,
      it.cur_physical,
      it.physical_diff,
      it.prev_variance,
      it.cur_variance,
      it.variance_diff,
      it.variance_status,
    ].join(","));
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `comparison-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => window.URL.revokeObjectURL(url), 100);
  };

  const getVerificationInfo = (id) => {
    return verifications.find((v) => String(v.sv_id) === String(id));
  };

  const renderVarianceBadge = (value) => {
    let colorScheme = "gray";
    let icon = MinusIcon;
    
    if (value > 0) {
      colorScheme = "red";
      icon = ArrowUpIcon;
    } else if (value < 0) {
      colorScheme = "green";
      icon = ArrowDownIcon;
    }

    return (
      <Badge
        colorScheme={colorScheme}
        px={3}
        py={1}
        borderRadius="full"
        display="flex"
        alignItems="center"
        gap={1}
      >
        <Box as={icon} boxSize={3} />
        {value > 0 ? "+" : ""}{value}
      </Badge>
    );
  };

  const renderItemName = (it) => {
    const specs =
      it.specifications && typeof it.specifications === "object"
        ? Object.values(it.specifications).filter(Boolean).join(" • ")
        : "";
    return (
      <VStack align="start" spacing={1}>
        <Text fontWeight="600">{it.item_name}</Text>
        {specs && (
          <Text fontSize="xs" color="gray.500">
            {specs}
          </Text>
        )}
        <Tag size="sm" variant="subtle" colorScheme="blue">
          <TagLabel>{it.item_code}</TagLabel>
        </Tag>
      </VStack>
    );
  };

  const handleRefresh = () => {
    if (selectedStore) {
      if (currentSV && previousSV) {
        loadItems(currentSV, previousSV);
      } else {
        loadVerifications(selectedStore);
      }
    }
  };

  return (
    <Container maxW="container.xl" py={8}>
      {/* Header */}
      <VStack spacing={6} align="stretch">
        <Flex justify="space-between" align="center">
          <VStack align="start" spacing={2}>
            <Heading size="xl" fontWeight="700">
              Stock Verification Comparison
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Compare inventory accuracy between two verification cycles
            </Text>
          </VStack>
          <HStack>
            <Tooltip label="Refresh data">
              <IconButton
                icon={<RepeatIcon />}
                onClick={handleRefresh}
                aria-label="Refresh"
                size="lg"
                variant="ghost"
                colorScheme="blue"
                isLoading={loading}
              />
            </Tooltip>
            <Tooltip label="Export report">
              <IconButton
                icon={<DownloadIcon />}
                onClick={exportToCSV}
                isDisabled={comparison.length === 0}
                aria-label="Export"
                size="lg"
                variant="outline"
                colorScheme="blue"
              />
            </Tooltip>
          </HStack>
        </Flex>

        {/* Selection Cards */}
        <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={6}>
          {/* Store Selection */}
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
            <CardBody>
              <VStack align="stretch" spacing={4}>
                <HStack>
                  <Box as={FiHome} color="blue.500" boxSize={5} />
                  <Text fontWeight="600">Store Selection</Text>
                </HStack>
                <Select
                  value={selectedStore}
                  onChange={(e) => setSelectedStore(e.target.value)}
                  placeholder="Select a store"
                  size="lg"
                  icon={<ChevronDownIcon />}
                >
                  {stores.map((s) => (
                    <option key={s.store_id} value={s.store_id}>
                      {s.store_name}
                    </option>
                  ))}
                </Select>
              </VStack>
            </CardBody>
          </Card>

          {/* Current Verification */}
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
            <CardBody>
              <VStack align="stretch" spacing={4}>
                <HStack>
                  <CalendarIcon color="green.500" />
                  <Text fontWeight="600">Current Verification</Text>
                </HStack>
                <Select
                  value={currentSV}
                  onChange={(e) => setCurrentSV(e.target.value)}
                  placeholder="Select current verification"
                  size="lg"
                  icon={<ChevronDownIcon />}
                  isDisabled={!selectedStore}
                >
                  {verifications.map((v) => (
                    <option key={v.sv_id} value={v.sv_id}>
                      SV#{v.sv_id} • {v.verification_date?.slice(0, 10)}
                    </option>
                  ))}
                </Select>
                {currentSV && (
                  <Text fontSize="sm" color="gray.600">
                    Selected: {getVerificationInfo(currentSV)?.verification_date?.slice(0, 10)}
                  </Text>
                )}
              </VStack>
            </CardBody>
          </Card>

          {/* Previous Verification */}
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
            <CardBody>
              <VStack align="stretch" spacing={4}>
                <HStack>
                  <CalendarIcon color="orange.500" />
                  <Text fontWeight="600">Previous Verification</Text>
                </HStack>
                <Select
                  value={previousSV}
                  onChange={(e) => setPreviousSV(e.target.value)}
                  placeholder="Select previous verification"
                  size="lg"
                  icon={<ChevronDownIcon />}
                  isDisabled={!selectedStore || verifications.length < 2}
                >
                  {verifications
                    .filter((v) => String(v.sv_id) !== String(currentSV))
                    .map((v) => (
                      <option key={v.sv_id} value={v.sv_id}>
                        SV#{v.sv_id} • {v.verification_date?.slice(0, 10)}
                      </option>
                    ))}
                </Select>
                {previousSV && (
                  <Text fontSize="sm" color="gray.600">
                    Selected: {getVerificationInfo(previousSV)?.verification_date?.slice(0, 10)}
                  </Text>
                )}
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Summary Stats */}
        {summaryStats && (
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
            <CardBody>
              <SimpleGrid columns={{ base: 2, md: 4, lg: 5 }} spacing={6}>
                <Stat>
                  <StatLabel>Total Items</StatLabel>
                  <StatNumber fontSize="3xl">{summaryStats.totalItems}</StatNumber>
                  <StatHelpText>
                    <Box as={FiPackage} display="inline" mr={1} />
                    Compared items
                  </StatHelpText>
                </Stat>

                <Stat>
                  <StatLabel>Improved</StatLabel>
                  <StatNumber fontSize="3xl" color="green.500">
                    {summaryStats.improved}
                  </StatNumber>
                  <StatHelpText>
                    <StatArrow type="increase" />
                    {summaryStats.improvementRate}%
                  </StatHelpText>
                </Stat>

                <Stat>
                  <StatLabel>Worsened</StatLabel>
                  <StatNumber fontSize="3xl" color="red.500">
                    {summaryStats.worsened}
                  </StatNumber>
                  <StatHelpText>
                    <StatArrow type="decrease" />
                    Need attention
                  </StatHelpText>
                </Stat>

                <Stat>
                  <StatLabel>Unchanged</StatLabel>
                  <StatNumber fontSize="3xl" color="gray.500">
                    {summaryStats.unchanged}
                  </StatNumber>
                  <StatHelpText>No variance change</StatHelpText>
                </Stat>

                <Stat>
                  <StatLabel>Variance Reduction</StatLabel>
                  <StatNumber fontSize="3xl" color="blue.500">
                    {summaryStats.totalVarianceReduction}
                  </StatNumber>
                  <StatHelpText>
                    <Box as={FiActivity} display="inline" mr={1} />
                    Overall improvement
                  </StatHelpText>
                </Stat>
              </SimpleGrid>
            </CardBody>
          </Card>
        )}

        {/* Comparison Table */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" overflow="hidden">
          <CardBody p={0}>
            <Box overflow="hidden">
              <Box bg={headerBg} px={6} py={4} borderBottom="1px" borderColor={borderColor}>
                <Heading size="md">Item Comparison Details</Heading>
                <Text fontSize="sm" color="gray.600" mt={1}>
                  Physical count and variance comparison between selected verifications
                </Text>
              </Box>
              
              {loading ? (
                <Flex justify="center" align="center" minH="400px">
                  <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600">Loading comparison data...</Text>
                  </VStack>
                </Flex>
              ) : comparison.length === 0 ? (
                <Flex justify="center" align="center" minH="400px">
                  <VStack spacing={4}>
                    <Alert status="info" variant="subtle" borderRadius="md">
                      <AlertIcon />
                      Select a store and two verifications to view comparison
                    </Alert>
                  </VStack>
                </Flex>
              ) : (
                <Box overflowX="auto">
                  <Table variant="simple" size="md">
                    <Thead>
                      <Tr bg={hoverBg}>
                        <Th width="30%" pl={6}>Item Details</Th>
                        <Th isNumeric>Prev Physical</Th>
                        <Th isNumeric>Curr Physical</Th>
                        <Th isNumeric>Difference</Th>
                        <Th isNumeric>Prev Variance</Th>
                        <Th isNumeric>Curr Variance</Th>
                        <Th isNumeric>Variance Δ</Th>
                        <Th isNumeric>Status</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {comparison.map((it, idx) => (
                        <Tr
                          key={it.item_id ?? idx}
                          _hover={{ bg: hoverBg }}
                          borderBottom="1px"
                          borderColor={borderColor}
                        >
                          <Td pl={6} py={4}>{renderItemName(it)}</Td>
                          
                          <Td isNumeric fontWeight="500">
                            {it.prev_physical} <Text as="span" fontSize="xs" color="gray.500">{it.uom}</Text>
                          </Td>
                          
                          <Td isNumeric fontWeight="600">
                            {it.cur_physical} <Text as="span" fontSize="xs" color="gray.500">{it.uom}</Text>
                          </Td>
                          
                          <Td isNumeric>
                            {renderVarianceBadge(it.physical_diff)}
                          </Td>
                          
                          <Td isNumeric>
                            <Badge
                              colorScheme={it.prev_variance === 0 ? "green" : Math.abs(it.prev_variance) > 10 ? "red" : "orange"}
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              {it.prev_variance}
                            </Badge>
                          </Td>
                          
                          <Td isNumeric>
                            <Badge
                              colorScheme={it.cur_variance === 0 ? "green" : Math.abs(it.cur_variance) > 10 ? "red" : "orange"}
                              px={3}
                              py={1}
                              borderRadius="full"
                              fontWeight="600"
                            >
                              {it.cur_variance}
                            </Badge>
                          </Td>
                          
                          <Td isNumeric>
                            <Badge
                              colorScheme={it.variance_status === "improved" ? "green" : it.variance_status === "worsened" ? "red" : "gray"}
                              px={3}
                              py={1}
                              borderRadius="full"
                              variant="subtle"
                            >
                              {it.variance_diff > 0 ? "+" : ""}{it.variance_diff}
                            </Badge>
                          </Td>
                          
                          <Td isNumeric>
                            {it.variance_status === "improved" ? (
                              <Tag colorScheme="green" size="md" borderRadius="full">
                                <TagLeftIcon as={CheckCircleIcon} />
                                <TagLabel>Improved</TagLabel>
                              </Tag>
                            ) : it.variance_status === "worsened" ? (
                              <Tag colorScheme="red" size="md" borderRadius="full">
                                <TagLeftIcon as={WarningIcon} />
                                <TagLabel>Worsened</TagLabel>
                              </Tag>
                            ) : (
                              <Tag colorScheme="gray" size="md" borderRadius="full">
                                <TagLabel>Same</TagLabel>
                              </Tag>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              )}
            </Box>
          </CardBody>
        </Card>

        {/* Legend */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardBody>
            <Heading size="sm" mb={4}>Legend</Heading>
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
              <HStack>
                <Badge colorScheme="green" px={3} py={1} borderRadius="full">Green</Badge>
                <Text fontSize="sm">Variance improved or decreased</Text>
              </HStack>
              <HStack>
                <Badge colorScheme="red" px={3} py={1} borderRadius="full">Red</Badge>
                <Text fontSize="sm">Variance worsened or increased</Text>
              </HStack>
              <HStack>
                <Badge colorScheme="orange" px={3} py={1} borderRadius="full">Orange</Badge>
                <Text fontSize="sm">Small variance</Text>
              </HStack>
              <HStack>
                <Badge colorScheme="gray" px={3} py={1} borderRadius="full">Gray</Badge>
                <Text fontSize="sm">No change</Text>
              </HStack>
            </SimpleGrid>
          </CardBody>
        </Card>
      </VStack>
    </Container>
  );
};

export default StockVerificationComparisonReport;