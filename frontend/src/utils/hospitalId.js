// Screens that call an API before the user is loaded send "hospital_id=undefined" and get refused.
export function hospitalIdFromToken(token) {
  try {
    const body = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(body)).hospital_id ?? null;
  } catch {
    return null;
  }
}

export function fillHospitalId(url, token) {
  const id = hospitalIdFromToken(token);
  return id == null || !url ? url : url.replace(/hospital_id=(undefined|null)(?=&|$)/, `hospital_id=${id}`);
}
