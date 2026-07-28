"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  enqueueScan, listScans, removeScan, queueCount, type QueuedScan,
} from "@/lib/offline-queue";
import { Wifi, WifiOff, Camera, CameraOff, CheckCircle2, RefreshCw } from "lucide-react";

type Cycle = { id: string; name: string; orgId: string; orgName: string; orgNameMr: string };
type Option = { id: string; label: string; labelMr: string };
type Progress = { total: number; scanned: number; results: Record<string, number> };

export function ScanClient({ cycles }: { cycles: Cycle[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const [cycleId, setCycleId] = useState(cycles[0]?.id ?? "");
  const [locations, setLocations] = useState<Option[]>([]);
  const [locationId, setLocationId] = useState("");
  const [code, setCode] = useState("");
  const [conditionChanged, setConditionChanged] = useState(false);
  const [remark, setRemark] = useState("");
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastDecodeRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const inputRef = useRef<HTMLInputElement>(null);

  const cycle = cycles.find((c) => c.id === cycleId);

  const refreshProgress = useCallback(async () => {
    if (!cycleId || !navigator.onLine) return;
    try {
      const res = await fetch(`/api/v1/audits/${cycleId}/scan`);
      if (res.ok) setProgress(await res.json());
    } catch {
      /* offline */
    }
  }, [cycleId]);

  // Online/offline tracking + initial queue state
  useEffect(() => {
    setOnline(navigator.onLine);
    queueCount().then(setQueued);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    refreshProgress();
  }, [refreshProgress]);

  useEffect(() => {
    if (!cycle) return;
    fetch(`/api/v1/masters/options?type=locations&orgId=${cycle.orgId}`)
      .then((r) => r.json())
      .then((d) => setLocations(Array.isArray(d) ? d : []))
      .catch(() => setLocations([]));
  }, [cycle]);

  const showResult = useCallback(
    (body: { status: string; assetCode?: string; code?: string }) => {
      switch (body.status) {
        case "found":
          toast.success(t("verification.scanOk", { code: body.assetCode }));
          break;
        case "misplaced":
          toast.warning(t("verification.scanMisplaced", { code: body.assetCode }));
          break;
        case "extra":
          toast.warning(t("verification.scanExtra"));
          break;
        case "duplicate":
          toast.info(t("verification.scanDuplicate", { code: body.assetCode }));
          break;
        default:
          toast.error(t("verification.scanUnknown", { code: body.code ?? "?" }));
      }
    },
    [t]
  );

  const postScan = useCallback(
    async (scan: QueuedScan): Promise<boolean> => {
      const res = await fetch(`/api/v1/audits/${scan.cycleId}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: scan.code,
          locationId: scan.locationId,
          conditionChanged: scan.conditionChanged,
          remark: scan.remark,
          scannedAt: scan.scannedAt,
        }),
      });
      if (res.status === 404) {
        const body = await res.json();
        showResult(body);
        return true; // drop unknown codes from the queue
      }
      if (!res.ok) return false;
      showResult(await res.json());
      return true;
    },
    [showResult]
  );

  // Sync the offline queue whenever we come back online
  const syncQueue = useCallback(async () => {
    if (!navigator.onLine || syncing) return;
    const scans = await listScans();
    if (!scans.length) return;
    setSyncing(true);
    try {
      for (const scan of scans) {
        const ok = await postScan(scan);
        if (!ok) break;
        await removeScan(scan.id!);
      }
    } finally {
      setQueued(await queueCount());
      setSyncing(false);
      refreshProgress();
    }
  }, [postScan, refreshProgress, syncing]);

  useEffect(() => {
    if (online) syncQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  const handleCode = useCallback(
    async (rawCode: string) => {
      const trimmed = rawCode.trim();
      if (!trimmed || !cycleId) return;
      const scan: QueuedScan = {
        cycleId,
        code: trimmed,
        locationId: locationId || null,
        conditionChanged,
        remark: remark || null,
        scannedAt: new Date().toISOString(),
      };
      setCode("");
      setConditionChanged(false);
      setRemark("");
      if (navigator.onLine) {
        try {
          const ok = await postScan(scan);
          if (!ok) throw new Error("post failed");
          refreshProgress();
          return;
        } catch {
          /* fall through to queue */
        }
      }
      await enqueueScan(scan);
      setQueued(await queueCount());
      toast.info(t("verification.queuedCount", { count: (await queueCount()) }));
    },
    [cycleId, locationId, conditionChanged, remark, postScan, refreshProgress, t]
  );

  async function toggleCamera() {
    if (cameraOn) {
      try {
        await scannerRef.current?.stop();
        scannerRef.current?.clear();
      } catch {
        /* already stopped */
      }
      scannerRef.current = null;
      setCameraOn(false);
      return;
    }
    const { Html5Qrcode } = await import("html5-qrcode");
    const scanner = new Html5Qrcode("qr-reader");
    scannerRef.current = scanner as any;
    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 8, qrbox: { width: 220, height: 220 } },
        (text) => {
          const now = Date.now();
          if (lastDecodeRef.current.text === text && now - lastDecodeRef.current.at < 4000) return;
          lastDecodeRef.current = { text, at: now };
          handleCode(text);
        },
        () => undefined
      );
      setCameraOn(true);
    } catch {
      toast.error(t("common.error"));
      scannerRef.current = null;
    }
  }

  useEffect(() =>

    () => {
      scannerRef.current?.stop().catch(() => undefined);
    },
  []);

  if (!cycles.length) {
    return (
      <p className="rounded-md border bg-card p-8 text-center text-sm text-muted-foreground">
        {t("verification.noCycles")}
      </p>
    );
  }

  const FIELD =
    "h-10 w-full rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const pct = progress ? Math.round((progress.scanned / Math.max(1, progress.total)) * 100) : 0;

  return (
    <div className="mx-auto max-w-md space-y-3">
      {/* Connectivity + queue banner */}
      <div
        className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${
          online ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-amber-300 bg-amber-50 text-amber-900"
        }`}
      >
        {online ? <Wifi className="h-4 w-4" aria-hidden /> : <WifiOff className="h-4 w-4" aria-hidden />}
        <span className="flex-1">{online ? t("verification.online") : t("verification.offline")}</span>
        {queued > 0 && (
          <span className="flex items-center gap-1 font-medium">
            {syncing && <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {t("verification.queuedCount", { count: queued })}
          </span>
        )}
      </div>

      <div>
        <label className="mb-0.5 block text-xs font-medium text-muted-foreground" htmlFor="sc-cycle">
          {t("verification.selectCycle")}
        </label>
        <select id="sc-cycle" className={FIELD} value={cycleId} onChange={(e) => setCycleId(e.target.value)}>
          {cycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {locale === "mr" ? c.orgNameMr : c.orgName}
            </option>
          ))}
        </select>
      </div>

      {/* Progress */}
      {progress && (
        <div className="rounded-md border bg-card p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="font-medium">{t("verification.progress")}</span>
            <span className="tabular-nums">
              {progress.scanned}/{progress.total} · {pct}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1.5 flex gap-3 text-[11px] text-muted-foreground">
            <span>✓ {progress.results.FOUND ?? 0}</span>
            <span className="text-warning">⇄ {progress.results.MISPLACED ?? 0}</span>
            <span className="text-destructive">✗ {progress.results.NOT_FOUND ?? 0}</span>
          </div>
        </div>
      )}

      {/* Camera */}
      <div>
        <div id="qr-reader" className={cameraOn ? "overflow-hidden rounded-md border" : "hidden"} />
        <Button variant="outline" className="mt-2 w-full" onClick={toggleCamera}>
          {cameraOn ? <CameraOff className="mr-1.5 h-4 w-4" /> : <Camera className="mr-1.5 h-4 w-4" />}
          {cameraOn ? t("verification.cameraStop") : t("verification.cameraStart")}
        </Button>
      </div>

      {/* Manual entry */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleCode(code);
          inputRef.current?.focus();
        }}
        className="space-y-2 rounded-md border bg-card p-3"
      >
        <label className="block text-xs font-medium text-muted-foreground" htmlFor="sc-code">
          {t("verification.scanPrompt")}
        </label>
        <input
          id="sc-code"
          ref={inputRef}
          className={FIELD}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={t("verification.manualCode")}
          autoComplete="off"
          autoFocus
        />
        <select
          className={FIELD}
          value={locationId}
          onChange={(e) => setLocationId(e.target.value)}
          aria-label={t("verification.currentLocation")}
        >
          <option value="">{t("verification.currentLocation")}…</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{locale === "mr" ? l.labelMr : l.label}</option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <input
            id="sc-cc"
            type="checkbox"
            checked={conditionChanged}
            onChange={(e) => setConditionChanged(e.target.checked)}
            className="h-4 w-4"
          />
          <label htmlFor="sc-cc" className="text-sm">{t("verification.conditionChanged")}</label>
        </div>
        {conditionChanged && (
          <input
            className={FIELD}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder={t("verification.remark")}
          />
        )}
        <Button type="submit" className="h-11 w-full bg-accent text-base hover:bg-accent/90" disabled={!code.trim()}>
          <CheckCircle2 className="mr-1.5 h-5 w-5" />
          {t("verification.record")}
        </Button>
      </form>
    </div>
  );
}
