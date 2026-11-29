import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  Clock,
  MapPin,
  User,
  Calendar,
} from "lucide-react";
import { api } from "../api";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import { WEEKDAYS, formatTime12h } from "../utils/format";

export default function TimetableView({ batches, notify, onDataChanged }) {
  const [data, setData] = useState({ today_weekday: "", today_classes: [], schedules: [] });
  const [loading, setLoading] = useState(true);
  const [dayFilter, setDayFilter] = useState("All");
  const [batchFilter, setBatchFilter] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    weekday: "Monday",
    start_time: "17:30",
    end_time: "18:45",
    batch_id: "",
    instructor: "",
    session_focus: "Kihon, Kata & Kumite",
    room: "Main Dojo Hall",
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getTimetable({
        weekday: dayFilter,
        batch_id: batchFilter,
      });
      setData(res);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [dayFilter, batchFilter, notify]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      weekday: data.today_weekday || "Monday",
      start_time: "17:30",
      end_time: "18:45",
      batch_id: batches[0] ? String(batches[0].id) : "",
      instructor: "Sensei Arjun Menon",
      session_focus: "Kihon & Kata Practice",
      room: "Main Dojo Hall",
    });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      weekday: item.weekday,
      start_time: item.start_time,
      end_time: item.end_time,
      batch_id: item.batch_id ? String(item.batch_id) : "",
      instructor: item.instructor,
      session_focus: item.session_focus || "",
      room: item.room || "Main Dojo Hall",
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        batch_id: form.batch_id ? Number(form.batch_id) : null,
      };
      if (editing) {
        await api.updateTimetable(editing.id, payload);
        notify("Class schedule updated");
      } else {
        await api.createTimetable(payload);
        notify("Class schedule added");
      }
      setFormOpen(false);
      await loadTimetable();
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
      await api.deleteTimetable(deleteTarget.id);
      notify("Schedule deleted");
      setDeleteTarget(null);
      await loadTimetable();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Class Timetable Management
          </h2>
          <p className="text-xs text-zinc-500">
            Configure weekly training schedules, batches, and instructors
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Schedule
        </button>
      </div>

      {/* Today's Highlighted Timetable */}
      <div className="rounded-2xl bg-zinc-950 text-white p-5 border border-zinc-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
            <h3 className="text-base font-bold">
              Today&apos;s Timetable — {data.today_weekday}
            </h3>
          </div>
          <span className="text-xs font-semibold text-zinc-400">
            {data.today_classes.length} sessions today
          </span>
        </div>

        {data.today_classes.length === 0 ? (
          <p className="text-sm text-zinc-400 py-3">
            No classes scheduled for {data.today_weekday}.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.today_classes.map((cls) => (
              <div
                key={cls.id}
                className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-600/60 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {formatTime12h(cls.start_time)} – {formatTime12h(cls.end_time)}
                  </span>
                  <span className="text-[11px] text-zinc-400">{cls.room}</span>
                </div>
                <p className="font-bold text-white mt-2">{cls.batch_name}</p>
                <p className="text-xs text-zinc-400 mt-0.5">{cls.session_focus}</p>
                <p className="text-xs text-zinc-300 mt-2 font-semibold flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-red-500" />
                  {cls.instructor}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-zinc-200 rounded-2xl p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {["All", ...WEEKDAYS].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDayFilter(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                dayFilter === d
                  ? "bg-red-600 text-white"
                  : d === data.today_weekday
                  ? "bg-zinc-950 text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
              }`}
            >
              {d === "All" ? "All Days" : d.slice(0, 3)}
            </button>
          ))}
        </div>

        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-zinc-300 text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Full Schedule List */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-950 text-white text-xs uppercase">
              <tr>
                <th className="py-3.5 px-4">Weekday</th>
                <th className="py-3.5 px-4">Timing</th>
                <th className="py-3.5 px-4">Batch</th>
                <th className="py-3.5 px-4">Instructor</th>
                <th className="py-3.5 px-4">Session Focus</th>
                <th className="py-3.5 px-4">Dojo Area</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    Loading timetable...
                  </td>
                </tr>
              ) : data.schedules.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No schedules found.
                  </td>
                </tr>
              ) : (
                data.schedules.map((s) => {
                  const isToday = s.weekday === data.today_weekday;
                  return (
                    <tr key={s.id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                            isToday
                              ? "bg-red-600 text-white"
                              : "bg-zinc-100 text-zinc-800"
                          }`}
                        >
                          <Calendar className="w-3 h-3" />
                          {s.weekday}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                        {formatTime12h(s.start_time)} – {formatTime12h(s.end_time)}
                      </td>
                      <td className="py-3 px-4 font-bold text-zinc-950">
                        {s.batch_name}
                      </td>
                      <td className="py-3 px-4 text-zinc-700 font-medium">
                        {s.instructor}
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{s.session_focus}</td>
                      <td className="py-3 px-4 text-zinc-500">
                        <span className="inline-flex items-center gap-1 text-xs">
                          <MapPin className="w-3.5 h-3.5 text-red-600" />
                          {s.room}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Class Schedule" : "Add Class Schedule"}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Weekday *
              </label>
              <select
                value={form.weekday}
                onChange={(e) => setForm({ ...form, weekday: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {WEEKDAYS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Batch
              </label>
              <select
                value={form.batch_id}
                onChange={(e) => setForm({ ...form, batch_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                <option value="">Open Batch</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Start Time *
              </label>
              <input
                type="time"
                required
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                End Time *
              </label>
              <input
                type="time"
                required
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Instructor *
              </label>
              <input
                type="text"
                required
                value={form.instructor}
                onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                placeholder="e.g. Sensei Kenji"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Dojo Area / Room
              </label>
              <input
                type="text"
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                placeholder="Main Dojo Hall"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Session Focus
            </label>
            <input
              type="text"
              value={form.session_focus}
              onChange={(e) => setForm({ ...form, session_focus: e.target.value })}
              placeholder="e.g. Kata Precision & Kumite"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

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
              {saving ? "Saving..." : editing ? "Update Schedule" : "Save Schedule"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Class Schedule"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.weekday} (${formatTime12h(deleteTarget.start_time)} – ${formatTime12h(
                deleteTarget.end_time
              )}) for ${deleteTarget.batch_name}?`
            : ""
        }
      />
    </div>
  );
}
