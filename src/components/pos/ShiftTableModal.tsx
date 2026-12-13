"use client";

import { ArrowRightLeft, Users, X } from "lucide-react";
import type { RestaurantTable } from "@/types/database";

export default function ShiftTableModal({
  fromTable,
  availableTables,
  isBusy,
  onSelectTarget,
  onClose,
}: {
  fromTable: RestaurantTable | null;
  availableTables: RestaurantTable[];
  isBusy: boolean;
  onSelectTarget: (targetTableId: string) => Promise<void>;
  onClose: () => void;
}) {
  if (!fromTable) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-table-title"
    >
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto border border-line bg-cream p-6">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Floor Transfer
            </p>
            <h2 id="shift-table-title" className="font-serif text-2xl font-medium text-ink">
              Shift {fromTable.table_name} to Available Table
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center border border-line bg-card text-ink"
            aria-label="Close shift table modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-muted">
          Moves the entire running order, fired KOT history, and elapsed dining timer to the
          selected unoccupied table.
        </p>

        {availableTables.length === 0 ? (
          <div className="my-6 border border-line bg-card p-8 text-center text-sm text-muted">
            Every other floor table is currently occupied.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {availableTables.map((target) => (
              <button
                key={target.id}
                type="button"
                disabled={isBusy}
                onClick={() => onSelectTarget(target.id)}
                className="flex flex-col items-start border border-emerald-700/35 bg-card p-3.5 text-left transition-colors hover:border-ink hover:bg-brass-tint"
              >
                <span className="flex w-full items-center justify-between">
                  <span className="font-serif text-lg font-medium text-ink">
                    {target.table_name}
                  </span>
                  <ArrowRightLeft className="h-3.5 w-3.5 text-brass" />
                </span>
                <span className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-subtle">
                  {target.zone}
                </span>
                <span className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted">
                  <Users className="h-3 w-3" />
                  {target.capacity} seats
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
