import React, { useCallback, useEffect, useState } from "react";
import {
  FileDown,
  FileSpreadsheet,
  Search,
  CalendarCheck,
  BarChart2,
  Wallet,
  AlertOctagon,
  Award,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { api } from "../api";
import { getCurrentMonthISO, getTodayISO } from "../utils/format";

const REPORT_TABS = [
  {
    id: "daily-attendance",
    label: "Daily Attendance",
    icon: CalendarCheck,
    usesDate: true,
  },
  {
    id: "monthly-attendance",
    label: "Monthly Attendance",
    icon: BarChart2,
    usesDate: false,
  },
  {
    id: "monthly-fees",
    label: "Monthly Fees Collection",
    icon: Wallet,
    usesDate: false,
  },
  {
    id: "pending-fees",
    label: "Pending Fees",
    icon: AlertOctagon,
    usesDate: false,
  },
  {
    id: "student-summary",
    label: "Student Performance & Summary",
    icon: Award,
    usesDate: false,
  },
];

function sanitizeForPdf(text) {
  return String(text ?? "").replace(/₹/g, "Rs. ");
}

export default function ReportsView({ batches, notify }) {
  const [reportType, setReportType] = useState("daily-attendance");
  const [attDate, setAttDate] = useState(getTodayISO());
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [batchId, setBatchId] = useState("");
  const [search, setSearch] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const activeTab = REPORT_TABS.find((t) => t.id === reportType) || REPORT_TABS[0];

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getReport(reportType, {
        date: attDate,
        month,
        batch_id: batchId,
        search,
      });
      setReport(data);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [reportType, attDate, month, batchId, search, notify]);

  useEffect(() => {
    const t = setTimeout(loadReport, 120);
    return () => clearTimeout(t);
  }, [loadReport]);

  const handleExportPdf = () => {
    if (!report) return;
    const doc = new jsPDF({
      orientation: report.columns.length > 6 ? "landscape" : "portrait",
      unit: "pt",
      format: "a4",
    });

    const academyName = sanitizeForPdf(
      report.academy?.academy_name || "Karate Academy"
    );
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header Banner
    doc.setFillColor(15, 15, 18);
    doc.rect(0, 0, pageWidth, 64, "F");
    doc.setFillColor(220, 38, 38);
    doc.rect(0, 64, pageWidth, 4, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(academyName.toUpperCase(), 36, 30);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(212, 212, 216);
    doc.text(
      `${sanitizeForPdf(report.title)}  |  ${sanitizeForPdf(report.subtitle)}`,
      36,
      49
    );

    // Summary KPIs
    let startY = 88;
    if (report.summary?.length) {
      doc.setTextColor(24, 24, 27);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      const summaryLine = report.summary
        .map((s) => `${sanitizeForPdf(s.label)}: ${sanitizeForPdf(s.value)}`)
        .join("     •     ");
      doc.text(summaryLine, 36, startY);
      startY += 18;
    }

    autoTable(doc, {
      startY,
      head: [report.columns.map(sanitizeForPdf)],
      body: report.rows.map((row) => row.map(sanitizeForPdf)),
      styles: {
        fontSize: 8.5,
        cellPadding: 6,
        textColor: [24, 24, 27],
      },
      headStyles: {
        fillColor: [220, 38, 38],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [249, 249, 251],
      },
      margin: { left: 36, right: 36 },
    });

    const periodTag = activeTab.usesDate ? attDate : month;
    doc.save(`${reportType}-${periodTag}.pdf`);
    notify("PDF report exported");
  };

  const handleExportExcel = async () => {
    try {
      const periodTag = activeTab.usesDate ? attDate : month;
      await api.downloadReportExcel(
        reportType,
        {
          date: attDate,
          month,
          batch_id: batchId,
          search,
        },
        `${reportType}-${periodTag}.xlsx`
      );
      notify("Excel (.xlsx) report downloaded");
    } catch (err) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Header + Export Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Academy Reports &amp; Exports
          </h2>
          <p className="text-xs text-zinc-500">
            Generate attendance, fee collection, pending dues, and student performance reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={!report}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-zinc-950 hover:bg-zinc-800 text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={!report}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-sm disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TABS.map((t) => {
          const Icon = t.icon;
          const active = reportType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportType(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                active
                  ? "bg-red-600 text-white border-red-600 shadow-sm"
                  : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
            {activeTab.usesDate ? "Report Date" : "Billing / Report Month"}
          </label>
          {activeTab.usesDate ? (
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

      {/* Summary KPIs */}
      {report?.summary?.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {report.summary.map((item, idx) => (
            <div
              key={item.label}
              className={`rounded-2xl p-4 border ${
                idx === 0
                  ? "bg-zinc-950 text-white border-zinc-800"
                  : "bg-white text-zinc-950 border-zinc-200"
              }`}
            >
              <p
                className={`text-[11px] font-bold uppercase ${
                  idx === 0 ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                {item.label}
              </p>
              <p className="text-2xl font-black mt-1">{item.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Report Data Table */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
          <div>
            <h3 className="font-extrabold text-sm text-zinc-950">
              {report?.title || activeTab.label}
            </h3>
            <p className="text-xs text-zinc-500">{report?.subtitle}</p>
          </div>
          <span className="text-xs font-semibold text-zinc-500">
            {report?.rows?.length ?? 0} rows
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-950 text-white text-xs uppercase">
              <tr>
                {(report?.columns || []).map((col) => (
                  <th key={col} className="py-3 px-4 font-semibold whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={Math.max(report?.columns?.length || 1, 1)}
                    className="py-10 text-center text-zinc-400"
                  >
                    Generating report...
                  </td>
                </tr>
              ) : !report?.rows?.length ? (
                <tr>
                  <td
                    colSpan={Math.max(report?.columns?.length || 1, 1)}
                    className="py-10 text-center text-zinc-500 font-medium"
                  >
                    No Data Available
                  </td>
                </tr>
              ) : (
                report.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-zinc-50">
                    {row.map((cell, cIdx) => {
                      const val = String(cell ?? "");
                      const isBad = val === "Absent" || val === "Pending" || val === "Needs Attention";
                      const isGood = val === "Present" || val === "Paid" || val === "Excellent";
                      return (
                        <td
                          key={cIdx}
                          className={`py-3 px-4 whitespace-nowrap ${
                            cIdx === 0 ? "font-mono text-xs font-bold text-red-600" : ""
                          }`}
                        >
                          {isBad ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                              {val}
                            </span>
                          ) : isGood ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                              {val}
                            </span>
                          ) : (
                            <span className={cIdx === 1 ? "font-bold text-zinc-950" : "text-zinc-700"}>
                              {val}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
