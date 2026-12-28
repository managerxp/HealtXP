// The few details needed to register a walk-in on the check-in screen itself.
// Everything else (address, ID, insurance) can be added later from the patient's record.
import React from "react";
import { Box, Checkbox, FormControl, FormLabel, Input, Select, SimpleGrid, Text } from "@chakra-ui/react";
import { validateBasicInfo, validateContactInfo } from "../../utils/validation";

export const blankPatient = {
  FirstName: "", LastName: "", Age: "", Gender: "", PhoneNumber: "", EmailID: "",
  GuardianName: "", GuardianContactNo: "", PrivacyConsent: false, WhatsAppOptIn: true,
};

// The first thing still missing or wrong, or "" when the patient can be saved.
export const newPatientProblem = (p) => Object.values({ ...validateBasicInfo(p), ...validateContactInfo(p) })[0] || "";

const NewPatientFields = ({ value, onChange }) => {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const field = (label, key, props) => (
    <FormControl isRequired>
      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">{label}</FormLabel>
      <Input size="sm" value={value[key]} onChange={set(key)} {...props} />
    </FormControl>
  );
  const child = String(value.Age).trim() !== "" && Number(value.Age) < 18;
  return (
    <Box px="24px" pt="20px">
      <Text fontSize="15px" fontWeight="700" color="#161616" mb="10px">New patient</Text>
      <SimpleGrid columns={{ base: 1, md: 3, lg: 5 }} spacing="12px">
        {field("First name", "FirstName", { autoFocus: true })}
        {field("Last name", "LastName")}
        {field("Age", "Age", { type: "number", min: 0, max: 120 })}
        <FormControl isRequired>
          <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Gender</FormLabel>
          <Select size="sm" value={value.Gender} onChange={set("Gender")} placeholder="Select">
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </Select>
        </FormControl>
        {field("Mobile number", "PhoneNumber", { type: "tel" })}
        {child && field("Guardian name", "GuardianName")}
        {child && field("Guardian phone", "GuardianContactNo", { type: "tel" })}
      </SimpleGrid>
      <Checkbox mt="12px" size="sm" isChecked={value.PrivacyConsent} onChange={set("PrivacyConsent")}>
        The patient (or guardian) has read the <a href="/privacy" target="_blank" rel="noreferrer"><u>privacy notice</u></a> and agrees to their details being used for care and records
      </Checkbox>
      <Checkbox mt="8px" size="sm" display="flex" isChecked={value.WhatsAppOptIn} onChange={set("WhatsAppOptIn")}>
        Send lab reports and appointment updates on WhatsApp
      </Checkbox>
      {value.FirstName && newPatientProblem(value) && (
        <Text mt="8px" fontSize="12px" color="var(--hx-muted)">{newPatientProblem(value)}</Text>
      )}
    </Box>
  );
};

export default NewPatientFields;
