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
  ArrowLeftRight,
  ArrowLeft,
  Maximize2,
  Minimize2,
  Columns,
  HelpCircle,
  Plus,
  Minus,
} from "lucide-react";
import { api } from "../../api";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import PrintableScorecardModal from "../../components/PrintableScorecardModal";
import StudentAvatar from "../../components/StudentAvatar";
import { formatDateNice, getTodayISO } from "../../utils/format";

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
  screenMode = "normal",
  onChangeScreenMode,
  onOpenConfig,
  notify,
}) {
  const defaultDuration = config?.kumite_default_duration ?? 120;
  const defaultMercySpread = config?.kumite_mercy_spread ?? 8;
  const maxPenalties = config?.kumite_max_penalties ?? 4;
  const useSenshu = config?.kumite_use_senshu ?? true;

  // Match metadata
  const [editingId, setEditingId] = useState(null);
  const [competitionName, setCompetitionName] = useState("");
  const [category, setCategory] = useState("");
  const [roundNumber, setRoundNumber] = useState("Round 1");
  const [matchDate, setMatchDate] = useState(getTodayISO());
  const [redStudentId, setRedStudentId] = useState("");
  const [blueStudentId, setBlueStudentId] = useState("");
  const [notes, setNotes] = useState("");

  // Clock & gap (starts at 0 manually until preset or custom seconds are set)
  const [durationSec, setDurationSec] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [winningGap, setWinningGap] = useState(defaultMercySpread);

  // Scores, stacks, penalties & forfeit (Kiken)
  const [redCounts, setRedCounts] = useState({ yuko: 0, wazaari: 0, ippon: 0 });
  const [blueCounts, setBlueCounts] = useState({ yuko: 0, wazaari: 0, ippon: 0 });
  const [redStack, setRedStack] = useState([]);
  const [blueStack, setBlueStack] = useState([]);
  const [redPenalties, setRedPenalties] = useState(0); // 0..5 (1=1C, 2=2C, 3=3C, 4=HC, 5=H)
  const [bluePenalties, setBluePenalties] = useState(0);
  const [kikenCorner, setKikenCorner] = useState("None"); // None | Red | Blue
  const [senshu, setSenshu] = useState("None"); // None | Red | Blue
  const [hanteiWinner, setHanteiWinner] = useState("Draw");
  const [actionHistory, setActionHistory] = useState([]);

  const [confirmOnAdd, setConfirmOnAdd] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [localMode, setLocalMode] = useState(screenMode);
  const [helpOpen, setHelpOpen] = useState(false);

  const activeMode = onChangeScreenMode ? screenMode : localMode;
  const setScreenMode = onChangeScreenMode || setLocalMode;
  const isFullscreen = activeMode === "full";
  const isHalf = activeMode === "half";

  // Match history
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

  const redStudent = useMemo(
    () => students.find((s) => String(s.id) === String(redStudentId)) || null,
    [students, redStudentId]
  );
  const blueStudent = useMemo(
    () => students.find((s) => String(s.id) === String(blueStudentId)) || null,
    [students, blueStudentId]
  );

  useEffect(() => {
    setWinningGap(defaultMercySpread);
  }, [defaultMercySpread]);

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
    if (kikenCorner === "Red") {
      return { winner: "Blue", reason: "Kiken (Red Forfeit)", decided: true };
    }
    if (kikenCorner === "Blue") {
      return { winner: "Red", reason: "Kiken (Blue Forfeit)", decided: true };
    }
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
    if (winningGap > 0 && redScore - blueScore >= winningGap) {
      return {
        winner: "Red",
        reason: `Winning Gap (${winningGap} pts)`,
        decided: true,
      };
    }
    if (winningGap > 0 && blueScore - redScore >= winningGap) {
      return {
        winner: "Blue",
        reason: `Winning Gap (${winningGap} pts)`,
        decided: true,
      };
    }

    const isFullTime = durationSec > 0 && timeLeft === 0;

    if (redScore > blueScore) {
      return {
        winner: "Red",
        reason: isFullTime ? "Points (Full Time)" : "Leading on Points",
        decided: isFullTime,
      };
    }
    if (blueScore > redScore) {
      return {
        winner: "Blue",
        reason: isFullTime ? "Points (Full Time)" : "Leading on Points",
        decided: isFullTime,
      };
    }

    if (useSenshu && senshu !== "None") {
      return {
        winner: senshu,
        reason: "Senshu (First Point Advantage)",
        decided: isFullTime,
      };
    }

    if (isFullTime && hanteiWinner !== "Draw") {
      return {
        winner: hanteiWinner,
        reason: "Hantei (Referees' Decision)",
        decided: true,
      };
    }

    return {
      winner: "Draw",
      reason: isFullTime ? "Tied at Full Time" : "Ready / In Progress",
      decided: false,
    };
  }, [
    kikenCorner,
    redScore,
    blueScore,
    redPenalties,
    bluePenalties,
    maxPenalties,
    winningGap,
    useSenshu,
    senshu,
    durationSec,
    timeLeft,
    hanteiWinner,
  ]);

  useEffect(() => {
    if (
      running &&
      (kikenCorner !== "None" ||
        redPenalties >= maxPenalties ||
        bluePenalties >= maxPenalties ||
        (winningGap > 0 && Math.abs(redScore - blueScore) >= winningGap))
    ) {
      setRunning(false);
    }
  }, [
    running,
    kikenCorner,
    redScore,
    blueScore,
    redPenalties,
    bluePenalties,
    winningGap,
    maxPenalties,
  ]);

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

  const pushSnapshot = () => {
    setActionHistory((prev) => [
      ...prev.slice(-24),
      {
        redCounts: { ...redCounts },
        blueCounts: { ...blueCounts },
        redStack: [...redStack],
        blueStack: [...blueStack],
        redPenalties,
        bluePenalties,
        senshu,
        kikenCorner,
      },
    ]);
  };

  const handleUndoLast = () => {
    if (actionHistory.length === 0) {
      notify("Nothing to undo", "error");
      return;
    }
    const last = actionHistory[actionHistory.length - 1];
    setRedCounts(last.redCounts);
    setBlueCounts(last.blueCounts);
    setRedStack(last.redStack);
    setBlueStack(last.blueStack);
    setRedPenalties(last.redPenalties);
    setBluePenalties(last.bluePenalties);
    setSenshu(last.senshu);
    setKikenCorner(last.kikenCorner);
    setActionHistory((prev) => prev.slice(0, -1));
  };

  const executeAddPoint = (corner, type) => {
    pushSnapshot();
    const isRed = corner === "Red";
    const setter = isRed ? setRedCounts : setBlueCounts;
    const stackSetter = isRed ? setRedStack : setBlueStack;

    setter((prev) => ({ ...prev, [type]: prev[type] + 1 }));
    stackSetter((prev) => [...prev, type]);

    if (useSenshu && senshu === "None") {
      const oppScore = isRed ? blueScore : redScore;
      if (oppScore === 0) {
        setSenshu(corner);
      }
    }
  };

  const executeSubtractPoint = (corner) => {
    pushSnapshot();
    const isRed = corner === "Red";
    const stack = isRed ? redStack : blueStack;
    const counts = isRed ? redCounts : blueCounts;
    const setter = isRed ? setRedCounts : setBlueCounts;
    const stackSetter = isRed ? setRedStack : setBlueStack;

    if (stack.length > 0) {
      const lastType = stack[stack.length - 1];
      setter((prev) => ({ ...prev, [lastType]: Math.max(0, prev[lastType] - 1) }));
      stackSetter((prev) => prev.slice(0, -1));
      return;
    }

    // Fallback when loaded from history
    if (counts.yuko > 0) {
      setter((prev) => ({ ...prev, yuko: prev.yuko - 1 }));
    } else if (counts.wazaari > 0) {
      setter((prev) => ({ ...prev, wazaari: prev.wazaari - 1, yuko: prev.yuko + 1 }));
    } else if (counts.ippon > 0) {
      setter((prev) => ({ ...prev, ippon: prev.ippon - 1, wazaari: prev.wazaari + 1 }));
    }
  };

  const requestAddPoint = (corner, type) => {
    const labelMap = {
      yuko: "Yuko (+1)",
      wazaari: "Wazaari (+2)",
      ippon: "Ippon (+3)",
    };
    if (confirmOnAdd) {
      setPendingAction({
        title: "Confirm Score Point",
        message: `Award ${labelMap[type]} to ${corner === "Red" ? "AKA (Red)" : "AO (Blue)"}?`,
        confirmText: "Award Points",
        run: () => executeAddPoint(corner, type),
      });
    } else {
      executeAddPoint(corner, type);
    }
  };

  const requestSubtractLast = (corner) => {
    const score = corner === "Red" ? redScore : blueScore;
    if (score <= 0) {
      notify(`${corner === "Red" ? "AKA" : "AO"} has 0 points`, "error");
      return;
    }
    const stack = corner === "Red" ? redStack : blueStack;
    const lastType = stack[stack.length - 1];
    const ptsText =
      lastType === "ippon"
        ? "Ippon (-3 pts)"
        : lastType === "wazaari"
        ? "Wazaari (-2 pts)"
        : "1 point";

    setPendingAction({
      title: "Confirm Point Subtraction",
      message: `Subtract ${ptsText} from ${corner === "Red" ? "AKA (Red)" : "AO (Blue)"}?`,
      confirmText: "Subtract",
      run: () => executeSubtractPoint(corner),
    });
  };

  const setPenaltyLevel = (corner, level) => {
    pushSnapshot();
    const cur = corner === "Red" ? redPenalties : bluePenalties;
    // Clicking active level toggles it down by 1; otherwise sets to clicked level
    const nextVal = cur === level ? level - 1 : level;
    if (nextVal < cur) {
      setPendingAction({
        title: "Confirm Penalty Adjustment",
        message: `Reduce ${corner === "Red" ? "AKA (Red)" : "AO (Blue)"} penalty level to ${nextVal}?`,
        confirmText: "Update Penalty",
        run: () => {
          if (corner === "Red") setRedPenalties(nextVal);
          else setBluePenalties(nextVal);
        },
      });
      return;
    }
    if (corner === "Red") setRedPenalties(nextVal);
    else setBluePenalties(nextVal);
  };

  const handleToggleKiken = (corner) => {
    if (kikenCorner === corner) {
      setKikenCorner("None");
      return;
    }
    setPendingAction({
      title: "Confirm Kiken (Forfeit)",
      message: `Mark ${corner === "Red" ? "AKA (Red)" : "AO (Blue)"} as Kiken (Forfeit)? The opponent will win automatically.`,
      confirmText: "Confirm Kiken",
      run: () => {
        pushSnapshot();
        setKikenCorner(corner);
      },
    });
  };

  const handleSwapCorners = () => {
    setRedStudentId(blueStudentId);
    setBlueStudentId(redStudentId);
  };

  const adjustClock = (deltaSec) => {
    setTimeLeft((prev) => {
      const next = Math.max(0, Math.min(1800, prev + deltaSec));
      if (!running && next > durationSec) setDurationSec(next);
      return next;
    });
  };

  const applyDurationPreset = (secs) => {
    setRunning(false);
    setDurationSec(secs);
    setTimeLeft(secs);
  };

  const toggleTimer = () => {
    if (durationSec <= 0 && timeLeft <= 0) {
      notify("Please select a default time or enter manual time in seconds", "error");
      return;
    }
    if (timeLeft === 0) setTimeLeft(durationSec);
    setRunning((r) => !r);
  };

  const resetScoreboard = (fullReset = false) => {
    setRunning(false);
    setTimeLeft(durationSec);
    setRedCounts({ yuko: 0, wazaari: 0, ippon: 0 });
    setBlueCounts({ yuko: 0, wazaari: 0, ippon: 0 });
    setRedStack([]);
    setBlueStack([]);
    setRedPenalties(0);
    setBluePenalties(0);
    setKikenCorner("None");
    setSenshu("None");
    setHanteiWinner("Draw");
    setActionHistory([]);
    if (fullReset) {
      setEditingId(null);
      setNotes("");
    }
  };

  const requestReset = () => {
    setPendingAction({
      title: "Reset Match Scoreboard",
      message: "Reset the match timer, AKA & AO scores, penalties, and Senshu?",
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
      notify("Please select both AKA (Red) and AO (Blue) students", "error");
      return;
    }
    if (redStudentId === blueStudentId) {
      notify("AKA (Red) and AO (Blue) must be different students", "error");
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
    setRedStack([]);
    setBlueStack([]);
    setRedPenalties(m.red_penalties);
    setBluePenalties(m.blue_penalties);
    setKikenCorner("None");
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

  const isAtoshiBaraku = timeLeft > 0 && timeLeft <= 15;

  const renderPenaltyGrid = (corner) => {
    const isRed = corner === "Red";
    const penCount = isRed ? redPenalties : bluePenalties;
    const isSenshu = senshu === corner;

    const penItems = [
      { label: "1C", level: 1 },
      { label: "2C", level: 2 },
      { label: "3C", level: 3 },
      { label: "HC", level: 4 },
      { label: "H", level: 5 },
    ];

    return (
      <div className="grid grid-cols-3 border-2 border-yellow-400 bg-black">
        {penItems.map((item) => {
          const active = penCount >= item.level;
          const isH = item.label === "H";
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setPenaltyLevel(corner, item.level)}
              className={`${
                isHalf ? "h-11 text-base" : "h-14 sm:h-16 text-xl sm:text-2xl"
              } flex items-center justify-center font-extrabold border border-yellow-400/70 transition-colors cursor-pointer ${
                active
                  ? isH
                    ? "bg-red-600 text-white"
                    : "bg-yellow-400 text-black"
                  : isH
                  ? "bg-black text-yellow-400 hover:bg-zinc-900"
                  : "bg-black text-white hover:bg-zinc-900"
              }`}
              title={`Toggle penalty ${item.label}`}
            >
              {item.label}
            </button>
          );
        })}

        {/* Bottom-right cell: S (Senshu) */}
        <button
          type="button"
          onClick={() => {
            if (!useSenshu) return;
            pushSnapshot();
            setSenshu((s) => (s === corner ? "None" : corner));
          }}
          title="Toggle Senshu (First Unopposed Point)"
          className={`${
            isHalf ? "h-11 text-base" : "h-14 sm:h-16 text-xl sm:text-2xl"
          } flex items-center justify-center font-extrabold border border-yellow-400/70 transition-colors cursor-pointer ${
            isSenshu
              ? "bg-yellow-400 text-black"
              : "bg-black text-yellow-400 hover:bg-zinc-900"
          }`}
        >
          S
        </button>
      </div>
    );
  };

  const matchSetupPanel = (
    <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-900">
              {editingId ? "Editing Saved Kumite Match" : "Kumite Match Setup"}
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
                Rules Config
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 mr-1">
            Match Timer:
          </span>
          {[
            { sec: 45, label: "00:45" },
            { sec: 60, label: "01:00" },
            { sec: 120, label: "02:00" },
            { sec: 150, label: "02:30" },
          ].map((preset) => (
            <button
              key={preset.sec}
              type="button"
              onClick={() => applyDurationPreset(preset.sec)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                durationSec === preset.sec
                  ? "bg-zinc-950 text-white border-zinc-950"
                  : "bg-zinc-50 text-zinc-700 border-zinc-300 hover:bg-zinc-100"
              }`}
            >
              {preset.label}
            </button>
          ))}
          <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
            <span className="text-xs font-semibold text-zinc-500">Manual (sec):</span>
            <input
              type="number"
              min={0}
              max={1800}
              value={durationSec}
              onChange={(e) => {
                const raw = e.target.value;
                const v =
                  raw === ""
                    ? 0
                    : Math.max(0, Math.min(1800, Math.floor(Number(raw) || 0)));
                applyDurationPreset(v);
              }}
              title="Manual match time in seconds (starts at 0)"
              className="w-20 px-2.5 py-1.5 rounded-xl border border-zinc-300 text-xs font-bold text-center focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
        </div>
      </div>
  );

  const scoreboardPanel = (
      <div
        className={`kumite-corner bg-black text-white overflow-hidden shadow-2xl border-2 border-zinc-800 ${
          isFullscreen
            ? "fixed inset-0 z-[95] flex flex-col justify-between p-3 sm:p-6 overflow-y-auto"
            : "rounded-2xl"
        }`}
      >
        {/* Top Live Winner Banner & Screen Mode Controls */}
        <div className="px-4 py-2 bg-zinc-950 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-widest text-zinc-400">
            {competitionName || "KUMITE ELECTRONIC SCOREBOARD"}{" "}
            {category ? `• ${category}` : ""} • {roundNumber}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase ${
                matchOutcome.winner === "Red"
                  ? "bg-red-600 text-white"
                  : matchOutcome.winner === "Blue"
                  ? "bg-sky-500 text-white"
                  : "bg-zinc-800 text-zinc-300"
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              {matchOutcome.winner === "Red"
                ? `AKA ${matchOutcome.decided ? "WINS" : "LEADS"} (${matchOutcome.reason})`
                : matchOutcome.winner === "Blue"
                ? `AO ${matchOutcome.decided ? "WINS" : "LEADS"} (${matchOutcome.reason})`
                : matchOutcome.reason}
            </div>
            <button
              type="button"
              onClick={() => setScreenMode(isHalf ? "normal" : "half")}
              title="Toggle Half Screen Mode"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                isHalf
                  ? "bg-red-600 text-white"
                  : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
              }`}
            >
              <Columns className="w-3 h-3" />
              Half Screen
            </button>
            <button
              type="button"
              onClick={() => setScreenMode(isFullscreen ? "normal" : "full")}
              title={isFullscreen ? "Exit Full Screen (Esc)" : "Full Screen Scoreboard"}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                isFullscreen
                  ? "bg-red-600 text-white"
                  : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
              }`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3 h-3" />
                  Exit Full
                </>
              ) : (
                <>
                  <Maximize2 className="w-3 h-3" />
                  Full Screen
                </>
              )}
            </button>
          </div>
        </div>

        {/* UPPER ARENA: RED (AKA) | SWAP | BLUE (AO) */}
        <div className="relative grid grid-cols-1 md:grid-cols-2">
          {/* Center Swap Button */}
          <button
            type="button"
            onClick={handleSwapCorners}
            title="Swap AKA and AO students"
            className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-indigo-400 items-center justify-center shadow-xl cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          {/* LEFT HALF: AKA (RED) */}
          <div className={`bg-[#ff1e1e] flex items-stretch ${isHalf ? "p-2 gap-2" : "p-2.5 sm:p-3 gap-2.5 sm:gap-3"}`}>
            {/* Left Vertical Scoring Buttons */}
            <div className={`${isHalf ? "w-14 sm:w-16" : "w-20 sm:w-24"} flex flex-col gap-1.5 shrink-0`}>
              <button
                type="button"
                onClick={() => requestAddPoint("Red", "ippon")}
                className="flex-1 py-2.5 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer active:scale-95 transition-transform"
              >
                Ippon
              </button>
              <button
                type="button"
                onClick={() => requestAddPoint("Red", "wazaari")}
                className="flex-1 py-2.5 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer active:scale-95 transition-transform"
              >
                Wazaari
              </button>
              <button
                type="button"
                onClick={() => requestAddPoint("Red", "yuko")}
                className="flex-1 py-2.5 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer active:scale-95 transition-transform"
              >
                Yuko
              </button>
              <button
                type="button"
                onClick={() => requestSubtractLast("Red")}
                title="Subtract points (with confirmation)"
                className="flex-1 py-2 rounded-sm bg-black hover:bg-zinc-900 text-white font-black text-base cursor-pointer active:scale-95 transition-transform"
              >
                -
              </button>
            </div>

            {/* AKA Selector + Digital Score Box */}
            <div className="flex-1 flex flex-col gap-2 min-w-0">
              <div className="flex items-center gap-2">
                {redStudent && (
                  <StudentAvatar
                    name={redStudent.name}
                    photoUrl={redStudent.photo_url}
                    size="sm"
                    bgClass="bg-zinc-950 text-white"
                  />
                )}
                <span className="font-extrabold text-sm sm:text-base tracking-wide text-white shrink-0">
                  AKA
                </span>
                <select
                  value={redStudentId}
                  onChange={(e) => setRedStudentId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xs bg-white text-zinc-950 font-bold text-sm focus:outline-none"
                >
                  <option value="">
                    {students.length === 0 ? "AKA (No students)" : "Select AKA Student..."}
                  </option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.student_code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={`relative flex-1 ${isHalf ? "min-h-[135px] p-3" : "min-h-[165px] sm:min-h-[195px] p-4"} bg-black flex items-center justify-center`}>
                {/* Circular S (Senshu) Badge */}
                <button
                  type="button"
                  onClick={() => {
                    if (!useSenshu) return;
                    pushSnapshot();
                    setSenshu((s) => (s === "Red" ? "None" : "Red"));
                  }}
                  title="Senshu Indicator"
                  className={`absolute top-2.5 left-2.5 ${isHalf ? "w-9 h-9 text-base" : "w-11 h-11 sm:w-12 sm:h-12 text-xl"} rounded-full flex items-center justify-center font-bold transition-colors cursor-pointer ${
                    senshu === "Red"
                      ? "bg-yellow-400 text-black shadow-lg shadow-yellow-400/40"
                      : "bg-zinc-400 text-black/80"
                  }`}
                >
                  S
                </button>

                <span className={`font-scoreboard ${isHalf ? "text-6xl sm:text-7xl" : "text-8xl sm:text-9xl"} font-bold tracking-wider text-white tabular-nums leading-none`}>
                  {redScore}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT HALF: AO (BLUE) */}
          <div className={`bg-[#0095ff] flex items-stretch ${isHalf ? "p-2 gap-2" : "p-2.5 sm:p-3 gap-2.5 sm:gap-3"}`}>
            {/* AO Selector + Digital Score Box */}
            <div className="flex-1 flex flex-col gap-2 min-w-0">
              <div className="flex items-center gap-2">
                {blueStudent && (
                  <StudentAvatar
                    name={blueStudent.name}
                    photoUrl={blueStudent.photo_url}
                    size="sm"
                    bgClass="bg-zinc-950 text-white"
                  />
                )}
                <span className="font-extrabold text-sm sm:text-base tracking-wide text-white shrink-0">
                  AO
                </span>
                <select
                  value={blueStudentId}
                  onChange={(e) => setBlueStudentId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xs bg-white text-zinc-950 font-bold text-sm focus:outline-none"
                >
                  <option value="">
                    {students.length === 0 ? "AO (No students)" : "Select AO Student..."}
                  </option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.student_code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={`relative flex-1 ${isHalf ? "min-h-[135px] p-3" : "min-h-[165px] sm:min-h-[195px] p-4"} bg-black flex items-center justify-center`}>
                {/* Circular S (Senshu) Badge */}
                <button
                  type="button"
                  onClick={() => {
                    if (!useSenshu) return;
                    pushSnapshot();
                    setSenshu((s) => (s === "Blue" ? "None" : "Blue"));
                  }}
                  title="Senshu Indicator"
                  className={`absolute top-2.5 right-2.5 ${isHalf ? "w-9 h-9 text-base" : "w-11 h-11 sm:w-12 sm:h-12 text-xl"} rounded-full flex items-center justify-center font-bold transition-colors cursor-pointer ${
                    senshu === "Blue"
                      ? "bg-yellow-400 text-black shadow-lg shadow-yellow-400/40"
                      : "bg-zinc-400 text-black/80"
                  }`}
                >
                  S
                </button>

                <span className={`font-scoreboard ${isHalf ? "text-6xl sm:text-7xl" : "text-8xl sm:text-9xl"} font-bold tracking-wider text-white tabular-nums leading-none`}>
                  {blueScore}
                </span>
              </div>
            </div>

            {/* Right Vertical Scoring Buttons */}
            <div className={`${isHalf ? "w-14 sm:w-16" : "w-20 sm:w-24"} flex flex-col gap-1.5 shrink-0`}>
              <button
                type="button"
                onClick={() => requestAddPoint("Blue", "ippon")}
                className="flex-1 py-2.5 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer active:scale-95 transition-transform"
              >
                Ippon
              </button>
              <button
                type="button"
                onClick={() => requestAddPoint("Blue", "wazaari")}
                className="flex-1 py-2.5 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer active:scale-95 transition-transform"
              >
                Wazaari
              </button>
              <button
                type="button"
                onClick={() => requestAddPoint("Blue", "yuko")}
                className="flex-1 py-2.5 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer active:scale-95 transition-transform"
              >
                Yuko
              </button>
              <button
                type="button"
                onClick={() => requestSubtractLast("Blue")}
                title="Subtract points (with confirmation)"
                className="flex-1 py-2 rounded-sm bg-black hover:bg-zinc-900 text-white font-black text-base cursor-pointer active:scale-95 transition-transform"
              >
                -
              </button>
            </div>
          </div>
        </div>

        {/* LOWER CONSOLE: PENALTIES | K | - | CLOCK + WINNING GAP | + | K | PENALTIES */}
        <div className={`bg-black grid grid-cols-1 lg:grid-cols-12 items-stretch ${isHalf ? "p-2.5 gap-2" : "p-3 sm:p-4 gap-3"}`}>
          {/* Left AKA Penalty Grid */}
          <div className="lg:col-span-4">{renderPenaltyGrid("Red")}</div>

          {/* Center Clock & Utility Controls */}
          <div className="lg:col-span-4 flex items-stretch gap-1.5 sm:gap-2">
            {/* Left - and Yellow K */}
            <div className={`${isHalf ? "w-9 sm:w-10" : "w-12 sm:w-14"} flex flex-col gap-1.5 shrink-0`}>
              <button
                type="button"
                onClick={() => adjustClock(-10)}
                title="Subtract 10 seconds from clock"
                className="flex-1 bg-[#ff1e1e] hover:bg-red-500 text-white flex items-center justify-center font-black cursor-pointer"
              >
                <Minus className="w-6 h-6 stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={() => handleToggleKiken("Red")}
                title="Kiken (Red Forfeit)"
                className={`flex-1 font-extrabold text-xl flex items-center justify-center cursor-pointer transition-colors ${
                  kikenCorner === "Red"
                    ? "bg-white text-red-600 ring-2 ring-yellow-400"
                    : "bg-yellow-400 hover:bg-yellow-300 text-red-600"
                }`}
              >
                K
              </button>
            </div>

            {/* Center Digital Timer + Winning Gap + Icons */}
            <div className="flex-1 flex flex-col min-w-0">
              <button
                type="button"
                onClick={toggleTimer}
                title={running ? "Click to Pause Timer" : "Click to Start Timer"}
                className={`flex-1 py-2 px-3 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                  timeLeft === 0
                    ? "bg-red-900/80"
                    : isAtoshiBaraku
                    ? "bg-amber-700/80 animate-pulse"
                    : "bg-[#607d8b] hover:bg-[#6a8897]"
                }`}
              >
                <span className={`font-scoreboard ${isHalf ? "text-3xl sm:text-4xl" : "text-5xl sm:text-6xl"} font-bold tracking-wider text-white tabular-nums leading-none`}>
                  {formatClock(timeLeft)}
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-white/80">
                  {running ? (
                    <>
                      <Pause className="w-3 h-3" /> Running (Tap to Pause)
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" /> Paused (Tap to Start)
                    </>
                  )}
                </span>
              </button>

              {/* Winning Gap Bar */}
              <div className="bg-[#ff1e1e] py-1 px-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-white">
                <span>Winning Gap:</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={winningGap}
                  onChange={(e) => setWinningGap(Math.max(0, Number(e.target.value || 0)))}
                  className="w-11 bg-black/30 text-white text-center rounded px-1 py-0.5 font-extrabold focus:outline-none"
                />
              </div>

              {/* Bottom Icon Bar */}
              <div className="pt-2 flex items-center justify-around text-zinc-200">
                <button
                  type="button"
                  onClick={handleUndoLast}
                  title="Undo Last Point / Penalty"
                  className="p-1.5 rounded hover:bg-zinc-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={requestReset}
                  title="Reset Match"
                  className="p-1.5 rounded hover:bg-zinc-800 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleTimer}
                  title={running ? "Pause Clock" : "Start Clock"}
                  className="p-1.5 rounded hover:bg-zinc-800 cursor-pointer text-emerald-400"
                >
                  {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setScreenMode(isHalf ? "normal" : "half")}
                  title={isHalf ? "Exit Half Screen" : "Half Screen Mode"}
                  className={`p-1.5 rounded hover:bg-zinc-800 cursor-pointer ${isHalf ? "text-red-400" : ""}`}
                >
                  <Columns className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setScreenMode(isFullscreen ? "normal" : "full")}
                  title={isFullscreen ? "Exit Full Screen" : "Full Screen Scoreboard"}
                  className={`p-1.5 rounded hover:bg-zinc-800 cursor-pointer ${isFullscreen ? "text-red-400" : ""}`}
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  title="Scoreboard Legend"
                  className="p-1.5 rounded hover:bg-zinc-800 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right + and Yellow K */}
            <div className={`${isHalf ? "w-9 sm:w-10" : "w-12 sm:w-14"} flex flex-col gap-1.5 shrink-0`}>
              <button
                type="button"
                onClick={() => adjustClock(10)}
                title="Add 10 seconds to clock"
                className="flex-1 bg-[#ff1e1e] hover:bg-red-500 text-white flex items-center justify-center font-black cursor-pointer"
              >
                <Plus className="w-6 h-6 stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={() => handleToggleKiken("Blue")}
                title="Kiken (Blue Forfeit)"
                className={`flex-1 font-extrabold text-xl flex items-center justify-center cursor-pointer transition-colors ${
                  kikenCorner === "Blue"
                    ? "bg-white text-red-600 ring-2 ring-yellow-400"
                    : "bg-yellow-400 hover:bg-yellow-300 text-red-600"
                }`}
              >
                K
              </button>
            </div>
          </div>

          {/* Right AO Penalty Grid */}
          <div className="lg:col-span-4">{renderPenaltyGrid("Blue")}</div>
        </div>

        {/* Hantei tie-breaker when time expires in a draw */}
        {durationSec > 0 && timeLeft === 0 && redScore === blueScore && (!useSenshu || senshu === "None") && kikenCorner === "None" && (
          <div className="px-4 py-2.5 bg-zinc-900 border-t border-zinc-800 flex flex-wrap items-center justify-center gap-3">
            <span className="text-xs font-bold uppercase text-zinc-300">
              Tied at Full Time — Hantei Decision:
            </span>
            {["Red", "Draw", "Blue"].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setHanteiWinner(opt)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  hanteiWinner === opt
                    ? opt === "Red"
                      ? "bg-red-600 text-white"
                      : opt === "Blue"
                      ? "bg-sky-500 text-white"
                      : "bg-white text-zinc-950"
                    : "bg-zinc-800 text-zinc-400"
                }`}
              >
                {opt === "Red" ? "AKA (Red)" : opt === "Blue" ? "AO (Blue)" : "Draw"}
              </button>
            ))}
          </div>
        )}

        {/* Bottom Save Bar */}
        <div className="px-4 py-3 bg-zinc-950 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Match remarks (optional)..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600"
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
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 cursor-pointer shadow-sm"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : editingId ? "Update Match Result" : "Save Match Result"}
            </button>
          </div>
        </div>
      </div>
  );

  const matchHistoryPanel = (
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3 bg-zinc-50">
          <div>
            <h3 className="text-base font-extrabold text-zinc-950">
              Kumite Match History
            </h3>
            <p className="text-xs text-zinc-500">
              Saved bouts, AKA/AO scores, penalties, and official winners
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={winnerFilter}
              onChange={(e) => setWinnerFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-zinc-300 text-xs font-semibold bg-white"
            >
              <option value="All">All Results</option>
              <option value="Red">AKA (Red) Wins</option>
              <option value="Blue">AO (Blue) Wins</option>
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
                <th className="py-3 px-4">AKA (Red)</th>
                <th className="py-3 px-4 text-center">Score</th>
                <th className="py-3 px-4">AO (Blue)</th>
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
  );

  return (
    <>
      {isHalf ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          <div>{scoreboardPanel}</div>
          <div className="space-y-5">
            {matchSetupPanel}
            {matchHistoryPanel}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {matchSetupPanel}
          {scoreboardPanel}
          {matchHistoryPanel}
        </div>
      )}

      {/* Help Legend Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Kumite Scoreboard Controls Legend"
        maxWidth="max-w-md"
      >
        <div className="space-y-2.5 text-sm text-zinc-700">
          <p><b>Ippon / Wazaari / Yuko:</b> Awards +3, +2, or +1 points.</p>
          <p><b>- (Score Button):</b> Subtracts last awarded point with confirmation.</p>
          <p><b>1C / 2C / 3C / HC / H:</b> Penalty warnings (Chui 1–3, Hansoku-Chui, Hansoku DQ).</p>
          <p><b>S (Senshu):</b> First unopposed point advantage (breaks ties at full time).</p>
          <p><b>K (Kiken):</b> Forfeit / withdrawal — opponent wins immediately.</p>
          <p><b>Clock:</b> Tap the <code>00:00</code> clock to Start/Pause; use red <code>-</code> / <code>+</code> to adjust time by 10 seconds.</p>
        </div>
      </Modal>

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
    </>
  );
}
