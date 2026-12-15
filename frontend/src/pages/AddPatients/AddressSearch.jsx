import { useEffect, useRef, useState } from "react";
import { Box, FormLabel, Input, Text } from "@chakra-ui/react";

// Google Places (New) address suggestions. Shown only when VITE_GOOGLE_MAPS_KEY is set.
// Restrict that key to your website address and to "Places API (New)" in Google Cloud.
const KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY;
const REGION = (import.meta.env.VITE_GOOGLE_PLACES_REGION || "in").toLowerCase(); // "" = worldwide
const BASE = "https://places.googleapis.com/v1";

const part = (components, ...types) => components.find((c) => types.some((t) => c.types?.includes(t)))?.longText || "";

// one session per search-then-pick, so Google bills it as a single lookup
const newSession = () => crypto.randomUUID();

export default function AddressSearch({ countries, onPick }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState([]);
  const [note, setNote] = useState("");
  const session = useRef(newSession());

  useEffect(() => {
    if (text.trim().length < 3) { setItems([]); return undefined; }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${BASE}/places:autocomplete`, {
          method: "POST",
          signal: ctl.signal,
          headers: { "Content-Type": "application/json", "X-Goog-Api-Key": KEY },
          body: JSON.stringify({ input: text, sessionToken: session.current, ...(REGION && { includedRegionCodes: [REGION] }) }),
        });
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        setItems((data.suggestions || []).filter((s) => s.placePrediction).slice(0, 5).map((s) => s.placePrediction));
        setNote("");
      } catch (e) {
        if (e.name !== "AbortError") { setItems([]); setNote("Address search is not available right now. Please type the address."); }
      }
    }, 300);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [text]);

  const pick = async (p) => {
    try {
      const res = await fetch(`${BASE}/places/${p.placeId}?sessionToken=${session.current}`, {
        headers: { "X-Goog-Api-Key": KEY, "X-Goog-FieldMask": "addressComponents" },
      });
      if (!res.ok) throw new Error(res.status);
      const c = (await res.json()).addressComponents || [];
      const street = [part(c, "street_number"), part(c, "route")].filter(Boolean).join(" ");
      const area = part(c, "sublocality_level_1", "sublocality", "neighborhood");
      const country = part(c, "country");
      onPick({
        AddressLine1: [street, area].filter(Boolean).join(", ") || p.structuredFormat?.mainText?.text || p.text?.text || "",
        City: part(c, "locality", "postal_town") || part(c, "administrative_area_level_3"),
        District: part(c, "administrative_area_level_3", "administrative_area_level_2"),
        State: part(c, "administrative_area_level_1"),
        PostalCode: part(c, "postal_code"),
        ...(countries.includes(country) && { Country: country }),
      });
      setText(""); setItems([]); setNote("");
    } catch {
      setNote("Could not read that address. Please type it.");
    }
    session.current = newSession();
  };

  if (!KEY) return null;
  return (
    <Box mb="16px" position="relative" maxW="520px">
      <FormLabel htmlFor="address-search" fontSize="13px" fontWeight="500" color="var(--hx-ink-2)" mb="4px">Search address</FormLabel>
      <Input
        id="address-search" role="combobox" aria-expanded={items.length > 0} aria-controls="address-suggestions" autoComplete="off"
        h="36px" fontSize="14px" borderColor="var(--hx-line-soft)" borderRadius="6px" bg="white"
        placeholder="Start typing the house, street or area" value={text} onChange={(e) => setText(e.target.value)}
      />
      {items.length > 0 && (
        <Box as="ul" id="address-suggestions" role="listbox" listStyleType="none" m="0" p="4px" position="absolute" zIndex={5} left="0" right="0"
          bg="white" border="1px solid var(--hx-line-soft)" borderRadius="8px" boxShadow="0 8px 24px rgba(0,0,0,.08)" mt="4px">
          {items.map((p) => (
            <Box as="li" key={p.placeId} role="option" tabIndex={0} px="10px" py="8px" borderRadius="6px" cursor="pointer" fontSize="13px"
              _hover={{ bg: "var(--hx-surface-2)" }} _focus={{ bg: "var(--hx-surface-2)", outline: "none" }}
              onClick={() => pick(p)} onKeyDown={(e) => e.key === "Enter" && pick(p)}>
              <Text fontWeight="600" color="var(--hx-ink)">{p.structuredFormat?.mainText?.text || p.text?.text}</Text>
              <Text color="var(--hx-ink-2)" fontSize="13px">{p.structuredFormat?.secondaryText?.text}</Text>
            </Box>
          ))}
        </Box>
      )}
      {note && <Text fontSize="13px" color="var(--hx-ink-2)" mt="4px">{note}</Text>}
      <Text fontSize="13px" color="var(--hx-muted)" mt="4px">Powered by Google. You can still type the address yourself.</Text>
    </Box>
  );
}
