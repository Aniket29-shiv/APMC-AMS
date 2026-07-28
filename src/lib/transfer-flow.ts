// Transfer lifecycle (§5.3): REQUESTED → APPROVED → IN_TRANSIT → RECEIVED, with
// REJECTED as a terminal branch from REQUESTED. Pure logic — unit tested.

export type TransferAction = "approve" | "reject" | "dispatch" | "receive";

export const TRANSFER_ACTIONS: Record<
  TransferAction,
  { from: string; to: string; permission: string; side: "from" | "to" }
> = {
  approve: { from: "REQUESTED", to: "APPROVED", permission: "transfer.approve", side: "from" },
  reject: { from: "REQUESTED", to: "REJECTED", permission: "transfer.approve", side: "from" },
  dispatch: { from: "APPROVED", to: "IN_TRANSIT", permission: "transfer.create", side: "from" },
  receive: { from: "IN_TRANSIT", to: "RECEIVED", permission: "transfer.receive", side: "to" },
};

export function canTransition(status: string, action: TransferAction): boolean {
  return TRANSFER_ACTIONS[action]?.from === status;
}

/** Actions currently available to a user on a transfer, given permissions and
 *  which side(s) of the transfer their org scope covers. */
export function availableActions(params: {
  status: string;
  permissions: string[];
  scopesFromOrg: boolean;
  scopesToOrg: boolean;
}): TransferAction[] {
  const { status, permissions, scopesFromOrg, scopesToOrg } = params;
  return (Object.keys(TRANSFER_ACTIONS) as TransferAction[]).filter((action) => {
    const meta = TRANSFER_ACTIONS[action];
    if (meta.from !== status) return false;
    if (!permissions.includes(meta.permission)) return false;
    return meta.side === "from" ? scopesFromOrg : scopesToOrg;
  });
}

/** A discrepancy note is mandatory when goods arrive in a different condition
 *  than they left in (§5.3). */
export function needsDiscrepancyNote(
  dispatchCondition: string | null | undefined,
  receivedCondition: string
): boolean {
  return !!dispatchCondition && dispatchCondition !== receivedCondition;
}
