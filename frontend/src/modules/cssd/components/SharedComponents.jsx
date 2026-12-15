// src/components/SharedComponents.jsx
import React from 'react';
import {
  Box, Flex, Text, Badge, Spinner, Alert, AlertIcon,
  Icon, Tooltip,
} from '@chakra-ui/react';
import { CheckCircleIcon, WarningIcon, TimeIcon } from '@chakra-ui/icons';

// ─── STATUS BADGE ─────────────────────────────────────────────────────────────
export const StatusBadge = ({ status }) => {
  const map = {
    Pass: 'green', Completed: 'green', 'In Stock': 'green', Resolved: 'green', Acknowledged: 'green',
    Fail: 'red', Failed: 'red', Recalled: 'red',
    Pending: 'yellow', 'In Progress': 'yellow', Open: 'yellow', 'Expiring Soon': 'orange',
    Issued: 'blue', Expired: 'gray', Damaged: 'red', Soiled: 'orange', Good: 'green',
  };
  return (
    <Badge colorScheme={map[status] || 'gray'} borderRadius="full" px={3} py={1} fontSize="sm">
      {status}
    </Badge>
  );
};

// ─── PHASE HEADER ─────────────────────────────────────────────────────────────
export const PhaseHeader = ({ phase, title, description, icon }) => (
  <Box
    bg="medical.600"
    color="white" p={6} borderRadius="xl" mb={6}
    boxShadow="lg"
  >
    <Flex align="center" gap={4}>
      <Box fontSize="3xl">{icon}</Box>
      <Box>
        <Text fontSize="2xl" fontWeight="bold">{title}</Text>
        <Text fontSize="sm" opacity={0.85} mt={1}>{description}</Text>
      </Box>
    </Flex>
  </Box>
);

// ─── STAT CARD ────────────────────────────────────────────────────────────────
export const StatCard = ({ label, value, sub, color = 'medical', icon }) => (
  <div style={{ borderTop: "2px solid var(--hx-line)", padding: "10px 0 4px" }}>
    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--hx-muted)" }}>{label}</div>
    <div style={{ fontSize: "26px", fontWeight: 700, lineHeight: 1.2, color: "var(--hx-ink)", marginTop: "4px" }}>{value ?? "—"}</div>
    {sub && <div style={{ fontSize: "13px", color: "var(--hx-muted)", marginTop: "2px" }}>{sub}</div>}
  </div>
);

// ─── DATA TABLE ───────────────────────────────────────────────────────────────
export const DataTable = ({ columns, rows, emptyMsg = 'No records found' }) => (
  <Box overflowX="auto" borderRadius="xl" boxShadow="md" bg="white">
    <Box as="table" w="100%" style={{ borderCollapse: 'collapse' }}>
      <Box as="thead">
        <Box as="tr" bg="medical.50">
          {columns.map((col) => (
            <Box as="th" key={col.key}
              p={3} textAlign="left" fontSize="sm" fontWeight="700"
              color="var(--hx-ink-2)"
              borderBottom="2px solid" borderColor="medical.100"
            >
              {col.label}
            </Box>
          ))}
        </Box>
      </Box>
      <Box as="tbody">
        {rows.length === 0 ? (
          <Box as="tr">
            <Box as="td" colSpan={columns.length} p={8} textAlign="center" color="gray.400">
              {emptyMsg}
            </Box>
          </Box>
        ) : rows.map((row, i) => (
          <Box as="tr" key={row.id || i}
            _hover={{ bg: 'medical.50' }}
            borderBottom="1px solid" borderColor="gray.100"
          >
            {columns.map((col) => (
              <Box as="td" key={col.key} p={3} fontSize="sm" color="gray.700">
                {col.render ? col.render(row) : (row[col.key] ?? '—')}
              </Box>
            ))}
          </Box>
        ))}
      </Box>
    </Box>
  </Box>
);

// ─── FORM CARD ────────────────────────────────────────────────────────────────
export const FormCard = ({ title, children }) => (
  <Box bg="white" borderRadius="xl" boxShadow="md" p={6} mb={6}>
    {title && (
      <Text fontSize="lg" fontWeight="bold" color="#1A202C" mb={4}
        borderBottom="2px solid" borderColor="medical.100" pb={3}
      >
        {title}
      </Text>
    )}
    {children}
  </Box>
);

// ─── LOADING ─────────────────────────────────────────────────────────────────
export const LoadingSpinner = () => (
  <Flex justify="center" align="center" h="200px">
    <Spinner size="xl" color="medical.500" thickness="4px" />
  </Flex>
);


