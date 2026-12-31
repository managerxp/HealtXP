import { API_ORIGIN } from '../utils/apiOrigin';
import RechargePanel from "../components/RechargePanel";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  SimpleGrid,
  Checkbox,
  Spinner,
  Switch,
  Text,
  Textarea,
  useDisclosure,
  useToast,
  VStack,
} from "@chakra-ui/react";
import {
  Building2,
  Check,
  CreditCard,
  Edit3,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import AdminLayout from "../components/ui/Layout/AdminLayout";
import {
  DataTable,
  MetricCard,
  PageHeader,
  StatusBadge,
  SurfacePanel,
} from "../components/hims";
import InvoiceList from "../components/InvoiceList";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";

const emptyPlanForm = {
  plan_name: "",
  plan_code: "",
  description: "",
  price: "999",
  currency: "INR",
  duration_days: "30",
  is_free_trial: false,
  featuresText: "",
  is_active: true,
};

export default function AdminPlans() {
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [branchRequests, setBranchRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [form, setForm] = useState(emptyPlanForm);
  const { isOpen, onOpen, onClose } = useDisclosure();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [plansRes, subsRes, branchRes] = await Promise.all([
        fetch(`${API_BASE}/plans`),
        fetch(`${API_BASE}/plans/subscriptions`),
        fetch(`${API_BASE}/plans/branches`),
      ]);
      const branchData = await branchRes.json();
      if (branchData?.success) setBranchRequests(branchData.data || []);
      const plansData = await plansRes.json();
      const subsData = await subsRes.json();

      if (plansData?.success) {
        setPlans(plansData.data || []);
      }
      if (subsData?.success) {
        setSubscriptions(subsData.data || []);
      }
    } catch (error) {
      toast({
        title: "Failed to load plans",
        description: error.message || "Could not load plans from server",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activePlansCount = useMemo(
    () => plans.filter((p) => p.is_active).length,
    [plans]
  );

  const activeSubscriptionsCount = useMemo(
    () =>
      subscriptions.filter((s) => (s.effective_status || s.status) === "active")
        .length,
    [subscriptions]
  );

  const openCreateModal = (preset = null) => {
    setEditingPlan(null);
    if (preset === "premium") {
      setForm({
        ...emptyPlanForm,
        plan_name: "Premium",
        plan_code: "PREMIUM",
        price: "2999",
        duration_days: "30",
        description: "Complete multi-department hospital workflow with advanced reporting.",
        featuresText:
          "All OPD, IPD, Lab & Pharmacy Modules\nRole-Based Tab Access (RBAC)\nPriority Email & Chat Support",
      });
    } else if (preset === "extreme") {
      setForm({
        ...emptyPlanForm,
        plan_name: "Extreme",
        plan_code: "EXTREME",
        price: "6999",
        duration_days: "365",
        description: "Enterprise annual plan for high-volume multispeciality hospitals.",
        featuresText:
          "Unlimited Staff & Branches\nFinance, Accounting & Insurance Claims\nDedicated Onboarding & SLA Support",
      });
    } else {
      setForm(emptyPlanForm);
    }
    onOpen();
  };

  const [allFeatures, setAllFeatures] = useState([]);

  useEffect(() => { fetch(`${API_BASE}/public-plans`).then((r) => r.json()).then((d) => setAllFeatures(d.features || [])).catch(() => {}); }, []);


  const openEditModal = (plan) => {
    setEditingPlan(plan);
    const featureLines = Array.isArray(plan.features)
      ? plan.features.join("\n")
      : "";
    setForm({
      plan_name: plan.plan_name || "",
      plan_code: plan.plan_code || "",
      description: plan.description || "",
      price: String(plan.price ?? 0),
      included_doctors: plan.included_doctors,
      max_departments: plan.max_departments ?? "",
      facility: plan.facility || "",
      excluded_features: plan.excluded_features || [],
      extra_doctor_price: String(plan.extra_doctor_price ?? ""),
      currency: plan.currency || "INR",
      duration_days: String(plan.duration_days || 30),
      is_free_trial: Boolean(plan.is_free_trial),
      featuresText: featureLines,
      is_active: Boolean(plan.is_active),
    });
    onOpen();
  };

  const handleSavePlan = async () => {
    if (!form.plan_name.trim()) {
      toast({
        title: "Plan name required",
        status: "warning",
        duration: 2500,
        isClosable: true,
      });
      return;
    }

    const duration = parseInt(form.duration_days, 10);
    if (isNaN(duration) || duration <= 0) {
      toast({
        title: "Invalid duration",
        description: "Duration days must be a positive number.",
        status: "warning",
        duration: 2500,
        isClosable: true,
      });
      return;
    }

    const features = form.featuresText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      setSaving(true);
      const url = editingPlan
        ? `${API_BASE}/plans/${editingPlan.plan_id}`
        : `${API_BASE}/plans`;
      const method = editingPlan ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_name: form.plan_name.trim(),
          plan_code: form.plan_code.trim() || undefined,
          description: form.description.trim() || null,
          price: form.is_free_trial ? 0 : parseFloat(form.price || 0),
          extra_doctor_price: form.extra_doctor_price,
          included_doctors: form.included_doctors ?? "",
          max_departments: form.max_departments ?? "",
          facility: form.facility || "",
          excluded_features: form.excluded_features || [],
          currency: form.currency || "INR",
          duration_days: duration,
          is_free_trial: form.is_free_trial,
          features,
          is_active: form.is_active,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to save plan");
      }

      toast({
        title: editingPlan ? "Plan updated" : "Plan created",
        description: `${form.plan_name.trim()} saved successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onClose();
      setEditingPlan(null);
      setForm(emptyPlanForm);
      await loadData();
    } catch (error) {
      toast({
        title: "Save failed",
        description: error.message,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePlan = async (plan) => {
    try {
      const res = await fetch(`${API_BASE}/plans/${plan.plan_id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !plan.is_active }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to update status");
      }
      toast({
        title: "Status updated",
        description: `${plan.plan_name} is now ${!plan.is_active ? "active" : "inactive"}.`,
        status: "success",
        duration: 2500,
        isClosable: true,
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeletePlan = async (plan) => {
    try {
      const res = await fetch(`${API_BASE}/plans/${plan.plan_id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not delete plan");
      }
      toast({
        title: "Plan deleted",
        description: `${plan.plan_name} removed.`,
        status: "success",
        duration: 2500,
        isClosable: true,
      });
      await loadData();
    } catch (error) {
      toast({
        title: "Delete blocked",
        description: error.message,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    }
  };

  // money is collected outside the app: switching on a requested plan says it has been paid
  const activateRequest = async (s) => {
    try {
      const res = await fetch(`${API_BASE}/plans/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hospital_id: s.hospital_id, plan_id: s.plan_id, seats: s.doctor_seats }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not activate");
      toast({ title: data.message, status: "success", duration: 4000, isClosable: true });
      loadData();
    } catch (error) {
      toast({ title: "Activation failed", description: error.message, status: "error", duration: 5000, isClosable: true });
    }
  };

  const activateBranches = async (r) => {
    try {
      const res = await fetch(`${API_BASE}/plans/branches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hospital_id: r.hospital_id, branches: r.branches }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not activate");
      toast({ title: data.message, status: "success", duration: 4000, isClosable: true });
      loadData();
    } catch (error) {
      toast({ title: "Activation failed", description: error.message, status: "error", duration: 5000, isClosable: true });
    }
  };

  const subscriptionColumns = [
    {
      key: "hospital_name",
      label: "Hospital",
      render: (s) => (
        <Box>
          <Text fontWeight="600" color="#161616" fontSize="13px">
            {s.hospital_name}
          </Text>
          <Text fontSize="13px" color="var(--hx-muted)">
            {s.hospital_email}
          </Text>
        </Box>
      ),
    },
    {
      key: "plan_name",
      label: "Plan",
      render: (s) => (
        <HStack spacing={2}>
          <Text fontWeight="600" color="#161616" fontSize="13px">
            {s.plan_name}
          </Text>
          {s.is_free_trial && (
            <Badge colorScheme="green" borderRadius="full" fontSize="13px" px={2}>
              Trial
            </Badge>
          )}
          {s.doctor_seats && (
            <Text fontSize="13px" color="var(--hx-muted)">{s.active_doctors} doctors, {s.doctor_seats} paid</Text>
          )}
        </HStack>
      ),
    },
    {
      key: "starts_at",
      label: "Start",
      render: (s) =>
        s.starts_at ? new Date(s.starts_at).toLocaleDateString() : "—",
    },
    {
      key: "ends_at",
      label: "Expires",
      render: (s) =>
        s.ends_at
          ? `${new Date(s.ends_at).toLocaleDateString()}${
              typeof s.days_remaining === "number" && (s.effective_status || s.status) === "active"
                ? ` (${s.days_remaining}d left)`
                : ""
            }`
          : "—",
    },
    {
      key: "effective_status",
      label: "Status",
      render: (s) => {
        const st = s.effective_status || s.status;
        return (
          <HStack spacing={2}>
            <StatusBadge
              label={st.charAt(0).toUpperCase() + st.slice(1)}
              tone={st === "active" ? "success" : st === "expired" ? "danger" : "neutral"}
            />
            {st === "requested" && (
              <Button size="sm" onClick={() => activateRequest(s)}>
                Activate, ₹{Number(s.amount_paid).toLocaleString("en-IN")} paid
              </Button>
            )}
          </HStack>
        );
      },
    },
  ];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Administration / Subscription plans"
        greetingPrefix="Hospital"
        greetingName="Plans"
        subtitle="Create and manage hospital tiers (Free Trial, Premium, Extreme). If the plans table is empty, the 14-day Free Trial plan is seeded automatically."
        actions={
          <HStack spacing={2} wrap="wrap">
            <button
              type="button"
              className="hxp-pill-btn is-secondary is-sm"
              disabled={loading}
              onClick={loadData}
            >
              <RefreshCw size={15} />
              <span>{loading ? "Refreshing" : "Refresh"}</span>
            </button>
            <button
              type="button"
              className="hxp-pill-btn is-sm"
              onClick={() => openCreateModal()}
            >
              <Plus size={15} />
              <span>Add Plan</span>
            </button>
          </HStack>
        }
      />

      {/* Metrics */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing="16px" mb="20px">
        <MetricCard
          tone="green"
          icon={CreditCard}
          label="Total plans"
          value={plans.length}
          detail="Configured tiers"
        />
        <MetricCard
          tone="lavender"
          icon={Sparkles}
          label="Active plans"
          value={activePlansCount}
          detail="Visible at hospital onboarding"
        />
        <MetricCard
          tone="cream"
          icon={Building2}
          label="Active subscriptions"
          value={activeSubscriptionsCount}
          detail="Hospitals with live plans"
        />
      </SimpleGrid>

      {/* Plans Catalog */}
      <SurfacePanel
        title="Subscription Plans"
        right={
          <HStack spacing={2}>
            {!plans.some((p) => p.plan_name.toLowerCase() === "premium") && (
              <Button
                size="xs"
                borderRadius="999px"
                variant="outline"
                onClick={() => openCreateModal("premium")}
              >
                + Quick Add Premium
              </Button>
            )}
            {!plans.some((p) => p.plan_name.toLowerCase() === "extreme") && (
              <Button
                size="xs"
                borderRadius="999px"
                variant="outline"
                onClick={() => openCreateModal("extreme")}
              >
                + Quick Add Extreme
              </Button>
            )}
          </HStack>
        }
      >
        {loading ? (
          <Flex justify="center" py={10}>
            <Spinner size="lg" color="#111111" />
          </Flex>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing="16px">
            {plans.map((plan) => {
              const features = Array.isArray(plan.features) ? plan.features : [];
              return (
                <Box
                  key={plan.plan_id}
                  p="20px"
                  borderRadius="12px"
                  border="1px solid #EFEFEF"
                  bg={plan.is_free_trial ? "#F6FCF5" : "#FFFFFF"}
                  display="flex"
                  flexDirection="column"
                  justifyContent="space-between"
                  gap="14px"
                >
                  <Box>
                    <Flex justify="space-between" align="start" gap={2} mb={2}>
                      <Box>
                        <HStack spacing={2}>
                          <Text fontSize="17px" fontWeight="700" color="#161616">
                            {plan.plan_name}
                          </Text>
                          {plan.is_free_trial && (
                            <Badge colorScheme="green" borderRadius="full" px={2} fontSize="13px">
                              14-Day Trial
                            </Badge>
                          )}
                        </HStack>
                        <Text fontSize="13px" color="var(--hx-muted)" mt={0.5}>
                          Code: {plan.plan_code}, {plan.active_subscribers || 0} active
                        </Text>
                      </Box>
                      <StatusBadge
                        label={plan.is_active ? "Active" : "Inactive"}
                        tone={plan.is_active ? "success" : "neutral"}
                      />
                    </Flex>

                    <Flex align="baseline" gap={1.5} my={3}>
                      <Text fontSize="28px" fontWeight="800" color="#161616">
                        {Number(plan.price) === 0
                          ? "Free"
                          : `${plan.currency || "INR"} ${Number(plan.price).toLocaleString()}`}
                      </Text>
                      <Text fontSize="14px" color="var(--hx-muted)" fontWeight="500">
                        / {plan.duration_days} days
                      </Text>
                    </Flex>

                    {plan.description && (
                      <Text fontSize="14px" color="var(--hx-ink-2)" mb={3}>
                        {plan.description}
                      </Text>
                    )}

                    {features.length > 0 && (
                      <VStack align="start" spacing={1.5}>
                        {features.map((feat, idx) => (
                          <HStack key={idx} spacing={2} align="start">
                            <Box mt="3px" color="#166534">
                              <Check size={13} />
                            </Box>
                            <Text fontSize="13px" color="var(--hx-ink)">
                              {feat}
                            </Text>
                          </HStack>
                        ))}
                      </VStack>
                    )}
                  </Box>

                  <Flex
                    pt={3}
                    borderTop="1px solid #EFEFEF"
                    justify="space-between"
                    align="center"
                  >
                    <HStack spacing={2}>
                      <Switch
                        size="sm"
                        isChecked={plan.is_active}
                        onChange={() => handleTogglePlan(plan)}
                        colorScheme="green"
                      />
                      <Text fontSize="13px" color="var(--hx-ink-2)">
                        {plan.is_active ? "Enabled" : "Disabled"}
                      </Text>
                    </HStack>

                    <HStack spacing={1}>
                      <Button
                        size="xs"
                        variant="ghost"
                        borderRadius="999px"
                        leftIcon={<Edit3 size={13} />}
                        onClick={() => openEditModal(plan)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        colorScheme="red"
                        borderRadius="999px"
                        leftIcon={<Trash2 size={13} />}
                        onClick={() => handleDeletePlan(plan)}
                      >
                        Delete
                      </Button>
                    </HStack>
                  </Flex>
                </Box>
              );
            })}
          </SimpleGrid>
        )}
      </SurfacePanel>

      {branchRequests.length > 0 && (
        <SurfacePanel title="Branch requests">
          {branchRequests.map((r) => (
            <Flex key={r.addon_id} justify="space-between" align="center" gap="12px" wrap="wrap" py="8px">
              <Text fontSize="13px" fontWeight="600">{r.hospital_name}: {r.branches} extra branch{r.branches > 1 ? "es" : ""}</Text>
              <Button size="xs" borderRadius="999px" colorScheme="green" onClick={() => activateBranches(r)}>
                Activate, ₹{Number(r.amount).toLocaleString("en-IN")} paid
              </Button>
            </Flex>
          ))}
        </SurfacePanel>
      )}

      <InvoiceList apiBase={API_BASE} refresh={subscriptions.length} />

      {/* Hospital Subscriptions Overview */}
      <SurfacePanel title="Hospital Subscriptions">
        <DataTable
          columns={subscriptionColumns}
          rows={subscriptions}
          keyField="subscription_id"
          emptyTitle="No subscriptions yet"
          emptyDetail="Subscriptions appear here as soon as a hospital activates a Free Trial or paid plan."
        />
      </SurfacePanel>

      <RechargePanel apiBase={API_BASE} />

      {/* Create / Edit Plan Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
        <ModalOverlay bg="blackAlpha.400" />
        <ModalContent borderRadius="12px" bg="white">
          <ModalHeader borderBottom="1px solid #EFEFEF" pb={4}>
            <Text fontSize="17px" fontWeight="700" color="#161616">
              {editingPlan ? `Edit Plan: ${editingPlan.plan_name}` : "Create Subscription Plan"}
            </Text>
          </ModalHeader>
          <ModalCloseButton top={4} right={4} />
          <ModalBody py={5}>
            <VStack spacing={4}>
              <SimpleGrid columns={2} spacing={3} w="100%">
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600">
                    Plan Name
                  </FormLabel>
                  <Input
                    placeholder="e.g., Premium, Extreme"
                    value={form.plan_name}
                    onChange={(e) =>
                      setForm({ ...form, plan_name: e.target.value })
                    }
                    borderRadius="12px"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600">
                    Plan Code
                  </FormLabel>
                  <Input
                    placeholder="Auto-generated if blank"
                    value={form.plan_code}
                    onChange={(e) =>
                      setForm({ ...form, plan_code: e.target.value.toUpperCase() })
                    }
                    borderRadius="12px"
                  />
                </FormControl>
              </SimpleGrid>

              <SimpleGrid columns={3} spacing={3} w="100%">
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600">
                    Price
                  </FormLabel>
                  <Input
                    type="number"
                    min="0"
                    isDisabled={form.is_free_trial}
                    value={form.is_free_trial ? "0" : form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    borderRadius="12px"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600">For</FormLabel>
                  <Select borderRadius="12px" value={form.facility || ""} onChange={(e) => setForm({ ...form, facility: e.target.value })}>
                    <option value="">Any size</option>
                    <option value="clinic">Up to 5 doctors, no overnight patients</option>
                    <option value="hospital">6 or more doctors, or overnight patients</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600">Doctors included (empty: any number)</FormLabel>
                  <Input type="number" min={1} borderRadius="12px" value={form.included_doctors ?? ""} onChange={(e) => setForm({ ...form, included_doctors: e.target.value })} />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600">Most departments (empty: any number)</FormLabel>
                  <Input type="number" min={1} borderRadius="12px" value={form.max_departments ?? ""} onChange={(e) => setForm({ ...form, max_departments: e.target.value })} />
                </FormControl>

                {form.included_doctors != null && form.included_doctors !== "" && (
                  <FormControl>
                    <FormLabel fontSize="13px" fontWeight="600">
                      {String(form.plan_code || "").startsWith("TEAM_") ? "Not used: this plan's price above is for one doctor, and each further doctor follows the team price steps" : `Price per extra doctor (above ${form.included_doctors})`}
                    </FormLabel>
                    <Input type="number" min={0} borderRadius="12px" value={form.extra_doctor_price}
                      onChange={(e) => setForm({ ...form, extra_doctor_price: e.target.value })} />
                  </FormControl>
                )}

                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600">
                    Currency
                  </FormLabel>
                  <Select
                    value={form.currency}
                    onChange={(e) =>
                      setForm({ ...form, currency: e.target.value })
                    }
                    borderRadius="12px"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600">
                    Duration (Days)
                  </FormLabel>
                  <Input
                    type="number"
                    min="1"
                    value={form.duration_days}
                    onChange={(e) =>
                      setForm({ ...form, duration_days: e.target.value })
                    }
                    borderRadius="12px"
                  />
                </FormControl>
              </SimpleGrid>

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600">
                  Description
                </FormLabel>
                <Input
                  placeholder="Short plan summary..."
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  borderRadius="12px"
                />
              </FormControl>

              <FormControl as="fieldset">
                <FormLabel as="legend" fontSize="13px" fontWeight="600">
                  Parts of the product this plan includes
                </FormLabel>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={1}>
                  {allFeatures.map((f) => {
                    const out = form.excluded_features || [];
                    return (
                      <Checkbox key={f.key} size="sm" isChecked={!out.includes(f.key)}
                        onChange={(e) => setForm({ ...form, excluded_features: e.target.checked ? out.filter((k) => k !== f.key) : [...out, f.key] })}>
                        {f.label}
                      </Checkbox>
                    );
                  })}
                </SimpleGrid>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600">
                  Features (One per line)
                </FormLabel>
                <Textarea
                  rows={3}
                  placeholder={"Full OPD & IPD\nRBAC Access Control\nLab & Pharmacy"}
                  value={form.featuresText}
                  onChange={(e) =>
                    setForm({ ...form, featuresText: e.target.value })
                  }
                  borderRadius="12px"
                />
              </FormControl>

              <Flex w="100%" justify="space-between" align="center" pt={1}>
                <HStack spacing={2}>
                  <Switch
                    isChecked={form.is_free_trial}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        is_free_trial: e.target.checked,
                        price: e.target.checked ? "0" : form.price,
                        duration_days: e.target.checked ? "14" : form.duration_days,
                      })
                    }
                    colorScheme="green"
                  />
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                    One-Time Free Trial Plan
                  </Text>
                </HStack>

                <HStack spacing={2}>
                  <Switch
                    isChecked={form.is_active}
                    onChange={(e) =>
                      setForm({ ...form, is_active: e.target.checked })
                    }
                    colorScheme="purple"
                  />
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                    Active
                  </Text>
                </HStack>
              </Flex>
            </VStack>
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" gap={2}>
            <Button variant="outline" borderRadius="999px" onClick={onClose}>
              Cancel
            </Button>
            <Button
              bg="#111111"
              color="white"
              _hover={{ bg: "#262629" }}
              borderRadius="999px"
              px={6}
              isLoading={saving}
              onClick={handleSavePlan}
            >
              {editingPlan ? "Update Plan" : "Create Plan"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </AdminLayout>
  );
}
