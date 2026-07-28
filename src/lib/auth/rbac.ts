// Role and permission source of truth (§7). Seeded into DB and used for runtime checks.

export const PERMISSIONS = [
  "dashboard.view",
  "menu.view",
  "asset.view",
  "asset.create",
  "asset.update",
  "asset.delete",
  "asset.import",
  "asset.export",
  "assignment.view",
  "assignment.create",
  "assignment.return",
  "transfer.view",
  "transfer.create",
  "transfer.approve",
  "transfer.receive",
  "maintenance.view",
  "wo.create",
  "wo.update",
  "wo.close",
  "schedule.manage",
  "audit.view",
  "audit.execute",
  "audit.close",
  "disposal.view",
  "disposal.create",
  "disposal.approve.l1", // Section Officer
  "disposal.approve.l2", // APMC Secretary
  "disposal.approve.l3", // Technical Committee
  "disposal.approve.l4", // Board
  "procurement.view",
  "procurement.create",
  "procurement.approve",
  "report.view",
  "report.export",
  "master.manage",
  "settings.manage",
  "fy.lock",
  "fy.unlock",
  "user.manage",
  "breakdown.report",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];

export const ROLES: Record<
  string,
  { name: string; nameMr: string; permissions: Permission[] }
> = {
  SUPER_ADMIN: {
    name: "Super Admin",
    nameMr: "सुपर प्रशासक",
    permissions: ALL,
  },
  STATE_OFFICER: {
    name: "State Officer (MSAMB)",
    nameMr: "राज्य अधिकारी (म.रा.कृ.प.मं.)",
    permissions: [
      "dashboard.view", "menu.view",
      "asset.view", "asset.export",
      "assignment.view", "transfer.view", "transfer.approve",
      "maintenance.view", "audit.view",
      "disposal.view", "disposal.approve.l4",
      "procurement.view", "procurement.approve",
      "report.view", "report.export",
    ],
  },
  DIVISION_OFFICER: {
    name: "Division Officer",
    nameMr: "विभागीय अधिकारी",
    permissions: [
      "dashboard.view", "menu.view",
      "asset.view", "asset.export",
      "assignment.view", "transfer.view", "transfer.approve",
      "maintenance.view", "audit.view",
      "disposal.view", "disposal.approve.l3",
      "procurement.view", "procurement.approve",
      "report.view", "report.export",
    ],
  },
  APMC_SECRETARY: {
    name: "APMC Secretary",
    nameMr: "बाजार समिती सचिव",
    permissions: [
      "dashboard.view", "menu.view",
      "asset.view", "asset.export",
      "assignment.view", "assignment.create", "assignment.return",
      "transfer.view", "transfer.create", "transfer.approve", "transfer.receive",
      "maintenance.view", "wo.create", "wo.update", "wo.close", "schedule.manage",
      "audit.view", "audit.execute", "audit.close",
      "disposal.view", "disposal.create", "disposal.approve.l2",
      "procurement.view", "procurement.create",
      "report.view", "report.export",
      "master.manage", "fy.lock", "breakdown.report",
    ],
  },
  ASSET_MANAGER: {
    name: "Asset Manager",
    nameMr: "मालमत्ता व्यवस्थापक",
    permissions: [
      "dashboard.view", "menu.view",
      "asset.view", "asset.create", "asset.update", "asset.import", "asset.export",
      "assignment.view", "assignment.create", "assignment.return",
      "transfer.view", "transfer.create", "transfer.receive",
      "maintenance.view", "wo.create", "wo.update", "schedule.manage",
      "audit.view", "audit.execute",
      "disposal.view", "disposal.create", "disposal.approve.l1",
      "procurement.view", "procurement.create",
      "report.view", "report.export", "breakdown.report",
    ],
  },
  DEPT_HEAD: {
    name: "Department Head",
    nameMr: "विभाग प्रमुख",
    permissions: [
      "dashboard.view", "menu.view",
      "asset.view", "asset.export",
      "assignment.view", "assignment.create",
      "transfer.view", "transfer.create",
      "maintenance.view", "report.view", "breakdown.report",
    ],
  },
  TECHNICIAN: {
    name: "Maintenance Technician",
    nameMr: "देखभाल तंत्रज्ञ",
    permissions: [
      "menu.view",
      "asset.view", "maintenance.view", "wo.update", "wo.close", "breakdown.report",
    ],
  },
  AUDITOR: {
    name: "Auditor",
    nameMr: "लेखापरीक्षक",
    permissions: [
      "dashboard.view", "menu.view",
      "asset.view", "asset.export",
      "assignment.view", "transfer.view", "maintenance.view",
      "audit.view", "audit.execute", "audit.close",
      "disposal.view", "report.view", "report.export",
    ],
  },
  EMPLOYEE: {
    name: "Employee (Custodian)",
    nameMr: "कर्मचारी (ताबेदार)",
    permissions: ["menu.view", "asset.view", "assignment.view", "breakdown.report"],
  },
  VENDOR: {
    name: "Vendor",
    nameMr: "पुरवठादार",
    permissions: ["maintenance.view", "wo.update"],
  },
};

export function roleHasPermission(roleCode: string, permission: Permission): boolean {
  const role = ROLES[roleCode];
  if (!role) return false;
  return role.permissions.includes(permission);
}

// Roles whose default landing page is the module launcher (§5.11)
export const MENU_FIRST_ROLES = ["APMC_SECRETARY", "ASSET_MANAGER", "TECHNICIAN", "EMPLOYEE"];
