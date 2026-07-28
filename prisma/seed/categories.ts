// Asset category tree per spec §10 — 9 roots with their leaf categories.
import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import type { Ctx } from "./index";

type Method = "SLM" | "WDV";

interface Leaf {
  code: string;
  name: string;
  nameMr: string;
  life: number;
  method: Method;
  calib?: boolean;
}

interface Root {
  code: string;
  name: string;
  nameMr: string;
  leaves: Leaf[];
}

const TREE: Root[] = [
  {
    code: "WGM", name: "Weighing & Measurement", nameMr: "वजन व मापन",
    leaves: [
      { code: "WBR60", name: "Electronic Weighbridge 60T", nameMr: "इलेक्ट्रॉनिक वजनकाटा ६० टन", life: 15, method: "WDV", calib: true },
      { code: "WBR100", name: "Electronic Weighbridge 100T", nameMr: "इलेक्ट्रॉनिक वजनकाटा १०० टन", life: 15, method: "WDV", calib: true },
      { code: "PWS", name: "Platform Weighing Scale", nameMr: "प्लॅटफॉर्म वजन काटा", life: 10, method: "WDV", calib: true },
      { code: "MMT", name: "Moisture Meter", nameMr: "आर्द्रता मापक", life: 8, method: "WDV", calib: true },
      { code: "GAN", name: "Grain Analyser", nameMr: "धान्य विश्लेषक", life: 8, method: "WDV", calib: true },
      { code: "GRD", name: "Produce Grading Machine", nameMr: "शेतमाल प्रतवारी यंत्र", life: 10, method: "WDV" },
    ],
  },
  {
    code: "CIV", name: "Civil Infrastructure", nameMr: "स्थापत्य पायाभूत सुविधा",
    leaves: [
      { code: "ASH", name: "Auction Shed", nameMr: "लिलाव शेड", life: 30, method: "SLM" },
      { code: "GDW", name: "Godown", nameMr: "गोदाम", life: 30, method: "SLM" },
      { code: "BWL", name: "Boundary Wall", nameMr: "सीमा भिंत", life: 30, method: "SLM" },
      { code: "IRD", name: "Internal Road", nameMr: "अंतर्गत रस्ता", life: 30, method: "SLM" },
      { code: "DRN", name: "Drainage Line", nameMr: "गटार वाहिनी", life: 30, method: "SLM" },
      { code: "FRH", name: "Farmer Rest House", nameMr: "शेतकरी निवास", life: 30, method: "SLM" },
      { code: "TLT", name: "Toilet Block", nameMr: "स्वच्छतागृह", life: 30, method: "SLM" },
    ],
  },
  {
    code: "CCH", name: "Cold Chain", nameMr: "शीत साखळी",
    leaves: [
      { code: "CSU", name: "Cold Storage Unit", nameMr: "शीतगृह", life: 15, method: "WDV" },
      { code: "RCH", name: "Ripening Chamber", nameMr: "पिकवण कक्ष", life: 15, method: "WDV" },
      { code: "RVN", name: "Reefer Van", nameMr: "शीत वाहन", life: 15, method: "WDV" },
      { code: "PCU", name: "Pre-cooling Unit", nameMr: "पूर्व-शीतन यंत्र", life: 15, method: "WDV" },
    ],
  },
  {
    code: "PWR", name: "Power & Utility", nameMr: "वीज व उपयोगिता",
    leaves: [
      { code: "DGS", name: "DG Set", nameMr: "डिझेल जनरेटर संच", life: 15, method: "WDV" },
      { code: "TRF", name: "Transformer", nameMr: "रोहित्र (ट्रान्सफॉर्मर)", life: 15, method: "WDV" },
      { code: "LTP", name: "LT Panel", nameMr: "एलटी पॅनेल", life: 15, method: "WDV" },
      { code: "SRP", name: "Solar Rooftop Plant", nameMr: "सौर ऊर्जा संयंत्र", life: 15, method: "WDV" },
      { code: "SLP", name: "Street Light Pole", nameMr: "पथदिवा खांब", life: 10, method: "WDV" },
      { code: "WPM", name: "Water Pump", nameMr: "पाण्याचा पंप", life: 10, method: "WDV" },
      { code: "OHT", name: "Overhead Tank", nameMr: "उंच पाण्याची टाकी", life: 30, method: "SLM" },
      { code: "BRW", name: "Borewell", nameMr: "कूपनलिका", life: 15, method: "WDV" },
    ],
  },
  {
    code: "ITE", name: "IT & Electronics", nameMr: "माहिती तंत्रज्ञान व इलेक्ट्रॉनिक्स",
    leaves: [
      { code: "DSK", name: "Desktop", nameMr: "डेस्कटॉप संगणक", life: 5, method: "WDV" },
      { code: "LAP", name: "Laptop", nameMr: "लॅपटॉप", life: 5, method: "WDV" },
      { code: "SRV", name: "Server", nameMr: "सर्व्हर", life: 5, method: "WDV" },
      { code: "NSW", name: "Network Switch", nameMr: "नेटवर्क स्विच", life: 5, method: "WDV" },
      { code: "UPS", name: "UPS", nameMr: "यूपीएस", life: 5, method: "WDV" },
      { code: "PRN", name: "Printer", nameMr: "प्रिंटर", life: 5, method: "WDV" },
      { code: "SCN", name: "Scanner", nameMr: "स्कॅनर", life: 5, method: "WDV" },
      { code: "ENK", name: "e-NAM Kiosk", nameMr: "ई-नाम किऑस्क", life: 5, method: "WDV" },
      { code: "LED", name: "Display Board (LED)", nameMr: "एलईडी फलक", life: 5, method: "WDV" },
      { code: "PAS", name: "Public Address System", nameMr: "ध्वनिक्षेपण यंत्रणा", life: 5, method: "WDV" },
    ],
  },
  {
    code: "SEC", name: "Security", nameMr: "सुरक्षा",
    leaves: [
      { code: "CCT", name: "CCTV Camera", nameMr: "सीसीटीव्ही कॅमेरा", life: 5, method: "WDV" },
      { code: "NVR", name: "NVR", nameMr: "एनव्हीआर", life: 5, method: "WDV" },
      { code: "BMB", name: "Boom Barrier", nameMr: "बूम बॅरियर", life: 10, method: "WDV" },
      { code: "FEX", name: "Fire Extinguisher", nameMr: "अग्निशामक यंत्र", life: 10, method: "WDV" },
      { code: "FHY", name: "Fire Hydrant", nameMr: "अग्निशमन नळ", life: 15, method: "WDV" },
      { code: "MDT", name: "Metal Detector", nameMr: "धातू शोधक", life: 8, method: "WDV" },
    ],
  },
  {
    code: "VEH", name: "Vehicles & Handling", nameMr: "वाहने व हाताळणी",
    leaves: [
      { code: "TRC", name: "Tractor", nameMr: "ट्रॅक्टर", life: 8, method: "WDV" },
      { code: "TRL", name: "Trolley", nameMr: "ट्रॉली", life: 8, method: "WDV" },
      { code: "FRK", name: "Forklift", nameMr: "फोर्कलिफ्ट", life: 8, method: "WDV" },
      { code: "HPT", name: "Hand Pallet Truck", nameMr: "हॅन्ड पॅलेट ट्रक", life: 8, method: "WDV" },
      { code: "LDR", name: "Loader", nameMr: "लोडर", life: 8, method: "WDV" },
      { code: "WTK", name: "Water Tanker", nameMr: "पाण्याचा टँकर", life: 8, method: "WDV" },
      { code: "GBV", name: "Garbage Vehicle", nameMr: "कचरा वाहन", life: 8, method: "WDV" },
      { code: "BSM", name: "Bag Stitching Machine", nameMr: "पोती शिलाई यंत्र", life: 8, method: "WDV" },
      { code: "CRT", name: "Plastic Crates Set", nameMr: "प्लास्टिक क्रेट संच", life: 5, method: "WDV" },
      { code: "TRP", name: "Tarpaulin Set", nameMr: "ताडपत्री संच", life: 3, method: "WDV" },
    ],
  },
  {
    code: "FUR", name: "Furniture & Fixtures", nameMr: "फर्निचर व साहित्य",
    leaves: [
      { code: "OTB", name: "Office Table", nameMr: "कार्यालयीन टेबल", life: 10, method: "WDV" },
      { code: "CHR", name: "Chair", nameMr: "खुर्ची", life: 10, method: "WDV" },
      { code: "ALM", name: "Almirah", nameMr: "कपाट (अलमारी)", life: 10, method: "WDV" },
      { code: "FCB", name: "Filing Cabinet", nameMr: "फाइल कॅबिनेट", life: 10, method: "WDV" },
      { code: "CNF", name: "Conference Table", nameMr: "परिषद टेबल", life: 10, method: "WDV" },
      { code: "APB", name: "Auction Platform Bench", nameMr: "लिलाव ओटा बाक", life: 10, method: "WDV" },
    ],
  },
  {
    code: "SAN", name: "Sanitation", nameMr: "स्वच्छता",
    leaves: [
      { code: "SWM", name: "Sweeping Machine", nameMr: "झाडू यंत्र (स्वीपिंग मशीन)", life: 8, method: "WDV" },
      { code: "WCM", name: "Waste Compactor", nameMr: "कचरा दाबयंत्र", life: 8, method: "WDV" },
      { code: "BCM", name: "Bio-composter", nameMr: "जैविक खत यंत्र", life: 8, method: "WDV" },
      { code: "SPR", name: "Sprayer", nameMr: "फवारणी यंत्र", life: 8, method: "WDV" },
    ],
  },
];

export async function seedCategories(prisma: PrismaClient, ctx: Ctx) {
  const rootRows = TREE.map((r) => ({
    id: randomUUID(),
    code: r.code,
    name: r.name,
    nameMr: r.nameMr,
    parentId: null as string | null,
  }));
  await prisma.assetCategory.createMany({ data: rootRows });

  const leafRows: any[] = [];
  for (const root of TREE) {
    const rootRow = rootRows.find((r) => r.code === root.code)!;
    ctx.categories.set(root.code, {
      id: rootRow.id, code: root.code, name: root.name, nameMr: root.nameMr,
      root: root.code, life: null, method: "WDV", requiresCalibration: false,
    });
    for (const leaf of root.leaves) {
      const id = randomUUID();
      leafRows.push({
        id,
        code: leaf.code,
        name: leaf.name,
        nameMr: leaf.nameMr,
        parentId: rootRow.id,
        defaultUsefulLifeYears: leaf.life,
        defaultDepreciationMethod: leaf.method,
        requiresCalibration: !!leaf.calib,
      });
      ctx.categories.set(leaf.code, {
        id, code: leaf.code, name: leaf.name, nameMr: leaf.nameMr,
        root: root.code, life: leaf.life, method: leaf.method, requiresCalibration: !!leaf.calib,
      });
    }
  }
  await prisma.assetCategory.createMany({ data: leafRows });
}
