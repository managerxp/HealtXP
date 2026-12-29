import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Progress,
  SimpleGrid,
  Spinner,
  Text,
  useToast,
  VStack,
} from "@chakra-ui/react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Crown,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import SeatPicker, { useSeats, plansFor, isSeatPlan, seatPrice, rupees, period } from "../components/SeatPicker";
import BranchPicker from "../components/BranchPicker";
import InvoiceList from "../components/InvoiceList";
import CreditsCard from "../components/CreditsCard";
import { useAuth } from "../context/AuthContext";
import { DataTable, PageHeader, StatusBadge, SurfacePanel } from "../components/hims";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";

export default function MyPlan() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const roleTokens = String(user?.role || "")
    .toLowerCase()
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
  const isSuperAdmin = roleTokens.includes("super admin");
  const isHospitalAdmin =
    !isSuperAdmin && (user?.is_admin === true || roleTokens.includes("admin"));

  const hospitalId = user?.hospital_id;

  const [plans, setPlans] = useState([]);
  const [subState, setSubState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activatingPlanId, setActivatingPlanId] = useState(null);

  const { info, seats, setSeats, load: loadSeats } = useSeats(API_BASE, hospitalId);

  const loadMyPlan = useCallback(async () => {
    if (!hospitalId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      await loadSeats();
      const [subRes, plansRes] = await Promise.all([
        fetch(`${API_BASE}/plans/subscription/${hospitalId}`),
        fetch(`${API_BASE}/plans/active?hospital_id=${hospitalId}`),
      ]);
      const subData = await subRes.json();
      const plansData = await plansRes.json();

      if (subData?.success) {
        setSubState(subData.data);
      }
      if (plansData?.success) {
        setPlans(plansData.data || []);
      }
    } catch (error) {
      toast({
        title: "Could not load subscription",
        description: error.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, toast, loadSeats]);

  useEffect(() => {
    if (isHospitalAdmin) {
      loadMyPlan();
    }
  }, [isHospitalAdmin, loadMyPlan]);

  // Only Hospital Admin can view My Plan page
  if (!isHospitalAdmin) {
    return <Navigate to={isSuperAdmin ? "/admin-dashboard" : "/dashboard"} replace />;
  }

  const activeSub = subState?.active_subscription || null;
  const history = subState?.history || [];
  const canUseFreeTrial = subState ? Boolean(subState.can_use_free_trial) : false;

  const daysRemaining =
    subState?.days_remaining ?? activeSub?.days_remaining ?? 0;
  const totalDays = activeSub?.total_duration_days || activeSub?.duration_days || 14;
  const elapsedDays = activeSub?.elapsed_days ?? Math.max(0, totalDays - daysRemaining);
  const percentRemaining = Math.min(
    100,
    Math.max(0, Math.round((daysRemaining / Math.max(1, totalDays)) * 100))
  );
  const isExpiringSoon = Boolean(activeSub && daysRemaining <= 7);

  const handleSwitchPlan = async (plan) => {
    if (!hospitalId || !plan) return;
    if (plan.is_free_trial && !canUseFreeTrial) {
      toast({
        title: "Free Trial Already Used",
        description: "Each hospital can only claim the 14-day Free Trial once.",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    try {
      setActivatingPlanId(plan.plan_id);
      const res = await fetch(`${API_BASE}/plans/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospital_id: hospitalId,
          plan_id: plan.plan_id,
          ...(isSeatPlan(plan) && { seats }),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not update subscription");
      }

      toast(data.requested ? {
        title: "Request sent",
        description: `${rupees(data.data.amount)} including GST. ${data.message}`,
        status: "info",
        duration: 6000,
        isClosable: true,
      } : {
        title: `${plan.plan_name} Activated`,
        description: `Your hospital is now on the ${plan.plan_name} plan (${plan.duration_days} days).`,
        status: "success",
        duration: 4000,
        isClosable: true,
      });

      if (!data.requested) await refreshUser();
      await loadMyPlan();
    } catch (error) {
      toast({
        title: "Activation Failed",
        description: error.message,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setActivatingPlanId(null);
    }
  };

  const historyColumns = [
    {
      key: "plan_name",
      label: "Plan",
      render: (h) => (
        <HStack spacing={2}>
          <Text fontWeight="600" color="#161616" fontSize="13px">
            {h.plan_name}
          </Text>
          {h.is_free_trial && (
            <Badge colorScheme="green" borderRadius="full" fontSize="13px" px={2}>
              Free Trial
            </Badge>
          )}
        </HStack>
      ),
    },
    {
      key: "starts_at",
      label: "Started",
      render: (h) =>
        h.starts_at ? new Date(h.starts_at).toLocaleDateString() : "—",
    },
    {
      key: "ends_at",
      label: "Ends",
      render: (h) => (h.ends_at ? new Date(h.ends_at).toLocaleDateString() : "—"),
    },
    {
      key: "amount_paid",
      label: "Amount",
      render: (h) =>
        Number(h.amount_paid) === 0
          ? "Free"
          : `${h.currency || "INR"} ${Number(h.amount_paid).toLocaleString()}`,
    },
    {
      key: "status",
      label: "Status",
      render: (h) => (
        <StatusBadge
          label={String(h.status || "").toUpperCase()}
          tone={h.status === "active" ? "success" : "neutral"}
        />
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        eyebrow="Administration / My Plan"
        greetingPrefix="Hospital"
        greetingName="Subscription"
        subtitle={`Manage plan billing, remaining subscription countdown, and upgrades for ${user?.hospital_name || "your hospital"}.`}
        actions={
          <button
            type="button"
            className="hxp-pill-btn is-secondary is-sm"
            disabled={loading}
            onClick={loadMyPlan}
          >
            <RefreshCw size={15} />
            <span>{loading ? "Refreshing" : "Refresh"}</span>
          </button>
        }
      />

      {loading ? (
        <Flex py={16} justify="center" align="center" gap={3} bg="white" borderRadius="12px">
          <Spinner size="md" color="#111111" />
          <Text fontSize="14px" color="#6B6B75">
            Loading subscription details...
          </Text>
        </Flex>
      ) : (
        <VStack spacing="20px" align="stretch">
          {/* Expiring Soon Alert (<= 7 days / 1 week remaining) */}
          {isExpiringSoon && (
            <Alert
              status="warning"
              bg="#FFFBEB"
              border="1px solid #FDE68A"
              borderRadius="12px"
              p="16px 20px"
            >
              <Box mr="12px" color="#B45309">
                <AlertTriangle size={20} />
              </Box>
              <Box flex="1">
                <Text fontSize="14px" fontWeight="700" color="#92400E">
                  Subscription Expiring Soon: {daysRemaining} day{daysRemaining === 1 ? "" : "s"} remaining
                </Text>
                <Text fontSize="14px" color="var(--hx-warning-ink)" mt="2px">
                  {activeSub.expiry_alert_message ||
                    `Your ${activeSub.plan_name} plan expires on ${new Date(activeSub.ends_at).toLocaleDateString()}. Renew or upgrade below to prevent workspace interruption.`}
                </Text>
              </Box>
            </Alert>
          )}

          {/* Current Subscription Summary & Countdown */}
          <Box
            bg="#0D0B16"
            color="#FFFFFF"
            borderRadius="12px"
            p={{ base: "22px", md: "28px" }}
          >
            {activeSub ? (
              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="24px" alignItems="center">
                <Box>
                  <HStack spacing="10px" mb="10px">
                    <Badge
                      bg={activeSub.is_free_trial ? "#A6E89B" : "#A39AF5"}
                      color="#161616"
                      borderRadius="full"
                      px="10px"
                      py="2px"
                      fontSize="13px"
                      fontWeight="700"
                    >
                      {activeSub.is_free_trial ? "Free Trial Plan" : "Active Subscription"}
                    </Badge>
                    {isExpiringSoon && (
                      <Badge bg="var(--hx-danger-soft)" color="var(--hx-danger)" borderRadius="full" px="10px" py="2px" fontSize="13px" fontWeight="700">
                        Expiring Soon
                      </Badge>
                    )}
                  </HStack>

                  <Text fontSize={{ base: "24px", md: "30px" }} fontWeight="800" letterSpacing="-0.03em">
                    {activeSub.plan_name}
                  </Text>
                  <Text fontSize="13px" color="rgba(255,255,255,0.72)" mt="4px">
                    Started {new Date(activeSub.starts_at).toLocaleDateString()}, Valid until{" "}
                    <strong>{new Date(activeSub.ends_at).toLocaleDateString()}</strong>
                  </Text>

                  <HStack spacing="10px" mt="16px" flexWrap="wrap">
                    <Flex bg="rgba(255,255,255,0.09)" px="12px" py="7px" borderRadius="12px" align="center" gap="7px">
                      <ShieldCheck size={14} color="#A6E89B" />
                      <Text fontSize="13px" fontWeight="600">
                        {canUseFreeTrial
                          ? "Trial Eligible"
                          : "One-Time Free Trial Used"}
                      </Text>
                    </Flex>
                    <Flex bg="rgba(255,255,255,0.09)" px="12px" py="7px" borderRadius="12px" align="center" gap="7px">
                      <CalendarClock size={14} color="#A39AF5" />
                      <Text fontSize="13px" fontWeight="600">
                        Duration: {totalDays} Days
                      </Text>
                    </Flex>
                  </HStack>
                </Box>

                {/* Live Countdown Card */}
                <Box
                  bg="rgba(255,255,255,0.08)"
                  border="1px solid rgba(255,255,255,0.14)"
                  borderRadius="12px"
                  p="20px"
                >
                  <Flex justify="space-between" align="baseline" mb="8px">
                    <Text fontSize="13px" color="rgba(255,255,255,0.68)" fontWeight="700">
                      Subscription Countdown
                    </Text>
                    <Text fontSize="13px" color={isExpiringSoon ? "#FCD34D" : "var(--hx-success-soft)"} fontWeight="700">
                      {percentRemaining}% time left
                    </Text>
                  </Flex>

                  <Flex align="baseline" gap="10px" mb="12px">
                    <Text fontSize="42px" fontWeight="800" lineHeight="1" color={isExpiringSoon ? "#FCD34D" : "#FFFFFF"}>
                      {daysRemaining}
                    </Text>
                    <Text fontSize="15px" color="rgba(255,255,255,0.75)" fontWeight="600">
                      day{daysRemaining === 1 ? "" : "s"} remaining ({elapsedDays} of {totalDays} used)
                    </Text>
                  </Flex>

                  <Progress
                    value={percentRemaining}
                    size="sm"
                    borderRadius="999px"
                    bg="rgba(255,255,255,0.14)"
                    colorScheme={isExpiringSoon ? "yellow" : "green"}
                  />
                </Box>
              </SimpleGrid>
            ) : (
              <Flex justify="space-between" align="center" wrap="wrap" gap="16px">
                <Box>
                  <Text fontSize="22px" fontWeight="700">
                    No Active Subscription
                  </Text>
                  <Text fontSize="13px" color="rgba(255,255,255,0.72)" mt="4px">
                    Choose a subscription plan below to activate your {user?.facility_type === "clinic" ? "clinic" : "hospital"} workspace.
                  </Text>
                </Box>
              </Flex>
            )}
          </Box>


          {/* Upgrade / Available Plans */}
          <BranchPicker info={info} apiBase={API_BASE} paid={Boolean(activeSub && !activeSub.is_free_trial)} onDone={loadMyPlan} />
          {!info?.branches?.covered_by_main && <SurfacePanel title="Available Plans & Upgrades">
            <SeatPicker info={info} seats={seats} setSeats={setSeats} apiBase={API_BASE} onPaid={async () => { await refreshUser(); await loadMyPlan(); }} />
            <SimpleGrid columns={{ base: 1, md: Math.min(3, Math.max(1, plansFor(plans, info).length)) }} spacing="16px">
              {plansFor(plans, info).map((plan) => {
                const isCurrent = activeSub?.plan_id === plan.plan_id;
                const trialBlocked = Boolean(plan.is_free_trial) && !canUseFreeTrial;
                const features = Array.isArray(plan.features) ? plan.features : [];

                return (
                  <Box
                    key={plan.plan_id}
                    p="20px"
                    borderRadius="12px"
                    border={isCurrent ? "2px solid #111111" : "1px solid #EFEFEF"}
                    bg={isCurrent ? "#FFFFFF" : "#FAFAFC"}
                    opacity={trialBlocked && !isCurrent ? 0.6 : 1}
                    display="flex"
                    flexDirection="column"
                    justifyContent="space-between"
                    gap="16px"
                  >
                    <Box>
                      <Flex justify="space-between" align="center" mb="10px">
                        <Flex
                          w="36px"
                          h="36px"
                          borderRadius="8px"
                          bg={plan.is_free_trial ? "#EAF9E7" : "#F0EEFE"}
                          color={plan.is_free_trial ? "#166534" : "#4A3FD1"}
                          align="center"
                          justify="center"
                        >
                          {plan.is_free_trial ? <Sparkles size={18} /> : <Crown size={18} />}
                        </Flex>

                        {isCurrent ? (
                          <Badge bg="var(--hx-accent)" color="white" borderRadius="full" px="10px" py="2px" fontSize="13px">
                            Current Plan
                          </Badge>
                        ) : trialBlocked ? (
                          <Badge bg="var(--hx-danger-soft)" color="var(--hx-danger)" borderRadius="full" px="10px" py="2px" fontSize="13px">
                            Already Used
                          </Badge>
                        ) : null}
                      </Flex>

                      <Text fontSize="18px" fontWeight="700" color="#161616">
                        {plan.plan_name}
                      </Text>
                      {plan.description && (
                        <Text fontSize="13px" color="#6F6F7B" mt="4px">
                          {plan.description}
                        </Text>
                      )}

                      <Flex align="baseline" gap="5px" my="14px">
                        <Text fontSize="28px" fontWeight="800" color="#161616">
                          {Number(plan.price) === 0 ? "Free" : rupees(seatPrice(plan, seats))}
                        </Text>
                        <Text fontSize="14px" color="var(--hx-muted)">
                          {period(plan)}
                        </Text>
                      </Flex>

                      <VStack align="start" spacing="6px">
                        {features.map((f, idx) => (
                          <HStack key={idx} spacing="7px" align="start">
                            <Box mt="3px" color="#166534">
                              <Check size={12} />
                            </Box>
                            <Text fontSize="13px" color="#2C2C35">
                              {f}
                            </Text>
                          </HStack>
                        ))}
                      </VStack>
                    </Box>

                    <Button
                      w="100%"
                      h="40px"
                      borderRadius="999px"
                      isDisabled={trialBlocked || (isCurrent && !isSeatPlan(plan))}
                      isLoading={activatingPlanId === plan.plan_id}
                      bg={isCurrent ? "#EAF9E7" : "#111111"}
                      color={isCurrent ? "#166534" : "#FFFFFF"}
                      _hover={{ bg: isCurrent ? "#EAF9E7" : "#262629" }}
                      onClick={() => handleSwitchPlan(plan)}
                    >
                      {isCurrent
                        ? !isSeatPlan(plan) ? "Active Plan" : seats > activeSub.doctor_seats ? "Add doctors" : "Renew"
                        : trialBlocked
                          ? "Free Trial Claimed"
                          : isSeatPlan(plan) ? "Request this plan" : `Switch to ${plan.plan_name}`}
                    </Button>
                  </Box>
                );
              })}
            </SimpleGrid>
          </SurfacePanel>}

          <CreditsCard info={info} apiBase={API_BASE} onPaid={loadMyPlan} />
          <InvoiceList apiBase={API_BASE} refresh={`${history.length}-${info?.credits?.extra}`} />

          {/* Subscription History */}
          <SurfacePanel title="Subscription History">
            <DataTable
              columns={historyColumns}
              rows={history}
              keyField="subscription_id"
              emptyTitle="No subscription history"
              emptyDetail="Past and active hospital subscriptions will appear here."
            />
          </SurfacePanel>
        </VStack>
      )}
    </Box>
  );
}
