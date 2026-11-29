import React, { useCallback, useEffect, useState } from "react";
import { Plus, Edit2, Trash2, Maximize2, ScrollText, CheckCircle2, EyeOff } from "lucide-react";
import { api } from "../api";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";

const RULE_CATEGORIES = [
  "Dojo Etiquette",
  "Discipline",
  "Uniform & Hygiene",
  "Safety",
  "Facility Care",
  "Philosophy",
];

export default function RulesView({
  notify,
  onOpenFullscreenRules,
  onDataChanged,
}) {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    rule_number: "",
    title: "",
    description: "",
    category: "Dojo Etiquette",
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getRules();
      setRules(list);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const openAdd = () => {
    setEditing(null);
    const nextNum =
      rules.length > 0 ? Math.max(...rules.map((r) => r.rule_number || 0)) + 1 : 1;
    setForm({
      rule_number: String(nextNum),
      title: "",
      description: "",
      category: "Dojo Etiquette",
      is_active: true,
    });
    setFormOpen(true);
  };

  const openEdit = (rule) => {
    setEditing(rule);
    setForm({
      rule_number: String(rule.rule_number),
      title: rule.title,
      description: rule.description,
      category: rule.category || "Dojo Etiquette",
      is_active: Boolean(rule.is_active),
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        rule_number: form.rule_number ? Number(form.rule_number) : null,
        title: form.title,
        description: form.description,
        category: form.category,
        is_active: Boolean(form.is_active),
      };
      if (editing) {
        await api.updateRule(editing.id, payload);
        notify("Rule updated");
      } else {
        await api.createRule(payload);
        notify("Rule added to dojo board");
      }
      setFormOpen(false);
      await loadRules();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteRule(deleteTarget.id);
      notify(`Deleted rule #${deleteTarget.rule_number}`);
      setDeleteTarget(null);
      await loadRules();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-5 animate-fade-slide">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Academy Class Rules (Dojo Kun)
          </h2>
          <p className="text-xs text-zinc-500">
            Manage rules displayed on the main dashboard and full-screen dojo display
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenFullscreenRules}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-zinc-950 hover:bg-zinc-800 text-white transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4 text-red-500" />
            Full-Screen Display Mode
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Rule
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-zinc-400">Loading academy rules...</div>
      ) : rules.length === 0 ? (
        <div className="rounded-2xl bg-white border border-zinc-200 p-12 text-center">
          <ScrollText className="w-10 h-10 text-zinc-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-zinc-600">
            No academy rules configured yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className={`rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                rule.is_active
                  ? "bg-white border-zinc-200 shadow-xs hover:border-red-300"
                  : "bg-zinc-100 border-zinc-200 opacity-75"
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-zinc-950 text-white font-black text-lg flex items-center justify-center shrink-0 border-b-4 border-red-600">
                  {rule.rule_number}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-red-600">
                      {rule.category}
                    </span>
                    {rule.is_active ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3" /> Active on Board
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-200 text-zinc-600">
                        <EyeOff className="w-3 h-3" /> Hidden
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-extrabold text-zinc-950 leading-snug">
                    {rule.title}
                  </h3>
                  <p className="text-sm text-zinc-600 mt-1.5 leading-relaxed">
                    {rule.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => openEdit(rule)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(rule)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Class Rule" : "Add Class Rule"}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Rule # *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.rule_number}
                onChange={(e) => setForm({ ...form, rule_number: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {RULE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Rule Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Bow Upon Entering & Leaving"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Rule Description *
            </label>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Clear instruction readable from across the dojo..."
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="w-4 h-4 accent-red-600"
            />
            <span className="text-sm font-semibold text-zinc-800">
              Show on Main Dashboard &amp; Full-Screen Display
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              {saving ? "Saving..." : editing ? "Update Rule" : "Add Rule"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Academy Rule"
        message={
          deleteTarget
            ? `Delete Rule #${deleteTarget.rule_number}: "${deleteTarget.title}"?`
            : ""
        }
      />
    </div>
  );
}
