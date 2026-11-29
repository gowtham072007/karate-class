import React, { useEffect, useState } from "react";
import Modal from "./Modal";
import { api } from "../api";

export default function SettingsModal({ open, onClose, settings, onSaved, notify }) {
  const [form, setForm] = useState({
    academy_name: "",
    academy_subtitle: "",
    academy_phone: "",
    academy_address: "",
    currency_symbol: "₹",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && settings) {
      setForm({
        academy_name: settings.academy_name || "KUROOBI KARATE ACADEMY",
        academy_subtitle: settings.academy_subtitle || "",
        academy_phone: settings.academy_phone || "",
        academy_address: settings.academy_address || "",
        currency_symbol: settings.currency_symbol || "₹",
      });
    }
  }, [open, settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateSettings(form);
      notify("Academy details saved");
      onSaved?.(updated);
      onClose();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Academy Profile & Receipt Header"
      subtitle="Used on receipts, exported reports, and full-screen dojo rules"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
            Academy Name *
          </label>
          <input
            type="text"
            required
            value={form.academy_name}
            onChange={(e) => setForm({ ...form, academy_name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
            Tagline / Style
          </label>
          <input
            type="text"
            value={form.academy_subtitle}
            onChange={(e) => setForm({ ...form, academy_subtitle: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Academy Phone
            </label>
            <input
              type="text"
              value={form.academy_phone}
              onChange={(e) => setForm({ ...form, academy_phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Currency Symbol
            </label>
            <input
              type="text"
              required
              maxLength={4}
              value={form.currency_symbol}
              onChange={(e) => setForm({ ...form, currency_symbol: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
            Dojo Address
          </label>
          <input
            type="text"
            value={form.academy_address}
            onChange={(e) => setForm({ ...form, academy_address: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
