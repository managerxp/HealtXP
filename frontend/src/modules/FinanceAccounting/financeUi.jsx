import React from "react";
import { Box, Flex, Heading, Text, VStack, Icon, Th, Input } from "@chakra-ui/react";

export const PageLoader = ({ label = "Loading…" }) => (
  <Flex justify="center" align="center" h="400px">
    <VStack spacing={3}>
      <Box
        w="24px"
        h="24px"
        border="2.5px solid #EFEFEF"
        borderTopColor="#111111"
        borderRadius="50%"
        animation="spin 0.6s linear infinite"
        sx={{
          "@keyframes spin": { to: { transform: "rotate(360deg)" } },
        }}
      />
      <Text fontSize="13px" color="var(--hx-muted)">
        {label}
      </Text>
    </VStack>
  </Flex>
);

export const PageHeader = ({ title, count, subtitle, actions }) => (
  <Flex
    justify="space-between"
    align="center"
    mb="20px"
    pb="16px"
    borderBottom="1px solid #EFEFEF"
    flexWrap="wrap"
    gap="12px"
  >
    <Box>
      <Flex align="center" gap="10px" mb="4px">
        <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
          {title}
        </Heading>
        {count !== undefined && count !== null && (
          <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
              {count}
            </Text>
          </Flex>
        )}
      </Flex>
      {subtitle && (
        <Text fontSize="13px" color="var(--hx-muted)">
          {subtitle}
        </Text>
      )}
    </Box>
    {actions && <Box>{actions}</Box>}
  </Flex>
);

export const SearchFilterBar = ({ value, onChange, placeholder = "Search…", countText, rightControls }) => (
  <Flex
    mb="16px"
    gap="12px"
    align="center"
    bg="white"
    border="1px solid #EFEFEF"
    borderRadius="8px"
    px="14px"
    py="10px"
    flexWrap="wrap"
  >
    <Text fontSize="13px" color="var(--hx-placeholder)" flexShrink={0}>
      ⌕
    </Text>
    <Input
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      variant="unstyled"
      fontSize="14px"
      color="#161616"
      _placeholder={{ color: "#b0b8c4" }}
      flex="1"
      minW="180px"
    />
    {value && (
      <Box
        as="button"
        w="16px"
        h="16px"
        borderRadius="4px"
        bg="#EFEFEF"
        color="#6B6B75"
        fontSize="13px"
        fontWeight="700"
        display="flex"
        alignItems="center"
        justifyContent="center"
        cursor="pointer"
        border="none"
        onClick={() => onChange("")}
        _hover={{ bg: "#d0d5dd" }}
        lineHeight="1"
        flexShrink={0}
      >
        ×
      </Box>
    )}
    {rightControls}
    {countText && (
      <>
        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
        <Text fontSize="13px" color="var(--hx-muted)" flexShrink={0} whiteSpace="nowrap">
          {countText}
        </Text>
      </>
    )}
  </Flex>
);

export const TableCard = ({ children }) => (
  <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
    <Box overflowX="auto">{children}</Box>
  </Box>
);

export const CleanTh = ({ children, isNumeric, ...props }) => (
  <Th
    py="10px"
    fontSize="13px"
    fontWeight="600"
    color="#6B6B75"


    borderBottom="1px solid #EFEFEF"
    bg="#fafbfc"
    isNumeric={isNumeric}
    {...props}
  >
    {children}
  </Th>
);

const PILL_THEMES = {
  blue: { bg: "#F0EEFE", color: "#111111", dot: "#111111" },
  green: { bg: "#f0fdf4", color: "#166534", dot: "#10b981" },
  red: { bg: "#fef2f2", color: "#B91C1C", dot: "#ef4444" },
  amber: { bg: "#fffbeb", color: "#92400E", dot: "#f59e0b" },
  purple: { bg: "#f5f3ff", color: "#4A3FD1", dot: "#8b5cf6" },
  gray: { bg: "#f5f7fa", color: "#5f6b7a", dot: "#94a3b8" },
};

export const StatusPill = ({ label, tone = "gray", showDot = true }) => {
  const theme = PILL_THEMES[tone] || PILL_THEMES.gray;
  return (
    <Flex
      bg={theme.bg}
      borderRadius="4px"
      px="7px"
      py="2px"
      display="inline-flex"
      align="center"
      gap="5px"
    >
      {showDot && <Box w="4px" h="4px" borderRadius="50%" bg={theme.dot} flexShrink={0} />}
      <Text fontSize="13px" fontWeight="500" color={theme.color} lineHeight="1.3">
        {label}
      </Text>
    </Flex>
  );
};

export const EmptyStateCard = ({ icon, title, subtitle, action }) => (
  <Flex
    justify="center"
    align="center"
    py="70px"
    bg="white"
    border="1px solid #EFEFEF"
    borderRadius="8px"
  >
    <VStack spacing="12px">
      <Box
        w="48px"
        h="48px"
        borderRadius="12px"
        bg="#f5f7fa"
        border="1px solid #EFEFEF"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <Icon as={icon} boxSize={5} color="#b0b8c4" />
      </Box>
      <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
        {title}
      </Text>
      {subtitle && (
        <Text fontSize="13px" color="var(--hx-placeholder)">
          {subtitle}
        </Text>
      )}
      {action}
    </VStack>
  </Flex>
);
