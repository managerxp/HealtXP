import React from 'react';
import {
  Card,
  CardBody,
  Flex,
  VStack,
  Text,
  Heading,
  HStack,
  Icon,
  Box,
} from '@chakra-ui/react';
import { FiTrendingUp } from 'react-icons/fi';

const MetricCard = ({ label, value, icon, trend, color = 'blue' }) => (
  <div style={{ borderTop: "2px solid var(--hx-line)", padding: "10px 0 4px" }}>
    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--hx-muted)" }}>{label}</div>
    <div style={{ fontSize: "26px", fontWeight: 700, lineHeight: 1.2, color: "var(--hx-ink)", marginTop: "4px" }}>{value ?? "—"}</div>
  </div>
);

export default MetricCard;