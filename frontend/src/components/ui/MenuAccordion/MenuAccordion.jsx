import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  VStack,
  Text,
  Icon,
  Flex,
  Heading,
  Divider,
  Badge,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
} from "@chakra-ui/react";

export const MenuAccordion = ({ items, location, onItemClick }) => {
  const navigate = useNavigate();
  
  const handleItemClick = () => {
    if (onItemClick) {
      onItemClick();
    }
  };
  
  return (
    <>

      {items
        .filter(item => item.visible !== false)
        .map((item) => {
          if (item.children) {
            // Accordion for items with children
            return (
              <Accordion
                allowToggle
                key={item.label}
                defaultIndex={
                  item.children.some(
                    (child) =>
                      location.pathname === child.path ||
                      (child.children &&
                        child.children.some(
                          (sub) => location.pathname === sub.path
                        ))
                  )
                    ? [0]
                    : []
                }
                onChange={() => {
                  if (item.path === "/add-patient") {
                    navigate("/add-patient/basic");
                  } else if (item.path === "/add-employee") {
                    navigate("/add-employee/basic");
                  }
                }}
              >
                <AccordionItem border="none">
                  <AccordionButton
                    px={3}
                    py={3}
                    borderRadius="lg"
                    _hover={{ bg: "gray.50" }}
                  >
                    <Flex align="center" gap={3} flex="1" textAlign="left">
                      <Icon as={item.icon} boxSize={5} color="gray.500" />
                      <Text fontWeight="medium" fontSize="sm">
                        {item.label}
                      </Text>
                    </Flex>
                    <AccordionIcon />
                  </AccordionButton>

                  <AccordionPanel pb={2} pl={8}>
                    {/* Recursive call for children */}
                    <MenuAccordion items={item.children} location={location} onItemClick={onItemClick} />
                  </AccordionPanel>
                </AccordionItem>
              </Accordion>
            );
          }

          // Normal link (leaf node)
          return (
            <Link key={item.path} to={item.path} onClick={handleItemClick}>
              <Flex
                align="center"
                p={3}
                borderRadius="md"
                cursor="pointer"
                bg={
                  location.pathname === item.path ? "medical.50" : "transparent"
                }
                color={
                  location.pathname === item.path ? "medical.700" : "gray.600"
                }
                _hover={{
                  bg: "gray.100",
                  transform: "translateX(4px)",
                }}
                gap={2}
                mb={1}
              >
                <Icon
                  as={item.icon}
                  boxSize={5}
                  color={
                    location.pathname === item.path ? "medical.600" : "gray.500"
                  }
                />
                <Text fontWeight="semibold" fontSize="sm">
                  {item.label}
                </Text>
              </Flex>
            </Link>
          );
        })}
    </>
  );
};
