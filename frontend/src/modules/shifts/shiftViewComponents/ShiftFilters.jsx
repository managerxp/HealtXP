// components/ShiftFilters.jsx
import React from "react";
import {
  Box,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Button,
  VStack,
  SimpleGrid,
  Flex,
  useBreakpointValue,
  Center,
} from "@chakra-ui/react";
import { SearchIcon, CalendarIcon, CloseIcon } from "@chakra-ui/icons";

const ShiftFilters = ({ filters, onFilterChange, specializations, dates }) => {
  const isMobile = useBreakpointValue({ base: true, md: false });

  const clearFilters = () => {
    onFilterChange({
      search: "",
      specialization: "",
      date: "",
      status: "all",
    });
  };

  const FilterControls = () => (
    <>
      <Select
        placeholder="All Specializations"
        value={filters.specialization}
        onChange={(e) =>
          onFilterChange({ ...filters, specialization: e.target.value })
        }
        bg="white"
      >
        {specializations.map((spec) => (
          <option key={spec} value={spec}>
            {spec}
          </option>
        ))}
      </Select>

      <Select
        placeholder="All Dates"
        value={filters.date}
        onChange={(e) => onFilterChange({ ...filters, date: e.target.value })}
        bg="white"
      >
        {dates.map((date) => (
          <option key={date} value={date}>
            {new Date(date).toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </option>
        ))}
      </Select>

      <Flex justify="center" mt={1}>
        <Button
          variant="outline"
          leftIcon={<CloseIcon />}
          size="sm"
          onClick={clearFilters}
        >
          Clear Filters
        </Button>
      </Flex>

      {/* <Select
        placeholder="All Slots"
        value={filters.status}
        onChange={(e) => onFilterChange({ ...filters, status: e.target.value })}
        bg="white"
      >
        <option value="all">All Slots</option>
        <option value="available">Available Only</option>
        <option value="booked">Booked Only</option>
      </Select> */}
    </>
  );

  return (
    <Box bg="gray.50" p={4} borderRadius="lg">
      <SimpleGrid columns={{ base: 1, md: 5, lg: 3 }} spacing={3}>
        <FilterControls />
      </SimpleGrid>
    </Box>
  );
};

export default ShiftFilters;
