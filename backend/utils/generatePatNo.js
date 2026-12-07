export const getNextPatientNumber = async (client, hospital_id, visitDate) => {
  const now = new Date();

  const yy = now.getFullYear().toString().slice(-2);

  const mm = String(now.getMonth() + 1).padStart(2, "0");

  const dd = String(now.getDate()).padStart(2, "0");

  const prefix = `${yy}${mm}${dd}`;

  const result = await client.query(
    `
    SELECT patient_number
    FROM opd_patient_visits
    WHERE hospital_id = $1
      AND visit_date = $2
    ORDER BY patient_number DESC
    LIMIT 1
    `,
    [hospital_id, visitDate]
  );

  let sequence = 1;

  if (result.rows.length) {
    const lastPatientNo = Number(result.rows[0].patient_number);
    sequence = (lastPatientNo % 1000) + 1;
  }

  return prefix + String(sequence).padStart(3, "0");
};