import React, { useCallback, useState } from "react";
import { Alert, AlertIcon, Box, Flex, Input, Text } from "@chakra-ui/react";
import PayNow from "./PayNow";
import { isTeamPlan, teamExtra } from "../utils/teamPrice";

// The number of doctors on a per-doctor plan. The server works out the real charge; this mirrors its price rule for display.
export const isSeatPlan = (plan) => plan?.included_doctors != null;
// same rule as the server (utils/seats.js): extra doctors are cheaper in twos and threes
export const extraCost = (one, n) => (one * (Math.floor(n / 3) * 2099 + [0, 799, 1499][n % 3])) / 799;
export const seatPrice = (plan, seats) =>
  Math.round(Number(plan.price) + (isTeamPlan(plan) ? teamExtra(plan, Number(seats) || 1)
    : isSeatPlan(plan) ? extraCost(Number(plan.extra_doctor_price || 0), Math.max(0, seats - plan.included_doctors)) : 0));
export const rupees = (n) => `\u20b9${Number(n).toLocaleString("en-IN")}`;
export const period = (plan) => (plan.duration_days >= 365 ? "a year" : plan.duration_days === 30 ? "a month" : `for ${plan.duration_days} days`);
// the earlier clinic and hospital plans are offered only to those already on one
const EARLIER = /^(CLINIC|HOSP_STARTER)_[MY]$/;
export const plansFor = (plans, info) => {
  const held = [info?.active?.plan_id, info?.requested?.plan_id];
  const team = plans.some(isTeamPlan);
  return plans.filter((p) => (!p.facility || !info || p.facility === info.facility) && !(team && EARLIER.test(p.plan_code) && !held.includes(p.plan_id)));
};

export function useSeats(apiBase, hospitalId) {
  const [info, setInfo] = useState(null);
  const [seats, setSeats] = useState(1);
  const load = useCallback(async () => {
    const res = await fetch(`${apiBase}/plans/seats?hospital_id=${hospitalId}`);
    const body = await res.json();
    if (!body?.success) return null;
    setInfo(body.data);
    setSeats(body.data.active?.doctor_seats || body.data.requested?.doctor_seats || Math.max(1, body.data.doctors, body.data.planned || 0));
    return body.data;
  }, [apiBase, hospitalId]);
  return { info, seats, setSeats, load };
}

export default function SeatPicker({ info, seats, setSeats, apiBase, onPaid }) {
  if (!info) return null;
  return (
    <Box bg="#FFFFFF" border="1px solid #EFEFEF" borderRadius="12px" p="16px 20px" mb="16px">
      {info.requested && (
        <Alert status="info" borderRadius="8px" mb="12px" fontSize="14px" flexWrap="wrap">
          <AlertIcon />
          Request sent for {info.requested.plan_name}{info.requested.doctor_seats ? `, ${info.requested.doctor_seats} doctors` : ""} ({rupees(info.requested.amount)} including GST). It starts once {info.payment ? "you pay" : "payment is confirmed"}.
          <PayNow what="plan" amount={info.requested.amount} payment={info.payment} apiBase={apiBase} onPaid={onPaid} />
        </Alert>
      )}
      <Flex align="center" gap="14px" wrap="wrap">
        <Text as="label" htmlFor="doctor-seats" fontSize="14px" fontWeight="700">How many doctors?</Text>
        <Input id="doctor-seats" type="number" min={1} max={500} w="100px" value={seats}
          onChange={(e) => setSeats(e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))))} />
        <Text fontSize="13px" color="#6B6B75">
          {info.doctors} active now{info.branches?.covered ? " across all your locations" : ""}{info.active?.doctor_seats ? `, your plan covers ${info.active.doctor_seats}` : ""}. Prices include GST. Extra doctors added mid-way are charged only for the days left.
        </Text>
      </Flex>
    </Box>
  );
}
