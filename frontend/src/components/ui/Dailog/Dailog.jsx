import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  Box,
  Text,
  Avatar,
  Grid,
  HStack,
  VStack,
  Flex,
} from "@chakra-ui/react";
import LoadingSkeleton from "../LoadingSkeletion/LoadingSkeletion";

function DialogModal({
  open,
  onClose,
  title,
  data,
  fields,
  onEdit,
  calculateAge,
}) {
  const displayValue = (value, type) => {
    if (!value || value === "") return "—";
    if (type === "date") {
      return new Date(value).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
    return value;
  };

  const contactFields = fields.filter((f) =>
    ["phone_number", "emergency_contact_no", "email_id"].includes(f.key)
  );

  const medicalFields = fields.filter((f) =>
    ["gender", "date_of_birth", "age", "blood_group"].includes(f.key)
  );

  const addressFields = fields.filter((f) =>
    ["address_line1", "landmark", "state", "country"].includes(f.key)
  );

  const identityFields = fields.filter((f) =>
    ["first_name", "last_name", "umr_no"].includes(f.key)
  );

  const FieldRow = ({ label, value, type }) => (
    <Flex
      justify="space-between"
      align="baseline"
      py="8px"
      borderBottom="1px solid #f0f2f5"
    >
      <Text
        fontSize="12px"
        fontWeight="500"
        color="#7f8c9b"
        flexShrink={0}
        mr="16px"
      >
        {label}
      </Text>
      <Text
        fontSize="13px"
        fontWeight="400"
        color="#2c3e50"
        textAlign="right"
        wordBreak="break-word"
        lineHeight="1.4"
      >
        {displayValue(value, type)}
      </Text>
    </Flex>
  );

  const SectionBlock = ({ label, children }) => (
    <Box>
      <Text
        fontSize="10px"
        fontWeight="600"
        color="#b0b8c4"
        textTransform="uppercase"
        letterSpacing="0.08em"
        mb="8px"
        pb="8px"
        borderBottom="1px solid #e8ecf1"
      >
        {label}
      </Text>
      {children}
    </Box>
  );

  return (
    <Modal onClose={onClose} isOpen={open} isCentered size="xl">
      <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />

      <ModalContent
        bg="white"
        borderRadius="12px"
        boxShadow="0 16px 48px rgba(0,0,0,0.18)"
        border="1px solid #e8ecf1"
        maxW="960px"
        w="calc(100% - 48px)"
        maxH="calc(100vh - 80px)"
        my="auto"
        overflow="hidden"
      >
        {/* Header */}
        <Flex
          px="24px"
          py="16px"
          borderBottom="1px solid #e8ecf1"
          align="center"
          gap="14px"
          flexShrink={0}
        >
          {data && (
            <Avatar
              size="md"
              src={"http://localhost:6100" + (data.photo_url || "")}
              name={data.first_name + " " + data.last_name}
              bg="#1a73e8"
              color="white"
              flexShrink={0}
            />
          )}

          <Box flex="1" minW="0">
            <Text
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.3"
              noOfLines={1}
            >
              {data
                ? displayValue(data.first_name) +
                  " " +
                  displayValue(data.last_name)
                : title}
            </Text>
            {data && data.umr_no && (
              <Text fontSize="12px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                UMR {data.umr_no}
              </Text>
            )}
          </Box>

          {data && (
            <Flex align="center" gap="5px" flexShrink={0}>
              <Box w="6px" h="6px" borderRadius="50%" bg="#27ae60" />
              <Text fontSize="11px" color="#7f8c9b">
                Active
              </Text>
            </Flex>
          )}

          <ModalCloseButton
            position="static"
            size="sm"
            w="28px"
            h="28px"
            ml="8px"
            color="#7f8c9b"
            borderRadius="6px"
            _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
          />
        </Flex>

        {/* Body */}
        <Box
          px="24px"
          py="20px"
          overflowY="auto"
          flex="1"
          sx={{
            "&::-webkit-scrollbar": { width: "5px" },
            "&::-webkit-scrollbar-track": { background: "transparent" },
            "&::-webkit-scrollbar-thumb": {
              background: "#d0d5dd",
              borderRadius: "3px",
            },
            "&::-webkit-scrollbar-thumb:hover": { background: "#b0b8c4" },
          }}
        >
          {data ? (
            <VStack spacing="20px" align="stretch">
              {/* Summary bar */}
              <Flex
                gap="24px"
                px="16px"
                py="12px"
                bg="#f8f9fb"
                borderRadius="8px"
                border="1px solid #e8ecf1"
                align="center"
                wrap="wrap"
              >
                {data.gender && (
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Gender
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="500">
                      {data.gender}
                    </Text>
                  </Flex>
                )}

                {data.date_of_birth && (
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Age
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="500">
                      {calculateAge(data.date_of_birth)} yrs
                    </Text>
                  </Flex>
                )}

                {data.blood_group && (
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Blood
                    </Text>
                    <Flex
                      bg="#fef2f2"
                      borderRadius="4px"
                      px="7px"
                      py="2px"
                      align="center"
                      gap="4px"
                    >
                      <Box
                        w="4px"
                        h="4px"
                        borderRadius="50%"
                        bg="#ef4444"
                      />
                      <Text fontSize="12px" fontWeight="500" color="#dc2626">
                        {data.blood_group}
                      </Text>
                    </Flex>
                  </Flex>
                )}

                {data.date_of_birth && (
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      DOB
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="400">
                      {displayValue(data.date_of_birth, "date")}
                    </Text>
                  </Flex>
                )}

                {data.phone_number && (
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Phone
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="400">
                      {data.phone_number}
                    </Text>
                  </Flex>
                )}
              </Flex>

              {/* Two-column layout */}
              <Grid templateColumns="1fr 1fr" gap="24px">
                {/* Left column */}
                <VStack spacing="16px" align="stretch">
                  {identityFields.length > 0 && (
                    <SectionBlock label="Identity">
                      {identityFields.map(function (f) {
                        return (
                          <FieldRow
                            key={f.key}
                            label={f.label}
                            value={data[f.key]}
                            type={f.type}
                          />
                        );
                      })}
                    </SectionBlock>
                  )}

                  {contactFields.length > 0 && (
                    <SectionBlock label="Contact">
                      {contactFields.map(function (f) {
                        return (
                          <FieldRow
                            key={f.key}
                            label={f.label}
                            value={data[f.key]}
                            type={f.type}
                          />
                        );
                      })}
                    </SectionBlock>
                  )}
                </VStack>

                {/* Right column */}
                <VStack spacing="16px" align="stretch">
                  {medicalFields.length > 0 && (
                    <SectionBlock label="Medical">
                      {medicalFields.map(function (f) {
                        return (
                          <FieldRow
                            key={f.key}
                            label={f.label}
                            value={data[f.key]}
                            type={f.type}
                          />
                        );
                      })}
                    </SectionBlock>
                  )}

                  {addressFields.length > 0 && (
                    <SectionBlock label="Address">
                      {addressFields.map(function (f) {
                        return (
                          <FieldRow
                            key={f.key}
                            label={f.label}
                            value={data[f.key]}
                            type={f.type}
                          />
                        );
                      })}
                    </SectionBlock>
                  )}
                </VStack>
              </Grid>
            </VStack>
          ) : (
            <LoadingSkeleton />
          )}
        </Box>

        {/* Footer */}
        <Flex
          px="24px"
          py="14px"
          borderTop="1px solid #e8ecf1"
          justify="flex-end"
          gap="10px"
          flexShrink={0}
        >
          <Button
            variant="outline"
            onClick={onClose}
            size="sm"
            h="32px"
            px="16px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            _hover={{ bg: "#f5f7fa" }}
          >
            Close
          </Button>
          <Button
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="16px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            onClick={onEdit}
          >
            Edit Patient
          </Button>
        </Flex>
      </ModalContent>
    </Modal>
  );
}

export default DialogModal;