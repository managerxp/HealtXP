import React from "react";
import {
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Box,
  Checkbox,
  CheckboxGroup,
  SimpleGrid,
  Card,
  CardBody,
  VStack,
  HStack,
  Text,
  Badge,
  Tooltip,
  Button,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaLock, FaPlusCircle, FaMinusCircle, FaCheckCircle } from "react-icons/fa";

const TabAssignmentAccordion = ({
  tabsBySection,
  selectedTabs,
  handleTabSelect,
  assignmentMode,
  isTabAlreadyAssigned,
  isTabAssignedToAllEmployees,
}) => {
  // Sort sections by display_order if needed
  const sortedSections = Object.values(tabsBySection).sort(
    (a, b) => (a.display_order || 0) - (b.display_order || 0),
  );

  const selectedIds = selectedTabs.map((tab) => tab.tab_id.toString());

  // Handle section select/deselect all
  const handleSelectSection = (sectionTabs, select) => {
    const sectionTabIds = sectionTabs.map((t) => t.tab_id.toString());
    let nextIds;
    if (select) {
      nextIds = Array.from(new Set([...selectedIds, ...sectionTabIds]));
    } else {
      nextIds = selectedIds.filter((id) => !sectionTabIds.includes(id));
    }
    handleTabSelect(nextIds);
  };

  return (
    <Accordion allowMultiple defaultIndex={[0]}>
      {sortedSections.map((section) => {
        const sectionTabs = section.tabs || [];
        const sectionSelectedCount = sectionTabs.filter((t) =>
          selectedTabs.some((st) => st.tab_id === t.tab_id)
        ).length;

        return (
          <AccordionItem
            key={section.section_id}
            border="1px solid"
            borderColor="gray.200"
            borderRadius="md"
            mb={3}
          >
            {({ isExpanded }) => (
              <>
                <AccordionButton
                  _expanded={{ bg: "blue.50", borderColor: "blue.500" }}
                  _hover={{ bg: "gray.50" }}
                  borderRadius="md"
                  py={3}
                >
                  <Box flex="1" textAlign="left">
                    <HStack spacing={3} wrap="wrap">
                      <Text fontWeight="bold" fontSize="md">
                        {section.section_name}
                      </Text>
                      <Badge colorScheme="blue" fontSize="sm">
                        {section.section_code}
                      </Badge>
                      <Badge colorScheme="gray" fontSize="sm" variant="subtle">
                        {sectionTabs.length} tabs
                      </Badge>
                      {sectionSelectedCount > 0 && (
                        <Badge colorScheme="green" fontSize="sm">
                          {sectionSelectedCount} selected
                        </Badge>
                      )}
                    </HStack>
                  </Box>
                  <AccordionIcon />
                </AccordionButton>

                <AccordionPanel pb={4} pt={4}>
                  {/* Section Helper Controls */}
                  <HStack justify="flex-end" mb={3} spacing={2}>
                    <Button
                      size="xs"
                      colorScheme="blue"
                      variant="ghost"
                      onClick={() => handleSelectSection(sectionTabs, true)}
                    >
                      Select All in Section
                    </Button>
                    <Button
                      size="xs"
                      colorScheme="gray"
                      variant="ghost"
                      onClick={() => handleSelectSection(sectionTabs, false)}
                    >
                      Deselect Section
                    </Button>
                  </HStack>

                  <CheckboxGroup
                    value={selectedIds}
                    onChange={handleTabSelect}
                  >
                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                      {sectionTabs.map((tab) => {
                        const isSelected = selectedTabs.some(
                          (t) => t.tab_id === tab.tab_id,
                        );
                        const isAssigned = isTabAlreadyAssigned(tab.tab_id);
                        const isAssignedToAll = isTabAssignedToAllEmployees
                          ? isTabAssignedToAllEmployees(tab.tab_id)
                          : false;

                        // State definitions:
                        // 1. isSelected && isAssigned -> Kept (Currently Assigned)
                        // 2. isSelected && !isAssigned -> Will be Added
                        // 3. !isSelected && isAssigned -> Will be Removed
                        // 4. !isSelected && !isAssigned -> Available
                        const isBeingRemoved = !isSelected && isAssigned;
                        const isBeingAdded = isSelected && !isAssigned;
                        const isKept = isSelected && isAssigned;

                        const borderColor = isBeingRemoved
                          ? "red.300"
                          : isBeingAdded
                          ? "blue.400"
                          : isKept
                          ? "green.400"
                          : "gray.200";

                        const bgColor = isBeingRemoved
                          ? "red.50"
                          : isBeingAdded
                          ? "blue.50"
                          : isKept
                          ? "green.50"
                          : "white";

                        let badgeColor = "gray";
                        let badgeLabel = tab.tab_code;
                        if (isBeingRemoved) {
                          badgeColor = "red";
                          badgeLabel = "Will Remove";
                        } else if (isBeingAdded) {
                          badgeColor = "blue";
                          badgeLabel = "+ Will Add";
                        } else if (isKept) {
                          badgeColor = "green";
                          badgeLabel = "Assigned";
                        }

                        return (
                          <Tooltip
                            key={tab.tab_id}
                            label={
                              isBeingRemoved
                                ? "Click to keep this tab (currently assigned, will be removed if unchecked)"
                                : isBeingAdded
                                ? "Newly selected tab: will be granted upon saving"
                                : isKept
                                ? "Currently assigned tab: will be maintained"
                                : "Click to assign this tab"
                            }
                            placement="top"
                            hasArrow
                          >
                            <Card
                              variant="outline"
                              borderColor={borderColor}
                              borderWidth={isSelected || isBeingRemoved ? "2px" : "1px"}
                              bg={bgColor}
                              cursor="pointer"
                              _hover={{ borderColor: isBeingRemoved ? "red.400" : "blue.300" }}
                              transition="all 0.2s"
                            >
                              <CardBody py={3}>
                                <Checkbox
                                  value={tab.tab_id.toString()}
                                  isChecked={isSelected}
                                  colorScheme={isBeingRemoved ? "red" : isKept ? "green" : "blue"}
                                  width="100%"
                                  size="md"
                                >
                                  <VStack
                                    align="start"
                                    spacing={2}
                                    width="100%"
                                    ml={2}
                                  >
                                    <HStack justify="space-between" width="100%">
                                      <HStack spacing={2}>
                                        <Text
                                          fontSize="sm"
                                          fontWeight="bold"
                                          textDecoration={isBeingRemoved ? "line-through" : "none"}
                                          color={
                                            isBeingRemoved
                                              ? "red.600"
                                              : isBeingAdded
                                              ? "blue.700"
                                              : isKept
                                              ? "green.800"
                                              : "gray.800"
                                          }
                                        >
                                          {tab.tab_name}
                                        </Text>
                                        {isKept && (
                                          <FaCheckCircle size="12px" color="#2F855A" />
                                        )}
                                        {isBeingRemoved && (
                                          <FaMinusCircle size="12px" color="#C53030" />
                                        )}
                                        {isBeingAdded && (
                                          <FaPlusCircle size="12px" color="#3182CE" />
                                        )}
                                      </HStack>
                                      <Badge
                                        fontSize="sm"
                                        colorScheme={badgeColor}
                                        variant="subtle"
                                      >
                                        {badgeLabel}
                                      </Badge>
                                    </HStack>

                                    <HStack justify="space-between" width="100%">
                                      <Text
                                        fontSize="sm"
                                        color={
                                          isBeingRemoved
                                            ? "red.500"
                                            : isSelected
                                            ? "blue.600"
                                            : "gray.600"
                                        }
                                      >
                                        Route: {tab.tab_routes}
                                      </Text>
                                      <Badge fontSize="13px" colorScheme="gray">
                                        {tab.tab_code}
                                      </Badge>
                                    </HStack>

                                    {tab.description && (
                                      <Text
                                        fontSize="sm"
                                        color="gray.500"
                                        noOfLines={2}
                                      >
                                        {tab.description}
                                      </Text>
                                    )}

                                    {isAssigned && assignmentMode === "role-based" && (
                                      <Text
                                        fontSize="sm"
                                        color="orange.600"
                                        fontWeight="medium"
                                      >
                                        {isAssignedToAll
                                          ? "Assigned to all in role"
                                          : "Assigned to some in role"}
                                      </Text>
                                    )}
                                  </VStack>
                                </Checkbox>
                              </CardBody>
                            </Card>
                          </Tooltip>
                        );
                      })}
                    </SimpleGrid>
                  </CheckboxGroup>
                </AccordionPanel>
              </>
            )}
          </AccordionItem>
        );
      })}
    </Accordion>
  );
};

export default TabAssignmentAccordion;
