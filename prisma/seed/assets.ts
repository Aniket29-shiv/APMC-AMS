// ~4,000 assets across the 12 APMCs with realistic mix, codes, values and
// the planted demo problems (3 idle DG sets, calibration-overdue weighbridges,
// 15 warranties expiring in the 5–45 day window).
import type { PrismaClient } from "@prisma/client";
import { randomUUID, randomBytes } from "crypto";
import type { AssetRec, Ctx, LocRec } from "./index";
import { addDays, chance, dev, jitterPct, pick, pickWeighted, randDate, randInt, r2, shuffle, type Rng } from "./rng";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// ─────────────────────── per-category generation spec ───────────────────────

interface Gen {
  cat: string; // real category code (DGS62/DGS125 both map to DGS)
  display?: string;
  displayMr?: string;
  cost: [number, number]; // base range before ±15% jitter
  years: [number, number];
  newer?: boolean; // bias purchase year toward recent
  makes?: Array<[string, string]>; // [manufacturer, model]
  ser?: string; // serial prefix (omit → no serial)
  crit: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  dept: string;
  locs: string[]; // candidate location names; "ANY_BUILDING" special
  // "loc" ties the asset name to its yard location ("Platform Weighing Scale —
  // Onion & Potato Shed"); "locBrand" appends the make as well.
  naming: "unit" | "yard" | "brand" | "plain" | "loc" | "locBrand";
  geo?: boolean;
}

const SPEC: Record<string, Gen> = {
  // Weighing & Measurement
  WBR60: { cat: "WBR60", cost: [2200000, 2200000], years: [2013, 2022], makes: [["Avery India", "L225 60T"], ["Essae Digitronics", "DS-60T"], ["Leotronic Scales", "LEO-60"]], ser: "WB", crit: "CRITICAL", dept: "WBR", locs: ["Weighbridge 2"], naming: "yard", geo: true },
  WBR100: { cat: "WBR100", cost: [2800000, 2800000], years: [2013, 2022], makes: [["Avery India", "L225 100T"], ["Essae Digitronics", "DS-100T"], ["Leotronic Scales", "LEO-100"]], ser: "WB", crit: "CRITICAL", dept: "WBR", locs: ["Weighbridge 1"], naming: "yard", geo: true },
  PWS: { cat: "PWS", cost: [35000, 60000], years: [2015, 2025], makes: [["Essae Digitronics", "DS-215N"], ["Aczet", "CTG 300"], ["Avery India", "3205 ABCP"]], ser: "PS", crit: "MEDIUM", dept: "WBR", locs: ["Main Auction Hall", "Grain Godown 1", "Grain Godown 2", "Grain Godown 3", "Onion & Potato Shed", "Fruit Market Block A", "Fruit Market Block B"], naming: "locBrand" },
  MMT: { cat: "MMT", cost: [55000, 55000], years: [2016, 2025], makes: [["Kett", "PM-450"], ["Osaw Agro", "Digital DMA"], ["Aczet", "MC-101"]], ser: "MM", crit: "MEDIUM", dept: "WBR", locs: ["Main Auction Hall", "Grain Godown 1", "Grain Godown 2"], naming: "locBrand" },
  GAN: { cat: "GAN", cost: [250000, 250000], years: [2017, 2024], makes: [["Perten", "IM 9500"], ["Infracont", "GrainSense X"]], ser: "GA", crit: "HIGH", dept: "WBR", locs: ["Main Auction Hall"], naming: "loc" },
  GRD: { cat: "GRD", cost: [450000, 800000], years: [2016, 2025], makes: [["Osaw Agro", "OSG-5 Grader"], ["Jagdish Industries", "JG-3 Onion Grader"], ["Goldin India", "GI-Fruit 4L"]], ser: "GR", crit: "HIGH", dept: "AUC", locs: ["Onion & Potato Shed", "Fruit Market Block A", "Fruit Market Block B"], naming: "loc" },
  // Civil Infrastructure
  ASH: { cat: "ASH", cost: [4500000, 4500000], years: [2012, 2018], crit: "MEDIUM", dept: "ENG", locs: ["Main Auction Hall", "Onion & Potato Shed"], naming: "unit", geo: true },
  GDW: { cat: "GDW", cost: [6500000, 6500000], years: [2012, 2019], crit: "MEDIUM", dept: "ENG", locs: ["Grain Godown 1", "Grain Godown 2", "Grain Godown 3"], naming: "unit", geo: true },
  BWL: { cat: "BWL", cost: [1800000, 1800000], years: [2012, 2018], crit: "MEDIUM", dept: "ENG", locs: ["Parking Yard"], naming: "unit", geo: true },
  IRD: { cat: "IRD", cost: [2500000, 2500000], years: [2012, 2019], crit: "MEDIUM", dept: "ENG", locs: ["Parking Yard"], naming: "unit", geo: true },
  DRN: { cat: "DRN", cost: [900000, 900000], years: [2013, 2019], crit: "MEDIUM", dept: "ENG", locs: ["Water Tank Area"], naming: "unit", geo: true },
  FRH: { cat: "FRH", cost: [3500000, 3500000], years: [2013, 2020], crit: "MEDIUM", dept: "ENG", locs: ["Farmer Rest House"], naming: "unit", geo: true },
  TLT: { cat: "TLT", cost: [800000, 800000], years: [2014, 2021], crit: "MEDIUM", dept: "ENG", locs: ["Farmer Rest House", "Main Auction Hall"], naming: "unit", geo: true },
  // Cold Chain
  CSU: { cat: "CSU", cost: [8500000, 8500000], years: [2015, 2022], makes: [["Blue Star", "CSU-500MT"], ["Voltas", "ColdPro 400"]], ser: "CS", crit: "CRITICAL", dept: "ENG", locs: ["Cold Storage Unit"], naming: "unit", geo: true },
  RCH: { cat: "RCH", cost: [1200000, 1200000], years: [2016, 2023], makes: [["Blue Star", "RC-20MT"]], ser: "RC", crit: "HIGH", dept: "ENG", locs: ["Cold Storage Unit"], naming: "unit" },
  RVN: { cat: "RVN", cost: [1800000, 1800000], years: [2017, 2023], makes: [["Tata Motors", "LPT 709 Reefer"]], ser: "RV", crit: "HIGH", dept: "ENG", locs: ["Parking Yard"], naming: "unit" },
  PCU: { cat: "PCU", cost: [900000, 900000], years: [2016, 2023], makes: [["Blue Star", "PCU-5MT"]], ser: "PU", crit: "HIGH", dept: "ENG", locs: ["Cold Storage Unit"], naming: "unit" },
  // Power & Utility
  DGS62: { cat: "DGS", display: "DG Set 62.5 kVA", displayMr: "डिझेल जनरेटर संच ६२.५ केव्हीए", cost: [650000, 650000], years: [2013, 2023], makes: [["Kirloskar", "KG1-62.5AS"], ["Mahindra Powerol", "MDG 62.5"]], ser: "DG", crit: "CRITICAL", dept: "ENG", locs: ["Administrative Building"], naming: "unit", geo: true },
  DGS125: { cat: "DGS", display: "DG Set 125 kVA", displayMr: "डिझेल जनरेटर संच १२५ केव्हीए", cost: [950000, 950000], years: [2014, 2023], makes: [["Cummins", "C125D5"], ["Kirloskar", "KG1-125AS"]], ser: "DG", crit: "CRITICAL", dept: "ENG", locs: ["Administrative Building"], naming: "unit", geo: true },
  TRF: { cat: "TRF", cost: [800000, 800000], years: [2013, 2021], makes: [["Kirloskar Electric", "KEC-200kVA"], ["Voltamp", "VT-200"]], ser: "TR", crit: "CRITICAL", dept: "ENG", locs: ["Administrative Building"], naming: "unit", geo: true },
  LTP: { cat: "LTP", cost: [120000, 120000], years: [2014, 2023], makes: [["L&T", "TNC 400A"], ["Schneider", "Prisma iPM"]], ser: "LT", crit: "MEDIUM", dept: "ENG", locs: ["Administrative Building"], naming: "unit" },
  SRP: { cat: "SRP", cost: [1500000, 1500000], years: [2019, 2025], makes: [["Tata Power Solar", "TP-50kW"], ["Waaree", "WS-50kW"]], ser: "SR", crit: "HIGH", dept: "ENG", locs: ["Administrative Building"], naming: "unit", geo: true },
  SLP: { cat: "SLP", cost: [18000, 18000], years: [2015, 2024], makes: [["Bajaj Electricals", "GreenPole 9m"], ["Philips", "GreenLine BRP"]], ser: "SL", crit: "LOW", dept: "ENG", locs: ["Main Gate", "Rear Gate", "Parking Yard", "Main Auction Hall", "Water Tank Area"], naming: "unit" },
  WPM: { cat: "WPM", cost: [30000, 70000], years: [2015, 2024], makes: [["Kirloskar", "KDS-537"], ["Crompton", "MBQH52"], ["CRI", "SVN-5"]], ser: "WP", crit: "HIGH", dept: "ENG", locs: ["Water Tank Area"], naming: "unit" },
  OHT: { cat: "OHT", cost: [800000, 800000], years: [2013, 2020], crit: "MEDIUM", dept: "ENG", locs: ["Water Tank Area"], naming: "unit", geo: true },
  BRW: { cat: "BRW", cost: [150000, 150000], years: [2014, 2022], crit: "MEDIUM", dept: "ENG", locs: ["Water Tank Area"], naming: "unit" },
  // IT & Electronics
  DSK: { cat: "DSK", display: "Desktop Computer", displayMr: "डेस्कटॉप संगणक", cost: [45000, 65000], years: [2018, 2026], newer: true, makes: [["HP", "ProDesk 400 G9"], ["Dell", "OptiPlex 3090"], ["Lenovo", "ThinkCentre M70q"]], ser: "PC", crit: "MEDIUM", dept: "IT", locs: ["Ground Floor", "First Floor"], naming: "brand" },
  LAP: { cat: "LAP", cost: [55000, 75000], years: [2019, 2026], newer: true, makes: [["Dell", "Latitude 3440"], ["HP", "ProBook 440 G10"]], ser: "LP", crit: "MEDIUM", dept: "IT", locs: ["First Floor"], naming: "brand" },
  SRV: { cat: "SRV", cost: [350000, 350000], years: [2019, 2025], makes: [["Dell", "PowerEdge R450"], ["HPE", "ProLiant DL380"]], ser: "SV", crit: "CRITICAL", dept: "IT", locs: ["Ground Floor"], naming: "unit" },
  NSW: { cat: "NSW", cost: [25000, 25000], years: [2018, 2026], newer: true, makes: [["Cisco", "CBS250-24T"], ["D-Link", "DGS-1210-28"]], ser: "SW", crit: "MEDIUM", dept: "IT", locs: ["Ground Floor", "First Floor"], naming: "brand" },
  UPS: { cat: "UPS", cost: [8000, 250000], years: [2018, 2026], newer: true, makes: [["APC", "BR1000G-IN"], ["Luminous", "LB1160"], ["Microtek", "Legend 1000"]], ser: "UP", crit: "MEDIUM", dept: "IT", locs: ["Ground Floor", "First Floor"], naming: "brand" },
  PRN: { cat: "PRN", cost: [18000, 18000], years: [2018, 2026], newer: true, makes: [["HP", "LaserJet M1136"], ["Canon", "LBP2900B"], ["Epson", "EcoTank L3250"]], ser: "PR", crit: "LOW", dept: "IT", locs: ["Ground Floor", "First Floor"], naming: "brand" },
  SCN: { cat: "SCN", cost: [15000, 15000], years: [2018, 2026], newer: true, makes: [["Canon", "DR-C225"], ["Epson", "Perfection V39"]], ser: "SC", crit: "LOW", dept: "IT", locs: ["Ground Floor"], naming: "brand" },
  ENK: { cat: "ENK", cost: [120000, 120000], years: [2019, 2025], makes: [["CMS Computers", "e-NAM Kiosk v2"], ["NICSI", "eNAM Terminal"]], ser: "EK", crit: "HIGH", dept: "IT", locs: ["Main Auction Hall"], naming: "loc" },
  LED: { cat: "LED", display: "LED Auction Rate Board", displayMr: "एलईडी दर फलक", cost: [150000, 150000], years: [2019, 2025], makes: [["Xtreme Media", "P6 Outdoor"], ["Delta", "DVW-P8"]], ser: "LD", crit: "MEDIUM", dept: "IT", locs: ["Main Auction Hall", "Main Gate"], naming: "loc" },
  PAS: { cat: "PAS", cost: [60000, 60000], years: [2017, 2024], makes: [["Ahuja", "SSA-5000DP"]], ser: "PA", crit: "MEDIUM", dept: "IT", locs: ["Main Auction Hall"], naming: "loc" },
  // Security
  CCT: { cat: "CCT", cost: [8000, 15000], years: [2019, 2026], newer: true, makes: [["Hikvision", "DS-2CE5AD0T"], ["CP Plus", "CP-UNC-TA21L3"]], ser: "CAM", crit: "HIGH", dept: "SEC", locs: ["ANY_BUILDING", "Main Gate", "Rear Gate", "Parking Yard"], naming: "locBrand" },
  NVR: { cat: "NVR", cost: [45000, 45000], years: [2019, 2026], makes: [["Hikvision", "DS-7616NI"], ["CP Plus", "CP-UNR-4K2162"]], ser: "NV", crit: "HIGH", dept: "SEC", locs: ["Ground Floor"], naming: "unit" },
  BMB: { cat: "BMB", cost: [120000, 120000], years: [2018, 2024], makes: [["BFT", "Moovi 30"], ["Godrej Security", "BR-40"]], ser: "BB", crit: "MEDIUM", dept: "SEC", locs: ["Main Gate", "Rear Gate"], naming: "unit" },
  FEX: { cat: "FEX", cost: [4500, 4500], years: [2017, 2026], makes: [["Ceasefire", "ABC 6kg"], ["Safex", "ABC 6kg MAP90"]], ser: "FE", crit: "MEDIUM", dept: "SEC", locs: ["ANY_BUILDING"], naming: "locBrand" },
  FHY: { cat: "FHY", cost: [25000, 25000], years: [2016, 2023], makes: [["Newage", "Hydrant Valve 63mm"]], ser: "FH", crit: "MEDIUM", dept: "SEC", locs: ["Grain Godown 1", "Grain Godown 2", "Main Auction Hall"], naming: "loc" },
  MDT: { cat: "MDT", cost: [35000, 35000], years: [2018, 2024], makes: [["D-Tect", "DFMD-18Z"], ["Metrix", "HHMD-9"]], ser: "MD", crit: "MEDIUM", dept: "SEC", locs: ["Main Gate"], naming: "unit" },
  // Vehicles & Handling
  TRC: { cat: "TRC", cost: [750000, 750000], years: [2014, 2022], makes: [["Mahindra", "575 DI"], ["John Deere", "5105"]], ser: "VH", crit: "MEDIUM", dept: "ENG", locs: ["Parking Yard"], naming: "brand" },
  TRL: { cat: "TRL", cost: [150000, 150000], years: [2014, 2023], makes: [["Shivshakti Engineering", "Tipping 5T"]], ser: "VH", crit: "LOW", dept: "ENG", locs: ["Parking Yard"], naming: "unit" },
  FRK: { cat: "FRK", cost: [1200000, 1200000], years: [2016, 2023], makes: [["Godrej", "GX 300"], ["Toyota", "8FD25"]], ser: "VH", crit: "MEDIUM", dept: "ENG", locs: ["Parking Yard"], naming: "brand" },
  HPT: { cat: "HPT", cost: [35000, 35000], years: [2017, 2025], makes: [["Godrej", "GPT 2500"]], ser: "VH", crit: "LOW", dept: "ENG", locs: ["Grain Godown 1", "Grain Godown 2", "Grain Godown 3"], naming: "locBrand" },
  LDR: { cat: "LDR", cost: [1500000, 1500000], years: [2015, 2022], makes: [["JCB", "3DX"]], ser: "VH", crit: "MEDIUM", dept: "ENG", locs: ["Parking Yard"], naming: "brand" },
  WTK: { cat: "WTK", cost: [900000, 900000], years: [2014, 2021], makes: [["Tata", "LPT 1613"]], ser: "VH", crit: "MEDIUM", dept: "SAN", locs: ["Parking Yard"], naming: "unit" },
  GBV: { cat: "GBV", cost: [1100000, 1100000], years: [2016, 2023], makes: [["Tata", "Ace Garbage Tipper"], ["Eicher", "Skyline GC"]], ser: "VH", crit: "MEDIUM", dept: "SAN", locs: ["Parking Yard"], naming: "unit" },
  BSM: { cat: "BSM", cost: [18000, 35000], years: [2016, 2026], newer: true, makes: [["Revo", "GK9-2"], ["Newlong", "NP-7A"]], ser: "BS", crit: "LOW", dept: "AUC", locs: ["Grain Godown 1", "Grain Godown 2", "Grain Godown 3"], naming: "locBrand" },
  CRT: { cat: "CRT", display: "Plastic Crates Set (100 nos)", displayMr: "प्लास्टिक क्रेट संच (१०० नग)", cost: [40000, 50000], years: [2018, 2026], newer: true, makes: [["Nilkamal", "Crate 64150"], ["Supreme", "SCH-6425"]], crit: "LOW", dept: "AUC", locs: ["Onion & Potato Shed", "Fruit Market Block A", "Fruit Market Block B", "Main Auction Hall"], naming: "loc" },
  TRP: { cat: "TRP", display: "Tarpaulin Set (20 nos)", displayMr: "ताडपत्री संच (२० नग)", cost: [25000, 35000], years: [2019, 2026], newer: true, makes: [["Silpaulin", "SP-250"], ["Tata Tarpaulin", "TT-200"]], crit: "LOW", dept: "AUC", locs: ["Main Auction Hall", "Onion & Potato Shed", "Grain Godown 1"], naming: "loc" },
  // Furniture & Fixtures
  OTB: { cat: "OTB", cost: [8000, 15000], years: [2015, 2026], newer: true, makes: [["Godrej Interio", "Slimline"], ["Nilkamal", "Regal WD"], ["Wipro Furniture", "Vertex"]], crit: "LOW", dept: "ADM", locs: ["Ground Floor", "First Floor", "Main Auction Hall"], naming: "brand" },
  CHR: { cat: "CHR", display: "Office Chair", displayMr: "कार्यालयीन खुर्ची", cost: [3500, 6000], years: [2015, 2026], newer: true, makes: [["Godrej Interio", "Motion MB"], ["Nilkamal", "Elegant"], ["Featherlite", "Optima"]], crit: "LOW", dept: "ADM", locs: ["Ground Floor", "First Floor", "Main Auction Hall", "Farmer Rest House"], naming: "brand" },
  ALM: { cat: "ALM", cost: [12000, 12000], years: [2015, 2026], newer: true, makes: [["Godrej Interio", "Storwel M2"], ["Nilkamal", "Freedom FMDR"]], crit: "LOW", dept: "ADM", locs: ["Ground Floor", "First Floor"], naming: "brand" },
  FCB: { cat: "FCB", cost: [9000, 9000], years: [2015, 2026], newer: true, makes: [["Godrej Interio", "FC 4D"], ["Wipro Furniture", "File-Mate"]], crit: "LOW", dept: "ADM", locs: ["Ground Floor", "First Floor"], naming: "brand" },
  CNF: { cat: "CNF", cost: [35000, 35000], years: [2016, 2025], makes: [["Godrej Interio", "Conclave 10S"]], crit: "LOW", dept: "ADM", locs: ["First Floor"], naming: "brand" },
  APB: { cat: "APB", cost: [15000, 15000], years: [2015, 2025], makes: [["Shivshakti Engineering", "SS Bench 8ft"]], crit: "LOW", dept: "AUC", locs: ["Main Auction Hall", "Onion & Potato Shed", "Fruit Market Block A"], naming: "loc" },
  // Sanitation
  SWM: { cat: "SWM", cost: [350000, 350000], years: [2017, 2024], makes: [["Roots Multiclean", "RootsSweep B S"]], ser: "SN", crit: "MEDIUM", dept: "SAN", locs: ["Parking Yard"], naming: "brand" },
  WCM: { cat: "WCM", cost: [550000, 550000], years: [2018, 2024], makes: [["Hyva", "Compact 8"]], ser: "SN", crit: "MEDIUM", dept: "SAN", locs: ["Parking Yard"], naming: "unit" },
  BCM: { cat: "BCM", cost: [250000, 250000], years: [2019, 2025], makes: [["Excel Industries", "OWC-100"]], ser: "SN", crit: "MEDIUM", dept: "SAN", locs: ["Water Tank Area"], naming: "unit" },
  SPR: { cat: "SPR", cost: [25000, 25000], years: [2018, 2025], makes: [["Aspee", "Bolo 708"]], ser: "SN", crit: "LOW", dept: "SAN", locs: ["Parking Yard"], naming: "brand" },
};

const BRAND_MR: Record<string, string> = {
  "Godrej Interio": "गोदरेज इंटेरिओ", Nilkamal: "निलकमल", Featherlite: "फेदरलाइट",
  "Wipro Furniture": "विप्रो फर्निचर", HP: "एचपी", Dell: "डेल", Lenovo: "लेनोव्हो",
  Canon: "कॅनन", Epson: "एप्सन", Hikvision: "हिकव्हिजन", "CP Plus": "सीपी प्लस",
  Mahindra: "महिंद्रा", "John Deere": "जॉन डिअर", Kirloskar: "किर्लोस्कर", Cummins: "कमिन्स",
  "Blue Star": "ब्लू स्टार", Voltas: "व्होल्टास", APC: "एपीसी", Luminous: "ल्युमिनस",
  Microtek: "मायक्रोटेक", Ceasefire: "सीजफायर", Safex: "सेफेक्स", Ahuja: "अहुजा",
  JCB: "जेसीबी", Tata: "टाटा", Toyota: "टोयोटा", Aspee: "अस्पी", Godrej: "गोदरेज",
  "Roots Multiclean": "रूट्स मल्टिक्लीन", Cisco: "सिस्को", "D-Link": "डी-लिंक", HPE: "एचपीई",
};

const ROOT_VENDOR_CAT: Record<string, string> = {
  WGM: "Weighing Systems", CIV: "Civil Works", CCH: "HVAC/Cold Chain", PWR: "Electrical",
  ITE: "IT Hardware", SEC: "Security Systems", VEH: "Vehicles", FUR: "General Supplies", SAN: "General Supplies",
};

// Assets that plausibly get personally assigned to an employee
const ASSIGNABLE = new Set(["OTB", "CHR", "ALM", "FCB", "CNF", "DSK", "LAP", "PRN", "SCN", "UPS", "MMT", "PWS", "HPT", "SPR", "MDT", "BSM"]);
// Fixed installations — always in use
const FIXED = new Set(["WBR60", "WBR100", "ASH", "GDW", "BWL", "IRD", "DRN", "FRH", "TLT", "CSU", "RCH", "PCU", "DGS62", "DGS125", "TRF", "LTP", "SRP", "SLP", "OHT", "BRW", "BMB", "FHY", "ENK", "LED", "APB"]);

const APMC_TARGETS: Record<string, number> = {
  "PUN-GLT": 550, "NSK-APM": 380, "NGP-KAL": 360, "KOP-APM": 350, "SOL-APM": 340,
  "SAM-APM": 330, "LAT-APM": 320, "AMR-APM": 310, "SAN-APM": 300, "JAL-APM": 280,
  "ANR-APM": 260, "AKO-APM": 240,
};

const IDLE_DG_APMCS = ["NSK-APM", "SOL-APM", "AMR-APM"];

// Filler pads each APMC to its target. Weighted so the register reads like a
// market yard, not an office: auction/weighing/handling gear ahead of chairs.
const FILLER: ReadonlyArray<readonly [string, number]> = [
  ["CHR", 15], ["OTB", 6], ["ALM", 4], ["FCB", 3], ["APB", 7], ["CNF", 1],
  ["DSK", 5], ["PRN", 2], ["UPS", 3], ["LAP", 1], ["SCN", 1],
  ["CCT", 4], ["SLP", 3], ["FEX", 3],
  ["PWS", 5], ["MMT", 2], ["BSM", 3], ["CRT", 5], ["TRP", 3],
  ["HPT", 3], ["TRL", 1], ["SPR", 2],
];

function buildTemplate(rng: Rng, apmcCode: string, target: number): string[] {
  const t: string[] = [];
  const push = (code: string, n = 1) => { for (let i = 0; i < n; i++) t.push(code); };

  push("WBR100");
  if (apmcCode === "PUN-GLT" || chance(rng, 0.5)) push("WBR60");
  if (IDLE_DG_APMCS.includes(apmcCode) || apmcCode === "PUN-GLT") { push("DGS125"); push("DGS62"); }
  else { push("DGS62"); if (chance(rng, 0.4)) push("DGS125"); }
  push("TRF"); push("LTP"); push("OHT"); push("TLT"); push("BWL"); push("IRD"); push("TRC"); push("PAS");
  if (chance(rng, 0.6)) push("SRP");
  if (chance(rng, 0.7)) push("BRW");
  if (chance(rng, 0.5)) push("DRN");
  if (chance(rng, 0.6)) push("FRH");
  // Cold chain follows the commodity belts: Pune/Nashik/Sangli/Jalgaon fruit
  // markets always have cold storage; Jalgaon (banana) ripening chambers;
  // Nashik/Sangli (grapes) pre-cooling.
  const coldChainApmcs = ["PUN-GLT", "NSK-APM", "SAN-APM", "JAL-APM"];
  if (coldChainApmcs.includes(apmcCode) || chance(rng, 0.2)) push("CSU");
  if (apmcCode === "JAL-APM" || apmcCode === "SAN-APM" || chance(rng, 0.2)) push("RCH");
  if (chance(rng, 0.2)) push("RVN");
  if (apmcCode === "NSK-APM" || apmcCode === "SAN-APM" || chance(rng, 0.2)) push("PCU");
  push("ASH", randInt(rng, 1, 2));
  push("GDW", randInt(rng, 2, 3));
  push("TRL", randInt(rng, 1, 2));
  push("HPT", randInt(rng, 1, 2));
  if (chance(rng, 0.3)) push("FRK");
  if (chance(rng, 0.2)) push("LDR");
  if (chance(rng, 0.4)) push("WTK");
  if (chance(rng, 0.4)) push("GBV");
  push("PWS", randInt(rng, 4, 7));
  push("MMT", randInt(rng, 2, 3));
  if (chance(rng, 0.6)) push("GAN");
  if (apmcCode === "PUN-GLT" || apmcCode === "NSK-APM" || chance(rng, 0.5)) push("GRD", randInt(rng, 1, 2));
  push("APB", randInt(rng, 4, 8));
  push("BSM", randInt(rng, 2, 4));
  push("CRT", randInt(rng, 3, 6));
  push("TRP", randInt(rng, 2, 4));
  push("DSK", randInt(rng, 8, 14));
  push("LAP", randInt(rng, 2, 4));
  if (chance(rng, 0.4)) push("SRV");
  push("NSW", randInt(rng, 1, 2));
  push("UPS", randInt(rng, 4, 8));
  push("PRN", randInt(rng, 3, 6));
  push("SCN", randInt(rng, 1, 2));
  push("ENK", randInt(rng, 1, 2));
  push("LED", randInt(rng, 1, 2));
  push("CCT", randInt(rng, 12, 20));
  push("NVR", randInt(rng, 1, 2));
  push("BMB", randInt(rng, 1, 2));
  push("FEX", randInt(rng, 6, 10));
  push("FHY", randInt(rng, 1, 2));
  if (chance(rng, 0.4)) push("MDT");
  push("SLP", randInt(rng, 10, 18));
  if (chance(rng, 0.5)) push("SWM");
  if (chance(rng, 0.4)) push("WCM");
  if (chance(rng, 0.3)) push("BCM");
  push("SPR", randInt(rng, 1, 2));

  while (t.length < target) t.push(pickWeighted(rng, FILLER));
  return t.slice(0, Math.max(t.length, target));
}

// ─────────────────────────── value helpers ───────────────────────────

function bookValue(method: string, cap: number, salvage: number, life: number, purchase: Date, now: Date): number {
  const years = (now.getTime() - purchase.getTime()) / (365.25 * 86_400_000);
  if (years <= 0) return cap;
  if (method === "SLM") {
    const dep = ((cap - salvage) / life) * years;
    return r2(Math.max(salvage, cap - dep));
  }
  const rate = 1 - Math.pow(salvage / cap, 1 / life);
  return r2(Math.max(salvage, cap * Math.pow(1 - rate, years)));
}

function pickYear(rng: Rng, [minY, maxY]: [number, number], newer?: boolean): number {
  if (!newer) return randInt(rng, minY, maxY);
  const span = maxY - minY + 1;
  return maxY - Math.floor(span * rng() * rng());
}

// ───────────────────────────── main ─────────────────────────────

export async function seedAssets(prisma: PrismaClient, ctx: Ctx) {
  const { rng, now } = ctx;
  const gstEra = new Date(Date.UTC(2017, 6, 1));
  const newCutoff = new Date(Date.UTC(2025, 3, 1));
  const shortIds = new Set<string>();
  const seq = new Map<string, number>(); // `${apmc}|${cat}|${year}`
  const unitNo = new Map<string, number>(); // `${apmc}|${specCode}` display counter
  const vendorsByCat = new Map<string, typeof ctx.vendors>();
  for (const v of ctx.vendors) {
    const list = vendorsByCat.get(v.category) ?? [];
    list.push(v);
    vendorsByCat.set(v.category, list);
  }

  const rows: any[] = [];

  function makeShortId(): string {
    for (;;) {
      const s = randomBytes(6).toString("base64url");
      if (!shortIds.has(s)) { shortIds.add(s); return s; }
    }
  }

  function makeAsset(specCode: string, apmc: (typeof ctx.apmcs)[number], planted?: "idleDg"): AssetRec {
    const g = SPEC[specCode];
    const cat = ctx.categories.get(g.cat)!;
    const locList = ctx.locations.get(apmc.code)!;
    const byName = new Map(locList.map((l) => [l.name, l]));

    // location
    let loc: LocRec | undefined;
    const locName = pick(rng, g.locs);
    if (locName === "ANY_BUILDING") {
      loc = pick(rng, locList.filter((l) => l.type === "BUILDING" || l.type === "FLOOR"));
    } else {
      loc = byName.get(locName) ?? pick(rng, locList);
    }

    // purchase
    const year = pickYear(rng, g.years, g.newer);
    const from = new Date(Date.UTC(year, 0, 1));
    const to = year >= now.getUTCFullYear() ? addDays(now, -10) : new Date(Date.UTC(year, 11, 31));
    const purchaseDate = randDate(rng, from, to);
    const cost = r2(jitterPct(rng, randInt(rng, g.cost[0], g.cost[1]), 0.15));
    const postGst = purchaseDate >= gstEra;
    const gst = postGst ? r2(cost * 0.18) : null;
    const cap = r2(cost + (gst ?? 0));
    const life = cat.life ?? 10;
    const salvage = r2(cost * 0.05);
    const bv = bookValue(cat.method, cap, salvage, life, purchaseDate, now);

    // status
    let status: string;
    if (planted === "idleDg") status = "IDLE";
    else if (g.cat === "DGS") status = "IN_USE";
    else if (FIXED.has(specCode)) status = chance(rng, 0.97) ? "IN_USE" : "UNDER_MAINTENANCE";
    else {
      const roll = rng();
      if (roll < 0.55) status = "IN_USE";
      else if (roll < 0.73) status = ASSIGNABLE.has(specCode) ? "ASSIGNED" : "IN_USE";
      else if (roll < 0.85) status = "IN_STORE";
      else if (roll < 0.91) status = "IDLE";
      else if (roll < 0.94) status = "UNDER_MAINTENANCE";
      else status = "IN_USE";
    }

    // condition
    const ageYears = (now.getTime() - purchaseDate.getTime()) / (365.25 * 86_400_000);
    let condition: string;
    if (purchaseDate >= newCutoff) condition = "NEW";
    else if (ageYears >= 9) condition = pickWeighted(rng, [["GOOD", 38], ["FAIR", 42], ["POOR", 17], ["UNSERVICEABLE", 3]] as const);
    else condition = pickWeighted(rng, [["GOOD", 68], ["FAIR", 28], ["POOR", 4]] as const);
    if (status === "UNDER_MAINTENANCE" && condition === "NEW") condition = "FAIR";

    // code + shortId
    const seqKey = `${apmc.code}|${g.cat}|${year}`;
    const n = (seq.get(seqKey) ?? 0) + 1;
    seq.set(seqKey, n);
    if (year === 2026) {
      const k = `${apmc.id}|${g.cat}`;
      ctx.assetSeq2026.set(k, Math.max(ctx.assetSeq2026.get(k) ?? 0, n));
    }
    const assetCode = `MH/${apmc.code}/${g.cat}/${year}/${String(n).padStart(5, "0")}`;
    const shortId = makeShortId();

    // naming
    const display = g.display ?? cat.name;
    const displayMr = g.displayMr ?? cat.nameMr;
    const make = g.makes ? pick(rng, g.makes) : null;
    let name: string;
    let nameMr: string;
    if (g.naming === "yard" || g.naming === "unit") {
      const uKey = `${apmc.code}|${specCode}`;
      const u = (unitNo.get(uKey) ?? 0) + 1;
      unitNo.set(uKey, u);
      const word = g.naming === "yard" ? "Yard" : "Unit";
      const wordMr = g.naming === "yard" ? "यार्ड" : "युनिट";
      name = `${display} — ${word} ${u}`;
      nameMr = `${displayMr} — ${wordMr} ${dev(u)}`;
    } else if ((g.naming === "loc" || g.naming === "locBrand") && loc) {
      // Market-yard context: the asset is named after where it works
      const brand = g.naming === "locBrand" && make ? ` (${make[0]})` : "";
      const brandMr = g.naming === "locBrand" && make ? ` (${BRAND_MR[make[0]] ?? make[0]})` : "";
      name = `${display} — ${loc.name}${brand}`;
      nameMr = `${displayMr} — ${loc.nameMr}${brandMr}`;
    } else if (g.naming === "brand" && make) {
      name = `${display} (${make[0]})`;
      nameMr = `${displayMr} (${BRAND_MR[make[0]] ?? make[0]})`;
    } else {
      name = display;
      nameMr = displayMr;
    }

    // warranty — keep the natural end date out of the planted 5–45 day window
    const warrantyStart = purchaseDate;
    let warrantyEnd = addDays(purchaseDate, randInt(rng, 1, 3) * 365 + randInt(rng, 0, 30));
    const winLo = addDays(now, 3).getTime();
    const winHi = addDays(now, 47).getTime();
    if (warrantyEnd.getTime() >= winLo && warrantyEnd.getTime() <= winHi) warrantyEnd = addDays(warrantyEnd, 60);

    // movement
    let lastMovementAt: Date | null = null;
    if (planted === "idleDg") lastMovementAt = addDays(now, -randInt(rng, 200, 320));
    else if (status === "IDLE") lastMovementAt = addDays(now, -randInt(rng, 150, 500));
    else if (chance(rng, 0.8)) lastMovementAt = addDays(now, -randInt(rng, 1, 730));

    const vendorPool = vendorsByCat.get(ROOT_VENDOR_CAT[cat.root]) ?? ctx.vendors;
    const vendor = pick(rng, vendorPool);
    const id = randomUUID();

    rows.push({
      id,
      assetCode,
      shortId,
      name,
      nameMr,
      categoryId: cat.id,
      organisationId: apmc.id,
      locationId: loc?.id ?? null,
      departmentId: ctx.departments.get(g.dept) ?? null,
      status,
      condition,
      criticality: g.crit,
      serialNo: g.ser ? `${g.ser}-${randInt(rng, 1000000, 9999999)}` : null,
      model: make ? make[1] : null,
      manufacturer: make ? make[0] : null,
      purchaseDate,
      invoiceNo: chance(rng, 0.6) ? `INV/${year}/${randInt(rng, 1000, 9999)}` : null,
      purchaseCost: cost,
      gstAmount: gst,
      capitalisedValue: cap,
      vendorId: vendor.id,
      fundingSource: pickWeighted(rng, [
        ["APMC_OWN_FUND", 60], ["STATE_PLAN", 20], ["RKVY", 8], ["CENTRAL_SCHEME", 7],
        ["AMRUT", 2], ["CSR", 1.5], ["OTHER", 1.5],
      ] as const),
      warrantyStart,
      warrantyEnd,
      usefulLifeYears: life,
      salvageValue: salvage,
      depreciationMethod: cat.method,
      currentBookValue: bv,
      qrPayload: `${APP_URL}/a/${shortId}`,
      latitude: g.geo ? Number((apmc.lat + (rng() * 2 - 1) * 0.003).toFixed(7)) : null,
      longitude: g.geo ? Number((apmc.lng + (rng() * 2 - 1) * 0.003).toFixed(7)) : null,
      lastMovementAt,
      createdAt: purchaseDate,
    });

    const rec: AssetRec = {
      id, assetCode, name, orgId: apmc.id, orgCode: apmc.code, catCode: g.cat, root: cat.root,
      locationId: loc?.id ?? null, departmentId: ctx.departments.get(g.dept) ?? null,
      status, condition, criticality: g.crit,
      purchaseDate, purchaseYear: year, purchaseCost: cost, capitalisedValue: cap, currentBookValue: bv,
    };
    ctx.assets.push(rec);
    return rec;
  }

  for (const apmc of ctx.apmcs) {
    const template = buildTemplate(rng, apmc.code, APMC_TARGETS[apmc.code]);
    let idlePlanted = false;
    for (const specCode of template) {
      const plantIdle = specCode === "DGS125" && IDLE_DG_APMCS.includes(apmc.code) && !idlePlanted;
      const rec = makeAsset(specCode, apmc, plantIdle ? "idleDg" : undefined);
      if (plantIdle) {
        idlePlanted = true;
        ctx.plants.idleDgIds.push(rec.id);
      }
    }
  }

  // planted: calibration-overdue weighbridges (Pune + Kolhapur, first WBR100)
  const puneWb = ctx.assets.find((a) => a.orgCode === "PUN-GLT" && a.catCode === "WBR100")!;
  const kopWb = ctx.assets.find((a) => a.orgCode === "KOP-APM" && a.catCode === "WBR100")!;
  ctx.plants.calibOverdueWbIds = [puneWb.id, kopWb.id];

  // planted: exactly 15 warranties expiring in 5–45 days
  const warrantyPicks = shuffle(rng, ctx.assets.filter(
    (a) => a.purchaseYear >= 2023 && a.purchaseYear <= 2025 && ["ITE", "SEC", "PWR", "WGM"].includes(a.root),
  )).slice(0, 15);
  ctx.plants.warrantyWindowIds = warrantyPicks.map((a) => a.id);
  const plantedWarrantyEnd = new Map(warrantyPicks.map((a) => [a.id, addDays(now, randInt(rng, 6, 44))]));
  for (const row of rows) {
    const w = plantedWarrantyEnd.get(row.id);
    if (w) row.warrantyEnd = w;
  }

  // small LOST sprinkle (small movable items sitting in store)
  const lostPicks = shuffle(rng, ctx.assets.filter((a) => a.root === "FUR" && a.status === "IN_STORE")).slice(0, 5);
  for (const l of lostPicks) {
    l.status = "LOST";
    const row = rows.find((r) => r.id === l.id)!;
    row.status = "LOST";
    row.lastMovementAt = addDays(now, -randInt(rng, 100, 400));
  }

  for (let i = 0; i < rows.length; i += 400) {
    await prisma.asset.createMany({ data: rows.slice(i, i + 400) });
  }
}
