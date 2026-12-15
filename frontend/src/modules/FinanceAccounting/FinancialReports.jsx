import React, { useEffect, useState } from "react";
import {
  Box,
  Flex,
  Text,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Td,
  SimpleGrid,
  HStack,
  Input,
  useToast,
} from "@chakra-ui/react";
import { FiBarChart2, FiPrinter, FiLock, FiUnlock, FiCalendar } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { financeGet, financePatch, formatINR } from "./financeApi";
import { CleanTh, PageHeader, PageLoader, StatusPill, TableCard } from "./financeUi";

const FinancialReports = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [trialBalance, setTrialBalance] = useState(null);
  const [pnl, setPnl] = useState(null);
  const [balanceSheet, setBalanceSheet] = useState(null);
  const [cashFlow, setCashFlow] = useState(null);
  const [periods, setPeriods] = useState([]);

  const loadReports = async () => {
    try {
      setLoading(true);
      const params = { hospital_id: hospitalId, start_date: startDate || undefined, end_date: endDate || undefined };
      const [tbRes, pnlRes, bsRes, cfRes, perRes] = await Promise.all([
        financeGet("/reports/trial-balance", params),
        financeGet("/reports/profit-and-loss", params),
        financeGet("/reports/balance-sheet", { hospital_id: hospitalId, as_of_date: endDate || undefined }),
        financeGet("/reports/cash-flow", params),
        financeGet("/periods", { hospital_id: hospitalId }),
      ]);

      if (tbRes.success) setTrialBalance(tbRes.data);
      if (pnlRes.success) setPnl(pnlRes.data);
      if (bsRes.success) setBalanceSheet(bsRes.data);
      if (cfRes.success) setCashFlow(cfRes.data);
      if (perRes.success) setPeriods(perRes.data || []);
    } catch (err) {
      toast({ title: "Error loading financial reports", description: err.message, status: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) loadReports();
  }, [hospitalId]);

  const handleToggleLock = async (p) => {
    try {
      const res = await financePatch(`/periods/${p.period_id}/lock`, {
        hospital_id: hospitalId,
        is_locked: !p.is_locked,
      });
      if (res.success) {
        toast({ title: `Period ${!p.is_locked ? "Locked" : "Unlocked"}`, status: "success" });
        loadReports();
      }
    } catch (err) {
      toast({ title: "Failed to toggle period lock", status: "error" });
    }
  };

  if (loading) return <PageLoader label="Generating financial reports…" />;

  return (
    <Box>
      <PageHeader
        title="Financial Reports & Period Controls"
        subtitle="Audited financial statements computed strictly from posted double-entry transactions"
        actions={
          <HStack spacing="8px">
            <Input size="sm" h="32px" w="140px" borderRadius="6px" borderColor="#EFEFEF" bg="white" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input size="sm" h="32px" w="140px" borderRadius="6px" borderColor="#EFEFEF" bg="white" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <Button size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={loadReports}>
              Refresh
            </Button>
            <Button size="sm" h="32px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" variant="outline" borderColor="var(--hx-line-soft)" bg="white" color="var(--hx-ink)" _hover={{ bg: "var(--hx-surface-2)" }} leftIcon={<FiPrinter size={12} />} onClick={() => window.print()}>
              Print
            </Button>
          </HStack>
        }
      />

      <Tabs variant="line" colorScheme="blue">
        <TabList borderBottom="1px solid #EFEFEF" mb="16px">
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiBarChart2 style={{ marginRight: 6 }} /> Trial Balance
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            Profit & Loss A/C
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            Balance Sheet
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            Cash Flow Statement
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiCalendar style={{ marginRight: 6 }} /> Financial Periods
          </Tab>
        </TabList>

        <TabPanels>
          {/* TAB 1: Trial Balance */}
          <TabPanel p="0">
            <Flex justify="space-between" mb="12px" align="center">
              <Text fontSize="13px" fontWeight="600" color="#161616">Trial Balance</Text>
              <StatusPill
                label={trialBalance?.totals?.is_balanced ? "Balanced (Dr = Cr)" : "Out of Balance"}
                tone={trialBalance?.totals?.is_balanced ? "green" : "red"}
              />
            </Flex>
            <TableCard>
              <Table size="sm" variant="simple">
                <Thead>
                  <Tr>
                    <CleanTh pl="16px">Ledger Account</CleanTh>
                    <CleanTh>Group</CleanTh>
                    <CleanTh isNumeric>Opening Dr</CleanTh>
                    <CleanTh isNumeric>Opening Cr</CleanTh>
                    <CleanTh isNumeric>Period Dr</CleanTh>
                    <CleanTh isNumeric>Period Cr</CleanTh>
                    <CleanTh isNumeric>Closing Dr</CleanTh>
                    <CleanTh isNumeric pr="16px">Closing Cr</CleanTh>
                  </Tr>
                </Thead>
                <Tbody>
                  {(trialBalance?.lines || []).map((l) => (
                    <Tr key={l.ledger_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                      <Td py="9px" pl="16px" fontSize="14px" fontWeight="500" color="var(--hx-ink)">{l.ledger_name}</Td>
                      <Td py="9px" fontSize="13px" color="var(--hx-muted)">{l.group_name}</Td>
                      <Td py="9px" isNumeric fontSize="13px">{l.opening_debit > 0 ? formatINR(l.opening_debit) : ""}</Td>
                      <Td py="9px" isNumeric fontSize="13px">{l.opening_credit > 0 ? formatINR(l.opening_credit) : ""}</Td>
                      <Td py="9px" isNumeric fontSize="13px">{l.tx_debit > 0 ? formatINR(l.tx_debit) : ""}</Td>
                      <Td py="9px" isNumeric fontSize="13px">{l.tx_credit > 0 ? formatINR(l.tx_credit) : ""}</Td>
                      <Td py="9px" isNumeric fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">{l.closing_debit > 0 ? formatINR(l.closing_debit) : ""}</Td>
                      <Td py="9px" pr="16px" isNumeric fontSize="13px" fontWeight="600" color="var(--hx-danger)">{l.closing_credit > 0 ? formatINR(l.closing_credit) : ""}</Td>
                    </Tr>
                  ))}
                  <Tr bg="#fafbfc" fontWeight="700">
                    <Td py="10px" pl="16px" colSpan={2} fontSize="13px" color="var(--hx-ink)">GRAND TOTAL</Td>
                    <Td py="10px" isNumeric fontSize="13px">{formatINR(trialBalance?.totals?.opening_debit)}</Td>
                    <Td py="10px" isNumeric fontSize="13px">{formatINR(trialBalance?.totals?.opening_credit)}</Td>
                    <Td py="10px" isNumeric fontSize="13px">{formatINR(trialBalance?.totals?.tx_debit)}</Td>
                    <Td py="10px" isNumeric fontSize="13px">{formatINR(trialBalance?.totals?.tx_credit)}</Td>
                    <Td py="10px" isNumeric fontSize="13px">{formatINR(trialBalance?.totals?.closing_debit)}</Td>
                    <Td py="10px" pr="16px" isNumeric fontSize="13px">{formatINR(trialBalance?.totals?.closing_credit)}</Td>
                  </Tr>
                </Tbody>
              </Table>
            </TableCard>
          </TabPanel>

          {/* TAB 2: Profit & Loss */}
          <TabPanel p="0">
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
              <TableCard>
                <Box px="16px" py="12px" borderBottom="1px solid #EFEFEF" bg="#fafbfc">
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-danger)">Expenses</Text>
                </Box>
                <Table size="sm" variant="simple">
                  <Tbody>
                    {(pnl?.direct_expenses || []).map((e) => (
                      <Tr key={e.ledger_id} borderBottom="1px solid #f0f2f5">
                        <Td py="9px" pl="16px" fontSize="13px" color="var(--hx-ink)">{e.ledger_name} (Direct)</Td>
                        <Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(e.amount)}</Td>
                      </Tr>
                    ))}
                    {(pnl?.operating_expenses || []).map((e) => (
                      <Tr key={e.ledger_id} borderBottom="1px solid #f0f2f5">
                        <Td py="9px" pl="16px" fontSize="13px" color="var(--hx-ink)">{e.ledger_name}</Td>
                        <Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(e.amount)}</Td>
                      </Tr>
                    ))}
                    <Tr bg="#fef2f2" fontWeight="600">
                      <Td py="10px" pl="16px" fontSize="13px" color="var(--hx-danger)">Total Expenses</Td>
                      <Td py="10px" pr="16px" isNumeric fontSize="13px" color="var(--hx-danger)">{formatINR(pnl?.summary?.total_expenses)}</Td>
                    </Tr>
                  </Tbody>
                </Table>
              </TableCard>

              <TableCard>
                <Box px="16px" py="12px" borderBottom="1px solid #EFEFEF" bg="#fafbfc">
                  <Text fontSize="14px" fontWeight="600" color="var(--hxp-green-ink)">Income / Revenue</Text>
                </Box>
                <Table size="sm" variant="simple">
                  <Tbody>
                    {(pnl?.income || []).map((inc) => (
                      <Tr key={inc.ledger_id} borderBottom="1px solid #f0f2f5">
                        <Td py="9px" pl="16px" fontSize="13px" color="var(--hx-ink)">{inc.ledger_name}</Td>
                        <Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(inc.amount)}</Td>
                      </Tr>
                    ))}
                    <Tr bg="#f0fdf4" fontWeight="600">
                      <Td py="10px" pl="16px" fontSize="13px" color="var(--hxp-green-ink)">Total Income</Td>
                      <Td py="10px" pr="16px" isNumeric fontSize="13px" color="var(--hxp-green-ink)">{formatINR(pnl?.summary?.total_income)}</Td>
                    </Tr>
                  </Tbody>
                </Table>
              </TableCard>
            </SimpleGrid>

            <Flex mt="16px" p="14px 16px" bg="white" border="1px solid #EFEFEF" borderRadius="8px" justify="space-between" align="center">
              <Text fontSize="14px" fontWeight="600" color="var(--hx-ink-2)">Net Result for Period</Text>
              <Text fontSize="16px" fontWeight="700" color={Number(pnl?.summary?.net_profit) >= 0 ? "#166534" : "#B91C1C"}>
                Net {Number(pnl?.summary?.net_profit) >= 0 ? "Profit (Surplus)" : "Loss (Deficit)"}: {formatINR(Math.abs(pnl?.summary?.net_profit || 0))}
              </Text>
            </Flex>
          </TabPanel>

          {/* TAB 3: Balance Sheet */}
          <TabPanel p="0">
            <Flex justify="space-between" mb="12px" align="center">
              <Text fontSize="13px" fontWeight="600" color="#161616">Balance Sheet</Text>
              <StatusPill
                label={balanceSheet?.totals?.is_balanced ? "Assets = Liabilities + Equity" : "Unbalanced"}
                tone={balanceSheet?.totals?.is_balanced ? "green" : "red"}
              />
            </Flex>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
              <TableCard>
                <Box px="16px" py="12px" borderBottom="1px solid #EFEFEF" bg="#fafbfc">
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Liabilities & Capital</Text>
                </Box>
                <Table size="sm" variant="simple">
                  <Tbody>
                    {(balanceSheet?.equity || []).map((eq) => (
                      <Tr key={eq.ledger_id} borderBottom="1px solid #f0f2f5">
                        <Td py="9px" pl="16px" fontSize="13px">{eq.ledger_name}</Td>
                        <Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(eq.amount)}</Td>
                      </Tr>
                    ))}
                    <Tr borderBottom="1px solid #f0f2f5">
                      <Td py="9px" pl="16px" fontSize="13px" fontWeight="500">Current Period Profit / Loss</Td>
                      <Td py="9px" pr="16px" isNumeric fontSize="13px" fontWeight="500">{formatINR(balanceSheet?.current_period_profit_loss)}</Td>
                    </Tr>
                    {(balanceSheet?.liabilities || []).map((li) => (
                      <Tr key={li.ledger_id} borderBottom="1px solid #f0f2f5">
                        <Td py="9px" pl="16px" fontSize="13px">{li.ledger_name}</Td>
                        <Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(li.amount)}</Td>
                      </Tr>
                    ))}
                    <Tr bg="#fafbfc" fontWeight="700">
                      <Td py="10px" pl="16px" fontSize="13px">TOTAL LIABILITIES & EQUITY</Td>
                      <Td py="10px" pr="16px" isNumeric fontSize="13px">{formatINR(balanceSheet?.totals?.total_liabilities_and_equity)}</Td>
                    </Tr>
                  </Tbody>
                </Table>
              </TableCard>

              <TableCard>
                <Box px="16px" py="12px" borderBottom="1px solid #EFEFEF" bg="#fafbfc">
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Assets</Text>
                </Box>
                <Table size="sm" variant="simple">
                  <Tbody>
                    {(balanceSheet?.assets || []).map((as) => (
                      <Tr key={as.ledger_id} borderBottom="1px solid #f0f2f5">
                        <Td py="9px" pl="16px" fontSize="13px">{as.ledger_name}</Td>
                        <Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(as.amount)}</Td>
                      </Tr>
                    ))}
                    <Tr bg="#fafbfc" fontWeight="700">
                      <Td py="10px" pl="16px" fontSize="13px">TOTAL ASSETS</Td>
                      <Td py="10px" pr="16px" isNumeric fontSize="13px">{formatINR(balanceSheet?.totals?.total_assets)}</Td>
                    </Tr>
                  </Tbody>
                </Table>
              </TableCard>
            </SimpleGrid>
          </TabPanel>

          {/* TAB 4: Cash Flow */}
          <TabPanel p="0">
            <TableCard>
              <Table size="sm" variant="simple">
                <Thead>
                  <Tr>
                    <CleanTh pl="16px">Cash Flow Category</CleanTh>
                    <CleanTh isNumeric pr="16px">Amount (₹)</CleanTh>
                  </Tr>
                </Thead>
                <Tbody>
                  <Tr borderBottom="1px solid var(--hx-surface-2)"><Td py="9px" pl="16px" fontSize="13px">Cash Inflows from Operating Activities</Td><Td py="9px" pr="16px" isNumeric fontSize="13px" color="var(--hxp-green-ink)">{formatINR(cashFlow?.operating_activities?.inflow)}</Td></Tr>
                  <Tr borderBottom="1px solid var(--hx-surface-2)"><Td py="9px" pl="16px" fontSize="13px">Cash Outflows from Operating Activities</Td><Td py="9px" pr="16px" isNumeric fontSize="13px" color="var(--hx-danger)">({formatINR(cashFlow?.operating_activities?.outflow)})</Td></Tr>
                  <Tr fontWeight="600" bg="var(--hx-surface-2)" borderBottom="1px solid var(--hx-line-soft)"><Td py="10px" pl="16px" fontSize="13px">Net Cash from Operating Activities</Td><Td py="10px" pr="16px" isNumeric fontSize="13px">{formatINR(cashFlow?.operating_activities?.net_operating_cash)}</Td></Tr>
                  <Tr borderBottom="1px solid var(--hx-surface-2)"><Td py="9px" pl="16px" fontSize="13px">Net Cash from Investing Activities</Td><Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(cashFlow?.investing_activities?.net_investing_cash)}</Td></Tr>
                  <Tr borderBottom="1px solid var(--hx-surface-2)"><Td py="9px" pl="16px" fontSize="13px">Net Cash from Financing Activities</Td><Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(cashFlow?.financing_activities?.net_financing_cash)}</Td></Tr>
                  <Tr borderBottom="1px solid var(--hx-surface-2)"><Td py="9px" pl="16px" fontSize="13px" fontWeight="500">Opening Cash & Bank Equivalents</Td><Td py="9px" pr="16px" isNumeric fontSize="13px">{formatINR(cashFlow?.opening_cash_and_equivalents)}</Td></Tr>
                  <Tr bg="var(--hx-accent-soft)" fontWeight="700"><Td py="10px" pl="16px" fontSize="14px" color="var(--hx-ink)">Closing Cash & Bank Equivalents</Td><Td py="10px" pr="16px" isNumeric fontSize="14px" color="var(--hx-ink)">{formatINR(cashFlow?.closing_cash_and_equivalents)}</Td></Tr>
                </Tbody>
              </Table>
            </TableCard>
          </TabPanel>

          {/* TAB 5: Financial Periods */}
          <TabPanel p="0">
            <TableCard>
              <Table size="sm" variant="simple">
                <Thead>
                  <Tr>
                    <CleanTh pl="16px">Financial Period</CleanTh>
                    <CleanTh>Start Date</CleanTh>
                    <CleanTh>End Date</CleanTh>
                    <CleanTh>Status</CleanTh>
                    <CleanTh pr="16px" textAlign="center">Control</CleanTh>
                  </Tr>
                </Thead>
                <Tbody>
                  {periods.map((p) => (
                    <Tr key={p.period_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                      <Td py="10px" pl="16px" fontWeight="500" fontSize="14px" color="var(--hx-ink)">{p.period_name}</Td>
                      <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">{new Date(p.start_date).toLocaleDateString("en-IN")}</Td>
                      <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">{new Date(p.end_date).toLocaleDateString("en-IN")}</Td>
                      <Td py="10px"><StatusPill label={p.is_locked ? "LOCKED" : "OPEN"} tone={p.is_locked ? "red" : "green"} /></Td>
                      <Td py="10px" pr="16px" textAlign="center">
                        <Button size="xs" h="26px" px="10px" borderRadius="6px" fontSize="13px" leftIcon={p.is_locked ? <FiUnlock /> : <FiLock />} color={p.is_locked ? "var(--hxp-green-ink)" : "var(--hx-danger)"} borderColor={p.is_locked ? "var(--hx-success-soft)" : "var(--hx-danger-soft)"} variant="outline" onClick={() => handleToggleLock(p)}>
                          {p.is_locked ? "Unlock" : "Lock Period"}
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableCard>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Box>
  );
};

export default FinancialReports;
