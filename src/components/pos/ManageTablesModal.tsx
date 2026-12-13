"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { TABLE_ZONES, type RestaurantTable, type TableZone } from "@/types/database";
import { cn } from "@/lib/format";

export default function ManageTablesModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { tables, upsertTable, removeTable, isBusy } = useAdmin();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [tableName, setTableName] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [zone, setZone] = useState<TableZone>("Main Dining");

  if (!isOpen) return null;

  const startEdit = (t: RestaurantTable) => {
    setEditingId(t.id);
    setTableName(t.table_name);
    setCapacity(t.capacity);
    setZone(t.zone);
  };

  const resetForm = () => {
    setEditingId(null);
    setTableName("");
    setCapacity(4);
    setZone("Main Dining");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = await upsertTable({
      id: editingId ?? undefined,
      table_name: tableName,
      capacity,
      zone,
    });
    if (ok) resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-tables-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-line bg-cream p-6 sm:p-8">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Floor Configuration
            </p>
            <h2 id="manage-tables-title" className="font-serif text-2xl font-medium text-ink sm:text-3xl">
              Manage Restaurant Tables ({tables.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center border border-line bg-card text-ink"
            aria-label="Close table manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Add / Edit Table Form */}
        <form onSubmit={handleSubmit} className="mt-5 border border-line bg-card p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">
            {editingId ? "Edit Table" : "Add New Floor Table"}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-4">
              <label htmlFor="mt-name" className="label">
                Table Name *
              </label>
              <input
                id="mt-name"
                type="text"
                required
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                placeholder="e.g. Table 7 or Express 1"
                className="field h-10 text-sm"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="mt-cap" className="label">
                Seats *
              </label>
              <input
                id="mt-cap"
                type="number"
                min={1}
                max={30}
                required
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="field h-10 text-sm"
              />
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="mt-zone" className="label">
                Dining Zone *
              </label>
              <select
                id="mt-zone"
                value={zone}
                onChange={(e) => setZone(e.target.value as TableZone)}
                className="field h-10 text-sm"
              >
                {TABLE_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="btn btn-outline h-9 px-4 text-[11px]"
              >
                Cancel Edit
              </button>
            )}
            <button type="submit" disabled={isBusy} className="btn btn-primary h-9 px-4 text-[11px]">
              <Plus className="h-3.5 w-3.5" />
              {editingId ? "Update Table" : "Add Table"}
            </button>
          </div>
        </form>

        {/* Existing Tables List */}
        <div className="mt-5 border border-line bg-card">
          <ul className="divide-y divide-line">
            {tables.map((t) => {
              const locked = t.status !== "available" || Boolean(t.current_order_id);
              return (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-serif text-lg font-medium text-ink">
                        {t.table_name}
                      </span>
                      <span className="border border-line bg-cream px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                        {t.zone}
                      </span>
                      <span
                        className={cn(
                          "px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]",
                          t.status === "available"
                            ? "bg-emerald-950/[0.06] text-emerald-900"
                            : t.status === "billed"
                              ? "bg-amber-500/15 text-amber-900"
                              : "bg-red-950/[0.08] text-red-900",
                        )}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
                      <Users className="h-3 w-3" />
                      {t.capacity} seats
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      className="inline-flex h-8 w-8 items-center justify-center border border-line text-muted hover:border-ink hover:text-ink"
                      aria-label={`Edit ${t.table_name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => removeTable(t.id)}
                      title={
                        locked
                          ? "Settle or shift active order before deleting this table"
                          : `Delete ${t.table_name}`
                      }
                      className="inline-flex h-8 w-8 items-center justify-center border border-line text-muted hover:border-red-800 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-35"
                      aria-label={`Delete ${t.table_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
