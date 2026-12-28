import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Box, Button, Heading, Input, Text, VStack, Alert, AlertIcon, Code, SimpleGrid, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

// Two-step login: turn it on with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy).
export default function Security() {
  const [st, setSt] = useState(null), [setup, setSetup] = useState(null), [code, setCode] = useState(""), [pw, setPw] = useState(""), [codes, setCodes] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const toast = useToast();
  const load = () => api.get("/two-step/status").then((r) => setSt(r.data)).catch(() => setErr("Could not load."));
  useEffect(() => { load(); }, []);
  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.response?.data?.message || "Something went wrong."); } setBusy(false); };
  const start = () => run(async () => setSetup((await api.post("/two-step/setup")).data));
  const enable = () => run(async () => { const r = await api.post("/two-step/enable", { code }); setCodes(r.data.recoveryCodes); setSetup(null); setCode(""); load(); });
  const disable = () => run(async () => { await api.post("/two-step/disable", { password: pw, code }); setPw(""); setCode(""); toast({ status: "success", title: "Two-step login is off" }); load(); });
  return (
    <Box p={6} maxW="560px">
      <Heading size="md" mb={2}>Two-step login</Heading>
      <Text color="gray.600" mb={4} fontSize="sm">Adds a 6-digit code from your phone to every sign-in, so a stolen password alone cannot open patient records.</Text>
      {err && <Alert status="error" borderRadius="md" mb={3}><AlertIcon />{err}</Alert>}
      {st && !st.enabled && !setup && !codes && <Button colorScheme="blue" onClick={start} isLoading={busy}>Turn on two-step login</Button>}
      {setup && (
        <VStack align="stretch" spacing={3}>
          <Text><b>1.</b> Install an authenticator app on your phone and scan this picture.</Text>
          <Box alignSelf="center" p={3} bg="white" borderRadius="md"><QRCodeSVG value={setup.uri} size={176} /></Box>
          <Text fontSize="sm">Cannot scan? Type this key into the app: <Code>{setup.secret}</Code></Text>
          <Text><b>2.</b> Type the 6-digit code the app shows now.</Text>
          <Input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={7} placeholder="123456" />
          <Button colorScheme="green" onClick={enable} isLoading={busy} isDisabled={code.replace(/\s/g, "").length !== 6}>Confirm and turn on</Button>
        </VStack>
      )}
      {codes && (
        <VStack align="stretch" spacing={3}>
          <Alert status="success" borderRadius="md"><AlertIcon />Two-step login is on.</Alert>
          <Text fontWeight="600">Save these recovery codes now. Each works once if you lose your phone. They will not be shown again.</Text>
          <SimpleGrid columns={2} spacing={2}>{codes.map((c) => <Code key={c} p={2} textAlign="center">{c}</Code>)}</SimpleGrid>
          <Button onClick={() => window.print()} variant="outline">Print</Button>
          <Button onClick={() => setCodes(null)} colorScheme="blue">I have saved them</Button>
        </VStack>
      )}
      {st?.enabled && !codes && (
        <VStack align="stretch" spacing={3}>
          <Alert status="success" borderRadius="md"><AlertIcon />Two-step login is on. Recovery codes left: {st.recoveryLeft}.</Alert>
          <Text fontSize="sm" color="gray.600">To turn it off, enter your password and a current code.</Text>
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" />
          <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" inputMode="numeric" />
          <Button colorScheme="red" variant="outline" onClick={disable} isLoading={busy} isDisabled={!pw || code.replace(/\s/g, "").length !== 6}>Turn off</Button>
        </VStack>
      )}
    </Box>
  );
}
