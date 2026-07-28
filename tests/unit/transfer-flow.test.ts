import { describe, expect, it } from "vitest";
import {
  availableActions,
  canTransition,
  needsDiscrepancyNote,
} from "../../src/lib/transfer-flow";

describe("canTransition", () => {
  it("follows REQUESTED → APPROVED → IN_TRANSIT → RECEIVED", () => {
    expect(canTransition("REQUESTED", "approve")).toBe(true);
    expect(canTransition("REQUESTED", "reject")).toBe(true);
    expect(canTransition("APPROVED", "dispatch")).toBe(true);
    expect(canTransition("IN_TRANSIT", "receive")).toBe(true);
  });
  it("blocks skips and repeats", () => {
    expect(canTransition("REQUESTED", "dispatch")).toBe(false);
    expect(canTransition("REQUESTED", "receive")).toBe(false);
    expect(canTransition("APPROVED", "approve")).toBe(false);
    expect(canTransition("RECEIVED", "receive")).toBe(false);
    expect(canTransition("REJECTED", "dispatch")).toBe(false);
  });
});

describe("availableActions", () => {
  const approver = ["transfer.view", "transfer.approve"];
  const manager = ["transfer.view", "transfer.create", "transfer.receive"];

  it("offers approve/reject only to approvers scoped to the sending org", () => {
    expect(
      availableActions({ status: "REQUESTED", permissions: approver, scopesFromOrg: true, scopesToOrg: false })
    ).toEqual(["approve", "reject"]);
    expect(
      availableActions({ status: "REQUESTED", permissions: approver, scopesFromOrg: false, scopesToOrg: true })
    ).toEqual([]);
    expect(
      availableActions({ status: "REQUESTED", permissions: manager, scopesFromOrg: true, scopesToOrg: true })
    ).toEqual([]);
  });

  it("offers dispatch to the sending side and receive to the receiving side", () => {
    expect(
      availableActions({ status: "APPROVED", permissions: manager, scopesFromOrg: true, scopesToOrg: false })
    ).toEqual(["dispatch"]);
    expect(
      availableActions({ status: "IN_TRANSIT", permissions: manager, scopesFromOrg: false, scopesToOrg: true })
    ).toEqual(["receive"]);
    expect(
      availableActions({ status: "IN_TRANSIT", permissions: manager, scopesFromOrg: true, scopesToOrg: false })
    ).toEqual([]);
  });

  it("state-wide scope covers both sides", () => {
    expect(
      availableActions({ status: "IN_TRANSIT", permissions: manager, scopesFromOrg: true, scopesToOrg: true })
    ).toEqual(["receive"]);
  });
});

describe("needsDiscrepancyNote", () => {
  it("requires a note only when condition changed in transit", () => {
    expect(needsDiscrepancyNote("GOOD", "GOOD")).toBe(false);
    expect(needsDiscrepancyNote("GOOD", "POOR")).toBe(true);
    expect(needsDiscrepancyNote(null, "POOR")).toBe(false);
    expect(needsDiscrepancyNote(undefined, "GOOD")).toBe(false);
  });
});
