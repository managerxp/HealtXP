import React, { useEffect, useState } from "react";
import {
  Box,
  Flex,
  Text,
  SimpleGrid,
  Button,
  HStack,
  VStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Td,
  useToast,
  Icon,
} from "@chakra-ui/react";
import {
  FiRefreshCw,
  FiBookOpen,
  FiFileText,
  FiDollarSign,
  FiTrendingUp,
  FiTrendingDown,
  FiCreditCard,
  FiLayers,
  FiBarChart2,
  FiShield,
} from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { financeGet, financePost, formatINR } from "./financeApi";
import { CleanTh, EmptyStateCard, PageHeader, PageLoader, StatusPill, TableCard } from "./financeUi";

const KPICard = ({ label, value, subtext, icon, accentColor = "#111111", bg = "#F0EEFE" }) => (
  <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
    <Flex justify="space-between" align="flex-start">
      <Box>
        <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)">
          {label}
        </Text>
        <Text fontSize="20px" fontWeight="600" color="#161616" mt="6px" lineHeight="1.2">
          {value}
        </Text>
        {subtext && (
          <Text fontSize="13px" color="var(--hx-muted)" mt="4px">
            {subtext}
          </Text>
        )}
      </Box>
      <Flex w="32px" h="32px" borderRadius="6px" bg={bg} align="center" justify="center" color={accentColor} flexShrink={0}>
        <Icon as={icon} boxSize="15px" />
      </Flex>
    </Flex>
  </Box>
);

const AccountingDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [dashboard, setDashboard] = useState(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await financeGet("/dashboard", { hospital_id: hospitalId });
      if (res.success) setDashboard(res.data);
    } catch (err) {
      toast({
        title: "Failed to load Accounting Gateway",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) loadDashboard();
  }, [hospitalId]);

  const handleSyncExistingTransactions = async () => {
    try {
      setSyncing(true);
      const res = await financePost("/sync-existing", { hospital_id: hospitalId });
      if (res.success) {
        const { synced_invoices, synced_payments, synced_grns } = res.data;
        toast({
          title: "Real HIMS Transactions Synchronized",
          description: `Posted vouchers for ${synced_invoices} Invoices, ${synced_payments} Payments, and ${synced_grns} GRNs.`,
          status: "success",
          duration: 5000,
        });
        loadDashboard();
      }
    } catch (err) {
      toast({
        title: "Sync Error",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 4000,
      });
    } finally {
      setSyncing(false);
    }
  };

  if (loading) return <PageLoader label="Loading accounting gateway…" />;

  const kpis = dashboard?.kpis || {};
  const banks = dashboard?.bank_accounts || [];
  const recentVouchers = dashboard?.recent_vouchers || [];

  return (
    <Box>
      <PageHeader
        title="Accounting Gateway"
        subtitle="Double-entry general ledger, vouchers, cash & bank books, and financial statements"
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
              leftIcon={<FiRefreshCw size={12} />}
              onClick={handleSyncExistingTransactions}
              isLoading={syncing}
              loadingText="Syncing..."
            >
              Sync Historical Billing & GRNs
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
              leftIcon={<FiFileText size={12} />}
              onClick={() => navigate("/finance/vouchers")}
            >
              New Voucher
            </Button>
          </HStack>
        }
      />

      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="12px" mb="16px">
        <KPICard
          label="Cash in Hand"
          value={formatINR(kpis.cash_in_hand)}
          subtext="Cash Asset Ledger"
          icon={FiDollarSign}
          accentColor="#166534"
          bg="#f0fdf4"
        />
        <KPICard
          label="Total Bank Balance"
          value={formatINR(kpis.total_bank_balance)}
          subtext={`${banks.length} Bank Account(s)`}
          icon={FiCreditCard}
          accentColor="#111111"
          bg="#F0EEFE"
        />
        <KPICard
          label="Patient Receivables"
          value={formatINR(kpis.total_receivables)}
          subtext="Sundry Debtors"
          icon={FiTrendingUp}
          accentColor="#92400E"
          bg="#fffbeb"
        />
        <KPICard
          label="Supplier Payables"
          value={formatINR(kpis.total_payables)}
          subtext="Sundry Creditors"
          icon={FiTrendingDown}
          accentColor="#B91C1C"
          bg="#fef2f2"
        />
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px" mb="20px">
        <KPICard label="Operating Income" value={formatINR(kpis.total_income)} icon={FiTrendingUp} accentColor="#166534" bg="#f0fdf4" />
        <KPICard label="Operating Expenses" value={formatINR(kpis.total_expense)} icon={FiTrendingDown} accentColor="#B91C1C" bg="#fef2f2" />
        <KPICard
          label="Net Profit / Loss"
          value={formatINR(kpis.net_profit)}
          subtext={kpis.net_profit >= 0 ? "Surplus" : "Deficit"}
          icon={FiBarChart2}
          accentColor={kpis.net_profit >= 0 ? "#166534" : "#B91C1C"}
          bg="#f5f7fa"
        />
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, lg: 3 }} spacing="16px" mb="20px">
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
          <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="10px">
            Gateway Navigation
          </Text>
          <VStack spacing="4px" align="stretch">
            {[
              { path: "/finance/chart-of-accounts", icon: FiLayers, label: "Chart of Accounts & Opening Balances" },
              { path: "/finance/vouchers", icon: FiFileText, label: "Vouchers & Day Book" },
              { path: "/finance/books", icon: FiBookOpen, label: "Complete Ledgers, Cash & Bank Books" },
              { path: "/finance/payables-receivables", icon: FiCreditCard, label: "Supplier Payables & Patient Receivables" },
              { path: "/finance/reports", icon: FiBarChart2, label: "Trial Balance, P&L & Balance Sheet" },
            ].map((nav) => (
              <Button
                key={nav.path}
                size="sm"
                h="32px"
                justifyContent="flex-start"
                variant="ghost"
                fontSize="14px"
                fontWeight="500"
                color="#161616"
                borderRadius="6px"
                _hover={{ bg: "#F0EEFE", color: "#111111" }}
                leftIcon={<Icon as={nav.icon} boxSize="13px" color="#6B6B75" />}
                onClick={() => navigate(nav.path)}
              >
                {nav.label}
              </Button>
            ))}
          </VStack>
        </Box>

        <Box gridColumn={{ lg: "span 2" }}>
          <TableCard>
            <Flex justify="space-between" align="center" px="16px" py="12px" borderBottom="1px solid #EFEFEF">
              <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                Bank Accounts (Independent Balances)
              </Text>
              <Button size="xs" variant="link" color="var(--hx-ink)" fontSize="13px" onClick={() => navigate("/finance/chart-of-accounts")}>
                Manage Bank Accounts →
              </Button>
            </Flex>
            {banks.length === 0 ? (
              <Flex direction="column" align="center" py="42px" color="#6B6B75">
                <Icon as={FiShield} boxSize="22px" color="#b0b8c4" mb="8px" />
                <Text fontSize="14px" fontWeight="500" color="var(--hx-ink-2)">
                  No Hospital Bank Accounts configured yet
                </Text>
                <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">
                  Register your hospital bank accounts under Accounting Masters
                </Text>
              </Flex>
            ) : (
              <Table size="sm" variant="simple">
                <Thead>
                  <Tr>
                    <CleanTh pl="16px">Bank Name</CleanTh>
                    <CleanTh>Account No</CleanTh>
                    <CleanTh>Type</CleanTh>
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
                      <Td py="10px" fontSize="13px" color="var(--hx-ink-2)" fontFamily="mono">
                        {b.account_number}
                      </Td>
                      <Td py="10px">
                        <StatusPill label={b.account_type} tone="gray" showDot={false} />
                      </Td>
                      <Td py="10px" pr="16px" isNumeric fontSize="14px" fontWeight="600" color={Number(b.current_balance) >= 0 ? "var(--hxp-green-ink)" : "var(--hx-danger)"}>
                        {formatINR(b.current_balance)}
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </TableCard>
        </Box>
      </SimpleGrid>

      <Box mb="12px">
        <Flex justify="space-between" align="center" mb="10px">
          <Text fontSize="13px" fontWeight="600" color="#161616">
            Recent Accounting Vouchers
          </Text>
          <Button size="xs" variant="link" color="var(--hx-ink)" fontSize="13px" onClick={() => navigate("/finance/vouchers")}>
            Open Full Day Book →
          </Button>
        </Flex>
        {recentVouchers.length === 0 ? (
          <EmptyStateCard
            icon={FiFileText}
            title="No accounting vouchers posted yet"
            subtitle="Create a patient invoice, record a payment, submit a GRN, or enter a manual voucher"
          />
        ) : (
          <TableCard>
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <CleanTh pl="16px">Date</CleanTh>
                  <CleanTh>Voucher No</CleanTh>
                  <CleanTh>Type</CleanTh>
                  <CleanTh>Source</CleanTh>
                  <CleanTh>Reference</CleanTh>
                  <CleanTh isNumeric>Amount</CleanTh>
                  <CleanTh pr="16px">Status</CleanTh>
                </Tr>
              </Thead>
              <Tbody>
                {recentVouchers.map((v) => (
                  <Tr
                    key={v.voucher_id}
                    _hover={{ bg: "#F1F1F1" }}
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => navigate("/finance/vouchers")}
                  >
                    <Td py="10px" pl="16px" fontSize="13px" color="var(--hx-ink-2)">
                      {new Date(v.voucher_date).toLocaleDateString("en-IN")}
                    </Td>
                    <Td py="10px" fontSize="14px" fontWeight="500" color="var(--hx-ink)">
                      {v.voucher_number}
                    </Td>
                    <Td py="10px">
                      <StatusPill label={v.voucher_type} tone="purple" showDot={false} />
                    </Td>
                    <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                      {v.source_module}
                    </Td>
                    <Td py="10px" fontSize="13px" color="var(--hx-ink)">
                      {v.reference_number || "—"}
                    </Td>
                    <Td py="10px" isNumeric fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                      {formatINR(v.total_debit)}
                    </Td>
                    <Td py="10px" pr="16px">
                      <StatusPill
                        label={v.status}
                        tone={v.status === "POSTED" ? "green" : v.status === "REVERSED" ? "red" : "amber"}
                      />
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableCard>
        )}
      </Box>
    </Box>
  );
};

export default AccountingDashboard;
