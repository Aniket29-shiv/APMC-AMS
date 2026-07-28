// Organisations (MSAMB → divisions → APMCs), location trees per APMC, departments.
import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import type { Ctx, LocRec, OrgRec } from "./index";

const DIVISIONS: Array<{ code: string; name: string; nameMr: string }> = [
  { code: "PUN-DIV", name: "Pune Division", nameMr: "पुणे विभाग" },
  { code: "NSK-DIV", name: "Nashik Division", nameMr: "नाशिक विभाग" },
  { code: "NGP-DIV", name: "Nagpur Division", nameMr: "नागपूर विभाग" },
  { code: "AMR-DIV", name: "Amravati Division", nameMr: "अमरावती विभाग" },
  { code: "AUR-DIV", name: "Chh. Sambhajinagar Division", nameMr: "छत्रपती संभाजीनगर विभाग" },
  { code: "KON-DIV", name: "Konkan Division", nameMr: "कोकण विभाग" },
  { code: "LAT-DIV", name: "Latur Division", nameMr: "लातूर विभाग" },
  { code: "KOP-DIV", name: "Kolhapur Division", nameMr: "कोल्हापूर विभाग" },
];

const APMCS: Array<{
  code: string;
  name: string;
  nameMr: string;
  division: string;
  district: string;
  lat: number;
  lng: number;
}> = [
  { code: "PUN-GLT", name: "APMC Pune — Gultekdi Market Yard", nameMr: "कृषि उत्पन्न बाजार समिती पुणे — गुलटेकडी", division: "PUN-DIV", district: "Pune", lat: 18.4966, lng: 73.8656 },
  { code: "NSK-APM", name: "APMC Nashik", nameMr: "कृषि उत्पन्न बाजार समिती नाशिक", division: "NSK-DIV", district: "Nashik", lat: 19.9975, lng: 73.7898 },
  { code: "NGP-KAL", name: "APMC Nagpur — Kalamna Market Yard", nameMr: "कृषि उत्पन्न बाजार समिती नागपूर — कळमना", division: "NGP-DIV", district: "Nagpur", lat: 21.1702, lng: 79.15 },
  { code: "KOP-APM", name: "APMC Kolhapur", nameMr: "कृषि उत्पन्न बाजार समिती कोल्हापूर", division: "KOP-DIV", district: "Kolhapur", lat: 16.705, lng: 74.2433 },
  { code: "SOL-APM", name: "APMC Solapur", nameMr: "कृषि उत्पन्न बाजार समिती सोलापूर", division: "PUN-DIV", district: "Solapur", lat: 17.6599, lng: 75.9064 },
  { code: "SAM-APM", name: "APMC Chh. Sambhajinagar", nameMr: "कृषि उत्पन्न बाजार समिती छत्रपती संभाजीनगर", division: "AUR-DIV", district: "Chhatrapati Sambhajinagar", lat: 19.8762, lng: 75.3433 },
  { code: "LAT-APM", name: "APMC Latur", nameMr: "कृषि उत्पन्न बाजार समिती लातूर", division: "LAT-DIV", district: "Latur", lat: 18.4088, lng: 76.5604 },
  { code: "AMR-APM", name: "APMC Amravati", nameMr: "कृषि उत्पन्न बाजार समिती अमरावती", division: "AMR-DIV", district: "Amravati", lat: 20.932, lng: 77.7523 },
  { code: "SAN-APM", name: "APMC Sangli", nameMr: "कृषि उत्पन्न बाजार समिती सांगली", division: "KOP-DIV", district: "Sangli", lat: 16.8524, lng: 74.5815 },
  { code: "JAL-APM", name: "APMC Jalgaon", nameMr: "कृषि उत्पन्न बाजार समिती जळगाव", division: "NSK-DIV", district: "Jalgaon", lat: 21.0077, lng: 75.5626 },
  { code: "ANR-APM", name: "APMC Ahmednagar", nameMr: "कृषि उत्पन्न बाजार समिती अहमदनगर", division: "NSK-DIV", district: "Ahmednagar", lat: 19.0948, lng: 74.748 },
  { code: "AKO-APM", name: "APMC Akola", nameMr: "कृषि उत्पन्न बाजार समिती अकोला", division: "AMR-DIV", district: "Akola", lat: 20.7002, lng: 77.0082 },
];

// Location template per APMC. children only for Administrative Building.
const LOC_TEMPLATE: Array<{
  name: string;
  nameMr: string;
  type: string;
  children?: Array<{ name: string; nameMr: string; type: string }>;
}> = [
  { name: "Main Auction Hall", nameMr: "मुख्य लिलाव सभागृह", type: "BUILDING" },
  { name: "Onion & Potato Shed", nameMr: "कांदा-बटाटा शेड", type: "BUILDING" },
  { name: "Fruit Market Block A", nameMr: "फळ बाजार ब्लॉक अ", type: "BUILDING" },
  { name: "Fruit Market Block B", nameMr: "फळ बाजार ब्लॉक ब", type: "BUILDING" },
  { name: "Grain Godown 1", nameMr: "धान्य गोदाम १", type: "BUILDING" },
  { name: "Grain Godown 2", nameMr: "धान्य गोदाम २", type: "BUILDING" },
  { name: "Grain Godown 3", nameMr: "धान्य गोदाम ३", type: "BUILDING" },
  { name: "Weighbridge 1", nameMr: "वजनकाटा १", type: "PLATFORM" },
  { name: "Weighbridge 2", nameMr: "वजनकाटा २", type: "PLATFORM" },
  { name: "Main Gate", nameMr: "मुख्य प्रवेशद्वार", type: "GATE" },
  { name: "Rear Gate", nameMr: "मागील प्रवेशद्वार", type: "GATE" },
  {
    name: "Administrative Building",
    nameMr: "प्रशासकीय इमारत",
    type: "BUILDING",
    children: [
      { name: "Ground Floor", nameMr: "तळमजला", type: "FLOOR" },
      { name: "First Floor", nameMr: "पहिला मजला", type: "FLOOR" },
    ],
  },
  { name: "Cold Storage Unit", nameMr: "शीतगृह", type: "BUILDING" },
  { name: "Farmer Rest House", nameMr: "शेतकरी निवास", type: "BUILDING" },
  { name: "Water Tank Area", nameMr: "पाण्याची टाकी परिसर", type: "OPEN_AREA" },
  { name: "Parking Yard", nameMr: "वाहनतळ", type: "OPEN_AREA" },
];

const DEPARTMENTS: Array<{ code: string; name: string; nameMr: string }> = [
  { code: "ADM", name: "Administration", nameMr: "प्रशासन" },
  { code: "AUC", name: "Auction", nameMr: "लिलाव" },
  { code: "WBR", name: "Weighbridge", nameMr: "वजनकाटा" },
  { code: "SEC", name: "Security", nameMr: "सुरक्षा" },
  { code: "SAN", name: "Sanitation", nameMr: "स्वच्छता" },
  { code: "IT", name: "IT", nameMr: "माहिती तंत्रज्ञान" },
  { code: "ENG", name: "Engineering", nameMr: "अभियांत्रिकी" },
  { code: "ACC", name: "Accounts", nameMr: "लेखा" },
];

export async function seedOrganisations(prisma: PrismaClient, ctx: Ctx) {
  const { rng } = ctx;

  // State root
  const msambId = randomUUID();
  await prisma.organisation.create({
    data: {
      id: msambId,
      type: "STATE",
      code: "MSAMB",
      name: "MSAMB (State Board)",
      nameMr: "म.रा. कृषि पणन मंडळ",
      district: "Pune",
      address: "Plot R-7, Market Yard, Gultekdi, Pune 411037",
    },
  });
  ctx.msamb = { id: msambId, code: "MSAMB", name: "MSAMB (State Board)", nameMr: "म.रा. कृषि पणन मंडळ", district: "Pune", lat: 18.4966, lng: 73.8656 };

  // Divisions
  const divisionRows = DIVISIONS.map((d) => ({
    id: randomUUID(),
    type: "DIVISION" as const,
    code: d.code,
    name: d.name,
    nameMr: d.nameMr,
    parentId: msambId,
  }));
  await prisma.organisation.createMany({ data: divisionRows });
  const divByCode = new Map(divisionRows.map((d) => [d.code, d.id]));
  ctx.divisions = divisionRows.map((d) => ({
    id: d.id, code: d.code, name: d.name, nameMr: d.nameMr, district: null, lat: 0, lng: 0,
  }));

  // APMCs
  const apmcRows = APMCS.map((a) => ({
    id: randomUUID(),
    type: "APMC" as const,
    code: a.code,
    name: a.name,
    nameMr: a.nameMr,
    district: a.district,
    parentId: divByCode.get(a.division)!,
    address: `Market Yard, ${a.district}, Maharashtra`,
  }));
  await prisma.organisation.createMany({ data: apmcRows });
  ctx.apmcs = apmcRows.map((row) => {
    const src = APMCS.find((a) => a.code === row.code)!;
    return { id: row.id, code: row.code, name: row.name, nameMr: row.nameMr, district: row.district, lat: src.lat, lng: src.lng } as OrgRec;
  });

  // Locations per APMC — roots first (createMany), then floor children.
  const rootRows: any[] = [];
  const childRows: any[] = [];
  for (const apmc of ctx.apmcs) {
    const list: LocRec[] = [];
    for (const t of LOC_TEMPLATE) {
      const id = randomUUID();
      const lat = apmc.lat + (rng() * 2 - 1) * 0.003;
      const lng = apmc.lng + (rng() * 2 - 1) * 0.003;
      rootRows.push({
        id,
        organisationId: apmc.id,
        parentId: null,
        type: t.type,
        name: t.name,
        nameMr: t.nameMr,
        latitude: Number(lat.toFixed(7)),
        longitude: Number(lng.toFixed(7)),
      });
      list.push({ id, name: t.name, nameMr: t.nameMr, type: t.type, parentId: null });
      for (const c of t.children ?? []) {
        const cid = randomUUID();
        childRows.push({
          id: cid,
          organisationId: apmc.id,
          parentId: id,
          type: c.type,
          name: c.name,
          nameMr: c.nameMr,
          latitude: Number(lat.toFixed(7)),
          longitude: Number(lng.toFixed(7)),
        });
        list.push({ id: cid, name: c.name, nameMr: c.nameMr, type: c.type, parentId: id });
      }
    }
    ctx.locations.set(apmc.code, list);
  }
  await prisma.locationNode.createMany({ data: rootRows });
  await prisma.locationNode.createMany({ data: childRows });

  // Departments (global)
  const deptRows = DEPARTMENTS.map((d) => ({ id: randomUUID(), ...d }));
  await prisma.department.createMany({ data: deptRows });
  for (const d of deptRows) ctx.departments.set(d.code, d.id);
}
