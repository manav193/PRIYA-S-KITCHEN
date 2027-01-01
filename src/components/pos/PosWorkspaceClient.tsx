"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChefHat,
  Clock,
  Plus,
  Printer,
  ReceiptText,
  ShoppingBag,
  Users,
} from "lucide-react";
import { TABLE_ZONES, type Order, type TableZone } from "@/types/database";
import { useAdmin } from "@/context/AdminContext";
import {
  formatElapsedDuration,
  formatISTReceiptDateTime,
} from "@/lib/posMath";
import { cn, formatINR } from "@/lib/format";
import ManageTablesModal from "@/components/pos/ManageTablesModal";
import ShiftTableModal from "@/components/pos/ShiftTableModal";
import PosOrderTerminal from "@/components/pos/PosOrderTerminal";
import KotSlipModal, { type KotSlipData } from "@/components/pos/KotSlipModal";
import ThermalBillModal from "@/components/pos/ThermalBillModal";

type PosScreenMode =
  | { view: "floor" }
  | { view: "settled_bills" }
  | { view: "table_terminal"; tableId: string }
  | { view: "takeaway_terminal"; orderId: string | null };

export default function PosWorkspaceClient() {
  const {
    settings,
    tables,
    orders,
    isBusy,
    shiftPosTable,
    settlePosOrder,
  } = useAdmin();

  const [screen, setScreen] = useState<PosScreenMode>({ view: "floor" });
  const [zoneFilter, setZoneFilter] = useState<"All" | TableZone>("All");
  const [manageTablesOpen, setManageTablesOpen] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);

  // Active print modals
  const [kotSlip, setKotSlip] = useState<KotSlipData | null>(null);
  const [billModalOrderId, setBillModalOrderId] = useState<string | null>(null);

  // Live 15s clock tick for elapsed table duration
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  /* ------------------------------------------------------------------ */
  /* Derived Floor & Ledger Metrics                                     */
  /* ------------------------------------------------------------------ */
  const ordersById = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of orders) map.set(o.id, o);
    return map;
  }, [orders]);

  const tablesById = useMemo(() => {
    const map = new Map(tables.map((t) => [t.id, t]));
    return map;
  }, [tables]);

  const availableTables = useMemo(
    () => tables.filter((t) => t.status === "available"),
    [tables],
  );
  const occupiedCount = tables.filter((t) => t.status === "occupied").length;
  const billedCount = tables.filter((t) => t.status === "billed").length;

  const settledPosBills = useMemo(
    () =>
      orders.filter(
        (o) =>
          (o.order_type === "dine_in" || o.order_type === "takeaway") &&
          o.order_status === "completed" &&
          o.payment_status === "paid",
      ),
    [orders],
  );

  const settledRevenue = useMemo(
    () => settledPosBills.reduce((sum, o) => sum + o.grand_total, 0),
    [settledPosBills],
  );

  const visibleTables = useMemo(
    () =>
      zoneFilter === "All" ? tables : tables.filter((t) => t.zone === zoneFilter),
    [tables, zoneFilter],
  );

  // Resolve active table & order when inside terminal
  const activeTable =
    screen.view === "table_terminal"
      ? tablesById.get(screen.tableId) ?? null
      : null;

  const activeTerminalOrder = useMemo(() => {
    if (screen.view === "table_terminal" && activeTable?.current_order_id) {
      return ordersById.get(activeTable.current_order_id) ?? null;
    }
    if (screen.view === "takeaway_terminal" && screen.orderId) {
      return ordersById.get(screen.orderId) ?? null;
    }
    return null;
  }, [screen, activeTable, ordersById]);

  const billModalOrder = billModalOrderId ? ordersById.get(billModalOrderId) ?? null : null;
  const billModalTableName = useMemo(() => {
    if (!billModalOrder) return "Table";
    if (billModalOrder.order_type === "takeaway") return "Walk-in Takeaway";
    if (billModalOrder.table_id) {
      return tablesById.get(billModalOrder.table_id)?.table_name ?? "Dine-In Table";
    }
    return "Dine-In Table";
  }, [billModalOrder, tablesById]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* ================================================================ */}
      {/* POS Top Header (Always Active 24/7 regardless of online status)  */}
      {/* ================================================================ */}
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 xl:flex-row xl:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 border border-emerald-700/35 bg-emerald-950/[0.06] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-emerald-900">
              <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
              Dine-In POS &bull; Always Operational
            </span>
            {!settings.is_online_open && (
              <span className="border border-brass/35 bg-brass-tint px-2.5 py-1 text-[10.5px] font-medium text-brass">
                Online delivery paused &mdash; Floor POS unaffected
              </span>
            )}
          </div>
          <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
            Floor Plan &amp; <span className="italic font-normal">KOT Billing</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setScreen({ view: "floor" })}
            className={cn(
              "inline-flex h-10 items-center gap-2 border px-4 text-xs font-semibold uppercase tracking-[0.14em]",
              screen.view === "floor"
                ? "border-ink bg-ink text-cream"
                : "border-line bg-card text-ink hover:border-ink",
            )}
          >
            Floor Tables ({tables.length})
          </button>

          <button
            type="button"
            onClick={() => setScreen({ view: "takeaway_terminal", orderId: null })}
            className={cn(
              "inline-flex h-10 items-center gap-2 border px-4 text-xs font-semibold uppercase tracking-[0.14em]",
              screen.view === "takeaway_terminal"
                ? "border-brass bg-brass text-white"
                : "border-brass/45 bg-brass-tint text-ink hover:border-brass",
            )}
          >
            <ShoppingBag className="h-3.5 w-3.5 text-brass" />
            Walk-in Takeaway
          </button>

          <button
            type="button"
            onClick={() => setScreen({ view: "settled_bills" })}
            className={cn(
              "inline-flex h-10 items-center gap-2 border px-4 text-xs font-semibold uppercase tracking-[0.14em]",
              screen.view === "settled_bills"
                ? "border-ink bg-ink text-cream"
                : "border-line bg-card text-ink hover:border-ink",
            )}
          >
            <ReceiptText className="h-3.5 w-3.5 text-brass" />
            Recent Bills ({settledPosBills.length})
          </button>

          <button
            type="button"
            onClick={() => setManageTablesOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 border border-ink bg-card px-4 text-xs font-semibold uppercase tracking-[0.14em] text-ink hover:bg-ink hover:text-cream"
          >
            <Plus className="h-3.5 w-3.5" />
            Manage Tables
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* VIEW 1: VISUAL FLOOR GRID                                        */}
      {/* ================================================================ */}
      {screen.view === "floor" && (
        <div className="space-y-6">
          {/* Occupancy Summary Strip + Zone Filter Tabs */}
          <div className="flex flex-col justify-between gap-4 border border-line bg-card p-4 lg:flex-row lg:items-center">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setZoneFilter("All")}
                className={cn(
                  "h-9 shrink-0 px-3.5 text-xs font-semibold uppercase tracking-[0.14em]",
                  zoneFilter === "All"
                    ? "bg-ink text-cream"
                    : "bg-cream text-muted hover:text-ink",
                )}
              >
                All Zones ({tables.length})
              </button>
              {TABLE_ZONES.map((z) => {
                const count = tables.filter((t) => t.zone === z).length;
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoneFilter(z)}
                    className={cn(
                      "h-9 shrink-0 whitespace-nowrap px-3.5 text-xs font-semibold uppercase tracking-[0.14em]",
                      zoneFilter === z
                        ? "bg-ink text-cream"
                        : "bg-cream text-muted hover:text-ink",
                    )}
                  >
                    {z} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-emerald-900">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Available: <strong>{availableTables.length}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#9A3412]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#9A3412]" />
                Occupied: <strong>{occupiedCount}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                Billed: <strong>{billedCount}</strong>
              </span>
              <span className="border-l border-line pl-4 font-medium text-ink">
                Settled POS Sales: <strong>{formatINR(settledRevenue)}</strong>
              </span>
            </div>
          </div>

          {/* Color-Coded Table Cards Grid */}
          {visibleTables.length === 0 ? (
            <div className="border border-line bg-card p-12 text-center">
              <p className="font-serif text-2xl text-ink">
                No tables configured in {zoneFilter} yet.
              </p>
              <button
                type="button"
                onClick={() => setManageTablesOpen(true)}
                className="btn btn-primary mt-4"
              >
                <Plus className="h-4 w-4" />
                Add Table to {zoneFilter}
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {visibleTables.map((table) => {
                const runningOrder = table.current_order_id
                  ? ordersById.get(table.current_order_id) ?? null
                  : null;
                const isAvailable = table.status === "available";
                const isOccupied = table.status === "occupied";
                const isBilled = table.status === "billed";

                return (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() =>
                      setScreen({ view: "table_terminal", tableId: table.id })
                    }
                    className={cn(
                      "group relative flex min-h-[192px] flex-col justify-between border bg-card p-5 text-left transition-colors",
                      isAvailable &&
                        "border-emerald-700/35 hover:border-emerald-700",
                      isOccupied &&
                        "border-[#9A3412]/55 bg-[#FFF9F5] hover:border-[#9A3412]",
                      isBilled &&
                        "border-amber-600/60 bg-amber-50/50 hover:border-amber-700",
                    )}
                  >
                    {/* Top Hairline Accent Bar */}
                    <span
                      className={cn(
                        "absolute inset-x-0 top-0 h-1",
                        isAvailable && "bg-emerald-600",
                        isOccupied && "bg-[#9A3412]",
                        isBilled && "bg-amber-500",
                      )}
                      aria-hidden="true"
                    />

                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-subtle">
                            {table.zone}
                          </p>
                          <h2 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                            {table.table_name}
                          </h2>
                        </div>
                        <span className="inline-flex items-center gap-1 border border-line bg-cream px-2 py-0.5 text-[11px] font-medium text-muted">
                          <Users className="h-3 w-3" />
                          {table.capacity}
                        </span>
                      </div>

                      {isAvailable && (
                        <p className="mt-4 text-xs text-emerald-800">
                          Available &middot; Ready for guests
                        </p>
                      )}

                      {(isOccupied || isBilled) && runningOrder && (
                        <div className="mt-3 space-y-1">
                          <p className="truncate text-xs font-semibold text-ink">
                            {runningOrder.customer_name || "Walk-in Guests"}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                            <span className="inline-flex items-center gap-1 font-medium text-[#9A3412]">
                              <ChefHat className="h-3 w-3" />
                              {runningOrder.kot_count}{" "}
                              {runningOrder.kot_count === 1 ? "KOT" : "KOTs"}
                            </span>
                            <span>&middot;</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatElapsedDuration(table.occupied_since, nowMs)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Footer */}
                    <div className="mt-5 border-t border-line pt-3">
                      {isAvailable ? (
                        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-800 group-hover:underline">
                          Tap to Seat &amp; Order &rarr;
                        </span>
                      ) : isBilled ? (
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.13em] text-amber-900">
                            Bill Printed &bull; Awaiting Payment
                          </span>
                          <span className="font-serif text-2xl font-semibold tabular-nums text-ink">
                            {formatINR(runningOrder?.grand_total ?? 0)}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#9A3412]">
                            Running Bill
                          </span>
                          <span className="font-serif text-2xl font-semibold tabular-nums text-ink">
                            {formatINR(runningOrder?.grand_total ?? 0)}
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 2: SPLIT-SCREEN TABLE OR WALK-IN TAKEAWAY TERMINAL          */}
      {/* ================================================================ */}
      {(screen.view === "table_terminal" || screen.view === "takeaway_terminal") && (
        <PosOrderTerminal
          key={
            screen.view === "table_terminal"
              ? `tbl:${screen.tableId}:${activeTerminalOrder?.id ?? "new"}`
              : `tkw:${screen.orderId ?? "new"}`
          }
          mode={screen.view === "takeaway_terminal" ? "takeaway" : "dine_in"}
          table={activeTable}
          activeOrder={activeTerminalOrder}
          nowMs={nowMs}
          onBackToFloor={() => setScreen({ view: "floor" })}
          onOpenShiftModal={() => setShiftModalOpen(true)}
          onShowKotSlip={(slip, createdOrderId) => {
            setBillModalOrderId(null);
            setKotSlip(slip);
            if (screen.view === "takeaway_terminal" && !screen.orderId) {
              setScreen({ view: "takeaway_terminal", orderId: createdOrderId });
            }
          }}
          onOpenBillModal={(ord) => {
            setKotSlip(null);
            setBillModalOrderId(ord.id);
          }}
        />
      )}

      {/* ================================================================ */}
      {/* VIEW 3: RECENT SETTLED DINE-IN & TAKEAWAY BILLS                  */}
      {/* ================================================================ */}
      {screen.view === "settled_bills" && (
        <section className="border border-line bg-card">
          <div className="flex flex-col justify-between gap-2 border-b border-line px-6 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
                Completed POS Ledger
              </p>
              <h2 className="font-serif text-2xl font-medium text-ink">
                Recent Settled Dine-In &amp; Counter Bills
              </h2>
            </div>
            <p className="text-sm font-medium text-ink">
              Total Settled: <strong>{formatINR(settledRevenue)}</strong>
            </p>
          </div>

          {settledPosBills.length === 0 ? (
            <p className="p-12 text-center text-sm text-muted">
              No settled dine-in bills recorded yet today.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {settledPosBills.map((bill) => {
                const tblName =
                  bill.order_type === "takeaway"
                    ? "Walk-in Takeaway"
                    : bill.table_id
                      ? tablesById.get(bill.table_id)?.table_name ?? "Dine-In Table"
                      : "Dine-In Table";

                return (
                  <li
                    key={bill.id}
                    className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-ink">
                          {bill.order_number}
                        </span>
                        <span className="border border-line bg-cream px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink">
                          {tblName}
                        </span>
                        <span className="border border-emerald-700/35 bg-emerald-950/[0.06] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-900">
                          Paid &bull; {bill.payment_method.toUpperCase()}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Guest: <strong className="text-ink">{bill.customer_name}</strong>{" "}
                        &middot; {bill.kot_count} KOT(s) &middot;{" "}
                        {formatISTReceiptDateTime(bill.updated_at || bill.created_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-serif text-2xl font-semibold tabular-nums text-ink">
                        {formatINR(bill.grand_total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBillModalOrderId(bill.id)}
                        className="inline-flex h-9 items-center gap-1.5 border border-ink bg-card px-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink hover:bg-ink hover:text-cream"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Reprint 80mm Bill
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* ================================================================ */}
      {/* MODALS: Manage Tables, Shift Table, KOT Slip & 80mm Receipt      */}
      {/* ================================================================ */}
      <ManageTablesModal
        isOpen={manageTablesOpen}
        onClose={() => setManageTablesOpen(false)}
      />

      <ShiftTableModal
        fromTable={shiftModalOpen ? activeTable : null}
        availableTables={availableTables}
        isBusy={isBusy}
        onSelectTarget={async (targetTableId) => {
          if (!activeTable) return;
          const ok = await shiftPosTable(activeTable.id, targetTableId);
          if (ok) {
            setShiftModalOpen(false);
            setScreen({ view: "table_terminal", tableId: targetTableId });
          }
        }}
        onClose={() => setShiftModalOpen(false)}
      />

      <KotSlipModal slip={kotSlip} onClose={() => setKotSlip(null)} />

      <ThermalBillModal
        order={billModalOrder}
        tableName={billModalTableName}
        settings={settings}
        isBusy={isBusy}
        onSettle={async ({ orderId, paymentMethod, paymentBreakdown }) => {
          const settled = await settlePosOrder({
            orderId,
            paymentMethod,
            paymentBreakdown,
          });
          if (settled) {
            setBillModalOrderId(null);
            setScreen({ view: "floor" });
          }
        }}
        onClose={() => setBillModalOrderId(null)}
      />
    </div>
  );
}
