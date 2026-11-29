import React, { useCallback, useEffect, useState } from "react";
import {
  FileDown,
  Printer,
  Search,
  Trophy,
  Award,
  Swords,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { api } from "../../api";
import PrintableScorecardModal from "../../components/PrintableScorecardModal";
import { formatDateNice } from "../../utils/format";

export default function ScorecardReportsTab({ students = [], academy = {}, notify }) {
  const [subTab, setSubTab] = useState("competitions"); // competitions | kata | kumite
  const [studentId, setStudentId] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState({
    kata_history: [],
    kumite_history: [],
    competition_results: [],
  });
  const [loading, setLoading] = useState(true);
  const [printState, setPrintState] = useState({ open: false, type: "kata", record: null });

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getScorecardReports({
        student_id: studentId || undefined,
        search,
      });
      setData(res);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [studentId, search, notify]);

  useEffect(() => {
    const t = setTimeout(loadReports, 120);
    return () => clearTimeout(t);
  }, [loadReports]);

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const academyName = (data.academy?.academy_name || academy?.academy_name || "Karate Academy").toUpperCase();

    doc.setFillColor(12, 12, 15);
    doc.rect(0, 0, pageW, 64, "F");
    doc.setFillColor(220, 38, 38);
    doc.rect(0, 64, pageW, 4, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(academyName, 36, 30);

    let title = "Competition Results (Winners & Runner-ups)";
    let head = [];
    let body = [];

    if (subTab === "competitions") {
      head = [["Discipline", "Competition", "Division", "Date", "Participants", "Winner", "Winner Details", "Runner-Up", "Runner-Up Details"]];
      body = data.competition_results.map((r) => [
        r.discipline,
        r.competition_name,
        r.division,
        formatDateNice(r.event_date),
        r.participants,
        r.winner_name,
        r.winner_detail,
        r.runner_up_name,
        r.runner_up_detail,
      ]);
    } else if (subTab === "kata") {
      title = "Student-Wise Kata Score History";
      head = [["Student ID", "Student", "Competition", "Round", "Age / Belt", "J1-J5", "High", "Low", "Final Score", "Date"]];
      body = data.kata_history.map((k) => [
        k.student_code,
        k.student_name,
        k.competition_name,
        k.round_number,
        `${k.age_category} / ${k.belt_category}`,
        `${k.judge1}, ${k.judge2}, ${k.judge3}, ${k.judge4}, ${k.judge5}`,
        Number(k.highest_score).toFixed(2),
        Number(k.lowest_score).toFixed(2),
        Number(k.final_score).toFixed(2),
        formatDateNice(k.event_date),
      ]);
    } else {
      title = "Student-Wise Kumite Match History";
      head = [["Competition", "Category", "Round", "Red Corner (AKA)", "Score", "Blue Corner (AO)", "Winner", "Reason", "Date"]];
      body = data.kumite_history.map((m) => [
        m.competition_name,
        m.category || "-",
        m.round_number,
        `${m.red_student_name} (${m.red_student_code})`,
        `${m.red_score} - ${m.blue_score}`,
        `${m.blue_student_name} (${m.blue_student_code})`,
        m.winner_corner === "Red"
          ? m.red_student_name
          : m.winner_corner === "Blue"
          ? m.blue_student_name
          : "Draw",
        m.win_reason,
        formatDateNice(m.match_date),
      ]);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(212, 212, 216);
    doc.text(title, 36, 48);

    autoTable(doc, {
      startY: 84,
      head,
      body: body.length ? body : [["No Data Available"]],
      styles: { fontSize: 8.5, cellPadding: 6 },
      headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [249, 249, 251] },
      margin: { left: 36, right: 36 },
    });

    doc.save(`scorecard-${subTab}-report.pdf`);
    notify("Scorecard PDF report exported");
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab("competitions")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              subTab === "competitions"
                ? "bg-red-600 text-white border-red-600"
                : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
            }`}
          >
            <Trophy className="w-4 h-4" />
            Competition Results &amp; Winners ({data.competition_results.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("kata")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              subTab === "kata"
                ? "bg-red-600 text-white border-red-600"
                : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
            }`}
          >
            <Award className="w-4 h-4" />
            Kata Score History ({data.kata_history.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("kumite")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              subTab === "kumite"
                ? "bg-red-600 text-white border-red-600"
                : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
            }`}
          >
            <Swords className="w-4 h-4" />
            Kumite Match History ({data.kumite_history.length})
          </button>
        </div>

        <button
          type="button"
          onClick={exportPdf}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-zinc-950 hover:bg-zinc-800 text-white cursor-pointer"
        >
          <FileDown className="w-4 h-4 text-red-500" />
          Export Report to PDF
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
        >
          <option value="">All Registered Students</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.student_code} — {s.name}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by competition or student..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>
      </div>

      {/* Report Table */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {subTab === "competitions" && (
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-950 text-white text-xs uppercase">
                <tr>
                  <th className="py-3.5 px-4">Discipline</th>
                  <th className="py-3.5 px-4">Competition &amp; Division</th>
                  <th className="py-3.5 px-4 text-center">Participants</th>
                  <th className="py-3.5 px-4">Winner (1st)</th>
                  <th className="py-3.5 px-4">Runner-Up (2nd)</th>
                  <th className="py-3.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-zinc-400">
                      Loading competition standings...
                    </td>
                  </tr>
                ) : data.competition_results.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-zinc-500 font-medium">
                      No Data Available
                    </td>
                  </tr>
                ) : (
                  data.competition_results.map((c, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50">
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            c.discipline === "Kata"
                              ? "bg-zinc-950 text-white"
                              : "bg-red-600 text-white"
                          }`}
                        >
                          {c.discipline}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-zinc-950">{c.competition_name}</p>
                        <p className="text-xs text-zinc-500">{c.division}</p>
                      </td>
                      <td className="py-3 px-4 text-center font-bold">{c.participants}</td>
                      <td className="py-3 px-4">
                        <p className="font-extrabold text-emerald-700">{c.winner_name}</p>
                        <p className="text-xs text-zinc-500">{c.winner_detail}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-zinc-800">{c.runner_up_name}</p>
                        <p className="text-xs text-zinc-500">{c.runner_up_detail}</p>
                      </td>
                      <td className="py-3 px-4 text-zinc-600">
                        {formatDateNice(c.event_date)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {subTab === "kata" && (
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-950 text-white text-xs uppercase">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Competition &amp; Round</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-center">High / Low</th>
                  <th className="py-3.5 px-4 text-right">Final Score</th>
                  <th className="py-3.5 px-4 text-right">Printable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-zinc-400">
                      Loading Kata history...
                    </td>
                  </tr>
                ) : data.kata_history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-zinc-500 font-medium">
                      No Data Available
                    </td>
                  </tr>
                ) : (
                  data.kata_history.map((k) => (
                    <tr key={k.id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4">
                        <p className="font-bold text-zinc-950">{k.student_name}</p>
                        <p className="font-mono text-xs text-red-600 font-bold">{k.student_code}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-zinc-900">{k.competition_name}</p>
                        <p className="text-xs text-zinc-500">
                          {k.round_number} • {formatDateNice(k.event_date)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600">
                        {k.age_category} • {k.belt_category}
                      </td>
                      <td className="py-3 px-4 text-center text-xs">
                        <span className="font-bold text-emerald-700">
                          {Number(k.highest_score).toFixed(2)}
                        </span>{" "}
                        /{" "}
                        <span className="font-bold text-zinc-600">
                          {Number(k.lowest_score).toFixed(2)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-red-600">
                        {Number(k.final_score).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintState({ open: true, type: "kata", record: k })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-zinc-950 hover:bg-zinc-800 text-white cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {subTab === "kumite" && (
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-950 text-white text-xs uppercase">
                <tr>
                  <th className="py-3.5 px-4">Competition &amp; Round</th>
                  <th className="py-3.5 px-4">Red (AKA) vs Blue (AO)</th>
                  <th className="py-3.5 px-4 text-center">Score</th>
                  <th className="py-3.5 px-4">Winner</th>
                  <th className="py-3.5 px-4 text-right">Printable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-zinc-400">
                      Loading Kumite history...
                    </td>
                  </tr>
                ) : data.kumite_history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-zinc-500 font-medium">
                      No Data Available
                    </td>
                  </tr>
                ) : (
                  data.kumite_history.map((m) => (
                    <tr key={m.id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4">
                        <p className="font-bold text-zinc-950">{m.competition_name}</p>
                        <p className="text-xs text-zinc-500">
                          {m.round_number} • {formatDateNice(m.match_date)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-bold text-red-600">{m.red_student_name}</span>
                        <span className="mx-1.5 text-zinc-400">vs</span>
                        <span className="font-bold text-blue-600">{m.blue_student_name}</span>
                      </td>
                      <td className="py-3 px-4 text-center font-black">
                        <span className="text-red-600">{m.red_score}</span>
                        <span className="mx-1 text-zinc-400">-</span>
                        <span className="text-blue-600">{m.blue_score}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-zinc-900">
                          {m.winner_corner === "Red"
                            ? m.red_student_name
                            : m.winner_corner === "Blue"
                            ? m.blue_student_name
                            : "Draw"}
                        </span>
                        <p className="text-xs text-zinc-500">{m.win_reason}</p>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintState({ open: true, type: "kumite", record: m })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-zinc-950 hover:bg-zinc-800 text-white cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <PrintableScorecardModal
        open={printState.open}
        onClose={() => setPrintState({ open: false, type: "kata", record: null })}
        type={printState.type}
        record={printState.record}
        academy={data.academy || academy}
      />
    </div>
  );
}
