import React, { useState } from "react";
import { Box, Button, Flex, Link, Text } from "@chakra-ui/react";
import PayNow from "./PayNow";
import { rupees } from "./SeatPicker";

// WhatsApp credits left, and the packs that can be added. Shown to clinics and hospitals on a paid plan.
export default function CreditsCard({ info, apiBase, onPaid }) {
  const c = info?.credits;
  const [code, setCode] = useState("W10K");
  if (!c) return null;
  const pack = c.packs.find((p) => p.code === code) || c.packs[0];
  const n = (x) => x.toLocaleString("en-IN");
  return (
    <Box bg="#FFFFFF" border="1px solid #EFEFEF" borderRadius="12px" p="16px 20px" my="16px">
      <Text fontSize="16px" fontWeight="700">WhatsApp credits</Text>
      <Text fontSize="14px" mt="4px">
        {n(c.left)} of {n(c.free)} free credits left this year{c.extra ? `, and ${n(c.extra)} bought credits` : ""}.{c.over ? ` ${n(c.over)} more messages were sent than you have credits for.` : ""}
      </Text>
      <Text fontSize="13px" color="#6B6B75">
        One credit is one reminder or notice sent on WhatsApp from our number. New free credits on {new Date(c.renews).toLocaleDateString()}. Bought credits are used after the free ones and do not expire.
      </Text>
      {info.branches?.covered_by_main ? (
        <Text fontSize="13px" mt="10px">To add credits, sign in to {info.branches.main_name}.</Text>
      ) : (
        <>
          <Flex gap="10px" wrap="wrap" mt="12px" role="radiogroup" aria-label="Credit pack">
            {c.packs.map((p) => (
              <Button key={p.code} role="radio" aria-checked={p.code === pack.code} h="auto" py="10px" px="18px" borderRadius="12px" bg="#FFFFFF"
                border={p.code === pack.code ? "2px solid #111111" : "1px solid #EFEFEF"} onClick={() => setCode(p.code)}>
                <Box textAlign="left">
                  <Text fontSize="14px" fontWeight="700">{n(p.credits)} credits</Text>
                  <Text fontSize="13px" fontWeight="500" color="#6B6B75">{rupees(p.price)} including GST</Text>
                </Box>
              </Button>
            ))}
          </Flex>
          {info.payment
            ? <PayNow what="credits" pack={pack.code} amount={pack.price} payment={info.payment} apiBase={apiBase} onPaid={onPaid} />
            : <Text fontSize="13px" mt="10px">To add this pack, <Link textDecoration="underline" href="mailto:support@managerxp.com?subject=HealthXP%20WhatsApp%20credits">email us</Link>.</Text>}
        </>
      )}
    </Box>
  );
}
