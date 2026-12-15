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
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  FormControl,
  FormLabel,
  Input,
  Select,
  HStack,
  VStack,
  Checkbox,
  useToast,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { FaPlus } from "react-icons/fa";
import { FiCheckCircle, FiCreditCard, FiLayers, FiSliders } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { financeGet, financePost, formatINR } from "./financeApi";
import { CleanTh, EmptyStateCard, PageHeader, PageLoader, SearchFilterBar, StatusPill, TableCard } from "./financeUi";

const CATEGORY_TONES = {
  ASSET: "green",
  LIABILITY: "amber",
  INCOME: "blue",
  EXPENSE: "red",
  EQUITY: "purple",
};

const ChartOfAccountsAndLedgers = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [banks, setBanks] = useState([]);
  const [batches, setBatches] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [obDate, setObDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [obNotes, setObNotes] = useState("");
  const [obEntries, setObEntries] = useState({});
  const [savingOb, setSavingOb] = useState(false);

  const ledgerModal = useDisclosure();
  const bankModal = useDisclosure();

  const [newLedger, setNewLedger] = useState({ group_id: "", ledger_name: "", ledger_code: "" });
  const [newBank, setNewBank] = useState({
    bank_name: "",
    account_holder_name: "",
    account_number: "",
    ifsc_code: "",
    branch_name: "",
    account_type: "CURRENT",
    is_default: false,
  });

  const loadAll = async () => {
    try {
      setLoading(true);
      const [coaRes, bankRes, obRes] = await Promise.all([
        financeGet("/chart-of-accounts", { hospital_id: hospitalId }),
        financeGet("/bank-accounts", { hospital_id: hospitalId }),
        financeGet("/opening-balances", { hospital_id: hospitalId }),
      ]);

      if (coaRes.success) {
        setGroups(coaRes.data.groups || []);
        setLedgers(coaRes.data.ledgers || []);
      }
      if (bankRes.success) setBanks(bankRes.data || []);
      if (obRes.success) {
        setBatches(obRes.data.batches || []);
        const initMap = {};
        (obRes.data.ledgers || []).forEach((l) => {
          initMap[l.ledger_id] = {
            debit: Number(l.opening_debit || 0) > 0 ? String(l.opening_debit) : "",
            credit: Number(l.opening_credit || 0) > 0 ? String(l.opening_credit) : "",
          };
        });
        setObEntries(initMap);
      }
    } catch (err) {
      toast({ title: "Error loading masters", description: err.message, status: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) loadAll();
  }, [hospitalId]);

  const handleCreateLedger = async () => {
    try {
      const res = await financePost("/ledgers", { ...newLedger, hospital_id: hospitalId });
      if (res.success) {
        toast({ title: "Ledger Created", status: "success", duration: 3000 });
        ledgerModal.onClose();
        setNewLedger({ group_id: "", ledger_name: "", ledger_code: "" });
        loadAll();
      }
    } catch (err) {
      toast({ title: "Failed", description: err.response?.data?.message || err.message, status: "error" });
    }
  };

  const handleCreateBank = async () => {
    try {
      const res = await financePost("/bank-accounts", { ...newBank, hospital_id: hospitalId });
      if (res.success) {
        toast({ title: "Bank Account & Linked Ledger Created", status: "success", duration: 3000 });
        bankModal.onClose();
        setNewBank({
          bank_name: "",
          account_holder_name: "",
          account_number: "",
          ifsc_code: "",
          branch_name: "",
          account_type: "CURRENT",
          is_default: false,
        });
        loadAll();
      }
    } catch (err) {
      toast({ title: "Failed", description: err.response?.data?.message || err.message, status: "error" });
    }
  };

  const handleObChange = (ledgerId, field, value) => {
    setObEntries((prev) => ({
      ...prev,
      [ledgerId]: {
        debit: field === "debit" ? value : value ? "" : prev[ledgerId]?.debit || "",
        credit: field === "credit" ? value : value ? "" : prev[ledgerId]?.credit || "",
      },
    }));
  };

  const obTotalDr = Object.values(obEntries).reduce((s, e) => s + (Number(e.debit) || 0), 0);
  const obTotalCr = Object.values(obEntries).reduce((s, e) => s + (Number(e.credit) || 0), 0);
  const obDiff = Math.abs(obTotalDr - obTotalCr);

  const handleSaveOpeningBalances = async (approveAndPost) => {
    try {
      setSavingOb(true);
      const items = Object.entries(obEntries)
        .map(([lid, vals]) => ({
          ledger_id: parseInt(lid, 10),
          debit_amount: Number(vals.debit) || 0,
          credit_amount: Number(vals.credit) || 0,
        }))
        .filter((it) => it.debit_amount > 0 || it.credit_amount > 0);

      const res = await financePost("/opening-balances", {
        hospital_id: hospitalId,
        as_of_date: obDate,
        notes: obNotes,
        items,
        approve_and_post: approveAndPost,
      });

      if (res.success) {
        toast({ title: res.message, status: "success", duration: 4000 });
        loadAll();
      }
    } catch (err) {
      toast({ title: "Opening Balance Error", description: err.response?.data?.message || err.message, status: "error" });
    } finally {
      setSavingOb(false);
    }
  };

  if (loading) return <PageLoader label="Loading accounting masters…" />;

  const alreadyPostedOpening = batches.some((b) => b.status === "POSTED");
  const filteredLedgers = ledgers.filter((l) => {
    const matchCategory = categoryFilter === "ALL" || l.category === categoryFilter;
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !q ||
      l.ledger_name?.toLowerCase().includes(q) ||
      l.ledger_code?.toLowerCase().includes(q) ||
      l.group_name?.toLowerCase().includes(q);
    return matchCategory && matchSearch;
  });

  return (
    <Box>
      <PageHeader
        title="Accounting Masters & Opening Balances"
        count={ledgers.length}
        subtitle="Manage Chart of Accounts, ledgers, hospital bank accounts, and audited opening balances"
        actions={
          <HStack spacing="8px">
            <Button
              size="sm"
              h="32px"
              px="12px"
              borderRadius="6px"
              fontSize="13px"
              fontWeight="500"
              variant="outline"
              borderColor="#EFEFEF"
              bg="white"
              color="#161616"
              _hover={{ bg: "#f5f7fa" }}
              leftIcon={<FiCreditCard size={12} />}
              onClick={bankModal.onOpen}
            >
              Add Bank Account
            </Button>
            <Button
              size="sm"
              h="32px"
              px="14px"
              borderRadius="6px"
              fontSize="13px"
              fontWeight="500"
              bg="#111111"
              color="white"
              _hover={{ bg: "#262629" }}
              leftIcon={<FaPlus fontSize="13px" />}
              onClick={ledgerModal.onOpen}
            >
              New Ledger
            </Button>
          </HStack>
        }
      />

      <Tabs variant="line" colorScheme="blue">
        <TabList borderBottom="1px solid #EFEFEF" mb="16px">
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiLayers style={{ marginRight: 6 }} /> Chart of Accounts & Ledgers ({ledgers.length})
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiCreditCard style={{ marginRight: 6 }} /> Bank Accounts ({banks.length})
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiSliders style={{ marginRight: 6 }} /> Opening Balances
          </Tab>
        </TabList>

        <TabPanels>
          <TabPanel p="0">
            <SearchFilterBar
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search ledgers by name, code, or account group…"
              countText={`${filteredLedgers.length} of ${ledgers.length}`}
              rightControls={
                <Select
                  size="xs"
                  w="150px"
                  variant="unstyled"
                  fontSize="13px"
                  color="#161616"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="ALL">All Categories</option>
                  <option value="ASSET">Assets</option>
                  <option value="LIABILITY">Liabilities</option>
                  <option value="EQUITY">Capital & Equity</option>
                  <option value="INCOME">Income</option>
                  <option value="EXPENSE">Expenses</option>
                </Select>
              }
            />

            {filteredLedgers.length === 0 ? (
              <EmptyStateCard icon={FiLayers} title="No ledgers match your search" />
            ) : (
              <TableCard>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <CleanTh pl="16px">Ledger</CleanTh>
                      <CleanTh>Group</CleanTh>
                      <CleanTh>Category</CleanTh>
                      <CleanTh isNumeric>Opening Bal</CleanTh>
                      <CleanTh isNumeric pr="16px">Closing Balance</CleanTh>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredLedgers.map((l) => (
                      <Tr key={l.ledger_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td py="10px" pl="16px">
                          <Text fontSize="14px" fontWeight="500" color="var(--hx-ink)">
                            {l.ledger_name}{" "}
                            {l.is_system && <StatusPill label="System" tone="gray" showDot={false} />}
                          </Text>
                          <Text fontSize="13px" color="var(--hx-muted)" fontFamily="mono">
                            {l.ledger_code}
                          </Text>
                        </Td>
                        <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                          {l.group_name}
                        </Td>
                        <Td py="10px">
                          <StatusPill label={l.category} tone={CATEGORY_TONES[l.category] || "gray"} />
                        </Td>
                        <Td py="10px" isNumeric fontSize="13px" color="var(--hx-ink-2)">
                          {Number(l.opening_debit) > 0
                            ? `${formatINR(l.opening_debit)} Dr`
                            : Number(l.opening_credit) > 0
                            ? `${formatINR(l.opening_credit)} Cr`
                            : "—"}
                        </Td>
                        <Td py="10px" pr="16px" isNumeric fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                          {formatINR(l.closing_balance)} {l.closing_balance_type === "DEBIT" ? "Dr" : "Cr"}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableCard>
            )}
          </TabPanel>

          <TabPanel p="0">
            {banks.length === 0 ? (
              <EmptyStateCard
                icon={FiCreditCard}
                title="No Hospital Bank Accounts Configured"
                subtitle="Add your actual hospital bank accounts to track independent balances and collections"
                action={
                  <Button
                    size="sm"
                    h="30px"
                    px="12px"
                    borderRadius="6px"
                    fontSize="13px"
                    bg="#111111"
                    color="white"
                    leftIcon={<FaPlus fontSize="13px" />}
                    onClick={bankModal.onOpen}
                  >
                    Add Bank Account
                  </Button>
                }
              />
            ) : (
              <TableCard>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <CleanTh pl="16px">Bank Name</CleanTh>
                      <CleanTh>Account Holder & No</CleanTh>
                      <CleanTh>IFSC & Branch</CleanTh>
                      <CleanTh>Type</CleanTh>
                      <CleanTh isNumeric>Opening Bal</CleanTh>
                      <CleanTh isNumeric pr="16px">Current Balance</CleanTh>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {banks.map((b) => (
                      <Tr key={b.bank_account_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td py="10px" pl="16px" fontSize="14px" fontWeight="500" color="var(--hx-ink)">
                          {b.bank_name}{" "}
                          {b.is_default && <StatusPill label="Default" tone="blue" showDot={false} />}
                        </Td>
                        <Td py="10px">
                          <Text fontSize="13px" color="var(--hx-ink)">{b.account_holder_name}</Text>
                          <Text fontSize="13px" color="var(--hx-muted)" fontFamily="mono">{b.account_number}</Text>
                        </Td>
                        <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                          {b.ifsc_code || "—"} {b.branch_name ? `• ${b.branch_name}` : ""}
                        </Td>
                        <Td py="10px">
                          <StatusPill label={b.account_type} tone="gray" showDot={false} />
                        </Td>
                        <Td py="10px" isNumeric fontSize="13px" color="var(--hx-ink-2)">
                          {formatINR(b.opening_balance)}
                        </Td>
                        <Td py="10px" pr="16px" isNumeric fontSize="14px" fontWeight="600" color={b.current_balance >= 0 ? "var(--hxp-green-ink)" : "var(--hx-danger)"}>
                          {formatINR(b.current_balance)}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableCard>
            )}
          </TabPanel>

          <TabPanel p="0">
            {alreadyPostedOpening && (
              <Alert status="success" mb="16px" borderRadius="8px" bg="#f0fdf4" border="1px solid #bbf7d0">
                <AlertIcon color="#166534" />
                <Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">
                  Opening Balances have been approved and posted. Use Journal Vouchers for any subsequent adjustments.
                </Text>
              </Alert>
            )}

            <Flex
              justify="space-between"
              align="flex-end"
              mb="16px"
              gap="12px"
              flexWrap="wrap"
              bg="white"
              p="14px"
              borderRadius="8px"
              border="1px solid #EFEFEF"
            >
              <HStack spacing="12px">
                <FormControl w="170px">
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">
                    As Of Date
                  </FormLabel>
                  <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" type="date" value={obDate} onChange={(e) => setObDate(e.target.value)} isDisabled={alreadyPostedOpening} />
                </FormControl>
                <FormControl w="260px">
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">
                    Audit Remarks
                  </FormLabel>
                  <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="e.g., Audited FY opening position" value={obNotes} onChange={(e) => setObNotes(e.target.value)} isDisabled={alreadyPostedOpening} />
                </FormControl>
              </HStack>

              <HStack spacing="16px">
                <Box textAlign="right">
                  <Text fontSize="13px" color="var(--hx-muted)">Total Debit</Text>
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">{formatINR(obTotalDr)}</Text>
                </Box>
                <Box textAlign="right">
                  <Text fontSize="13px" color="var(--hx-muted)">Total Credit</Text>
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">{formatINR(obTotalCr)}</Text>
                </Box>
                <Box textAlign="right">
                  <Text fontSize="13px" color="var(--hx-muted)" mb="2px">Difference</Text>
                  <StatusPill label={formatINR(obDiff)} tone={obDiff < 0.01 ? "green" : "red"} />
                </Box>
                {!alreadyPostedOpening && (
                  <HStack>
                    <Button size="sm" h="32px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line-soft)" isLoading={savingOb} onClick={() => handleSaveOpeningBalances(false)}>
                      Save Draft
                    </Button>
                    <Button
                      size="sm"
                      h="32px"
                      borderRadius="6px"
                      fontSize="13px"
                      bg="#166534"
                      color="white"
                      _hover={{ bg: "#14532D" }}
                      leftIcon={<FiCheckCircle />}
                      isLoading={savingOb}
                      isDisabled={obDiff >= 0.01 || obTotalDr === 0}
                      onClick={() => handleSaveOpeningBalances(true)}
                    >
                      Approve & Post
                    </Button>
                  </HStack>
                )}
              </HStack>
            </Flex>

            <TableCard>
              <Box maxH="480px" overflowY="auto">
                <Table size="sm" variant="simple">
                  <Thead position="sticky" top={0} zIndex={1}>
                    <Tr>
                      <CleanTh pl="16px">Ledger Name</CleanTh>
                      <CleanTh>Group</CleanTh>
                      <CleanTh>Category</CleanTh>
                      <CleanTh isNumeric w="160px">Opening Debit (₹)</CleanTh>
                      <CleanTh isNumeric pr="16px" w="160px">Opening Credit (₹)</CleanTh>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {ledgers.map((l) => (
                      <Tr key={l.ledger_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td py="8px" pl="16px" fontSize="14px" fontWeight="500" color="var(--hx-ink)">{l.ledger_name}</Td>
                        <Td py="8px" fontSize="13px" color="var(--hx-muted)">{l.group_name}</Td>
                        <Td py="8px"><StatusPill label={l.category} tone={CATEGORY_TONES[l.category] || "gray"} showDot={false} /></Td>
                        <Td py="8px">
                          <Input
                            size="xs"
                            borderRadius="4px"
                            borderColor="#EFEFEF"
                            type="number"
                            textAlign="right"
                            placeholder="0.00"
                            isDisabled={alreadyPostedOpening}
                            value={obEntries[l.ledger_id]?.debit || ""}
                            onChange={(e) => handleObChange(l.ledger_id, "debit", e.target.value)}
                          />
                        </Td>
                        <Td py="8px" pr="16px">
                          <Input
                            size="xs"
                            borderRadius="4px"
                            borderColor="#EFEFEF"
                            type="number"
                            textAlign="right"
                            placeholder="0.00"
                            isDisabled={alreadyPostedOpening}
                            value={obEntries[l.ledger_id]?.credit || ""}
                            onChange={(e) => handleObChange(l.ledger_id, "credit", e.target.value)}
                          />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </TableCard>
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Create Ledger Modal */}
      <Modal isOpen={ledgerModal.isOpen} onClose={ledgerModal.onClose}>
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent borderRadius="8px" boxShadow="0 8px 32px rgba(0,0,0,0.12)" border="1px solid var(--hx-line-soft)">
          <ModalHeader fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF" py="12px">
            Create Account Ledger
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px">
            <VStack spacing="12px">
              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Account Group</FormLabel>
                <Select size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="Select Group" value={newLedger.group_id} onChange={(e) => setNewLedger({ ...newLedger, group_id: e.target.value })}>
                  {groups.map((g) => (
                    <option key={g.group_id} value={g.group_id}>{g.group_name} ({g.category})</option>
                  ))}
                </Select>
              </FormControl>
              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Ledger Name</FormLabel>
                <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="e.g. Office Electricity Charges" value={newLedger.ledger_name} onChange={(e) => setNewLedger({ ...newLedger, ledger_name: e.target.value })} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Ledger Code (Optional)</FormLabel>
                <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="Auto-generated if empty" value={newLedger.ledger_code} onChange={(e) => setNewLedger({ ...newLedger, ledger_code: e.target.value })} />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" py="10px">
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line)" color="var(--hx-ink-2)" mr="8px" onClick={ledgerModal.onClose}>Cancel</Button>
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={handleCreateLedger}>Create Ledger</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Create Bank Account Modal */}
      <Modal isOpen={bankModal.isOpen} onClose={bankModal.onClose}>
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent borderRadius="8px" boxShadow="0 8px 32px rgba(0,0,0,0.12)" border="1px solid var(--hx-line-soft)">
          <ModalHeader fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF" py="12px">
            Add Hospital Bank Account
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px">
            <VStack spacing="12px">
              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Bank Name</FormLabel>
                <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="e.g. HDFC Bank Ltd" value={newBank.bank_name} onChange={(e) => setNewBank({ ...newBank, bank_name: e.target.value })} />
              </FormControl>
              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Account Holder Name</FormLabel>
                <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="e.g. City Hospital Trust" value={newBank.account_holder_name} onChange={(e) => setNewBank({ ...newBank, account_holder_name: e.target.value })} />
              </FormControl>
              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Account Number</FormLabel>
                <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="Enter exact account number" value={newBank.account_number} onChange={(e) => setNewBank({ ...newBank, account_number: e.target.value })} />
              </FormControl>
              <HStack w="100%">
                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">IFSC Code</FormLabel>
                  <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="HDFC0001234" value={newBank.ifsc_code} onChange={(e) => setNewBank({ ...newBank, ifsc_code: e.target.value })} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Account Type</FormLabel>
                  <Select size="sm" borderRadius="6px" borderColor="#EFEFEF" value={newBank.account_type} onChange={(e) => setNewBank({ ...newBank, account_type: e.target.value })}>
                    <option value="CURRENT">Current Account</option>
                    <option value="SAVINGS">Savings Account</option>
                    <option value="OD">Overdraft (OD)</option>
                  </Select>
                </FormControl>
              </HStack>
              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Branch Name</FormLabel>
                <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="Main Branch" value={newBank.branch_name} onChange={(e) => setNewBank({ ...newBank, branch_name: e.target.value })} />
              </FormControl>
              <Checkbox isChecked={newBank.is_default} onChange={(e) => setNewBank({ ...newBank, is_default: e.target.checked })} fontSize="13px" color="var(--hx-ink)">
                Set as Default Bank Account for Collections
              </Checkbox>
            </VStack>
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" py="10px">
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line)" color="var(--hx-ink-2)" mr="8px" onClick={bankModal.onClose}>Cancel</Button>
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={handleCreateBank}>Save Bank Account</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default ChartOfAccountsAndLedgers;
