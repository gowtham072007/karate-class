import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  X,
  Search,
  Save,
  Calendar,
  BarChart3,
  CheckCheck,
  UserX,
} from "lucide-react";
import { api } from "../api";
import { getCurrentMonthISO, getTodayISO } from "../utils/format";

export default function AttendanceView({ batches, notify, onDataChanged }) {
  const [tab, setTab] = useState("daily"); // daily | monthly
  const [attDate, setAttDate] = useState(getTodayISO());
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [batchId, setBatchId] = useState("");
  const [search, setSearch] = useState("");

  // Daily state
  const [dailyData, setDailyData] = useState({ summary: {}, records: [] });
  const [draftStatuses, setDraftStatuses] = useState({});
  const [draftRemarks, setDraftRemarks] = useState({});
  const [loadingDaily, setLoadingDaily] = useState(false);
  const [savingDaily, setSavingDaily] = useState(false);

  // Monthly state
  const [monthlyData, setMonthlyData] = useState({ summary: {}, records: [] });
  const [loadingMonthly, setLoadingMonthly] = useState(false);

  const loadDaily = useCallback(async () => {
    setLoadingDaily(true);
    try {
      const res = await api.getDailyAttendance({
        date: attDate,
        batch_id: batchId,
        search,
      });
      setDailyData(res);
      const stMap = {};
      const rmMap = {};
      res.records.forEach((r) => {
        stMap[r.student_id] = r.status;
        rmMap[r.student_id] = r.remarks || "";
      });
      setDraftStatuses(stMap);
      setDraftRemarks(rmMap);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoadingDaily(false);
    }
  }, [attDate, batchId, search, notify]);

  const loadMonthly = useCallback(async () => {
    setLoadingMonthly(true);
    try {
      const res = await api.getMonthlyAttendance({
        month,
        batch_id: batchId,
        search,
      });
      setMonthlyData(res);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoadingMonthly(false);
    }
  }, [month, batchId, search, notify]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (tab === "daily") loadDaily();
      else loadMonthly();
    }, 120);
    return () => clearTimeout(t);
  }, [tab, loadDaily, loadMonthly]);

  const markSingleInstant = async (studentId, status) => {
    setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
    try {
      await api.markAttendance({
        date: attDate,
        records: [
          {
            student_id: studentId,
            status,
            remarks: draftRemarks[studentId] || "",
          },
        ],
      });
      await loadDaily();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const bulkMarkAll = (status) => {
    const next = { ...draftStatuses };
    dailyData.records.forEach((r) => {
      next[r.student_id] = status;
    });
    setDraftStatuses(next);
  };

  const saveAllDaily = async () => {
    const records = dailyData.records
      .filter((r) => {
        const st = draftStatuses[r.student_id];
        return st === "Present" || st === "Absent";
      })
      .map((r) => ({
        student_id: r.student_id,
        status: draftStatuses[r.student_id],
        remarks: draftRemarks[r.student_id] || "",
      }));

    if (records.length === 0) {
      notify("Please mark at least one student Present or Absent", "error");
      return;
    }

    setSavingDaily(true);
    try {
      await api.markAttendance({ date: attDate, records });
      notify(`Attendance saved for ${records.length} students on ${attDate}`);
      await loadDaily();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingDaily(false);
    }
  };

  const presentCount = dailyData.records.filter(
    (r) => draftStatuses[r.student_id] === "Present"
  ).length;
  const absentCount = dailyData.records.filter(
    (r) => draftStatuses[r.student_id] === "Absent"
  ).length;
  const unmarkedCount = dailyData.records.length - presentCount - absentCount;

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Attendance Management
          </h2>
          <p className="text-xs text-zinc-500">
            Mark daily class attendance and review monthly attendance percentages
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-zinc-200/70 p-1">
          <button
            type="button"
            onClick={() => setTab("daily")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
              tab === "daily"
                ? "bg-zinc-950 text-white shadow-xs"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Calendar className="w-4 h-4" />
            Daily Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab("monthly")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
              tab === "monthly"
                ? "bg-zinc-950 text-white shadow-xs"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Monthly Report
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
            {tab === "daily" ? "Select Date" : "Select Month"}
          </label>
          {tab === "daily" ? (
            <input
              type="date"
              value={attDate}
              onChange={(e) => setAttDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
            Filter by Batch
          </label>
          <select
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
            Search Student
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name or Student ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
        </div>
      </div>

      {tab === "daily" ? (
        <>
          {/* Summary + Bulk Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-zinc-950 text-white p-4">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div>
                <span className="text-zinc-400 text-xs block">Students</span>
                <span className="font-extrabold text-lg">{dailyData.records.length}</span>
              </div>
              <div className="h-8 w-px bg-zinc-800" />
              <div>
                <span className="text-emerald-400 text-xs block">Present</span>
                <span className="font-extrabold text-lg text-emerald-400">{presentCount}</span>
              </div>
              <div className="h-8 w-px bg-zinc-800" />
              <div>
                <span className="text-red-400 text-xs block">Absent</span>
                <span className="font-extrabold text-lg text-red-400">{absentCount}</span>
              </div>
              <div className="h-8 w-px bg-zinc-800" />
              <div>
                <span className="text-zinc-400 text-xs block">Unmarked</span>
                <span className="font-extrabold text-lg">{unmarkedCount}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => bulkMarkAll("Present")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-zinc-800 hover:bg-emerald-600 text-white transition-colors cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => bulkMarkAll("Absent")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-zinc-800 hover:bg-zinc-700 text-white transition-colors cursor-pointer"
              >
                <UserX className="w-4 h-4" />
                Mark All Absent
              </button>
              <button
                type="button"
                onClick={saveAllDaily}
                disabled={savingDaily}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-sm"
              >
                <Save className="w-4 h-4" />
                {savingDaily ? "Saving..." : "Save All"}
              </button>
            </div>
          </div>

          {/* Daily Table */}
          <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-zinc-100 text-zinc-600 text-xs uppercase">
                  <tr>
                    <th className="py-3 px-4 font-bold">Student ID</th>
                    <th className="py-3 px-4 font-bold">Student Name</th>
                    <th className="py-3 px-4 font-bold">Batch</th>
                    <th className="py-3 px-4 font-bold">Attendance</th>
                    <th className="py-3 px-4 font-bold">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loadingDaily ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-zinc-400">
                        Loading attendance sheet...
                      </td>
                    </tr>
                  ) : dailyData.records.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-zinc-500 font-medium">
                        No Data Available
                      </td>
                    </tr>
                  ) : (
                    dailyData.records.map((r) => {
                      const st = draftStatuses[r.student_id] || "Unmarked";
                      return (
                        <tr key={r.student_id} className="hover:bg-zinc-50">
                          <td className="py-3 px-4 font-mono text-xs font-bold text-red-600">
                            {r.student_code}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-bold text-zinc-950">{r.name}</p>
                            <p className="text-xs text-zinc-500">{r.belt_rank}</p>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-zinc-100 text-zinc-800">
                              {r.batch_name}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => markSingleInstant(r.student_id, "Present")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  st === "Present"
                                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                    : "bg-white text-zinc-700 border-zinc-300 hover:border-emerald-500 hover:text-emerald-700"
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                Present
                              </button>
                              <button
                                type="button"
                                onClick={() => markSingleInstant(r.student_id, "Absent")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  st === "Absent"
                                    ? "bg-red-600 text-white border-red-600 shadow-xs"
                                    : "bg-white text-zinc-700 border-zinc-300 hover:border-red-500 hover:text-red-600"
                                }`}
                              >
                                <X className="w-3.5 h-3.5" />
                                Absent
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              value={draftRemarks[r.student_id] ?? ""}
                              onChange={(e) =>
                                setDraftRemarks((prev) => ({
                                  ...prev,
                                  [r.student_id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note..."
                              className="w-full max-w-xs px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs focus:outline-none focus:ring-2 focus:ring-red-600"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Monthly Summary Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white border border-zinc-200 p-4">
              <p className="text-xs font-semibold text-zinc-500 uppercase">Students</p>
              <p className="text-2xl font-black text-zinc-950 mt-1">
                {monthlyData.summary.students ?? 0}
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-zinc-200 p-4">
              <p className="text-xs font-semibold text-zinc-500 uppercase">Total Present</p>
              <p className="text-2xl font-black text-emerald-600 mt-1">
                {monthlyData.summary.total_present ?? 0}
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-zinc-200 p-4">
              <p className="text-xs font-semibold text-zinc-500 uppercase">Total Absent</p>
              <p className="text-2xl font-black text-red-600 mt-1">
                {monthlyData.summary.total_absent ?? 0}
              </p>
            </div>
            <div className="rounded-2xl bg-zinc-950 text-white p-4">
              <p className="text-xs font-semibold text-zinc-400 uppercase">Avg Attendance</p>
              <p className="text-2xl font-black text-white mt-1">
                {monthlyData.summary.average_pct ?? 0}%
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-zinc-950 text-white text-xs uppercase">
                  <tr>
                    <th className="py-3.5 px-4">Student ID</th>
                    <th className="py-3.5 px-4">Student Name</th>
                    <th className="py-3.5 px-4">Batch</th>
                    <th className="py-3.5 px-4 text-center">Present Days</th>
                    <th className="py-3.5 px-4 text-center">Absent Days</th>
                    <th className="py-3.5 px-4 text-center">Total Marked</th>
                    <th className="py-3.5 px-4">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loadingMonthly ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-zinc-400">
                        Calculating monthly report...
                      </td>
                    </tr>
                  ) : monthlyData.records.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-zinc-500 font-medium">
                        No Data Available
                      </td>
                    </tr>
                  ) : (
                    monthlyData.records.map((r) => (
                      <tr key={r.student_id} className="hover:bg-zinc-50">
                        <td className="py-3 px-4 font-mono text-xs font-bold text-red-600">
                          {r.student_code}
                        </td>
                        <td className="py-3 px-4 font-bold text-zinc-950">{r.name}</td>
                        <td className="py-3 px-4 text-zinc-600">{r.batch_name}</td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-700">
                          {r.present_days}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-red-600">
                          {r.absent_days}
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-zinc-700">
                          {r.total_marked}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-[140px]">
                            <div className="flex-1 h-2 rounded-full bg-zinc-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  r.attendance_pct >= 75
                                    ? "bg-emerald-600"
                                    : r.attendance_pct >= 50
                                    ? "bg-amber-500"
                                    : "bg-red-600"
                                }`}
                                style={{ width: `${r.attendance_pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-extrabold text-zinc-900 w-12 text-right">
                              {r.attendance_pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
