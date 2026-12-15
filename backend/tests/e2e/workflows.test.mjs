// Business flows, in order. Each test states the behaviour a correct server should have.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, token;
const ids = {};
before(async () => { await resetDb(); server = await startServer(); token = await adminToken(); }, { timeout: 600000 });
after(() => server?.stop());

const call = (method, url, body, t = token) => api(method, url, { token: t, body });
const expect = (r, ...status) => {
  assert.ok(status.includes(r.status), `expected ${status.join("/")}, got ${r.status} ${JSON.stringify(r.data).slice(0, 250)}`);
  return r.data;
};
const pick = (data, key) => data?.[key] ?? data?.data?.[key] ?? Object.values(data ?? {}).find((v) => v?.[key])?.[key];
const need = (...keys) => keys.forEach((k) => assert.ok(ids[k], `blocked: no ${k} (an earlier step failed)`));

const firstSlot = async () => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  const r = await c.query("select slot_id from doctor_slots order by slot_id limit 1");
  await c.end();
  return r.rows[0]?.slot_id;
};

describe("authentication", () => {
  const login = (body) => api("POST", "/api/auth/login", { body });
  test("TC-AUTH-01 health check", async () => expect(await api("GET", "/api/health"), 200));
  test("TC-AUTH-02 admin login returns a token", () => assert.ok(token));
  test("TC-AUTH-03 wrong password is rejected", async () => expect(await login({ email: env.ADMIN_EMAIL, password: "wrong" }), 401));
  test("TC-AUTH-04 unknown user is rejected", async () => expect(await login({ email: "nobody@example.test", password: "x" }), 401));
  test("TC-AUTH-05 missing fields are rejected", async () => expect(await login({}), 400));
  test("TC-AUTH-06 SQL injection in email is rejected", async () => expect(await login({ email: "' OR 1=1 --", password: "x" }), 400, 401));
  test("TC-AUTH-07 valid token verifies", async () => expect(await call("GET", "/api/auth/verify"), 200));
  test("TC-AUTH-08 forged token does not verify", async () => expect(await call("GET", "/api/auth/verify", undefined, "a.b.c"), 401, 403));
});

describe("hospital onboarding", () => {
  const email = "e2e.admin@example.test";
  const password = "E2e-Passw0rd!";
  test("TC-HOSP-01 create hospital with admin", async () => {
    const countries = expect(await call("GET", "/api/country-currencies/active"), 200);
    const country = (countries.data ?? countries.countries ?? countries)[0];
    const d = expect(await call("POST", "/api/hospital-info", {
      country_id: country.country_id, hospital_name: "E2E Hospital", email, password,
      contact_number: "9000000001", admin_first_name: "Test", admin_last_name: "Admin", address: "1 Test Road",
    }), 201);
    ids.hospital = d.data?.hospital?.id ?? d.data?.hospital_id ?? pick(d, "hospital_id");
    assert.ok(ids.hospital, "response has hospital_id");
  });
  test("TC-HOSP-02 missing required fields rejected", async () => expect(await call("POST", "/api/hospital-info", {}), 400));
  test("TC-HOSP-03 hospital admin can log in", async () => {
    need("hospital");
    const d = expect(await api("POST", "/api/auth/login", { body: { email, password } }), 200);
    assert.ok(d.token);
  });
  test("TC-HOSP-04 duplicate email rejected", async () => {
    need("hospital");
    expect(await call("POST", "/api/hospital-info", { country_id: 1, hospital_name: "Dup", email, password, admin_first_name: "A", admin_last_name: "B" }), 400, 409);
  });
});

// Departments, designations, roles, specializations share one CRUD shape.
for (const [tc, path, field, idKey] of [
  ["DEPT", "/api/departments", "department", "dept_id"],
  ["DESG", "/api/designations", "designation", "designation_id"],
  ["ROLE", "/api/roles", "role", "role_id"],
  ["SPEC", "/api/specializations", "name", "id"],
]) {
  describe(`master: ${tc}`, () => {
    let id;
    const body = (v) => ({ [field]: v, hospital_id: ids.hospital });
    test(`TC-${tc}-01 create`, async () => {
      need("hospital");
      const d = expect(await call("POST", path, body(`E2E ${tc}`)), 200, 201);
      const row = d.data ?? d[field] ?? Object.values(d).find((v) => v && typeof v === "object") ?? d;
      id = ids[tc] = row[idKey] ?? row.sp_id ?? row.desg_id ?? row.designation_id ?? row.role_id ?? row.did ?? row.rid ?? row.id;
      assert.ok(id, "response has an id: " + JSON.stringify(d));
    });
    test(`TC-${tc}-02 empty body rejected`, async () => expect(await call("POST", path, {}), 400));
    test(`TC-${tc}-03 duplicate rejected`, async () => expect(await call("POST", path, body(`e2e ${tc.toLowerCase()}`)), 400, 409));
    test(`TC-${tc}-04 list contains new record`, async () => {
      const d = expect(await call("GET", `${path}?hospital_id=${ids.hospital}`), 200);
      assert.ok(JSON.stringify(d).includes(`E2E ${tc}`));
    });
    test(`TC-${tc}-05 update`, async () => { assert.ok(id, "blocked: create failed"); expect(await call("PUT", `${path}/${id}`, body(`E2E ${tc} v2`)), 200); });
    test(`TC-${tc}-06 update missing record gives 404`, async () => expect(await call("PUT", `${path}/999999999`, body("x")), 404));
    test(`TC-${tc}-07 delete missing record gives 404`, async () => expect(await call("DELETE", `${path}/999999999`, { hospital_id: ids.hospital }), 404));
  });
}

describe("catalogue masters", () => {
  for (const [tc, path, body] of [
    ["CAT", "/api/category-master", { name: "E2E Category", category_code: "E2EC", status: "active" }],
    ["MFR", "/api/manufacturer-master", { name: "E2E Maker", country: "India", status: "active" }],
  ]) {
    test(`TC-${tc}-01 create, read, update, delete`, async () => {
      const row = expect(await call("POST", path, body), 200, 201);
      const id = row.id ?? row.category_id ?? row.manufacturer_id ?? row.data?.id;
      assert.ok(id, "response has an id: " + JSON.stringify(row));
      expect(await call("GET", `${path}/${id}`), 200);
      expect(await call("PUT", `${path}/${id}`, { ...body, name: body.name + " v2" }), 200);
      expect(await call("DELETE", `${path}/${id}`), 200, 204);
      expect(await call("GET", `${path}/${id}`), 404);
    });
    test(`TC-${tc}-02 empty body rejected`, async () => expect(await call("POST", path, {}), 400));
  }
});

describe("facility: building, floor, ward, room, bed", () => {
  test("TC-FAC-01 create building", async () => {
    need("hospital");
    const d = expect(await call("POST", "/api/building-master/add-building", { hospital_id: ids.hospital, building_code: "E2EB", building_name: "E2E Block", number_of_floors: 2, status: "active" }), 201);
    ids.building = pick(d, "building_id") ?? pick(d, "id");
  });
  test("TC-FAC-02 create floor", async () => {
    need("building");
    const d = expect(await call("POST", "/api/floor-master", { hospital_id: ids.hospital, building_id: ids.building, floor_code: "E2EF", floor_name: "Ground", status: "active" }), 201);
    ids.floor = pick(d, "floor_id") ?? pick(d, "id");
  });
  test("TC-FAC-03 create ward", async () => {
    need("floor");
    expect(await call("POST", "/api/wards-master", { hospital_id: ids.hospital, ward_name: "E2E Ward", ward_code: "E2EW", floor_id: ids.floor, capacity: 10, status: "active" }), 201);
    ids.ward = true;
  });
  test("TC-FAC-04 create room", async () => {
    need("ward");
    expect(await call("POST", "/api/rooms-master", { hospital_id: ids.hospital, room_name: "E2E Room", room_code: "E2ER", floor_code: "E2EF", ward_code: "E2EW", room_type: "General", capacity: 2 }), 201);
    ids.room = true;
  });
  test("TC-FAC-05 create bed", async () => {
    need("room");
    expect(await call("POST", "/api/beds-master", { hospital_id: ids.hospital, bed_number: "E2E-1", ward_code: "E2EW", room_code: "E2ER", bed_type: "General", status: "Available", asset_id: 1, asset_code: "E2E-BED-1" }), 201);
    expect(await call("POST", "/api/beds-master", { hospital_id: ids.hospital, bed_number: "E2E-2", ward_code: "E2EW" }), 400); // no asset
  });
  test("TC-FAC-06 invalid payloads rejected", async () => {
    for (const p of ["building-master/add-building", "floor-master", "wards-master", "rooms-master", "beds-master"])
      expect(await call("POST", `/api/${p}`, {}), 400);
  });
});

describe("patients", () => {
  test("TC-PAT-01 register patient", async () => {
    need("hospital");
    const d = expect(await call("POST", "/api/patients", { hospital_id: ids.hospital, FirstName: "Pat", LastName: "Tester", Gender: "Male", DateOfBirth: "1990-01-01", PhoneNumber: "9000000002" }), 200, 201);
    ids.patient = pick(d, "patient_id");
    assert.ok(ids.patient, "response has patient_id: " + JSON.stringify(d).slice(0, 200));
  });
  test("TC-PAT-02 missing name rejected", async () => { need("hospital"); expect(await call("POST", "/api/patients", { hospital_id: ids.hospital }), 400); });
  test("TC-PAT-03 read patient", async () => { need("patient"); expect(await call("GET", `/api/patients/${ids.patient}`), 200); });
  test("TC-PAT-04 non-numeric id rejected", async () => expect(await call("GET", "/api/patients/abc"), 400, 404));
  test("TC-PAT-05 unknown patient gives 404", async () => expect(await call("GET", "/api/patients/999999999"), 404));
});

describe("employees and appointments", () => {
  test("TC-EMP-01 create doctor", async () => {
    need("hospital");
    const d = expect(await call("POST", "/api/employees", { hospital_id: ids.hospital, firstName: "Doc", lastName: "Tester", gender: "Female", dob: "1985-01-01", role: "doctor", emailId: "e2e.doc@example.test", phoneNumber: "9000000003", joiningDate: "2026-01-01", employmentType: "full-time" }), 201);
    ids.doctor = pick(d, "employee_id");
    assert.ok(ids.doctor, "response has employee_id: " + JSON.stringify(d).slice(0, 200));
  });
  test("TC-APT-00 legacy slot endpoint works", async () => {
    need("doctor");
    expect(await call("POST", "/api/slots/slots", { emp_id: ids.doctor, date: "2027-01-15", start_time: "10:00", end_time: "11:00", total_slots: 2 }), 200, 201);
  });
  test("TC-APT-01 create doctor shift with slots", async () => {
    need("doctor");
    const w = expect(await call("POST", "/api/work-locations", { hospital_id: ids.hospital, location_details: { hospital_id: ids.hospital, location_type: "ward", ward: { ward_code: "E2EW" } } }), 200, 201);
    const location_id = pick(w, "location_id") ?? w.location_id;
    const d = expect(await call("POST", `/api/doctor-shifts/create?hospital_id=${ids.hospital}`, {
      selectedPrevLocationId: { location_id },
      shifts: [{ employeeId: ids.doctor, shiftDate: "2027-01-15", fromTime: "10:00", toTime: "11:00", slotDuration: 30 }],
    }), 200, 201);
    ids.slot = await firstSlot();
    assert.ok(ids.slot, "a slot was created: " + JSON.stringify(d).slice(0, 200));
  });
  const book = () => call("POST", "/api/appointments", { emp_id: ids.doctor, patient_id: ids.patient, slot_id: ids.slot, hospital_id: ids.hospital, date: "2027-01-15" });
  test("TC-APT-02 book appointment", async () => { need("slot", "patient"); expect(await book(), 200, 201); });
  test("TC-APT-03 same slot cannot be booked twice", async () => { need("slot", "patient"); expect(await book(), 409); });
});

describe("security expectations", () => {
  const anon = (method, url, body) => api(method, url, { body });
  test("TC-SEC-01 patient list needs login", async () => expect(await anon("GET", "/api/patients"), 401, 403));
  test("TC-SEC-02 employee list needs login", async () => expect(await anon("GET", "/api/employees"), 401, 403));
  test("TC-SEC-03 creating a department needs login", async () => expect(await anon("POST", "/api/departments", { department: "anon", hospital_id: ids.hospital ?? 1 }), 401, 403));
  test("TC-SEC-04 deleting a patient needs login", async () => expect(await anon("DELETE", "/api/patients/999999999"), 401, 403));
  test("TC-SEC-05 hospital sign-up stays public", async () => expect(await anon("POST", "/api/hospital-info", {}), 400));
  test("TC-SEC-06 country list stays public", async () => expect(await anon("GET", "/api/country-currencies/active"), 200));
  test("TC-SEC-07 patient self-registration stays public", async () => assert.ok(![401, 403].includes((await anon("POST", "/api/patients/public-register", {})).status)));
  test("TC-SEC-08 feedback link stays public", async () => assert.notEqual((await anon("GET", "/api/feedback/some.bad.token")).data?.message, "Access token required"));
  test("TC-SEC-09 feedback report needs login", async () => expect(await anon("GET", "/api/feedback/report"), 401));
  test("TC-SEC-10 invalid token is refused", async () => expect(await call("GET", "/api/patients", undefined, "a.b.c"), 401));
});

// last: these can take the server down
describe("stability", () => {
  for (const [tc, method, url] of [
    ["TC-STAB-01 delete unknown employee", "DELETE", "/api/employees/999999999"],
    ["TC-STAB-02 all shift details", "GET", "/api/shifts/details"],
  ]) {
    test(`${tc} keeps the server up`, async () => {
      if (server.child.exitCode !== null) server = await startServer();
      const r = await api(method, url, { token });
      await new Promise((res) => setTimeout(res, 1500));
      assert.equal(server.child.exitCode, null, "SERVER PROCESS CRASHED");
      expect(r, ...(method === "GET" ? [200, 400, 404] : [404]));
    });
  }
});
