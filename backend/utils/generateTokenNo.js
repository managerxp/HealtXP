export const getNextTokenNumber = async (
  client,
  hospital_id,
  doctorId,
  visitDate
) => {
  const query = `
   SELECT COALESCE(token_number, 0) + 1 AS token_number
FROM opd_patient_visits
WHERE hospital_id = $1
  AND consult_doctor_id = $2
  AND visit_date = $3
ORDER BY token_number DESC
LIMIT 1
FOR UPDATE;
  `;

  const result = await client.query(query, [
    hospital_id,
    doctorId,
    visitDate,
  ]);

  return result.rows.length > 0 ? result.rows[0].token_number : 1;
};