import { API_ORIGIN } from "../utils/apiOrigin";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  SimpleGrid,
  Spinner,
  Text,
  useToast,
  VStack,
} from "@chakra-ui/react";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Building2,
  Check,
  Crown,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import SeatPicker, { useSeats, plansFor, isSeatPlan, seatPrice, rupees, period } from "../components/SeatPicker";
import { useAuth } from "../context/AuthContext";
import healthxpLogo from "../assets/logo/healthxp-mark-light.svg";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";

export default function SelectPlan() {
  const { user, logout, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const paramHospId = searchParams.get("hospital_id");
  const isOnboarding = searchParams.get("onboarding") === "1";
  const isSuperAdmin = user?.role?.toLowerCase() === "super admin";
  const targetHospitalId = paramHospId
    ? parseInt(paramHospId, 10)
    : user?.hospital_id;

  const [plans, setPlans] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [hospitalName, setHospitalName] = useState(user?.hospital_name || "");
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const { info, seats, setSeats, load: loadSeats } = useSeats(API_BASE, targetHospitalId);

  const loadPlansAndEligibility = useCallback(async () => {
    if (!targetHospitalId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [plansRes, subRes] = await Promise.all([
        fetch(`${API_BASE}/plans/active?hospital_id=${targetHospitalId}`),
        fetch(`${API_BASE}/plans/subscription/${targetHospitalId}`),
      ]);
      const plansData = await plansRes.json();
      const subData = await subRes.json();

      const loadedPlans = plansFor(plansData?.success ? plansData.data || [] : [], await loadSeats());
      const subInfo = subData?.success ? subData.data : plansData?.eligibility || null;

      setPlans(loadedPlans);
      setEligibility(subInfo);

      if (paramHospId) {
        try {
          const hRes = await fetch(`${API_BASE}/hospital-info/${targetHospitalId}`);
          const hData = await hRes.json();
          if (hData?.success && hData.data?.hospital_name) {
            setHospitalName(hData.data.hospital_name);
          }
        } catch {
          // Optional label enhancement only
        }
      }

      // Auto-select Free Trial when eligible, otherwise select active plan or first paid plan
      const canUseTrial = subInfo ? subInfo.can_use_free_trial : true;
      const freeTrialPlan = loadedPlans.find((p) => p.is_free_trial);
      const firstPaidPlan = loadedPlans.find((p) => !p.is_free_trial);

      if (canUseTrial && freeTrialPlan) {
        setSelectedPlanId(freeTrialPlan.plan_id);
      } else if (firstPaidPlan) {
        setSelectedPlanId(firstPaidPlan.plan_id);
      } else if (loadedPlans.length > 0 && canUseTrial) {
        setSelectedPlanId(loadedPlans[0].plan_id);
      }
    } catch (error) {
      toast({
        title: "Could not load plans",
        description: error.message || "Please try again.",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [targetHospitalId, paramHospId, toast, loadSeats]);

  useEffect(() => {
    loadPlansAndEligibility();
  }, [loadPlansAndEligibility]);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.plan_id === selectedPlanId) || null,
    [plans, selectedPlanId]
  );

  const canUseFreeTrial = eligibility ? Boolean(eligibility.can_use_free_trial) : true;
  const activeSub = eligibility?.active_subscription || null;

  const handleActivatePlan = async () => {
    if (!targetHospitalId) {
      toast({
        title: "Hospital ID Missing",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    if (!selectedPlan) {
      toast({
        title: "Select a Plan",
        description: "Please select an eligible subscription plan to continue.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    if (selectedPlan.is_free_trial && !canUseFreeTrial) {
      toast({
        title: "Free Trial Already Used",
        description:
          "Each hospital can only claim the 14-day Free Trial once. Please select another plan.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE}/plans/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospital_id: targetHospitalId,
          plan_id: selectedPlan.plan_id,
          ...(isSeatPlan(selectedPlan) && { seats }),
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to activate plan");
      }

      if (data.requested) {
        toast({ title: "Request sent", description: `${rupees(data.data.amount)} including GST. ${data.message}`, status: "info", duration: 6000, isClosable: true });
        await loadSeats();
        return;
      }

      toast({
        title: `${selectedPlan.plan_name} Activated`,
        description: selectedPlan.is_free_trial
          ? `Your ${selectedPlan.duration_days}-day Free Trial is now active.`
          : `${selectedPlan.plan_name} subscription is now active.`,
        status: "success",
        duration: 4000,
        isClosable: true,
      });

      if (isSuperAdmin && paramHospId) {
        navigate("/hospital-info", { replace: true });
      } else {
        await refreshUser();
        navigate("/dashboard", { replace: true });
      }
    } catch (error) {
      toast({
        title: "Activation Failed",
        description: error.message || "Could not activate subscription",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      minH="100vh"
      bg="#F1F1F1"
      py={{ base: "20px", md: "36px" }}
      px={{ base: "14px", md: "28px" }}
      fontFamily='"Plus Jakarta Sans", Inter, sans-serif'
    >
      <Box maxW="1120px" mx="auto">
        {/* Top Header */}
        <Flex
          bg="#FFFFFF"
          borderRadius="24px"
          border="1px solid #EFEFEF"
          px={{ base: "18px", md: "26px" }}
          py="16px"
          mb="22px"
          justify="space-between"
          align="center"
          wrap="wrap"
          gap="12px"
        >
          <HStack spacing="12px">
            <Flex
              w="42px"
              h="42px"
              borderRadius="13px"
              bg="#0D0B16"
              p="6px"
              align="center"
              justify="center"
            >
              <Box bg="#FFFFFF" w="100%" h="100%" borderRadius="8px" p="3px">
                <img
                  src={healthxpLogo}
                  alt="HealthXP"
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              </Box>
            </Flex>
            <Box>
              <Text fontSize="16px" fontWeight="700" color="#161616">
                HealthXP Subscription
              </Text>
              <Text fontSize="12px" color="#6B6B75">
                {hospitalName ? `${user?.facility_type === "clinic" ? "Clinic" : "Hospital"}: ${hospitalName}` : "Select your workspace plan"}
              </Text>
            </Box>
          </HStack>

          <HStack spacing="10px">
            {isSuperAdmin && (
              <Button
                size="sm"
                variant="outline"
                borderRadius="999px"
                leftIcon={<ArrowLeft size={14} />}
                onClick={() => navigate("/hospital-info")}
              >
                Back to Hospitals
              </Button>
            )}
            {activeSub && !isSuperAdmin && (
              <Button
                size="sm"
                variant="outline"
                borderRadius="999px"
                leftIcon={<ArrowLeft size={14} />}
                onClick={() => navigate("/dashboard")}
              >
                Back to Dashboard
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              borderRadius="999px"
              color="#5F6B7A"
              leftIcon={<LogOut size={14} />}
              onClick={logout}
            >
              Sign out
            </Button>
          </HStack>
        </Flex>

        {/* Hero Banner */}
        <Box
          bg="#0D0B16"
          color="#FFFFFF"
          borderRadius="26px"
          p={{ base: "22px", md: "30px" }}
          mb="22px"
        >
          <Flex justify="space-between" align="center" wrap="wrap" gap="16px">
            <Box maxW="660px">
              <HStack spacing="8px" mb="10px">
                <Badge bg="#A6E89B" color="#161616" borderRadius="full" px="10px" py="2px" fontSize="12px" fontWeight="700">
                  {isOnboarding ? "New Hospital Onboarding" : "Plan Selection Required"}
                </Badge>
                {eligibility?.has_used_free_trial && (
                  <Badge bg="rgba(255,255,255,0.14)" color="#FFFFFF" borderRadius="full" px="10px" py="2px" fontSize="12px">
                    Free Trial Already Claimed
                  </Badge>
                )}
              </HStack>
              <Text fontSize={{ base: "22px", md: "28px" }} fontWeight="700" letterSpacing="-0.03em">
                Choose a subscription plan to activate your {user?.facility_type === "clinic" ? "clinic" : "hospital"} workspace
              </Text>
              <Text fontSize="13.5px" color="rgba(255,255,255,0.72)" mt="6px">
                {canUseFreeTrial
                  ? "We have automatically selected the 14-day Free Trial for you. Activate it now or choose a paid plan below."
                  : "Your hospital has already used its one-time Free Trial. Please select a paid plan to continue using HealthXP."}
              </Text>
            </Box>

            {activeSub && (
              <Box bg="rgba(255,255,255,0.08)" borderRadius="18px" p="14px 18px" border="1px solid rgba(255,255,255,0.14)">
                <Text fontSize="12px" color="rgba(255,255,255,0.65)">
                  Current Active Plan
                </Text>
                <Text fontSize="15px" fontWeight="700" mt="2px">
                  {activeSub.plan_name}
                </Text>
                <Text fontSize="12px" color="#A6E89B" mt="2px">
                  Valid until {new Date(activeSub.ends_at).toLocaleDateString()}
                </Text>
              </Box>
            )}
          </Flex>
        </Box>

        {/* Plan Cards */}
        {loading ? (
          <Flex py="80px" justify="center" align="center" gap="12px" bg="white" borderRadius="24px">
            <Spinner size="md" color="#111111" />
            <Text fontSize="14px" color="#6B6B75">Loading available plans...</Text>
          </Flex>
        ) : plans.length === 0 ? (
          <Alert status="warning" borderRadius="18px">
            <AlertIcon />
            No active plans are currently available. Please contact the Super Admin.
          </Alert>
        ) : (
          <>
            <SeatPicker info={info} seats={seats} setSeats={setSeats} apiBase={API_BASE} onPaid={async () => { await refreshUser(); navigate("/dashboard", { replace: true }); }} />
            <SimpleGrid columns={{ base: 1, md: Math.min(3, plans.length) }} spacing="18px" mb="24px">
              {plans.map((plan) => {
                const isTrial = Boolean(plan.is_free_trial);
                const trialBlocked = isTrial && !canUseFreeTrial;
                const isSelected = selectedPlanId === plan.plan_id && !trialBlocked;
                const features = Array.isArray(plan.features) ? plan.features : [];

                return (
                  <Box
                    key={plan.plan_id}
                    bg={isSelected ? "#FFFFFF" : "#FAFAFC"}
                    border={isSelected ? "2px solid #111111" : "1px solid #E5E5E5"}
                    borderRadius="24px"
                    p="24px"
                    cursor={trialBlocked ? "not-allowed" : "pointer"}
                    opacity={trialBlocked ? 0.58 : 1}
                    boxShadow={isSelected ? "0 18px 40px rgba(13, 11, 22, 0.08)" : "none"}
                    transition="all 0.18s ease"
                    display="flex"
                    flexDirection="column"
                    justifyContent="space-between"
                    onClick={() => {
                      if (!trialBlocked) setSelectedPlanId(plan.plan_id);
                    }}
                  >
                    <Box>
                      <Flex justify="space-between" align="center" mb="14px">
                        <Flex
                          w="40px"
                          h="40px"
                          borderRadius="12px"
                          bg={isTrial ? "#EAF9E7" : "#F0EEFE"}
                          color={isTrial ? "#166534" : "#4A3FD1"}
                          align="center"
                          justify="center"
                        >
                          {isTrial ? <Sparkles size={20} /> : <Crown size={20} />}
                        </Flex>

                        {trialBlocked ? (
                          <Badge bg="#FEF2F2" color="#B91C1C" borderRadius="full" px="10px" py="3px" fontSize="12px">
                            <HStack spacing="4px">
                              <Ban size={11} />
                              <span>Already Claimed</span>
                            </HStack>
                          </Badge>
                        ) : isSelected ? (
                          <Badge bg="#111111" color="#FFFFFF" borderRadius="full" px="10px" py="3px" fontSize="12px">
                            Selected Plan
                          </Badge>
                        ) : isTrial ? (
                          <Badge bg="#A6E89B" color="#161616" borderRadius="full" px="10px" py="3px" fontSize="12px">
                            14 Days Free
                          </Badge>
                        ) : null}
                      </Flex>

                      <Text fontSize="20px" fontWeight="700" color="#161616">
                        {plan.plan_name}
                      </Text>
                      {plan.description && (
                        <Text fontSize="12.5px" color="#6F6F7B" mt="4px" minH="38px">
                          {plan.description}
                        </Text>
                      )}

                      <Flex align="baseline" gap="6px" my="18px">
                        <Text fontSize="32px" fontWeight="800" color="#161616" letterSpacing="-0.03em">
                          {Number(plan.price) === 0 ? "Free" : rupees(seatPrice(plan, seats))}
                        </Text>
                        <Text fontSize="13px" color="#6B6B75" fontWeight="600">
                          {period(plan)}
                        </Text>
                      </Flex>

                      <VStack align="start" spacing="8px" pt="12px" borderTop="1px solid #EFEFEF">
                        {features.map((feat, idx) => (
                          <HStack key={idx} spacing="8px" align="start">
                            <Flex
                              mt="2px"
                              w="16px"
                              h="16px"
                              borderRadius="full"
                              bg={isTrial ? "#EAF9E7" : "#F0EEFE"}
                              color={isTrial ? "#166534" : "#4A3FD1"}
                              align="center"
                              justify="center"
                              flexShrink={0}
                            >
                              <Check size={11} />
                            </Flex>
                            <Text fontSize="12.5px" color="#2C2C35">
                              {feat}
                            </Text>
                          </HStack>
                        ))}
                      </VStack>
                    </Box>

                    <Box mt="20px">
                      <Button
                        w="100%"
                        h="42px"
                        borderRadius="999px"
                        isDisabled={trialBlocked}
                        bg={isSelected ? "#111111" : "#FFFFFF"}
                        color={isSelected ? "#FFFFFF" : "#161616"}
                        border="1px solid"
                        borderColor={isSelected ? "#111111" : "#E5E5E5"}
                        _hover={{ bg: isSelected ? "#262629" : "#F4F4F6" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!trialBlocked) setSelectedPlanId(plan.plan_id);
                        }}
                      >
                        {trialBlocked
                          ? "Free Trial Used (One-Time Only)"
                          : isSelected
                            ? "Selected"
                            : `Choose ${plan.plan_name}`}
                      </Button>
                    </Box>
                  </Box>
                );
              })}
            </SimpleGrid>

            {/* Bottom Confirmation Bar */}
            <Flex
              bg="#FFFFFF"
              borderRadius="20px"
              border="1px solid #EFEFEF"
              px="24px"
              py="18px"
              justify="space-between"
              align="center"
              wrap="wrap"
              gap="14px"
            >
              <HStack spacing="10px">
                <ShieldCheck size={18} color="#166534" />
                <Box>
                  <Text fontSize="13.5px" fontWeight="700" color="#161616">
                    {selectedPlan
                      ? `Selected: ${selectedPlan.plan_name} (${selectedPlan.duration_days} days)`
                      : "Select a plan above to continue"}
                  </Text>
                  <Text fontSize="12px" color="#6B6B75">
                    {canUseFreeTrial
                      ? "Only one active subscription at a time. Free trial can be claimed once per hospital."
                      : "One-time free trial rule is active for this hospital."}
                  </Text>
                </Box>
              </HStack>

              <Button
                h="46px"
                px="26px"
                borderRadius="999px"
                bg="#111111"
                color="#FFFFFF"
                _hover={{ bg: "#262629" }}
                rightIcon={<ArrowRight size={16} />}
                isDisabled={!selectedPlan || (selectedPlan.is_free_trial && !canUseFreeTrial)}
                isLoading={submitting}
                loadingText="Activating..."
                onClick={handleActivatePlan}
              >
                {selectedPlan?.is_free_trial
                  ? `Start ${selectedPlan.duration_days}-Day Free Trial`
                  : isSeatPlan(selectedPlan) && !isSuperAdmin
                    ? "Request this plan"
                    : selectedPlan
                    ? `Activate ${selectedPlan.plan_name}`
                    : "Activate Plan"}
              </Button>
            </Flex>
          </>
        )}
      </Box>
    </Box>
  );
}
