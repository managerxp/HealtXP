import {
  Box,
  Card,
  CardBody,
  CardHeader,
  Container,
  Grid,
  GridItem,
  Heading,
  HStack,
  Text,
  VStack,
} from "@chakra-ui/react";
import MUIPieChart from "./components/MUIPieChart";
import MUIBarChart from "./components/MUIBarChart";
import { useEffect, useState } from "react";
import { bloodManagementMasterAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import ExpiryBloodInventory from "./components/ExpiryBloodInventory";
import { useAuth } from "../../context/AuthContext";

function BloodDashboard() {
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const [stats, setStats] = useState([]);
  const [donationStats, setDonationStats] = useState([]);
  const [bloodExpiry, setBloodExpiry] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);

  //filter
  // const [year, setYear] = useState(2025);
  // const [month, setMonth] = useState(3);

  const getInventoryStats = async () => {
    setLoading(true);
    try {
      const response = await bloodManagementMasterAPI.getInventoryStats(hospital_id);
      // console.log(response.data);
      setStats(
        response.data.data.map((i) => ({
          label: i.component_type,
          value: i.total,
        })),
      );
      setTotal(response.data.total);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getBloodDonationStats = async () => {
    setLoading(true);
    try {
      const currentMonth = new Date().getMonth() + 1;

      const response = await bloodManagementMasterAPI.getDonationStats({
        month: currentMonth,
        // year: 2025,
        hospital_id
      });
      // console.log(response.data.data);
      setDonationStats([response.data.data]);
      // setTotal(response.data.total);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getBloodExpiry = async () => {
    setLoading(true);
    try {
      const response = await bloodManagementMasterAPI.getBloodInventoryExpiry(hospital_id);
      // console.log(response.data.data);
      setBloodExpiry(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getInventoryStats();
    getBloodDonationStats();
    getBloodExpiry();
  }, []);

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="full" py={{ base: 3, md: 4 }} px={{ base: 2, md: 4 }}>
      {/* <HStack spacing={6} align="stretch"> */}
      <Heading as="h1" size={{ base: "md", md: "lg" }} mb={2}>
        Blood Inventory Dashboard
      </Heading>
      <Text color="gray.600">Manage Inventory information at One Place</Text>
      <Grid
        templateColumns={{
          base: "1fr",
          lg: "repeat(3, 1fr)",
        }}
        gap={{ base: 4, md: 6 }}
        mt={4}
      >
        {/* Bar chart graph */}
        <GridItem colSpan={{ base: 1, md: 2 }}>
          <Card w={"100%"} minH={{ base: "300px", md: "400px" }}>
            <CardHeader>
              <Heading as="h1" size={{ base: "sm", md: "md" }} mb={2}>
                Donation Statistics
              </Heading>
            </CardHeader>
            <CardBody overflowX="auto">
              <MUIBarChart donationStats={donationStats} loading={loading} />
            </CardBody>
          </Card>
        </GridItem>

        {/* Pie Chart Graph */}
        <Card w={"100%"} minH={{ base: "300px", md: "400px" }}>
          <CardHeader>
            <Heading as="h1" size={{ base: "sm", md: "md" }} mb={2}>
              Actual Stock
            </Heading>
          </CardHeader>
          <CardBody>
            <MUIPieChart data={stats} total={total} />
          </CardBody>
        </Card>
        {/* </HStack> */}
      </Grid>

      <ExpiryBloodInventory bloodExpiry={bloodExpiry} />
    </Container>
  );
}

export default BloodDashboard;
