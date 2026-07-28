// Central registry of modules/tiles. Drives the sidebar, the /menu launcher grid,
// and Ctrl+K search. Tiles are filtered by the user's permissions (§5.11).
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, LayoutGrid, Boxes, UserCheck, ArrowLeftRight, Wrench,
  ClipboardCheck, Trash2, ShieldCheck, Inbox, Database, BarChart3, Settings,
  ClipboardList, PackagePlus, FileSpreadsheet, QrCode, Undo2, Ticket,
  AlertTriangle, CalendarClock, BookOpen, Landmark, Clock, TrendingUp,
  CheckCircle2, CalendarX, FileSearch, Banknote, PiggyBank, Star, Target,
  ScanLine, FolderTree, MapPin, Building2, Users, Store, UserCog, Hash,
  CalendarDays, Lock, LockKeyhole, ArrowRightCircle, ShieldAlert, ScrollText,
  Bell, FileX, Package,
} from "lucide-react";

export type MenuTab =
  | "transactions"
  | "reports"
  | "verification"
  | "masters"
  | "utilities"
  | "settings";

export type Tile = {
  id: string; // i18n key under menu.tiles
  href: string;
  icon: LucideIcon;
  tab: MenuTab;
  permission?: string;
};

export const TILES: Tile[] = [
  // Transactions
  { id: "assetLedger", href: "/assets", icon: ClipboardList, tab: "transactions", permission: "asset.view" },
  { id: "newAsset", href: "/assets/new", icon: PackagePlus, tab: "transactions", permission: "asset.create" },
  { id: "assetImport", href: "/assets/import", icon: FileSpreadsheet, tab: "transactions", permission: "asset.import" },
  { id: "qrLabels", href: "/assets/labels", icon: QrCode, tab: "transactions", permission: "asset.view" },
  { id: "issueAsset", href: "/assignments/new", icon: UserCheck, tab: "transactions", permission: "assignment.create" },
  { id: "returnAsset", href: "/assignments?active=1", icon: Undo2, tab: "transactions", permission: "assignment.return" },
  { id: "myAssets", href: "/my-assets", icon: Package, tab: "transactions" },
  { id: "handover", href: "/assignments/handover", icon: UserCog, tab: "transactions", permission: "assignment.return" },
  { id: "transferRequest", href: "/transfers/new", icon: ArrowLeftRight, tab: "transactions", permission: "transfer.create" },
  { id: "gatePass", href: "/transfers?tab=gatepass", icon: Ticket, tab: "transactions", permission: "transfer.view" },
  { id: "workOrders", href: "/maintenance", icon: Wrench, tab: "transactions", permission: "maintenance.view" },
  { id: "breakdown", href: "/maintenance/breakdown", icon: AlertTriangle, tab: "transactions", permission: "breakdown.report" },
  { id: "pmSchedules", href: "/maintenance/schedules", icon: CalendarClock, tab: "transactions", permission: "schedule.manage" },
  { id: "approvals", href: "/approvals", icon: Inbox, tab: "transactions" },
  { id: "procurementCheck", href: "/procurement", icon: ShieldCheck, tab: "transactions", permission: "procurement.view" },
  { id: "disposalEntry", href: "/disposals/new", icon: Trash2, tab: "transactions", permission: "disposal.create" },
  { id: "disposalRegister", href: "/disposals", icon: FileX, tab: "transactions", permission: "disposal.view" },
  // Reports
  { id: "assetRegisterReport", href: "/assets", icon: BookOpen, tab: "reports", permission: "report.view" },
  { id: "breakdownMtbf", href: "/reports/breakdown-mtbf", icon: AlertTriangle, tab: "reports", permission: "report.view" },
  { id: "far", href: "/reports/far", icon: Landmark, tab: "reports", permission: "report.view" },
  { id: "idleAssets", href: "/reports/idle-assets", icon: Clock, tab: "reports", permission: "report.view" },
  { id: "maintenanceCost", href: "/reports/maintenance-cost", icon: TrendingUp, tab: "reports", permission: "report.view" },
  { id: "pmCompliance", href: "/reports/pm-compliance", icon: CheckCircle2, tab: "reports", permission: "report.view" },
  { id: "warrantyExpiry", href: "/reports/warranty-expiry", icon: CalendarX, tab: "reports", permission: "report.view" },
  { id: "auditRecon", href: "/reports/audit-reconciliation", icon: FileSearch, tab: "reports", permission: "report.view" },
  { id: "scrapRevenue", href: "/reports/scrap-revenue", icon: Banknote, tab: "reports", permission: "report.view" },
  { id: "procurementAvoidance", href: "/reports/procurement-avoidance", icon: PiggyBank, tab: "reports", permission: "report.view" },
  { id: "vendorScorecard", href: "/reports/vendor-scorecard", icon: Star, tab: "reports", permission: "report.view" },
  { id: "benefitRealisation", href: "/reports/benefits", icon: Target, tab: "reports", permission: "report.view" },
  // Verification
  { id: "auditCycles", href: "/audits", icon: ClipboardCheck, tab: "verification", permission: "audit.view" },
  { id: "auditScan", href: "/audits/scan", icon: ScanLine, tab: "verification", permission: "audit.execute" },
  // Masters
  { id: "categories", href: "/masters/categories", icon: FolderTree, tab: "masters", permission: "master.manage" },
  { id: "locations", href: "/masters/locations", icon: MapPin, tab: "masters", permission: "master.manage" },
  { id: "departments", href: "/masters/departments", icon: Building2, tab: "masters", permission: "master.manage" },
  { id: "employees", href: "/masters/employees", icon: Users, tab: "masters", permission: "master.manage" },
  { id: "vendors", href: "/masters/vendors", icon: Store, tab: "masters", permission: "master.manage" },
  { id: "users", href: "/masters/users", icon: UserCog, tab: "masters", permission: "user.manage" },
  { id: "numberSeries", href: "/masters/number-series", icon: Hash, tab: "masters", permission: "settings.manage" },
  // Utilities
  { id: "workDate", href: "/utilities/work-date", icon: CalendarDays, tab: "utilities" },
  { id: "dateLock", href: "/utilities/date-lock", icon: Lock, tab: "utilities", permission: "fy.lock" },
  { id: "yearLock", href: "/utilities/year-lock", icon: LockKeyhole, tab: "utilities", permission: "fy.lock" },
  { id: "carryForward", href: "/utilities/carry-forward", icon: ArrowRightCircle, tab: "utilities", permission: "fy.lock" },
  { id: "integrityCheck", href: "/utilities/integrity", icon: ShieldAlert, tab: "utilities", permission: "settings.manage" },
  { id: "auditLog", href: "/utilities/audit-log", icon: ScrollText, tab: "utilities", permission: "settings.manage" },
  // Settings
  { id: "generalSettings", href: "/settings", icon: Settings, tab: "settings", permission: "settings.manage" },
  { id: "notifications", href: "/settings/notifications", icon: Bell, tab: "settings", permission: "settings.manage" },
];

export type NavItem = {
  id: string; // i18n key under nav
  href: string;
  icon: LucideIcon;
  permission?: string;
};

export const SIDEBAR_NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "operations",
    items: [
      { id: "menu", href: "/menu", icon: LayoutGrid, permission: "menu.view" },
      { id: "dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
      { id: "approvals", href: "/approvals", icon: Inbox },
      { id: "myAssets", href: "/my-assets", icon: Package },
    ],
  },
  {
    group: "registers",
    items: [
      { id: "assets", href: "/assets", icon: Boxes, permission: "asset.view" },
      { id: "assignments", href: "/assignments", icon: UserCheck, permission: "assignment.view" },
      { id: "transfers", href: "/transfers", icon: ArrowLeftRight, permission: "transfer.view" },
      { id: "maintenance", href: "/maintenance", icon: Wrench, permission: "maintenance.view" },
      { id: "audits", href: "/audits", icon: ClipboardCheck, permission: "audit.view" },
      { id: "disposals", href: "/disposals", icon: Trash2, permission: "disposal.view" },
      { id: "procurement", href: "/procurement", icon: ShieldCheck, permission: "procurement.view" },
    ],
  },
  {
    group: "administration",
    items: [
      { id: "reports", href: "/reports", icon: BarChart3, permission: "report.view" },
      { id: "masters", href: "/masters/categories", icon: Database, permission: "master.manage" },
      { id: "settings", href: "/settings", icon: Settings, permission: "settings.manage" },
    ],
  },
];

export function visibleTiles(permissions: string[]): Tile[] {
  return TILES.filter((t) => !t.permission || permissions.includes(t.permission));
}
