// Employees (300), vendors (40), roles + permissions from rbac.ts, demo users.
import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { ROLES } from "../../src/lib/auth/rbac";
import type { Ctx, EmpRec } from "./index";
import { chance, pick, randInt, type Rng } from "./rng";

// ── name pools with Devanagari transliterations ──
const FIRST: Array<[string, string]> = [
  ["Sunil", "सुनील"], ["Prakash", "प्रकाश"], ["Vaishali", "वैशाली"], ["Sandeep", "संदीप"],
  ["Anita", "अनिता"], ["Ramesh", "रमेश"], ["Sachin", "सचिन"], ["Manisha", "मनीषा"],
  ["Vijay", "विजय"], ["Deepak", "दीपक"], ["Smita", "स्मिता"], ["Ganesh", "गणेश"],
  ["Rohini", "रोहिणी"], ["Nitin", "नितीन"], ["Shubhangi", "शुभांगी"], ["Mahesh", "महेश"],
  ["Kavita", "कविता"], ["Rajesh", "राजेश"], ["Sneha", "स्नेहा"], ["Kiran", "किरण"],
  ["Vilas", "विलास"], ["Archana", "अर्चना"], ["Santosh", "संतोष"], ["Meena", "मीना"],
  ["Dattatray", "दत्तात्रय"], ["Ujwala", "उज्वला"], ["Balasaheb", "बाळासाहेब"], ["Pooja", "पूजा"],
  ["Ravindra", "रवींद्र"], ["Madhuri", "माधुरी"], ["Ashok", "अशोक"], ["Sanjay", "संजय"],
  ["Anil", "अनिल"], ["Savita", "सविता"], ["Vandana", "वंदना"], ["Shivaji", "शिवाजी"],
];
const LAST: Array<[string, string]> = [
  ["Patil", "पाटील"], ["Deshmukh", "देशमुख"], ["Jadhav", "जाधव"], ["Shinde", "शिंदे"],
  ["Pawar", "पवार"], ["More", "मोरे"], ["Kulkarni", "कुलकर्णी"], ["Chavan", "चव्हाण"],
  ["Gaikwad", "गायकवाड"], ["Bhosale", "भोसले"], ["Salunkhe", "साळुंखे"], ["Kadam", "कदम"],
  ["Sawant", "सावंत"], ["Thorat", "थोरात"], ["Mane", "माने"], ["Joshi", "जोशी"],
  ["Wagh", "वाघ"], ["Kale", "काळे"], ["Nikam", "निकम"], ["Ghadge", "घाडगे"],
];

// designation → [marathi, department code]
const DESIGNATIONS: Record<string, [string, string]> = {
  "Secretary": ["सचिव", "ADM"],
  "Assistant Secretary": ["सहाय्यक सचिव", "ADM"],
  "Auction Supervisor": ["लिलाव पर्यवेक्षक", "AUC"],
  "Weighbridge Operator": ["वजनकाटा चालक", "WBR"],
  "Junior Engineer": ["कनिष्ठ अभियंता", "ENG"],
  "Accountant": ["लेखापाल", "ACC"],
  "Security Guard": ["सुरक्षा रक्षक", "SEC"],
  "Sanitation Supervisor": ["स्वच्छता पर्यवेक्षक", "SAN"],
  "Clerk": ["लिपिक", "ADM"],
  "Store Keeper": ["भांडारपाल", "ADM"],
};

// per-APMC staffing plan — 24 heads (Secretary exactly 1)
const APMC_PLAN: Array<[string, number]> = [
  ["Secretary", 1], ["Assistant Secretary", 1], ["Auction Supervisor", 2],
  ["Weighbridge Operator", 2], ["Junior Engineer", 1], ["Accountant", 2],
  ["Security Guard", 4], ["Sanitation Supervisor", 2], ["Clerk", 6], ["Store Keeper", 3],
];
// MSAMB head office — 12 heads → total 12 + 12×24 = 300
const MSAMB_PLAN: Array<[string, number]> = [
  ["Assistant Secretary", 2], ["Accountant", 3], ["Junior Engineer", 2], ["Clerk", 5],
];

const VENDORS: Array<[string, string]> = [
  // [name, category]
  ["Shree Datta Electricals, Pune", "Electrical"],
  ["Jyoti Electricals & Engineers, Nashik", "Electrical"],
  ["Om Sai Electrical Works, Nagpur", "Electrical"],
  ["Maharashtra Switchgears Pvt Ltd, Mumbai", "Electrical"],
  ["Deccan Power Solutions, Kolhapur", "Electrical"],
  ["Precision Weighing Systems Pvt Ltd, Mumbai", "Weighing Systems"],
  ["Avery India Authorised Service, Pune", "Weighing Systems"],
  ["Essae Digitronics Service Centre, Nashik", "Weighing Systems"],
  ["Accurate Weighbridge Services, Solapur", "Weighing Systems"],
  ["Shraddha Scales & Systems, Sangli", "Weighing Systems"],
  ["Infotech Solutions, Pune", "IT Hardware"],
  ["Micro Computers & Peripherals, Nashik", "IT Hardware"],
  ["Netlink Systems Pvt Ltd, Nagpur", "IT Hardware"],
  ["Sai InfoSystems, Chh. Sambhajinagar", "IT Hardware"],
  ["Pinnacle IT Services, Mumbai", "IT Hardware"],
  ["Bhairavnath Constructions, Latur", "Civil Works"],
  ["Shivkrupa Builders & Contractors, Ahmednagar", "Civil Works"],
  ["Sahyadri Infra Projects, Pune", "Civil Works"],
  ["Godavari Civil Engineers, Nashik", "Civil Works"],
  ["Vidarbha Constructions, Amravati", "Civil Works"],
  ["Kirloskar Authorised Service Centre, Nashik", "HVAC/Cold Chain"],
  ["Blue Star Service Partner, Pune", "HVAC/Cold Chain"],
  ["Voltas Cooling Solutions, Nagpur", "HVAC/Cold Chain"],
  ["Arctic Refrigeration Works, Kolhapur", "HVAC/Cold Chain"],
  ["Snowcool Cold Chain Services, Jalgaon", "HVAC/Cold Chain"],
  ["Securens Systems, Pune", "Security Systems"],
  ["Hawkeye CCTV Solutions, Nashik", "Security Systems"],
  ["Raksha Security Systems, Akola", "Security Systems"],
  ["Vigilant Surveillance Services, Solapur", "Security Systems"],
  ["Sentinel Fire & Safety, Mumbai", "Security Systems"],
  ["Mahindra Tractors Authorised Dealer, Latur", "Vehicles"],
  ["Sahyadri Motors, Pune", "Vehicles"],
  ["Vidarbha Auto Works, Amravati", "Vehicles"],
  ["Krishna Automobiles, Sangli", "Vehicles"],
  ["Balaji Tractor Services, Jalgaon", "Vehicles"],
  ["Ganesh Traders, Pune", "General Supplies"],
  ["Maratha Furniture House, Kolhapur", "General Supplies"],
  ["Swastik Enterprises, Nashik", "General Supplies"],
  ["New India Stationery Mart, Nagpur", "General Supplies"],
  ["Tuljabhavani General Stores, Solapur", "General Supplies"],
];
const BLACKLISTED = new Set(["Vidarbha Auto Works, Amravati", "Swastik Enterprises, Nashik"]);

const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function gstin(rng: Rng): { gstin: string; pan: string } {
  const l = (n: number) => Array.from({ length: n }, () => pick(rng, AZ.split(""))).join("");
  const d = (n: number) => Array.from({ length: n }, () => randInt(rng, 0, 9)).join("");
  const pan = `${l(5)}${d(4)}${l(1)}`;
  const check = pick(rng, (AZ + "0123456789").split(""));
  return { gstin: `27${pan}1Z${check}`, pan };
}

export async function seedPeople(prisma: PrismaClient, ctx: Ctx) {
  const { rng } = ctx;

  // ── employees ──
  const usedNames = new Map<string, number>(); // "first.last" -> count (for email uniqueness)
  const empRows: any[] = [];

  function makeEmployee(orgId: string, orgCode: string, seq: number, designation: string): EmpRec {
    const [fn, fnMr] = pick(rng, FIRST);
    const [ln, lnMr] = pick(rng, LAST);
    const key = `${fn.toLowerCase()}.${ln.toLowerCase()}`;
    const n = (usedNames.get(key) ?? 0) + 1;
    usedNames.set(key, n);
    const [desigMr, deptCode] = DESIGNATIONS[designation];
    const id = randomUUID();
    const empCode = `${orgCode}/EMP/${String(seq).padStart(3, "0")}`;
    empRows.push({
      id,
      empCode,
      name: `${fn} ${ln}`,
      nameMr: `${fnMr} ${lnMr}`,
      designation,
      designationMr: desigMr,
      departmentId: ctx.departments.get(deptCode) ?? null,
      organisationId: orgId,
      mobile: `9${randInt(rng, 100000000, 999999999)}`,
      email: `${key}${n > 1 ? n : ""}@msamb.gov.in`,
      isActive: true,
    });
    const rec: EmpRec = {
      id, empCode, name: `${fn} ${ln}`, orgId, orgCode, designation,
      departmentId: ctx.departments.get(deptCode) ?? null,
    };
    ctx.employees.push(rec);
    return rec;
  }

  let msambSeq = 0;
  for (const [desig, count] of MSAMB_PLAN) {
    for (let i = 0; i < count; i++) makeEmployee(ctx.msamb.id, "MSAMB", ++msambSeq, desig);
  }
  for (const apmc of ctx.apmcs) {
    let seq = 0;
    for (const [desig, count] of APMC_PLAN) {
      for (let i = 0; i < count; i++) makeEmployee(apmc.id, apmc.code, ++seq, desig);
    }
  }
  await prisma.employee.createMany({ data: empRows });

  // ── vendors ──
  const vendorRows = VENDORS.map(([name, category], i) => {
    const ids = gstin(rng);
    return {
      id: randomUUID(),
      code: `VEN-${String(i + 1).padStart(3, "0")}`,
      name,
      gstin: ids.gstin,
      pan: ids.pan,
      contactPerson: `${pick(rng, FIRST)[0]} ${pick(rng, LAST)[0]}`,
      mobile: `9${randInt(rng, 100000000, 999999999)}`,
      email: `info@${name.split(",")[0].toLowerCase().replace(/[^a-z]/g, "").slice(0, 18)}.in`,
      address: `${name.split(",").slice(-1)[0].trim()}, Maharashtra`,
      category,
      rating: Math.round((2.5 + rng() * 2.3) * 10) / 10,
      isBlacklisted: BLACKLISTED.has(name),
      empanelmentExpiry: new Date(Date.UTC(chance(rng, 0.5) ? 2026 : 2027, randInt(rng, 0, 11), randInt(rng, 1, 28))),
    };
  });
  await prisma.vendor.createMany({ data: vendorRows });
  ctx.vendors = vendorRows.map((v) => ({ id: v.id, name: v.name, category: v.category, isBlacklisted: v.isBlacklisted }));

  // ── permissions + roles + role-permissions (from rbac.ts source of truth) ──
  const permCodes = new Set<string>();
  for (const role of Object.values(ROLES)) role.permissions.forEach((p) => permCodes.add(p));
  const permRows = [...permCodes].sort().map((code) => ({
    id: randomUUID(),
    code,
    name: code.split(".").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "),
  }));
  await prisma.permission.createMany({ data: permRows });
  const permIdByCode = new Map(permRows.map((p) => [p.code, p.id]));

  const roleRows = Object.entries(ROLES).map(([code, r]) => ({
    id: randomUUID(),
    code,
    name: r.name,
    nameMr: r.nameMr,
  }));
  await prisma.role.createMany({ data: roleRows });
  const roleIdByCode = new Map(roleRows.map((r) => [r.code, r.id]));

  const rpRows: any[] = [];
  for (const [code, r] of Object.entries(ROLES)) {
    for (const p of r.permissions) {
      rpRows.push({ roleId: roleIdByCode.get(code)!, permissionId: permIdByCode.get(p)! });
    }
  }
  await prisma.rolePermission.createMany({ data: rpRows });

  // ── demo users ──
  const adminHash = bcrypt.hashSync("Admin@123", 10);
  const demoHash = bcrypt.hashSync("Demo@123", 10);

  const findEmp = (orgCode: string, designation: string, skip = 0) =>
    ctx.employees.filter((e) => e.orgCode === orgCode && e.designation === designation)[skip];

  const userDefs: Array<{
    username: string; hash: string; role: string; employee?: EmpRec; locale?: string;
  }> = [
    { username: "admin", hash: adminHash, role: "SUPER_ADMIN" },
    { username: "state.officer", hash: demoHash, role: "STATE_OFFICER", employee: findEmp("MSAMB", "Assistant Secretary", 0) },
    { username: "division.pune", hash: demoHash, role: "DIVISION_OFFICER", employee: findEmp("MSAMB", "Assistant Secretary", 1) },
    { username: "secretary.pune", hash: demoHash, role: "APMC_SECRETARY", employee: findEmp("PUN-GLT", "Secretary"), locale: "mr" },
    { username: "manager.pune", hash: demoHash, role: "ASSET_MANAGER", employee: findEmp("PUN-GLT", "Store Keeper", 0) },
    { username: "manager.nashik", hash: demoHash, role: "ASSET_MANAGER", employee: findEmp("NSK-APM", "Store Keeper", 0) },
    { username: "depthead.pune", hash: demoHash, role: "DEPT_HEAD", employee: findEmp("PUN-GLT", "Auction Supervisor", 0) },
    { username: "technician.pune", hash: demoHash, role: "TECHNICIAN", employee: findEmp("PUN-GLT", "Junior Engineer", 0) },
    { username: "auditor", hash: demoHash, role: "AUDITOR", employee: findEmp("MSAMB", "Accountant", 0) },
    { username: "custodian.pune", hash: demoHash, role: "EMPLOYEE", employee: findEmp("PUN-GLT", "Clerk", 0) },
  ];

  const userRows = userDefs.map((u) => ({
    id: randomUUID(),
    username: u.username,
    passwordHash: u.hash,
    employeeId: u.employee?.id ?? null,
    roleId: roleIdByCode.get(u.role)!,
    locale: u.locale ?? "en",
  }));
  await prisma.user.createMany({ data: userRows });
  ctx.users = userRows.map((u, i) => ({ id: u.id, username: u.username, roleCode: userDefs[i].role }));
}
