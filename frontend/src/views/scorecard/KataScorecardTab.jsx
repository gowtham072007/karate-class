import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Save,
  Printer,
  Edit2,
  Trash2,
  Search,
  Trophy,
  SlidersHorizontal,
  RotateCcw,
  Maximize2,
  Minimize2,
  Columns,
} from "lucide-react";
import { api } from "../../api";
import ConfirmDialog from "../../components/ConfirmDialog";
import PrintableScorecardModal from "../../components/PrintableScorecardModal";
import { BELT_RANKS, formatDateNice, getTodayISO } from "../../utils/format";

const AGE_CATEGORIES = [
  "Under 8 Years",
  "8-10 Years",
  "11-13 Years",
  "Cadet (14-15)",
  "Junior (16-17)",
  "Senior (18+)",
  "Masters (35+)",
];

const BELT_CATEGORIES = [
  "All Belts",
  "White - Yellow",
  "Orange - Green",
  "Blue - Purple",
  "Brown Belt",
  "Black Belt",
  ...BELT_RANKS,
];

const SCORING_METHOD_LABELS = {
  drop_high_low_sum: "Drop High & Low (Sum of 3)",
  drop_high_low_avg: "Drop High & Low (Avg of 3)",
  all_sum: "Sum of All 5 Judges",
  all_avg: "Average of All 5 Judges",
};

function computeLiveKata(judges, method) {
  const nums = judges.map((v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  });
  const highest = Math.max(...nums);
  const lowest = Math.min(...nums);
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = sorted.slice(1, 4);

  let final = 0;
  if (method === "drop_high_low_sum") final = mid.reduce((a, b) => a + b, 0);
  else if (method === "drop_high_low_avg") final = mid.reduce((a, b) => a + b, 0) / 3;
  else if (method === "all_sum") final = nums.reduce((a, b) => a + b, 0);
  else if (method === "all_avg") final = nums.reduce((a, b) => a + b, 0) / 5;

  // Find first index of highest and lowest for visual "DROPPED" indicator
  const highIdx = nums.indexOf(highest);
  let lowIdx = nums.indexOf(lowest);
  if (lowIdx === highIdx) {
    lowIdx = nums.lastIndexOf(lowest);
  }

  return {
    highest: highest.toFixed(2),
    lowest: lowest.toFixed(2),
    final: final.toFixed(2),
    highIdx,
    lowIdx,
  };
}

export default function KataScorecardTab({
  students = [],
  config,
  academy,
  screenMode = "normal",
  onChangeScreenMode,
  onOpenConfig,
  notify,
}) {
  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStudentId, setFilterStudentId] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    student_id: "",
    competition_name: "",
    kata_name: "",
    age_category: "11-13 Years",
    belt_category: "All Belts",
    round_number: "Round 1",
    event_date: getTodayISO(),
    scoring_method: config?.kata_scoring_method || "drop_high_low_sum",
    judges: ["", "", "", "", ""],
    notes: "",
  });

  const [printRecord, setPrintRecord] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (!editingId && config?.kata_scoring_method) {
      setForm((prev) => ({ ...prev, scoring_method: config.kata_scoring_method }));
    }
  }, [config?.kata_scoring_method, editingId]);

  const loadScores = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getKataScores({
        student_id: filterStudentId || undefined,
        search,
      });
      setScores(list);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [filterStudentId, search, notify]);

  useEffect(() => {
    const t = setTimeout(loadScores, 120);
    return () => clearTimeout(t);
  }, [loadScores]);

  const allJudgesEntered = form.judges.every(
    (j) => j !== "" && Number.isFinite(parseFloat(j))
  );
  const live = useMemo(
    () => computeLiveKata(form.judges, form.scoring_method),
    [form.judges, form.scoring_method]
  );

  const resetForm = () => {
    setEditingId(null);
    setForm({
      student_id: "",
      competition_name: "",
      kata_name: "",
      age_category: "11-13 Years",
      belt_category: "All Belts",
      round_number: "Round 1",
      event_date: getTodayISO(),
      scoring_method: config?.kata_scoring_method || "drop_high_low_sum",
      judges: ["", "", "", "", ""],
      notes: "",
    });
  };

  const handleJudgeChange = (idx, val) => {
    const next = [...form.judges];
    next[idx] = val;
    setForm((prev) => ({ ...prev, judges: next }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.student_id) {
      notify("Please select a registered student", "error");
      return;
    }
    if (!allJudgesEntered) {
      notify("Please enter decimal scores from all 5 judges", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        student_id: Number(form.student_id),
        competition_name: form.competition_name,
        kata_name: form.kata_name,
        age_category: form.age_category,
        belt_category: form.belt_category,
        round_number: form.round_number,
        judge1: parseFloat(form.judges[0]),
        judge2: parseFloat(form.judges[1]),
        judge3: parseFloat(form.judges[2]),
        judge4: parseFloat(form.judges[3]),
        judge5: parseFloat(form.judges[4]),
        scoring_method: form.scoring_method,
        notes: form.notes,
        event_date: form.event_date,
      };
      if (editingId) {
        await api.updateKataScore(editingId, payload);
        notify("Kata scorecard updated");
      } else {
        await api.createKataScore(payload);
        notify("Kata scorecard saved");
      }
      resetForm();
      await loadScores();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setForm({
      student_id: String(row.student_id),
      competition_name: row.competition_name,
      kata_name: row.kata_name || "",
      age_category: row.age_category,
      belt_category: row.belt_category,
      round_number: row.round_number,
      event_date: row.event_date,
      scoring_method: row.scoring_method,
      judges: [
        String(row.judge1),
        String(row.judge2),
        String(row.judge3),
        String(row.judge4),
        String(row.judge5),
      ],
      notes: row.notes || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteKataScore(deleteTarget.id);
      notify("Kata scorecard deleted");
      setDeleteTarget(null);
      await loadScores();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  // Student-wise summary
  const studentWiseResults = useMemo(() => {
    const map = {};
    scores.forEach((s) => {
      if (!map[s.student_id]) {
        map[s.student_id] = {
          student_id: s.student_id,
          student_name: s.student_name,
          student_code: s.student_code,
          rounds: 0,
          best_score: s.final_score,
          sum_score: 0,
          latest_comp: s.competition_name,
        };
      }
      const entry = map[s.student_id];
      entry.rounds += 1;
      entry.sum_score += Number(s.final_score);
      if (Number(s.final_score) > entry.best_score) {
        entry.best_score = Number(s.final_score);
      }
    });
    return Object.values(map).map((m) => ({
      ...m,
      avg_score: (m.sum_score / m.rounds).toFixed(2),
      best_score: Number(m.best_score).toFixed(2),
    }));
  }, [scores]);

  const minScale = config?.kata_min_score ?? 0;
  const maxScale = config?.kata_max_score ?? 10;
  const isDropRule = form.scoring_method.startsWith("drop_high_low");

  const isHalf = screenMode === "half";
  const isFull = screenMode === "full";

  return (
    <div className={isHalf ? "grid grid-cols-1 xl:grid-cols-2 gap-6 items-start" : "space-y-6"}>
      {/* Judging & Score Entry Panel */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden"
      >
        <div className="px-6 py-4 bg-zinc-950 text-white flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800">
          <div>
            <h3 className="text-base font-extrabold tracking-tight">
              {editingId ? "Edit Kata Scorecard" : "Kata Judging & Score Entry"}
            </h3>
            <p className="text-xs text-zinc-400">
              5-Judge panel decimal scoring • Scale {minScale}–{maxScale}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onChangeScreenMode && (
              <>
                <button
                  type="button"
                  onClick={() => onChangeScreenMode(isHalf ? "normal" : "half")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    isHalf
                      ? "bg-red-600 text-white"
                      : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                  }`}
                >
                  <Columns className="w-3.5 h-3.5" />
                  Half Screen
                </button>
                <button
                  type="button"
                  onClick={() => onChangeScreenMode(isFull ? "normal" : "full")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    isFull
                      ? "bg-red-600 text-white"
                      : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                  }`}
                >
                  {isFull ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                  {isFull ? "Exit Full" : "Full Screen"}
                </button>
              </>
            )}
            {onOpenConfig && (
              <button
                type="button"
                onClick={onOpenConfig}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-800 hover:bg-zinc-700 text-white cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-red-500" />
                Scoring Rules
              </button>
            )}
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Cancel Edit
              </button>
            )}
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Competitor & Event Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Student Name *
              </label>
              <select
                required
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                <option value="">
                  {students.length === 0
                    ? "No registered students (add in Students)"
                    : "Select registered student..."}
                </option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.student_code} — {s.name} ({s.belt_rank})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Competition Name *
              </label>
              <input
                type="text"
                required
                value={form.competition_name}
                onChange={(e) =>
                  setForm({ ...form, competition_name: e.target.value })
                }
                placeholder="Enter competition name"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Age Category *
              </label>
              <select
                value={form.age_category}
                onChange={(e) => setForm({ ...form, age_category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {AGE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Belt Category *
              </label>
              <select
                value={form.belt_category}
                onChange={(e) => setForm({ ...form, belt_category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {BELT_CATEGORIES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Round Number *
              </label>
              <input
                type="text"
                required
                value={form.round_number}
                onChange={(e) => setForm({ ...form, round_number: e.target.value })}
                placeholder="e.g. Round 1 / Final"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Kata Performed (Optional)
              </label>
              <input
                type="text"
                value={form.kata_name}
                onChange={(e) => setForm({ ...form, kata_name: e.target.value })}
                placeholder="e.g. Heian Shodan"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Scoring Method
              </label>
              <select
                value={form.scoring_method}
                onChange={(e) => setForm({ ...form, scoring_method: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {Object.entries(SCORING_METHOD_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Event Date *
              </label>
              <input
                type="date"
                required
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>

          {/* 5 Judges Decimal Inputs */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                5-Judge Panel Scores (Decimal Values)
              </label>
              <span className="text-xs text-zinc-500">
                {SCORING_METHOD_LABELS[form.scoring_method]}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {form.judges.map((val, idx) => {
                const isHigh = allJudgesEntered && idx === live.highIdx;
                const isLow = allJudgesEntered && idx === live.lowIdx;
                const dropped = isDropRule && (isHigh || isLow);
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl p-3.5 border-2 transition-colors ${
                      dropped
                        ? "bg-zinc-100 border-zinc-300 opacity-80"
                        : "bg-zinc-50 border-zinc-200 focus-within:border-red-600"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-extrabold uppercase text-zinc-700">
                        Judge {idx + 1}
                      </span>
                      {allJudgesEntered && isHigh && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          HIGH {isDropRule ? "• DROP" : ""}
                        </span>
                      )}
                      {allJudgesEntered && isLow && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                          LOW {isDropRule ? "• DROP" : ""}
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min={minScale}
                      max={maxScale}
                      required
                      value={val}
                      onChange={(e) => handleJudgeChange(idx, e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-center text-2xl font-black text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Calculation Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl p-4 bg-zinc-50 border border-zinc-200 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-zinc-500">
                Highest Score
              </span>
              <span className="text-2xl font-black text-emerald-600">
                {allJudgesEntered ? live.highest : "0.00"}
              </span>
            </div>
            <div className="rounded-2xl p-4 bg-zinc-50 border border-zinc-200 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-zinc-500">
                Lowest Score
              </span>
              <span className="text-2xl font-black text-zinc-700">
                {allJudgesEntered ? live.lowest : "0.00"}
              </span>
            </div>
            <div className="rounded-2xl p-4 bg-zinc-950 text-white border-b-4 border-red-600 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-red-400">
                Final Kata Score
              </span>
              <span className="text-3xl font-black">
                {allJudgesEntered ? live.final : "0.00"}
              </span>
            </div>
          </div>

          {/* Notes + Save Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional remarks (e.g. clean stance, strong kime)..."
              className="flex-1 min-w-[240px] px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
            <button
              type="submit"
              disabled={saving || students.length === 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 transition-colors cursor-pointer shadow-sm"
            >
              <Save className="w-4 h-4" />
              {saving
                ? "Saving..."
                : editingId
                ? "Update Kata Scorecard"
                : "Save Kata Scorecard"}
            </button>
          </div>
        </div>
      </form>

      {/* Student-Wise Kata Results & History Wrapper for Half Screen Split */}
      <div className="space-y-6">
        {/* Student-Wise Kata Results */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-red-600" />
            <h3 className="text-base font-extrabold text-zinc-950">
              Student-Wise Kata Results
            </h3>
          </div>
          <span className="text-xs text-zinc-500 font-semibold">
            {studentWiseResults.length} students scored
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-100 text-zinc-600 text-xs uppercase">
              <tr>
                <th className="py-2.5 px-3">Student ID</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3 text-center">Rounds Judged</th>
                <th className="py-2.5 px-3 text-right">Best Score</th>
                <th className="py-2.5 px-3 text-right">Average Score</th>
                <th className="py-2.5 px-3">Latest Competition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {studentWiseResults.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500 font-medium">
                    No Data Available
                  </td>
                </tr>
              ) : (
                studentWiseResults.map((row) => (
                  <tr key={row.student_id} className="hover:bg-zinc-50">
                    <td className="py-2.5 px-3 font-mono text-xs font-bold text-red-600">
                      {row.student_code}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-zinc-950">
                      {row.student_name}
                    </td>
                    <td className="py-2.5 px-3 text-center font-semibold">
                      {row.rounds}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-emerald-700">
                      {row.best_score}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-zinc-800">
                      {row.avg_score}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600">{row.latest_comp}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Saved Kata Score History */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3 bg-zinc-50">
          <div>
            <h3 className="text-base font-extrabold text-zinc-950">
              Kata Score History
            </h3>
            <p className="text-xs text-zinc-500">
              All recorded Kata judge panels &amp; printable scorecards
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterStudentId}
              onChange={(e) => setFilterStudentId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-zinc-300 text-xs font-semibold bg-white"
            >
              <option value="">All Students</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.student_code})
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search competition, student..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-zinc-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-950 text-white text-xs uppercase">
              <tr>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Competition &amp; Round</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-center">J1–J5 Scores</th>
                <th className="py-3 px-4 text-center">High / Low</th>
                <th className="py-3 px-4 text-right">Final Score</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    Loading Kata scores...
                  </td>
                </tr>
              ) : scores.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500 font-medium">
                    No Data Available
                  </td>
                </tr>
              ) : (
                scores.map((row) => (
                  <tr key={row.id} className="hover:bg-zinc-50">
                    <td className="py-3 px-4">
                      <p className="font-bold text-zinc-950">{row.student_name}</p>
                      <p className="font-mono text-xs text-red-600 font-bold">
                        {row.student_code}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-zinc-900">
                        {row.competition_name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {row.round_number} • {formatDateNice(row.event_date)}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">
                      <p className="font-semibold text-zinc-800">{row.age_category}</p>
                      <p>{row.belt_category}</p>
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-xs text-zinc-700">
                      {[row.judge1, row.judge2, row.judge3, row.judge4, row.judge5]
                        .map((n) => Number(n).toFixed(2))
                        .join(" | ")}
                    </td>
                    <td className="py-3 px-4 text-center text-xs">
                      <span className="font-bold text-emerald-700">
                        {Number(row.highest_score).toFixed(2)}
                      </span>
                      <span className="text-zinc-400 mx-1">/</span>
                      <span className="font-bold text-zinc-600">
                        {Number(row.lowest_score).toFixed(2)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-black text-base text-red-600">
                      {Number(row.final_score).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintRecord(row)}
                          title="Print Kata Scorecard"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          title="Edit Scorecard"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          title="Delete Scorecard"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      </div>

      <PrintableScorecardModal
        open={Boolean(printRecord)}
        onClose={() => setPrintRecord(null)}
        type="kata"
        record={printRecord}
        academy={academy}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Kata Scorecard"
        message={
          deleteTarget
            ? `Delete Kata scorecard for ${deleteTarget.student_name} (${deleteTarget.competition_name} - ${deleteTarget.round_number})?`
            : ""
        }
      />
    </div>
  );
}
