import React from "react";
import { Printer, Award, Shield, FileDown } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Modal from "./Modal";
import { formatDateNice } from "../utils/format";

const METHOD_LABELS = {
  drop_high_low_sum: "Drop High & Low (Sum of 3)",
  drop_high_low_avg: "Drop High & Low (Avg of 3)",
  all_sum: "Sum of All 5 Judges",
  all_avg: "Average of All 5 Judges",
};

export default function PrintableScorecardModal({
  open,
  onClose,
  type, // "kata" | "kumite"
  record,
  academy = {},
}) {
  if (!open || !record) return null;

  const academyName = academy.academy_name || "Karate Academy";

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();

    doc.setFillColor(12, 12, 15);
    doc.rect(0, 0, pageW, 70, "F");
    doc.setFillColor(220, 38, 38);
    doc.rect(0, 70, pageW, 4, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(academyName.toUpperCase(), 36, 32);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(212, 212, 216);
    doc.text(
      type === "kata"
        ? "OFFICIAL KATA COMPETITION SCORECARD"
        : "OFFICIAL KUMITE MATCH SCORECARD",
      36,
      52
    );

    if (type === "kata") {
      autoTable(doc, {
        startY: 96,
        head: [["Field", "Details"]],
        body: [
          ["Competition", record.competition_name],
          ["Student", `${record.student_name} (${record.student_code})`],
          ["Kata / Event", record.kata_name || "-"],
          ["Age Category", record.age_category],
          ["Belt Category", record.belt_category],
          ["Round", record.round_number],
          ["Date", formatDateNice(record.event_date)],
          ["Scoring Rule", METHOD_LABELS[record.scoring_method] || record.scoring_method],
        ],
        theme: "grid",
        headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255] },
        margin: { left: 36, right: 36 },
      });

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 18,
        head: [["Judge 1", "Judge 2", "Judge 3", "Judge 4", "Judge 5"]],
        body: [
          [
            Number(record.judge1).toFixed(2),
            Number(record.judge2).toFixed(2),
            Number(record.judge3).toFixed(2),
            Number(record.judge4).toFixed(2),
            Number(record.judge5).toFixed(2),
          ],
        ],
        theme: "grid",
        headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255] },
        styles: { halign: "center", fontSize: 11, fontStyle: "bold" },
        margin: { left: 36, right: 36 },
      });

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 18,
        head: [["Highest Score", "Lowest Score", "FINAL KATA SCORE"]],
        body: [
          [
            Number(record.highest_score).toFixed(2),
            Number(record.lowest_score).toFixed(2),
            Number(record.final_score).toFixed(2),
          ],
        ],
        theme: "grid",
        headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255] },
        styles: { halign: "center", fontSize: 13, fontStyle: "bold" },
        margin: { left: 36, right: 36 },
      });

      doc.save(`kata-scorecard-${record.student_code}-${record.round_number}.pdf`);
    } else {
      const winnerLabel =
        record.winner_corner === "Red"
          ? `RED CORNER — ${record.red_student_name} (${record.win_reason})`
          : record.winner_corner === "Blue"
          ? `BLUE CORNER — ${record.blue_student_name} (${record.win_reason})`
          : `DRAW (${record.win_reason})`;

      autoTable(doc, {
        startY: 96,
        head: [["Match Info", "Details"]],
        body: [
          ["Competition", record.competition_name],
          ["Division / Category", record.category || "-"],
          ["Round", record.round_number],
          ["Match Date", formatDateNice(record.match_date)],
          ["Senshu (1st Point)", record.senshu],
          ["Official Winner", winnerLabel],
        ],
        theme: "grid",
        headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255] },
        margin: { left: 36, right: 36 },
      });

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 18,
        head: [["Corner", "Competitor", "Yuko (1)", "Waza-ari (2)", "Ippon (3)", "Penalties", "Total Score"]],
        body: [
          [
            "RED (AKA)",
            `${record.red_student_name} (${record.red_student_code})`,
            record.red_yuko,
            record.red_wazaari,
            record.red_ippon,
            record.red_penalties,
            record.red_score,
          ],
          [
            "BLUE (AO)",
            `${record.blue_student_name} (${record.blue_student_code})`,
            record.blue_yuko,
            record.blue_wazaari,
            record.blue_ippon,
            record.blue_penalties,
            record.blue_score,
          ],
        ],
        theme: "grid",
        headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255] },
        styles: { halign: "center", fontSize: 9.5 },
        margin: { left: 36, right: 36 },
      });

      doc.save(`kumite-scorecard-${record.competition_name}-${record.round_number}.pdf`);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={type === "kata" ? "Official Kata Scorecard" : "Official Kumite Match Scorecard"}
      subtitle={record.competition_name}
      maxWidth="max-w-2xl"
    >
      <div id="printable-scorecard" className="bg-white text-zinc-950">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-zinc-950">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-zinc-950 text-white flex items-center justify-center border-2 border-red-600">
              <Shield className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <h2 className="text-lg font-black uppercase tracking-tight">
                {academyName}
              </h2>
              <p className="text-xs font-bold uppercase tracking-wider text-red-600">
                {type === "kata" ? "Kata Competition Scorecard" : "Kumite Match Official Sheet"}
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-zinc-600">
            <p className="font-bold text-zinc-950 text-sm">{record.competition_name}</p>
            <p>Round: <span className="font-semibold text-zinc-900">{record.round_number}</span></p>
            <p>Date: {formatDateNice(type === "kata" ? record.event_date : record.match_date)}</p>
          </div>
        </div>

        {type === "kata" ? (
          <div className="py-5 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-zinc-50 p-4 rounded-xl border border-zinc-200">
              <div>
                <p className="text-[11px] font-bold uppercase text-zinc-400">Competitor</p>
                <p className="font-extrabold text-zinc-950">{record.student_name}</p>
                <p className="font-mono text-xs text-red-600 font-bold">{record.student_code}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-zinc-400">Age Category</p>
                <p className="font-bold">{record.age_category}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-zinc-400">Belt Category</p>
                <p className="font-bold">{record.belt_category}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-zinc-400">Kata Performed</p>
                <p className="font-bold">{record.kata_name || "-"}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-zinc-500 mb-2">
                Panel of 5 Judges • {METHOD_LABELS[record.scoring_method] || record.scoring_method}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {[record.judge1, record.judge2, record.judge3, record.judge4, record.judge5].map(
                  (score, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-zinc-200 text-center bg-white"
                    >
                      <p className="text-[11px] font-bold uppercase text-zinc-500">
                        Judge {idx + 1}
                      </p>
                      <p className="text-xl font-black text-zinc-950 mt-1">
                        {Number(score).toFixed(2)}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-zinc-100 border border-zinc-200 text-center">
                <p className="text-[11px] font-bold uppercase text-zinc-500">Highest Score</p>
                <p className="text-2xl font-black text-emerald-700 mt-1">
                  {Number(record.highest_score).toFixed(2)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-zinc-100 border border-zinc-200 text-center">
                <p className="text-[11px] font-bold uppercase text-zinc-500">Lowest Score</p>
                <p className="text-2xl font-black text-zinc-700 mt-1">
                  {Number(record.lowest_score).toFixed(2)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-zinc-950 text-white border-b-4 border-red-600 text-center">
                <p className="text-[11px] font-bold uppercase text-red-400">Final Kata Score</p>
                <p className="text-3xl font-black mt-1">
                  {Number(record.final_score).toFixed(2)}
                </p>
              </div>
            </div>

            {record.notes && (
              <p className="text-xs text-zinc-600">
                <span className="font-bold">Notes:</span> {record.notes}
              </p>
            )}
          </div>
        ) : (
          <div className="py-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-red-600 text-white">
                <p className="text-[11px] font-bold uppercase tracking-widest text-red-100">
                  Red Corner (AKA)
                </p>
                <p className="text-lg font-black mt-0.5">{record.red_student_name}</p>
                <p className="text-xs font-mono text-red-100">{record.red_student_code}</p>
                <p className="text-4xl font-black mt-3">{record.red_score}</p>
                <p className="text-xs mt-2 text-red-100">
                  Yuko: {record.red_yuko} • Waza-ari: {record.red_wazaari} • Ippon: {record.red_ippon} • Penalties: {record.red_penalties}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-blue-600 text-white">
                <p className="text-[11px] font-bold uppercase tracking-widest text-blue-100">
                  Blue Corner (AO)
                </p>
                <p className="text-lg font-black mt-0.5">{record.blue_student_name}</p>
                <p className="text-xs font-mono text-blue-100">{record.blue_student_code}</p>
                <p className="text-4xl font-black mt-3">{record.blue_score}</p>
                <p className="text-xs mt-2 text-blue-100">
                  Yuko: {record.blue_yuko} • Waza-ari: {record.blue_wazaari} • Ippon: {record.blue_ippon} • Penalties: {record.blue_penalties}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-zinc-950 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-amber-400" />
                <div>
                  <p className="text-[11px] uppercase text-zinc-400 font-bold">Official Result</p>
                  <p className="text-base font-black">
                    {record.winner_corner === "Red"
                      ? `Winner: ${record.red_student_name} (Red Corner)`
                      : record.winner_corner === "Blue"
                      ? `Winner: ${record.blue_student_name} (Blue Corner)`
                      : "Match Drawn"}
                  </p>
                </div>
              </div>
              <div className="text-right text-xs text-zinc-300">
                <p>Reason: <b>{record.win_reason}</b></p>
                <p>Category: <b>{record.category || "Open"}</b> • Senshu: <b>{record.senshu}</b></p>
              </div>
            </div>
          </div>
        )}

        <div className="pt-5 border-t border-dashed border-zinc-300 flex items-end justify-between text-xs text-zinc-500">
          <span>{academyName} — Official Competition Record</span>
          <div className="text-right">
            <div className="w-36 border-b border-zinc-400 h-5 mb-1" />
            <span className="font-bold uppercase text-zinc-800">Chief Judge / Referee</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-zinc-100 no-print">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
        >
          Close
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white bg-zinc-950 hover:bg-zinc-800 cursor-pointer"
        >
          <FileDown className="w-4 h-4" />
          Download PDF
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print Scorecard
        </button>
      </div>
    </Modal>
  );
}
