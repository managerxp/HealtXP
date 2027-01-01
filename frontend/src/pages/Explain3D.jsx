// Pictures a doctor can open beside any patient. Nothing here is read from or saved to a record.
import React, { Suspense, lazy, useState } from "react";
import { Box, Button, Heading, Text, Wrap } from "@chakra-ui/react";

const VIEWS = { // each one's 3D code loads only when it is chosen
  Heart: lazy(() => import("../components/Heart3D")),
  Brain: lazy(() => import("../components/Brain3D")),
  Knee: lazy(() => import("../components/Knee3D")),
  Spine: lazy(() => import("../components/Spine3D")),
  Eye: lazy(() => import("../components/Eye3D")),
  Ear: lazy(() => import("../components/Ear3D")),
  "Children's lungs": lazy(() => import("../components/Lungs3D")),
  Skin: lazy(() => import("../components/Skin3D")),
  Teeth: lazy(() => import("../components/Tooth3D")),
  Pregnancy: lazy(() => import("../components/Pregnancy3D")),
  Diabetes: lazy(() => import("../components/Diabetes3D")),
  IVF: lazy(() => import("../components/Ivf3D")),
};

export default function Explain3D() {
  const [name, setName] = useState("Heart"), View = VIEWS[name];
  return (
    <Box p={{ base: 3, md: 6 }} maxW="1100px">
      <Heading size="lg" mb={1}>Explain in 3D</Heading>
      <Text color="gray.600" mb={4}>Pick a picture and show it to your patient. Dental treatments, step by step, are in Dental.</Text>
      <Wrap mb={4} role="group" aria-label="Choose a picture">
        {Object.keys(VIEWS).map((key) => <Button key={key} size="sm" colorScheme="blue" variant={key === name ? "solid" : "outline"} aria-pressed={key === name} onClick={() => setName(key)}>{key}</Button>)}
      </Wrap>
      <Suspense fallback={<Text>Loading the 3D view…</Text>}><View key={name} /></Suspense>
    </Box>
  );
}
