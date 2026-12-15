import React, { useEffect, useState } from "react";
import {
  Box,
  Flex,
  Text,
  Tabs,
  TabList,
  Tab,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Td,
  Select,
  Input,
  FormControl,
  FormLabel,
  HStack,
  Checkbox,
  useToast,
} from "@chakra-ui/react";
import { FiBookOpen, FiDollarSign, FiCreditCard, FiDownload, FiPrinter } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { financeGet, financePost, formatINR, exportTableToCSV } from "./financeApi";
import { CleanTh, EmptyStateCard, PageHeader, PageLoader, StatusPill, TableCard } from "./financeUi";

const BooksAndLedgers = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [tabIndex, setTabIndex] = useState(0);
  const [ledgers, setLedgers] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);

  const [selectedLedgerId, setSelectedLedgerId] = useState("");
  const [selectedBankLedgerId, setSelectedBankLedgerId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const [coaRes, bankRes] = await Promise.all([
          financeGet("/chart-of-accounts", { hospital_id: hospitalId }),
          financeGet("/bank-accounts", { hospital_id: hospitalId }),
        ]);
        if (coaRes.success) {
          const all = coaRes.data.ledgers || [];
          setLedgers(all);
          if (all.length > 0) setSelectedLedgerId(String(all[0].ledger_id));
        }
        if (bankRes.success) {
          const bList = bankRes.data || [];
          setBankAccounts(bList);
          if (bList.length > 0) setSelectedBankLedgerId(String(bList[0].ledger_id));
        }
      } catch (err) {
        toast({ title: "Error loading accounts", status: "error" });
      }
    };
    if (hospitalId) init();
  }, [hospitalId]);

  const fetchStatement = async (mode) => {
    try {
      setLoading(true);
      let res;
      if (mode === 1) {
        res = await financeGet("/cash-book", { hospital_id: hospitalId, start_date: startDate, end_date: endDate });
      } else {
        const targetId = mode === 2 ? selectedBankLedgerId : selectedLedgerId;
        if (!targetId) {
          setStatement(null);
          return;
        }
        res = await financeGet(`/ledgers/${targetId}/statement`, {
          hospital_id: hospitalId,
          start_date: startDate,
          end_date: endDate,
        });
      }
      if (res?.success) setStatement(res.data);
    } catch (err) {
      toast({ title: "Error loading statement", description: err.message, status: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) fetchStatement(tabIndex);
  }, [tabIndex, selectedLedgerId, selectedBankLedgerId, hospitalId]);

  const handleToggleReconcile = async (tx) => {
    const newState = !tx.is_reconciled;
    let ref = tx.bank_statement_ref || "";
    if (newState && !ref) {
      ref = window.prompt("Enter Bank Statement Reference / UTR (Optional):", "") || "";
    }
    try {
      const res = await financePost("/bank-reconciliation/reconcile", {
        hospital_id: hospitalId,
        entry_id: tx.entry_id,
        is_reconciled: newState,
        reconciled_date: new Date().toLocaleDateString("en-CA"),
        bank_statement_ref: ref,
      });
      if (res.success) {
        toast({ title: newState ? "Marked as Reconciled" : "Reconciliation Cleared", status: "success", duration: 2000 });
        fetchStatement(tabIndex);
      }
    } catch (err) {
      toast({ title: "Reconciliation failed", status: "error" });
    }
  };

  const handleExport = () => {
    if (!statement) return;
    const headers = ["Date", "Particulars", "Voucher Type", "Voucher No", "Ref No", "Debit", "Credit", "Running Balance"];
    const rows = (statement.transactions || []).map((t) => [
      new Date(t.voucher_date).toLocaleDateString("en-IN"),
      t.particulars || t.line_narration || "",
      t.voucher_type,
      t.voucher_number,
      t.reference_number || "",
      t.debit,
      t.credit,
      `${t.running_balance} ${t.running_balance_type}`,
    ]);
    exportTableToCSV(`Ledger_${statement.ledger?.ledger_code || "Book"}`, headers, rows);
  };

  return (
    <Box>
      <PageHeader
        title="Ledgers, Cash Book & Bank Reconciliation"
        subtitle="Inspect full transaction histories, running balances, cash inflows/outflows, and bank reconciliation"
        actions={
          <HStack spacing="8px">
            <Button size="sm" h="32px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" variant="outline" borderColor="var(--hx-line-soft)" bg="white" color="var(--hx-ink)" _hover={{ bg: "var(--hx-surface-2)" }} leftIcon={<FiDownload size={12} />} onClick={handleExport}>
              Export CSV
            </Button>
            <Button size="sm" h="32px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" variant="outline" borderColor="var(--hx-line-soft)" bg="white" color="var(--hx-ink)" _hover={{ bg: "var(--hx-surface-2)" }} leftIcon={<FiPrinter size={12} />} onClick={() => window.print()}>
              Print Book
            </Button>
          </HStack>
        }
      />

      <Tabs index={tabIndex} onChange={(idx) => setTabIndex(idx)} variant="line" colorScheme="blue">
        <TabList borderBottom="1px solid #EFEFEF" mb="16px">
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiBookOpen style={{ marginRight: 6 }} /> Account Ledger
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiDollarSign style={{ marginRight: 6 }} /> Cash Book
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiCreditCard style={{ marginRight: 6 }} /> Bank Book & Reconciliation
          </Tab>
        </TabList>
      </Tabs>

      {/* Filter Bar */}
      <Flex
        gap="12px"
        mb="16px"
        flexWrap="wrap"
        align="flex-end"
        bg="white"
        p="12px 14px"
        borderRadius="8px"
        border="1px solid #EFEFEF"
      >
        {tabIndex === 0 && (
          <FormControl w="280px">
            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Select Account Ledger</FormLabel>
            <Select size="sm" borderRadius="6px" borderColor="#EFEFEF" value={selectedLedgerId} onChange={(e) => setSelectedLedgerId(e.target.value)}>
              {ledgers.map((l) => (
                <option key={l.ledger_id} value={l.ledger_id}>
                  {l.ledger_name} ({l.category})
                </option>
              ))}
            </Select>
          </FormControl>
        )}

        {tabIndex === 2 && (
          <FormControl w="280px">
            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Select Bank Account</FormLabel>
            <Select size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder={bankAccounts.length === 0 ? "No Bank Accounts Configured" : "Select Bank"} value={selectedBankLedgerId} onChange={(e) => setSelectedBankLedgerId(e.target.value)}>
              {bankAccounts.map((b) => (
                <option key={b.bank_account_id} value={b.ledger_id}>
                  {b.bank_name} - A/C {b.account_number}
                </option>
              ))}
            </Select>
          </FormControl>
        )}

        <FormControl w="150px">
          <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">From Date</FormLabel>
          <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </FormControl>
        <FormControl w="150px">
          <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">To Date</FormLabel>
          <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </FormControl>
        <Button size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={() => fetchStatement(tabIndex)}>
          View Statement
        </Button>
      </Flex>

      {loading ? (
        <PageLoader label="Loading statement…" />
      ) : !statement ? (
        <EmptyStateCard icon={FiBookOpen} title="Select an account to view its statement" />
      ) : (
        <Box>
          {/* Ledger Summary Strip */}
          <Flex
            justify="space-between"
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            px="16px"
            py="12px"
            mb="16px"
            flexWrap="wrap"
            gap="12px"
            align="center"
          >
            <Box>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">Ledger Account</Text>
              <Text fontSize="14px" fontWeight="600" color="#161616">
                {statement.ledger?.ledger_name}{" "}
                <Text as="span" fontSize="13px" color="var(--hx-muted)" fontWeight="400">
                  ({statement.ledger?.group_name})
                </Text>
              </Text>
            </Box>
            <HStack spacing="24px">
              <Box textAlign="right">
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">Opening Bal</Text>
                <Text fontSize="13px" fontWeight="600" color="#161616">
                  {formatINR(statement.opening_balance)} {statement.opening_balance_type}
                </Text>
              </Box>
              <Box textAlign="right">
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">Total Debit</Text>
                <Text fontSize="13px" fontWeight="600" color="#166534">{formatINR(statement.total_debit)}</Text>
              </Box>
              <Box textAlign="right">
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">Total Credit</Text>
                <Text fontSize="13px" fontWeight="600" color="#B91C1C">{formatINR(statement.total_credit)}</Text>
              </Box>
              <Box textAlign="right" bg="#F0EEFE" px="10px" py="4px" borderRadius="6px">
                <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">Closing Bal</Text>
                <Text fontSize="14px" fontWeight="700" color="var(--hx-ink)">
                  {formatINR(statement.closing_balance)} {statement.closing_balance_type}
                </Text>
              </Box>
            </HStack>
          </Flex>

          <TableCard>
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <CleanTh pl="16px">Date</CleanTh>
                  <CleanTh>Particulars</CleanTh>
                  <CleanTh>Voucher Type</CleanTh>
                  <CleanTh>Voucher No.</CleanTh>
                  <CleanTh isNumeric>Debit (₹)</CleanTh>
                  <CleanTh isNumeric>Credit (₹)</CleanTh>
                  <CleanTh isNumeric pr={tabIndex === 2 ? "12px" : "16px"}>Balance</CleanTh>
                  {tabIndex === 2 && <CleanTh pr="16px" textAlign="center">Reconciled</CleanTh>}
                </Tr>
              </Thead>
              <Tbody>
                <Tr bg="#fafbfc" borderBottom="1px solid #f0f2f5">
                  <Td py="9px" pl="16px" fontSize="13px" color="var(--hx-muted)">—</Td>
                  <Td py="9px" fontSize="13px" fontWeight="600" fontStyle="italic" color="var(--hx-ink-2)">Opening Balance b/f</Td>
                  <Td colSpan={4}></Td>
                  <Td py="9px" pr={tabIndex === 2 ? "12px" : "16px"} isNumeric fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                    {formatINR(statement.opening_balance)} {statement.opening_balance_type}
                  </Td>
                  {tabIndex === 2 && <Td></Td>}
                </Tr>

                {(statement.transactions || []).length === 0 ? (
                  <Tr>
                    <Td colSpan={tabIndex === 2 ? 8 : 7} textAlign="center" py="36px" color="var(--hx-muted)" fontSize="13px">
                      No transactions posted in this period.
                    </Td>
                  </Tr>
                ) : (
                  statement.transactions.map((tx) => (
                    <Tr key={tx.entry_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                      <Td py="10px" pl="16px" fontSize="13px" color="var(--hx-ink-2)">
                        {new Date(tx.voucher_date).toLocaleDateString("en-IN")}
                      </Td>
                      <Td py="10px">
                        <Text fontSize="14px" fontWeight="500" color="var(--hx-ink)">{tx.particulars || "Contra / Journal Entry"}</Text>
                        <Text fontSize="13px" color="var(--hx-muted)" noOfLines={1}>{tx.line_narration || tx.narration}</Text>
                      </Td>
                      <Td py="10px">
                        <StatusPill label={tx.voucher_type} tone="purple" showDot={false} />
                      </Td>
                      <Td py="10px" fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                        {tx.voucher_number}
                      </Td>
                      <Td py="10px" isNumeric fontSize="13px" color="var(--hxp-green-ink)" fontWeight={tx.debit > 0 ? "600" : "400"}>
                        {tx.debit > 0 ? formatINR(tx.debit) : ""}
                      </Td>
                      <Td py="10px" isNumeric fontSize="13px" color="var(--hx-danger)" fontWeight={tx.credit > 0 ? "600" : "400"}>
                        {tx.credit > 0 ? formatINR(tx.credit) : ""}
                      </Td>
                      <Td py="10px" pr={tabIndex === 2 ? "12px" : "16px"} isNumeric fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                        {formatINR(tx.running_balance)} {tx.running_balance_type}
                      </Td>
                      {tabIndex === 2 && (
                        <Td py="10px" pr="16px" textAlign="center">
                          <Checkbox isChecked={Boolean(tx.is_reconciled)} onChange={() => handleToggleReconcile(tx)} colorScheme="teal" />
                          {tx.bank_statement_ref && (
                            <Text fontSize="13px" color="var(--hxp-green-ink)">{tx.bank_statement_ref}</Text>
                          )}
                        </Td>
                      )}
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </TableCard>
        </Box>
      )}
    </Box>
  );
};

export default BooksAndLedgers;
