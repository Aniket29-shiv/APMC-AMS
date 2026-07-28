import { z } from "zod";

// Shared between the create/edit form and the API route (§3).
export const assetInputSchema = z.object({
  name: z.string().min(2).max(200),
  nameMr: z.string().min(1).max(200),
  categoryId: z.string().uuid(),
  organisationId: z.string().uuid(),
  locationId: z.string().uuid().nullish(),
  departmentId: z.string().uuid().nullish(),
  status: z
    .enum(["IN_STORE", "ASSIGNED", "IN_USE", "UNDER_MAINTENANCE", "IDLE"])
    .default("IN_STORE"),
  condition: z.enum(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"]).default("GOOD"),
  criticality: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  serialNo: z.string().max(100).nullish(),
  model: z.string().max(120).nullish(),
  manufacturer: z.string().max(120).nullish(),
  purchaseDate: z.coerce.date().nullish(),
  purchaseOrderNo: z.string().max(60).nullish(),
  invoiceNo: z.string().max(60).nullish(),
  purchaseCost: z.coerce.number().min(0).max(9_99_99_99_999).nullish(),
  gstAmount: z.coerce.number().min(0).nullish(),
  capitalisedValue: z.coerce.number().min(0).nullish(),
  vendorId: z.string().uuid().nullish(),
  fundingSource: z
    .enum(["STATE_PLAN", "CENTRAL_SCHEME", "APMC_OWN_FUND", "RKVY", "AMRUT", "CSR", "OTHER"])
    .default("APMC_OWN_FUND"),
  warrantyStart: z.coerce.date().nullish(),
  warrantyEnd: z.coerce.date().nullish(),
  amcStart: z.coerce.date().nullish(),
  amcEnd: z.coerce.date().nullish(),
  usefulLifeYears: z.coerce.number().int().min(1).max(60).nullish(),
  salvageValue: z.coerce.number().min(0).nullish(),
  depreciationMethod: z.enum(["SLM", "WDV"]).default("SLM"),
  insurancePolicyNo: z.string().max(60).nullish(),
  insuranceExpiry: z.coerce.date().nullish(),
});

export type AssetInput = z.infer<typeof assetInputSchema>;

export const assetListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
  q: z.string().max(200).optional(),
  status: z.string().optional(),
  categoryId: z.string().optional(),
  orgId: z.string().optional(),
  condition: z.string().optional(),
  sort: z.string().default("createdAt:desc"),
});

export type AssetListQuery = z.infer<typeof assetListQuerySchema>;

const SORTABLE: Record<string, string> = {
  assetCode: "assetCode",
  name: "name",
  purchaseDate: "purchaseDate",
  purchaseCost: "purchaseCost",
  currentBookValue: "currentBookValue",
  status: "status",
  createdAt: "createdAt",
  lastMovementAt: "lastMovementAt",
};

export function parseSort(sort: string): { [k: string]: "asc" | "desc" } {
  const [field, dir] = sort.split(":");
  const col = SORTABLE[field] ?? "createdAt";
  return { [col]: dir === "asc" ? "asc" : "desc" };
}
