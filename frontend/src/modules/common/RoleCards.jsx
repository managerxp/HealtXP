import { useState } from "react";
import { Box, Checkbox, Heading, Select, SimpleGrid, Text } from "@chakra-ui/react";
import { CARD_GROUPS, DEFAULT_CARDS } from "../../utils/dashboardCards";

// One tick = one card for that role. Saved as it is ticked.
export default function RoleCards({ roles, rows, hospitalId, apiCall, reload }) {
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = rows.filter((r) => r.role === role && r.dashboard_name.startsWith("card:"));
  const chosen = mine.some((r) => r.dashboard_name === "card:set");
  const has = (key) => (chosen ? mine.some((r) => r.dashboard_name === `card:${key}`) : DEFAULT_CARDS.includes(key));
  const add = (name) => apiCall("/dashboard-access", { method: "POST", body: JSON.stringify({ hospital_id: Number(hospitalId), role, dashboard_name: name }) });

  const toggle = async (key, on) => {
    setBusy(true);
    // the first change also writes down what the role had by default
    if (!chosen) for (const name of ["card:set", ...DEFAULT_CARDS.filter((k) => k !== key).map((k) => `card:${k}`)]) await add(name);
    const row = mine.find((r) => r.dashboard_name === `card:${key}`);
    if (on) await add(`card:${key}`);
    else if (row) await apiCall(`/dashboard-access/${row.access_id}`, { method: "DELETE" });
    await reload();
    setBusy(false);
  };

  return (
    <Box bg="white" borderRadius="18px" p="16px" mb="12px">
      <Heading fontSize="16px" mb="2px">Dashboard cards for each role</Heading>
      <Text fontSize="13px" color="gray.600" mb="10px">Pick a role, then tick the cards it may see. Admins always see every card.</Text>
      <Select aria-label="Role" placeholder="Choose a role" maxW="280px" size="sm" value={role} onChange={(e) => setRole(e.target.value)}>
        {roles.filter((r) => r.role.toLowerCase() !== "admin").map((r) => <option key={r.rid} value={r.role}>{r.role}</option>)}
      </Select>
      {role && (
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing="14px" mt="12px">
          {CARD_GROUPS.map(([group, cards]) => (
            <Box key={group}>
              <Text fontSize="13px" fontWeight="700" mb="4px">{group}</Text>
              {cards.map(([key, label, money]) => (
                <Checkbox key={key} display="flex" py="3px" size="sm" isChecked={has(key)} isDisabled={busy} onChange={(e) => toggle(key, e.target.checked)}>
                  {label}{money ? " (money)" : ""}
                </Checkbox>
              ))}
            </Box>
          ))}
        </SimpleGrid>
      )}
    </Box>
  );
}
