import corn from "node-cron";
import { generateDailyMealSchedules } from "./mealScheduler.js";

corn.schedule("0 0 * * *", () => {
  console.log("Running daily meal scheduling...");
  generateDailyMealSchedules();
});
