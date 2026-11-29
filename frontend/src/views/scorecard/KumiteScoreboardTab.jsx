import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Save,
  Printer,
  Edit2,
  Trash2,
  Search,
  Trophy,
  SlidersHorizontal,
  AlertTriangle,
  Plus,
  Minus,
  Flag,
} from "lucide-react";
import { api } from "../../api";
import ConfirmDialog from "../../components/ConfirmDialog";
import PrintableScorecardModal from "../../components/PrintableScorecardModal";
import { formatDateNice, getTodayISO } from "../../utils/format";

const PENALTY_LABELS = ["C1", "C2", "C3", "HC", "H"];

function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export default function KumiteScoreboardTab({
  students = [],
  config,
  academy,
  onOpenConfig,
  notify,
}) {
  const defaultDuration = config?.kumite_default_duration ?? 120;
  const mercySpread = config?.kumite_mercy_spread ?? 8;
  const maxPenalties = config?.kumite_max_penalties ?? 4;
  const useSenshu = config?.kumite_use_senshu ?? true;

  // Match setup & state
  const [editingId, setEditingId] = useState(null);
  const [competitionName, setCompetitionName] = useState("");
  const [category, setCategory] = useState("");
  const [roundNumber, setRoundNumber] = useState("Round 1");
  const [matchDate, setMatchDate] = useState(getTodayISO());
  const [redStudentId, setRedStudentId] = useState("");
  const [blueStudentId, setBlueStudentId] = useState("");
  const [notes, setNotes] = useState("");

  // Clock
  const [durationSec, setDurationSec] = useState(defaultDuration);
  const [timeLeft, setTimeLeft] = useState(defaultDuration);
  const [running, setRunning] = useState(false);

  // Scores & breakdowns
  const [redCounts, setRedCounts] = useState({ yuko: 0, wazaari: 0, ippon: 0 });
  const [blueCounts, setBlueCounts] = useState({ yuko: 0, wazaari: 0, ippon: 0 });
  const [redPenalties, setRedPenalties] = useState(0);
  const [bluePenalties, setBluePenalties] = useState(0);
  const [senshu, setSenshu] = useState("None"); // None | Red | Blue
  const [hanteiWinner, setHanteiWinner] = useState("Draw"); // used only when tied at 00:00 without Senshu
  const [confirmOnAdd, setConfirmOnAdd] = useState(false);

  // Confirmation modal state for Add / Subtract / Reset
  const [pendingAction, setPendingAction] = useState(null);

  // History
  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [search, setSearch] = useState("");
  const [winnerFilter, setWinnerFilter] = useState("All");
  const [saving, setSaving] = useState(false);

  const [printMatch, setPrintMatch] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const redScore =
    redCounts.yuko * 1 + redCounts.wazaari * 2 + redCounts.ippon * 3;
  const blueScore =
    blueCounts.yuko * 1 + blueCounts.wazaari * 2 + blueCounts.ippon * 3;

  // Sync default duration when not mid-match
  useEffect(() => {
    if (!running && !editingId && timeLeft === durationSec && redScore === 0 && blueScore === 0) {
      setDurationSec(defaultDuration);
      setTimeLeft(defaultDuration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultDuration]);

  // Countdown interval
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);

  // Automatic Winner Engine
  const matchOutcome = useMemo(() => {
    if (redPenalties >= maxPenalties) {
      return {
        winner: "Blue",
        reason: "Hansoku (Red Disqualified)",
        decided: true,
      };
    }
    if (bluePenalties >= maxPenalties) {
      return {
        winner: "Red",
        reason: "Hansoku (Blue Disqualified)",
        decided: true,
      };
    }
    if (mercySpread > 0 && redScore - blueScore >= mercySpread) {
      return {
        winner: "Red",
        reason: `${mercySpread}-Point Spread (Kachi)`,
        decided: true,
      };
    }
    if (mercySpread > 0 && blueScore - redScore >= mercySpread) {
      return {
        winner: "Blue",
        reason: `${mercySpread}-Point Spread (Kachi)`,
        decided: true,
      };
    }

    if (redScore > blueScore) {
      return {
        winner: "Red",
        reason: timeLeft === 0 ? "Points (Full Time)" : "Leading on Points",
        decided: timeLeft === 0,
      };
    }
    if (blueScore > redScore) {
      return {
        winner: "Blue",
        reason: timeLeft === 0 ? "Points (Full Time)" : "Leading on Points",
        decided: timeLeft === 0,
      };
    }

    // Scores tied
    if (useSenshu && senshu !== "None") {
      return {
        winner: senshu,
        reason: "Senshu (First Unopposed Point)",
        decided: timeLeft === 0,
      };
    }

    if (timeLeft === 0 && hanteiWinner !== "Draw") {
      return {
        winner: hanteiWinner,
        reason: "Hantei (Referees' Decision)",
        decided: true,
      };
    }

    return {
      winner: "Draw",
      reason: timeLeft === 0 ? "Tied at Full Time" : "Match In Progress",
      decided: false,
    };
  }, [
    redScore,
    blueScore,
    redPenalties,
    bluePenalties,
    maxPenalties,
    mercySpread,
    useSenshu,
    senshu,
    timeLeft,
    hanteiWinner,
  ]);

  // Auto-stop clock when Mercy Spread or Hansoku DQ triggers
  useEffect(() => {
    if (
      running &&
      (redPenalties >= maxPenalties ||
        bluePenalties >= maxPenalties ||
        (mercySpread > 0 && Math.abs(redScore - blueScore) >= mercySpread))
    ) {
      setRunning(false);
    }
  }, [running, redScore, blueScore, redPenalties, bluePenalties, mercySpread, maxPenalties]);

  const loadMatches = useCallback(async () => {
    setLoadingMatches(true);
    try {
      const list = await api.getKumiteMatches({
        winner_corner: winnerFilter,
        search,
      });
      setMatches(list);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoadingMatches(false);
    }
  }, [winnerFilter, search, notify]);

  useEffect(() => {
    const t = setTimeout(loadMatches, 120);
    return () => clearTimeout(t);
  }, [loadMatches]);

  const executePointChange = (corner, type, delta) => {
    const isRed = corner === "Red";
    const setter = isRed ? setRedCounts : setBlueCounts;

    setter((prev) => {
      const nextVal = Math.max(0, prev[type] + delta);
      return { ...prev, [type]: nextVal };
    });

    if (delta > 0 && useSenshu && senshu === "None") {
      // Award Senshu automatically on first score if opponent is at 0
      const oppScore = isRed ? blueScore : redScore;
      if (oppScore === 0) {
        setSenshu(corner);
      }
    }
  };

  const requestPointChange = (corner, type, delta) => {
    const labelMap = { yuko: "Yuko (1 pt)", wazaari: "Waza-ari (2 pts)", ippon: "Ippon (3 pts)" };
    const currentCount = corner === "Red" ? redCounts[type] : blueCounts[type];

    if (delta < 0) {
      if (currentCount <= 0) {
        notify(`No ${labelMap[type]} points to subtract for ${corner} Corner`, "error");
        return;
      }
      setPendingAction({
        title: "Confirm Point Subtraction",
        message: `Subtract ${labelMap[type]} from ${corner} Corner?`,
        confirmText: "Subtract Points",
        run: () => executePointChange(corner, type, delta),
      });
      return;
    }

    if (confirmOnAdd) {
      setPendingAction({
        title: "Confirm Score Point",
        message: `Award ${labelMap[type]} to ${corner} Corner?`,
        confirmText: "Award Points",
        run: () => executePointChange(corner, type, delta),
      });
    } else {
      executePointChange(corner, type, delta);
    }
  };

  const requestPenaltyChange = (corner, delta) => {
    const cur = corner === "Red" ? redPenalties : bluePenalties;
    if (delta < 0) {
      if (cur <= 0) return;
      setPendingAction({
        title: "Confirm Penalty Removal",
        message: `Remove 1 penalty from ${corner} Corner?`,
        confirmText: "Remove Penalty",
        run: () => {
          if (corner === "Red") setRedPenalties((p) => Math.max(0, p - 1));
          else setBluePenalties((p) => Math.max(0, p - 1));
        },
      });
      return;
    }

    if (corner === "Red") setRedPenalties((p) => Math.min(maxPenalties, p + 1));
    else setBluePenalties((p) => Math.min(maxPenalties, p + 1));
  };

  const applyDurationPreset = (secs) => {
    setRunning(false);
    setDurationSec(secs);
    setTimeLeft(secs);
  };

  const resetScoreboard = (fullReset = false) => {
    setRunning(false);
    setTimeLeft(durationSec);
    setRedCounts({ yuko: 0, wazaari: 0, ippon: 0 });
    setBlueCounts({ yuko: 0, wazaari: 0, ippon: 0 });
    setRedPenalties(0);
    setBluePenalties(0);
    setSenshu("None");
    setHanteiWinner("Draw");
    if (fullReset) {
      setEditingId(null);
      setNotes("");
    }
  };

  const requestReset = () => {
    setPendingAction({
      title: "Reset Match Scoreboard",
      message: "Reset the timer, points, penalties, and Senshu for the current match?",
      confirmText: "Reset Match",
      run: () => resetScoreboard(false),
    });
  };

  const handleSaveMatch = async () => {
    if (!competitionName.trim()) {
      notify("Please enter a competition name", "error");
      return;
    }
    if (!redStudentId || !blueStudentId) {
      notify("Please select both Red Corner and Blue Corner students", "error");
      return;
    }
    if (redStudentId === blueStudentId) {
      notify("Red Corner and Blue Corner must be different students", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        competition_name: competitionName,
        category,
        round_number: roundNumber || "Round 1",
        red_student_id: Number(redStudentId),
        blue_student_id: Number(blueStudentId),
        red_score: redScore,
        blue_score: blueScore,
        red_yuko: redCounts.yuko,
        red_wazaari: redCounts.wazaari,
        red_ippon: redCounts.ippon,
        blue_yuko: blueCounts.yuko,
        blue_wazaari: blueCounts.wazaari,
        blue_ippon: blueCounts.ippon,
        red_penalties: redPenalties,
        blue_penalties: bluePenalties,
        senshu,
        duration_seconds: durationSec,
        elapsed_seconds: Math.max(0, durationSec - timeLeft),
        winner_corner: matchOutcome.winner,
        win_reason: matchOutcome.reason,
        match_date: matchDate,
        notes,
      };

      if (editingId) {
        await api.updateKumiteMatch(editingId, payload);
        notify("Kumite match result updated");
      } else {
        await api.createKumiteMatch(payload);
        notify("Kumite match result saved");
      }
      resetScoreboard(true);
      await loadMatches();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const loadMatchForEdit = (m) => {
    setRunning(false);
    setEditingId(m.id);
    setCompetitionName(m.competition_name);
    setCategory(m.category || "");
    setRoundNumber(m.round_number);
    setMatchDate(m.match_date);
    setRedStudentId(String(m.red_student_id));
    setBlueStudentId(String(m.blue_student_id));
    setDurationSec(m.duration_seconds);
    setTimeLeft(Math.max(0, m.duration_seconds - m.elapsed_seconds));
    setRedCounts({ yuko: m.red_yuko, wazaari: m.red_wazaari, ippon: m.red_ippon });
    setBlueCounts({ yuko: m.blue_yuko, wazaari: m.blue_wazaari, ippon: m.blue_ippon });
    setRedPenalties(m.red_penalties);
    setBluePenalties(m.blue_penalties);
    setSenshu(m.senshu || "None");
    setNotes(m.notes || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteMatch = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteKumiteMatch(deleteTarget.id);
      notify("Kumite match deleted");
      setDeleteTarget(null);
      await loadMatches();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const redStudent = students.find((s) => String(s.id) === String(redStudentId));
  const blueStudent = students.find((s) => String(s.id) === String(blueStudentId));
  const isAtoshiBaraku = timeLeft > 0 && timeLeft <= 15;

  return (
    <div className="space-y-6">
      {/* Match Setup Bar */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-900">
              {editingId ? "Editing Saved Kumite Match" : "Kumite Match Setup & Rules"}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmOnAdd}
                onChange={(e) => setConfirmOnAdd(e.target.checked)}
                className="accent-red-600 w-3.5 h-3.5"
              />
              Confirm before adding points
            </label>
            {onOpenConfig && (
              <button
                type="button"
                onClick={onOpenConfig}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-950 text-white hover:bg-zinc-800 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-red-500" />
                Rules (Spread: {mercySpread} • Max Pen: {maxPenalties})
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={competitionName}
            onChange={(e) => setCompetitionName(e.target.value)}
            placeholder="Competition Name *"
            className="px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category / Weight (e.g. -60kg)"
            className="px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          <input
            type="text"
            value={roundNumber}
            onChange={(e) => setRoundNumber(e.target.value)}
            placeholder="Round (e.g. Round 1 / Final)"
            className="px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          <input
            type="date"
            value={matchDate}
            onChange={(e) => setMatchDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          <div className="flex items-center gap-1.5">
            {[90, 120, 180].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => applyDurationPreset(sec)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  durationSec === sec
                    ? "bg-zinc-950 text-white border-zinc-950"
                    : "bg-zinc-50 text-zinc-700 border-zinc-300 hover:bg-zinc-100"
                }`}
              >
                {formatClock(sec)}
              </button>
            ))}
            <input
              type="number"
              min={15}
              max={1800}
              value={durationSec}
              onChange={(e) => {
                const v = Math.max(15, Number(e.target.value || 60));
                applyDurationPreset(v);
              }}
              title="Custom duration in seconds"
              className="w-16 px-2 py-2 rounded-xl border border-zinc-300 text-xs font-bold text-center"
            />
          </div>
        </div>
      </div>

      {/* LARGE ELECTRONIC SCOREBOARD */}
      <div className="rounded-3xl bg-zinc-950 text-white border-2 border-zinc-800 shadow-2xl overflow-hidden">
        {/* Top Electronic Status Strip */}
        <div className="px-6 py-3 bg-black/70 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-400">
            <span>{competitionName || "KUMITE ELECTRONIC SCOREBOARD"}</span>
            {category && <span className="text-zinc-600">•</span>}
            {category && <span className="text-zinc-300">{category}</span>}
            <span className="text-zinc-600">•</span>
            <span className="text-red-400">{roundNumber}</span>
          </div>

          {/* Live Winner Banner */}
          <div
            className={`inline-flex items-center gap-2 px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
              matchOutcome.winner === "Red"
                ? "bg-red-600 text-white"
                : matchOutcome.winner === "Blue"
                ? "bg-blue-600 text-white"
                : "bg-zinc-800 text-zinc-300"
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            {matchOutcome.winner === "Red"
              ? `RED ${matchOutcome.decided ? "WINS" : "LEADS"} (${matchOutcome.reason})`
              : matchOutcome.winner === "Blue"
              ? `BLUE ${matchOutcome.decided ? "WINS" : "LEADS"} (${matchOutcome.reason})`
              : matchOutcome.reason}
          </div>
        </div>

        {/* 3-Column Arena Grid: RED | CLOCK | BLUE */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* RED CORNER (AKA) */}
          <div className="kumite-corner lg:col-span-5 p-6 bg-gradient-to-br from-red-700 via-red-600 to-red-800 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="px-3 py-1 rounded-lg bg-black/30 text-xs font-black tracking-widest uppercase">
                  RED CORNER • AKA
                </span>
                {useSenshu && (
                  <button
                    type="button"
                    onClick={() => setSenshu((s) => (s === "Red" ? "None" : "Red"))}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black cursor-pointer border ${
                      senshu === "Red"
                        ? "bg-amber-400 text-zinc-950 border-amber-300"
                        : "bg-black/25 text-white/75 border-white/20 hover:bg-black/40"
                    }`}
                  >
                    <Flag className="w-3 h-3" />
                    SENSHU
                  </button>
                )}
              </div>

              <select
                value={redStudentId}
                onChange={(e) => setRedStudentId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/25 text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-white"
              >
                <option value="" className="text-zinc-900">
                  {students.length === 0
                    ? "No registered students"
                    : "Select Red Corner Student..."}
                </option>
                {students.map((s) => (
                  <option key={s.id} value={s.id} className="text-zinc-900">
                    {s.student_code} — {s.name}
                  </option>
                ))}
              </select>
              {redStudent && (
                <p className="text-xs text-red-100 mt-1 font-medium">
                  {redStudent.belt_rank} • {redStudent.batch_name}
                </p>
              )}
            </div>

            {/* Huge Red Score */}
            <div className="py-4 rounded-2xl bg-black/25 border border-white/15 text-center">
              <div className="text-7xl sm:text-8xl font-black tracking-tighter leading-none tabular-nums">
                {redScore}
              </div>
              <div className="flex items-center justify-center gap-4 mt-3 text-xs font-bold text-red-100">
                <span>Yuko: {redCounts.yuko}</span>
                <span>Waza-ari: {redCounts.wazaari}</span>
                <span>Ippon: {redCounts.ippon}</span>
              </div>
            </div>

            {/* Red Point Controls (Add & Subtract with Confirmation) */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => requestPointChange("Red", "yuko", 1)}
                  className="py-2.5 rounded-xl bg-white text-red-700 hover:bg-red-50 font-black text-xs sm:text-sm cursor-pointer shadow-sm"
                >
                  +1 Yuko
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Red", "wazaari", 1)}
                  className="py-2.5 rounded-xl bg-white text-red-700 hover:bg-red-50 font-black text-xs sm:text-sm cursor-pointer shadow-sm"
                >
                  +2 Waza-ari
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Red", "ippon", 1)}
                  className="py-2.5 rounded-xl bg-zinc-950 text-white hover:bg-zinc-900 font-black text-xs sm:text-sm cursor-pointer shadow-sm"
                >
                  +3 Ippon
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => requestPointChange("Red", "yuko", -1)}
                  className="py-1.5 rounded-lg bg-black/30 hover:bg-black/45 text-white/90 text-xs font-bold cursor-pointer"
                >
                  -1 Yuko
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Red", "wazaari", -1)}
                  className="py-1.5 rounded-lg bg-black/30 hover:bg-black/45 text-white/90 text-xs font-bold cursor-pointer"
                >
                  -2 Waza-ari
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Red", "ippon", -1)}
                  className="py-1.5 rounded-lg bg-black/30 hover:bg-black/45 text-white/90 text-xs font-bold cursor-pointer"
                >
                  -3 Ippon
                </button>
              </div>
            </div>

            {/* Red Penalties */}
            <div className="pt-2 border-t border-white/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase mr-1">Penalties:</span>
                {PENALTY_LABELS.slice(0, maxPenalties).map((lbl, idx) => (
                  <span
                    key={lbl}
                    className={`px-2 py-0.5 rounded text-[11px] font-black ${
                      idx < redPenalties
                        ? "bg-amber-400 text-zinc-950"
                        : "bg-black/30 text-white/40"
                    }`}
                  >
                    {lbl}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => requestPenaltyChange("Red", -1)}
                  className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 cursor-pointer"
                  title="Remove penalty"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => requestPenaltyChange("Red", 1)}
                  className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 cursor-pointer"
                  title="Add penalty"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* CENTER MATCH TIMER & CONTROLS */}
          <div className="lg:col-span-2 p-6 bg-zinc-950 flex flex-col items-center justify-center gap-5 border-y lg:border-y-0 lg:border-x border-zinc-800">
            <div className="text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400 mb-2">
                Match Clock
              </p>
              <div
                className={`text-5xl xl:text-6xl font-black font-mono tracking-tight tabular-nums px-4 py-3 rounded-2xl border-2 ${
                  timeLeft === 0
                    ? "text-red-500 border-red-600 bg-red-950/30"
                    : isAtoshiBaraku
                    ? "text-amber-400 border-amber-500 bg-amber-950/20 animate-pulse"
                    : "text-white border-zinc-800 bg-zinc-900"
                }`}
              >
                {formatClock(timeLeft)}
              </div>
              {isAtoshiBaraku && (
                <p className="text-[11px] font-extrabold text-amber-400 uppercase mt-2 tracking-wider">
                  Atoshi Baraku (15s)
                </p>
              )}
              {timeLeft === 0 && (
                <p className="text-xs font-black text-red-500 uppercase mt-2 tracking-wider">
                  YAME • TIME UP
                </p>
              )}
            </div>

            {/* Start / Pause / Reset */}
            <div className="w-full space-y-2">
              {!running ? (
                <button
                  type="button"
                  onClick={() => {
                    if (timeLeft === 0) setTimeLeft(durationSec);
                    setRunning(true);
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Timer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRunning(false)}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Pause className="w-4 h-4 fill-current" />
                  Pause Timer
                </button>
              )}

              <button
                type="button"
                onClick={requestReset}
                className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Match
              </button>
            </div>

            {/* Hantei Tie-breaker if tied at 00:00 */}
            {timeLeft === 0 && redScore === blueScore && (!useSenshu || senshu === "None") && (
              <div className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-center space-y-2">
                <p className="text-[11px] font-bold uppercase text-zinc-400">
                  Hantei Decision
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {["Red", "Draw", "Blue"].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setHanteiWinner(opt)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        hanteiWinner === opt
                          ? opt === "Red"
                            ? "bg-red-600 text-white"
                            : opt === "Blue"
                            ? "bg-blue-600 text-white"
                            : "bg-white text-zinc-950"
                          : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* BLUE CORNER (AO) */}
          <div className="kumite-corner lg:col-span-5 p-6 bg-gradient-to-br from-blue-700 via-blue-600 to-blue-800 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="px-3 py-1 rounded-lg bg-black/30 text-xs font-black tracking-widest uppercase">
                  BLUE CORNER • AO
                </span>
                {useSenshu && (
                  <button
                    type="button"
                    onClick={() => setSenshu((s) => (s === "Blue" ? "None" : "Blue"))}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black cursor-pointer border ${
                      senshu === "Blue"
                        ? "bg-amber-400 text-zinc-950 border-amber-300"
                        : "bg-black/25 text-white/75 border-white/20 hover:bg-black/40"
                    }`}
                  >
                    <Flag className="w-3 h-3" />
                    SENSHU
                  </button>
                )}
              </div>

              <select
                value={blueStudentId}
                onChange={(e) => setBlueStudentId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/25 text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-white"
              >
                <option value="" className="text-zinc-900">
                  {students.length === 0
                    ? "No registered students"
                    : "Select Blue Corner Student..."}
                </option>
                {students.map((s) => (
                  <option key={s.id} value={s.id} className="text-zinc-900">
                    {s.student_code} — {s.name}
                  </option>
                ))}
              </select>
              {blueStudent && (
                <p className="text-xs text-blue-100 mt-1 font-medium">
                  {blueStudent.belt_rank} • {blueStudent.batch_name}
                </p>
              )}
            </div>

            {/* Huge Blue Score */}
            <div className="py-4 rounded-2xl bg-black/25 border border-white/15 text-center">
              <div className="text-7xl sm:text-8xl font-black tracking-tighter leading-none tabular-nums">
                {blueScore}
              </div>
              <div className="flex items-center justify-center gap-4 mt-3 text-xs font-bold text-blue-100">
                <span>Yuko: {blueCounts.yuko}</span>
                <span>Waza-ari: {blueCounts.wazaari}</span>
                <span>Ippon: {blueCounts.ippon}</span>
              </div>
            </div>

            {/* Blue Point Controls */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => requestPointChange("Blue", "yuko", 1)}
                  className="py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-black text-xs sm:text-sm cursor-pointer shadow-sm"
                >
                  +1 Yuko
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Blue", "wazaari", 1)}
                  className="py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-black text-xs sm:text-sm cursor-pointer shadow-sm"
                >
                  +2 Waza-ari
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Blue", "ippon", 1)}
                  className="py-2.5 rounded-xl bg-zinc-950 text-white hover:bg-zinc-900 font-black text-xs sm:text-sm cursor-pointer shadow-sm"
                >
                  +3 Ippon
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => requestPointChange("Blue", "yuko", -1)}
                  className="py-1.5 rounded-lg bg-black/30 hover:bg-black/45 text-white/90 text-xs font-bold cursor-pointer"
                >
                  -1 Yuko
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Blue", "wazaari", -1)}
                  className="py-1.5 rounded-lg bg-black/30 hover:bg-black/45 text-white/90 text-xs font-bold cursor-pointer"
                >
                  -2 Waza-ari
                </button>
                <button
                  type="button"
                  onClick={() => requestPointChange("Blue", "ippon", -1)}
                  className="py-1.5 rounded-lg bg-black/30 hover:bg-black/45 text-white/90 text-xs font-bold cursor-pointer"
                >
                  -3 Ippon
                </button>
              </div>
            </div>

            {/* Blue Penalties */}
            <div className="pt-2 border-t border-white/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold uppercase mr-1">Penalties:</span>
                {PENALTY_LABELS.slice(0, maxPenalties).map((lbl, idx) => (
                  <span
                    key={lbl}
                    className={`px-2 py-0.5 rounded text-[11px] font-black ${
                      idx < bluePenalties
                        ? "bg-amber-400 text-zinc-950"
                        : "bg-black/30 text-white/40"
                    }`}
                  >
                    {lbl}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => requestPenaltyChange("Blue", -1)}
                  className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 cursor-pointer"
                  title="Remove penalty"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => requestPenaltyChange("Blue", 1)}
                  className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 cursor-pointer"
                  title="Add penalty"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Save Strip */}
        <div className="px-6 py-4 bg-zinc-900 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Match remarks (optional)..."
            className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          {students.length < 2 && (
            <span className="text-xs text-amber-400 flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="w-4 h-4" />
              Register at least 2 students in Students menu to save a match
            </span>
          )}
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={() => resetScoreboard(true)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveMatch}
              disabled={saving || students.length < 2}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 cursor-pointer shadow-sm"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : editingId ? "Update Match Result" : "Save Match Result"}
            </button>
          </div>
        </div>
      </div>

      {/* Saved Kumite Match History */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3 bg-zinc-50">
          <div>
            <h3 className="text-base font-extrabold text-zinc-950">
              Kumite Match History
            </h3>
            <p className="text-xs text-zinc-500">
              Saved bouts, corner scores, penalties, and official winners
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={winnerFilter}
              onChange={(e) => setWinnerFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-zinc-300 text-xs font-semibold bg-white"
            >
              <option value="All">All Results</option>
              <option value="Red">Red Corner Wins</option>
              <option value="Blue">Blue Corner Wins</option>
              <option value="Draw">Draws</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search competitor, event..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-zinc-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-950 text-white text-xs uppercase">
              <tr>
                <th className="py-3 px-4">Competition &amp; Round</th>
                <th className="py-3 px-4">Red Corner (AKA)</th>
                <th className="py-3 px-4 text-center">Score</th>
                <th className="py-3 px-4">Blue Corner (AO)</th>
                <th className="py-3 px-4">Winner</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loadingMatches ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-400">
                    Loading match history...
                  </td>
                </tr>
              ) : matches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500 font-medium">
                    No Data Available
                  </td>
                </tr>
              ) : (
                matches.map((m) => (
                  <tr key={m.id} className="hover:bg-zinc-50">
                    <td className="py-3 px-4">
                      <p className="font-bold text-zinc-950">{m.competition_name}</p>
                      <p className="text-xs text-zinc-500">
                        {m.category ? `${m.category} • ` : ""}{m.round_number} • {formatDateNice(m.match_date)}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-red-600">{m.red_student_name}</p>
                      <p className="text-xs text-zinc-500">
                        {m.red_student_code} • Pen: {m.red_penalties}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span className="font-black text-base text-red-600">{m.red_score}</span>
                      <span className="mx-1.5 text-zinc-400 font-bold">:</span>
                      <span className="font-black text-base text-blue-600">{m.blue_score}</span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-blue-600">{m.blue_student_name}</p>
                      <p className="text-xs text-zinc-500">
                        {m.blue_student_code} • Pen: {m.blue_penalties}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          m.winner_corner === "Red"
                            ? "bg-red-100 text-red-700"
                            : m.winner_corner === "Blue"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-zinc-200 text-zinc-700"
                        }`}
                      >
                        {m.winner_corner === "Red"
                          ? m.red_student_name
                          : m.winner_corner === "Blue"
                          ? m.blue_student_name
                          : "Draw"}
                      </span>
                      <p className="text-[11px] text-zinc-500 mt-0.5">{m.win_reason}</p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintMatch(m)}
                          title="Print Match Scorecard"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => loadMatchForEdit(m)}
                          title="Load / Edit Match"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(m)}
                          title="Delete Match"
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

      {/* Confirmation dialog for Subtract/Add/Reset */}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={() => {
          pendingAction?.run?.();
          setPendingAction(null);
        }}
        title={pendingAction?.title || "Confirm"}
        message={pendingAction?.message || ""}
        confirmText={pendingAction?.confirmText || "Confirm"}
      />

      <PrintableScorecardModal
        open={Boolean(printMatch)}
        onClose={() => setPrintMatch(null)}
        type="kumite"
        record={printMatch}
        academy={academy}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteMatch}
        title="Delete Kumite Match"
        message={
          deleteTarget
            ? `Delete match "${deleteTarget.competition_name}" (${deleteTarget.red_student_name} vs ${deleteTarget.blue_student_name})?`
            : ""
        }
      />
    </div>
  );
}
