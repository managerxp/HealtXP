export function convertDisplayToTimestamps(display) {
    // Get today's date (YYYY-MM-DD)
    const today = new Date().toLocaleDateString("en-CA");

    // Extract "9AM - 5PM"
    const timePart = display.match(/\((.*?)\)/)[1];
    const [startTime, endTime] = timePart.split(" - ");

    function to24Hour(timeStr) {
        let [_, hour, minute = "00", modifier] = timeStr.match(/(\d+)(?::(\d+))?(AM|PM)/i);
        hour = parseInt(hour, 10);

        if (modifier.toUpperCase() === "PM" && hour !== 12) {
            hour += 12;
        }
        if (modifier.toUpperCase() === "AM" && hour === 12) {
            hour = 0;
        }

        return `${hour.toString().padStart(2, "0")}:${minute.padStart(2, "0")}:00`;
    }

    const startTimestamp = `${today} ${to24Hour(startTime)}`;
    const endTimestamp = `${today} ${to24Hour(endTime)}`;
    return { startTimestamp, endTimestamp };
}
