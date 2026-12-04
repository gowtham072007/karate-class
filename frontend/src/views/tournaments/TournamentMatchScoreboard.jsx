import React, { useEffect, useMemo, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Save,
  CheckCircle2,
  Trophy,
  ArrowLeft,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  X,
} from "lucide-react";
import { api } from "../../api";
import ConfirmDialog from "../../components/ConfirmDialog";
import StudentAvatar from "../../components/StudentAvatar";

function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export default function TournamentMatchScoreboard({
  match,
  tournament,
  onClose,
  onConfirmed,
  notify,
}) {
  const defaultDuration = Number(
    match?.duration_seconds || tournament?.match_duration_seconds || 120
  );
  const winningGap = Number(tournament?.winning_gap ?? 8);
  const maxPenalties = Number(tournament?.max_penalties ?? 4);
  const useSenshu = Boolean(tournament?.use_senshu ?? true);

  const [durationSec, setDurationSec] = useState(defaultDuration);
  const [timeLeft, setTimeLeft] = useState(
    Math.max(0, defaultDuration - Number(match?.elapsed_seconds || 0))
  );
  const [running, setRunning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [redCounts, setRedCounts] = useState({
    yuko: Number(match?.red_yuko || 0),
    wazaari: Number(match?.red_wazaari || 0),
    ippon: Number(match?.red_ippon || 0),
  });
  const [blueCounts, setBlueCounts] = useState({
    yuko: Number(match?.blue_yuko || 0),
    wazaari: Number(match?.blue_wazaari || 0),
    ippon: Number(match?.blue_ippon || 0),
  });
  const [redStack, setRedStack] = useState([]);
  const [blueStack, setBlueStack] = useState([]);
  const [redPenalties, setRedPenalties] = useState(Number(match?.red_penalties || 0));
  const [bluePenalties, setBluePenalties] = useState(Number(match?.blue_penalties || 0));
  const [kikenCorner, setKikenCorner] = useState("None");
  const [senshu, setSenshu] = useState(match?.senshu || "None");
  const [hanteiWinner, setHanteiWinner] = useState("None");
  const [notes, setNotes] = useState(match?.score_notes || "");
  const [history, setHistory] = useState([]);

  const [pendingAction, setPendingAction] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const redScore =
    redCounts.yuko * 1 + redCounts.wazaari * 2 + redCounts.ippon * 3;
  const blueScore =
    blueCounts.yuko * 1 + blueCounts.wazaari * 2 + blueCounts.ippon * 3;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const outcome = useMemo(() => {
    if (kikenCorner === "Red") {
      return { winner: "Blue", reason: "Kiken (Red Forfeit)", decided: true };
    }
    if (kikenCorner === "Blue") {
      return { winner: "Red", reason: "Kiken (Blue Forfeit)", decided: true };
    }
    if (redPenalties >= maxPenalties) {
      return { winner: "Blue", reason: "Hansoku (Red Disqualified)", decided: true };
    }
    if (bluePenalties >= maxPenalties) {
      return { winner: "Red", reason: "Hansoku (Blue Disqualified)", decided: true };
    }
    if (winningGap > 0 && redScore - blueScore >= winningGap) {
      return { winner: "Red", reason: `Winning Gap (${winningGap} pts)`, decided: true };
    }
    if (winningGap > 0 && blueScore - redScore >= winningGap) {
      return { winner: "Blue", reason: `Winning Gap (${winningGap} pts)`, decided: true };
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
    if (useSenshu && senshu !== "None") {
      return {
        winner: senshu,
        reason: "Senshu (First Point Advantage)",
        decided: timeLeft === 0,
      };
    }
    if (hanteiWinner === "Red" || hanteiWinner === "Blue") {
      return {
        winner: hanteiWinner,
        reason: "Hantei (Referees' Decision)",
        decided: true,
      };
    }
    return {
      winner: "None",
      reason: "Tied — Set Hantei or Score Point to Advance",
      decided: false,
    };
  }, [
    kikenCorner,
    redPenalties,
    bluePenalties,
    maxPenalties,
    winningGap,
    redScore,
    blueScore,
    timeLeft,
    useSenshu,
    senshu,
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
    redPenalties,
    bluePenalties,
    maxPenalties,
    winningGap,
    redScore,
    blueScore,
  ]);

  const pushHistory = () => {
    setHistory((prev) => [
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

  const handleUndo = () => {
    if (history.length === 0) {
      notify("Nothing to undo", "error");
      return;
    }
    const last = history[history.length - 1];
    setRedCounts(last.redCounts);
    setBlueCounts(last.blueCounts);
    setRedStack(last.redStack);
    setBlueStack(last.blueStack);
    setRedPenalties(last.redPenalties);
    setBluePenalties(last.bluePenalties);
    setSenshu(last.senshu);
    setKikenCorner(last.kikenCorner);
    setHistory((prev) => prev.slice(0, -1));
  };

  const addPoint = (corner, type) => {
    pushHistory();
    const isRed = corner === "Red";
    const setter = isRed ? setRedCounts : setBlueCounts;
    const stackSetter = isRed ? setRedStack : setBlueStack;
    setter((prev) => ({ ...prev, [type]: prev[type] + 1 }));
    stackSetter((prev) => [...prev, type]);
    if (useSenshu && senshu === "None") {
      const oppScore = isRed ? blueScore : redScore;
      if (oppScore === 0) setSenshu(corner);
    }
  };

  const requestSubtract = (corner) => {
    const score = corner === "Red" ? redScore : blueScore;
    if (score <= 0) {
      notify(`${corner === "Red" ? "AKA" : "AO"} has 0 points`, "error");
      return;
    }
    setPendingAction({
      title: "Subtract Point",
      message: `Subtract the last point from ${corner === "Red" ? match.red_name : match.blue_name}?`,
      confirmText: "Subtract",
      run: () => {
        pushHistory();
        const isRed = corner === "Red";
        const stack = isRed ? redStack : blueStack;
        const counts = isRed ? redCounts : blueCounts;
        const setter = isRed ? setRedCounts : setBlueCounts;
        const stackSetter = isRed ? setRedStack : setBlueStack;
        if (stack.length > 0) {
          const last = stack[stack.length - 1];
          setter((p) => ({ ...p, [last]: Math.max(0, p[last] - 1) }));
          stackSetter((p) => p.slice(0, -1));
        } else if (counts.yuko > 0) {
          setter((p) => ({ ...p, yuko: p.yuko - 1 }));
        } else if (counts.wazaari > 0) {
          setter((p) => ({ ...p, wazaari: p.wazaari - 1, yuko: p.yuko + 1 }));
        } else if (counts.ippon > 0) {
          setter((p) => ({ ...p, ippon: p.ippon - 1, wazaari: p.wazaari + 1 }));
        }
      },
    });
  };

  const togglePenalty = (corner, level) => {
    pushHistory();
    const cur = corner === "Red" ? redPenalties : bluePenalties;
    const nextVal = cur === level ? level - 1 : level;
    if (corner === "Red") setRedPenalties(nextVal);
    else setBluePenalties(nextVal);
  };

  const buildPayload = () => ({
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
    notes,
  });

  const handleSaveProgress = async () => {
    setSaving(true);
    try {
      await api.saveTournamentMatchScore(match.id, buildPayload());
      notify("Live scoreboard saved");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const requestConfirmResult = () => {
    if (confirming || match.status === "Completed") return;
    if (outcome.winner !== "Red" && outcome.winner !== "Blue") {
      notify("Match is tied! Award a point or select Hantei winner to advance.", "error");
      return;
    }
    const winnerName = outcome.winner === "Red" ? match.red_name : match.blue_name;
    setPendingAction({
      title: "Confirm Match Result & Update Bracket",
      message: `Declare ${winnerName} (${outcome.winner === "Red" ? "AKA" : "AO"}) as the winner by "${outcome.reason}" (${redScore} - ${blueScore}) and advance to the next round?`,
      confirmText: "Confirm & Advance",
      run: async () => {
        setConfirming(true);
        try {
          const res = await api.confirmTournamentMatch(match.id, {
            ...buildPayload(),
            winner_corner: outcome.winner,
            kiken_corner: kikenCorner,
            hantei_winner: hanteiWinner,
            win_reason: outcome.reason,
          });
          notify(res.message || `${winnerName} advances in the bracket!`);
          onConfirmed?.(res);
        } catch (err) {
          notify(err.message, "error");
        } finally {
          setConfirming(false);
        }
      },
    });
  };

  const renderPenaltyGrid = (corner) => {
    const penCount = corner === "Red" ? redPenalties : bluePenalties;
    const isSenshu = senshu === corner;
    const items = [
      { label: "1C", level: 1 },
      { label: "2C", level: 2 },
      { label: "3C", level: 3 },
      { label: "HC", level: 4 },
      { label: "H", level: 5 },
    ];
    return (
      <div className="grid grid-cols-3 border-2 border-yellow-400 bg-black">
        {items.map((it) => {
          const active = penCount >= it.level;
          const isH = it.label === "H";
          return (
            <button
              key={it.label}
              type="button"
              onClick={() => togglePenalty(corner, it.level)}
              className={`h-12 sm:h-14 flex items-center justify-center font-extrabold text-lg sm:text-xl border border-yellow-400/70 cursor-pointer ${
                active
                  ? isH
                    ? "bg-red-600 text-white"
                    : "bg-yellow-400 text-black"
                  : isH
                  ? "bg-black text-yellow-400 hover:bg-zinc-900"
                  : "bg-black text-white hover:bg-zinc-900"
              }`}
            >
              {it.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            if (!useSenshu) return;
            pushHistory();
            setSenshu((s) => (s === corner ? "None" : corner));
          }}
          className={`h-12 sm:h-14 flex items-center justify-center font-extrabold text-lg sm:text-xl border border-yellow-400/70 cursor-pointer ${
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

  return (
    <div
      className={`fixed inset-0 z-[95] bg-black/85 backdrop-blur-xs flex items-center justify-center ${
        isFullscreen ? "p-0" : "p-2 sm:p-5 overflow-y-auto"
      }`}
    >
      <div
        className={`kumite-corner w-full bg-black text-white border-2 border-zinc-800 shadow-2xl overflow-hidden ${
          isFullscreen
            ? "h-full flex flex-col justify-between overflow-y-auto"
            : "max-w-6xl rounded-2xl my-auto"
        }`}
      >
        {/* Top Bar */}
        <div className="px-4 py-2.5 bg-zinc-950 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-red-400">
              {tournament?.name} • {tournament?.tournament_type} Tournament
            </p>
            <p className="text-[11px] text-zinc-400">
              Slot {match.bracket_slot} • Round {match.round_number}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase ${
                outcome.winner === "Red"
                  ? "bg-red-600 text-white"
                  : outcome.winner === "Blue"
                  ? "bg-sky-500 text-white"
                  : "bg-zinc-800 text-zinc-300"
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              {outcome.winner === "Red"
                ? `${match.red_name} ${outcome.decided ? "WINS" : "LEADS"} (${outcome.reason})`
                : outcome.winner === "Blue"
                ? `${match.blue_name} ${outcome.decided ? "WINS" : "LEADS"} (${outcome.reason})`
                : outcome.reason}
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
              title="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
              title="Close Scoreboard"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* UPPER ARENA: RED (AKA) vs BLUE (AO) WITH PLAYER NAMES & PHOTOS */}
        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* RED CORNER (AKA) */}
          <div className="bg-[#ff1e1e] p-3 flex items-stretch gap-3">
            <div className="w-20 sm:w-24 flex flex-col gap-1.5 shrink-0">
              {[
                { key: "ippon", label: "Ippon" },
                { key: "wazaari", label: "Wazaari" },
                { key: "yuko", label: "Yuko" },
              ].map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => addPoint("Red", b.key)}
                  className="flex-1 py-2 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => requestSubtract("Red")}
                className="flex-1 py-2 rounded-sm bg-black hover:bg-zinc-900 text-white font-black text-base cursor-pointer"
              >
                -
              </button>
            </div>

            <div className="flex-1 flex flex-col gap-2 min-w-0">
              <div className="bg-white text-zinc-950 rounded-xs px-3 py-1.5 flex items-center gap-2.5">
                <StudentAvatar
                  name={match.red_name}
                  photoUrl={match.red_photo}
                  size="md"
                  bgClass="bg-red-600 text-white"
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase text-red-600">
                    AKA • {match.red_code}
                  </p>
                  <p className="font-extrabold text-sm truncate">{match.red_name}</p>
                  <p className="text-[11px] text-zinc-600 truncate">{match.red_belt}</p>
                </div>
              </div>

              <div className="relative flex-1 min-h-[150px] bg-black flex items-center justify-center p-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!useSenshu) return;
                    pushHistory();
                    setSenshu((s) => (s === "Red" ? "None" : "Red"));
                  }}
                  className={`absolute top-3 left-3 w-11 h-11 rounded-full flex items-center justify-center font-bold text-lg cursor-pointer ${
                    senshu === "Red"
                      ? "bg-yellow-400 text-black"
                      : "bg-zinc-400 text-black/80"
                  }`}
                >
                  S
                </button>
                <span className="font-scoreboard text-8xl font-bold text-white tabular-nums leading-none">
                  {redScore}
                </span>
              </div>
            </div>
          </div>

          {/* BLUE CORNER (AO) */}
          <div className="bg-[#0095ff] p-3 flex items-stretch gap-3">
            <div className="flex-1 flex flex-col gap-2 min-w-0">
              <div className="bg-white text-zinc-950 rounded-xs px-3 py-1.5 flex items-center gap-2.5">
                <StudentAvatar
                  name={match.blue_name}
                  photoUrl={match.blue_photo}
                  size="md"
                  bgClass="bg-blue-600 text-white"
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase text-blue-600">
                    AO • {match.blue_code}
                  </p>
                  <p className="font-extrabold text-sm truncate">{match.blue_name}</p>
                  <p className="text-[11px] text-zinc-600 truncate">{match.blue_belt}</p>
                </div>
              </div>

              <div className="relative flex-1 min-h-[150px] bg-black flex items-center justify-center p-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!useSenshu) return;
                    pushHistory();
                    setSenshu((s) => (s === "Blue" ? "None" : "Blue"));
                  }}
                  className={`absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center font-bold text-lg cursor-pointer ${
                    senshu === "Blue"
                      ? "bg-yellow-400 text-black"
                      : "bg-zinc-400 text-black/80"
                  }`}
                >
                  S
                </button>
                <span className="font-scoreboard text-8xl font-bold text-white tabular-nums leading-none">
                  {blueScore}
                </span>
              </div>
            </div>

            <div className="w-20 sm:w-24 flex flex-col gap-1.5 shrink-0">
              {[
                { key: "ippon", label: "Ippon" },
                { key: "wazaari", label: "Wazaari" },
                { key: "yuko", label: "Yuko" },
              ].map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => addPoint("Blue", b.key)}
                  className="flex-1 py-2 rounded-sm bg-black hover:bg-zinc-900 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => requestSubtract("Blue")}
                className="flex-1 py-2 rounded-sm bg-black hover:bg-zinc-900 text-white font-black text-base cursor-pointer"
              >
                -
              </button>
            </div>
          </div>
        </div>

        {/* LOWER CONSOLE */}
        <div className="bg-black p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-4">{renderPenaltyGrid("Red")}</div>

          <div className="lg:col-span-4 flex items-stretch gap-2">
            <div className="w-12 flex flex-col gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTimeLeft((t) => Math.max(0, t - 10))}
                className="flex-1 bg-[#ff1e1e] hover:bg-red-500 text-white flex items-center justify-center cursor-pointer"
                title="-10 seconds"
              >
                <Minus className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setKikenCorner((k) => (k === "Red" ? "None" : "Red"))}
                className={`flex-1 font-extrabold text-xl cursor-pointer ${
                  kikenCorner === "Red" ? "bg-white text-red-600" : "bg-yellow-400 text-red-600"
                }`}
                title="Kiken (Red Forfeit)"
              >
                K
              </button>
            </div>

            <div className="flex-1 flex flex-col">
              <button
                type="button"
                onClick={() => {
                  if (durationSec > 0 && timeLeft === 0) setTimeLeft(durationSec);
                  setRunning((r) => !r);
                }}
                className={`flex-1 py-2 px-3 flex flex-col items-center justify-center cursor-pointer ${
                  timeLeft === 0 ? "bg-red-900/80" : "bg-[#607d8b] hover:bg-[#6a8897]"
                }`}
              >
                <span className="font-scoreboard text-5xl font-bold text-white tabular-nums leading-none">
                  {formatClock(timeLeft)}
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase text-white/80">
                  {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {running ? "Running" : "Paused"}
                </span>
              </button>
              <div className="bg-[#ff1e1e] py-1 px-2 text-center text-xs font-bold text-white">
                Winning Gap: {winningGap} • Max Pen: {maxPenalties}
              </div>
              <div className="pt-1.5 flex items-center justify-around text-zinc-200">
                <button
                  type="button"
                  onClick={handleUndo}
                  title="Undo"
                  className="p-1.5 rounded hover:bg-zinc-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setTimeLeft(durationSec);
                  }}
                  title="Reset Timer"
                  className="p-1.5 rounded hover:bg-zinc-800 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                {[45, 60, 120, 150].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setDurationSec(s);
                      setTimeLeft(s);
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      durationSec === s ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {formatClock(s)}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-12 flex flex-col gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTimeLeft((t) => Math.min(1800, t + 10))}
                className="flex-1 bg-[#ff1e1e] hover:bg-red-500 text-white flex items-center justify-center cursor-pointer"
                title="+10 seconds"
              >
                <Plus className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setKikenCorner((k) => (k === "Blue" ? "None" : "Blue"))}
                className={`flex-1 font-extrabold text-xl cursor-pointer ${
                  kikenCorner === "Blue" ? "bg-white text-red-600" : "bg-yellow-400 text-red-600"
                }`}
                title="Kiken (Blue Forfeit)"
              >
                K
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">{renderPenaltyGrid("Blue")}</div>
        </div>

        {/* Hantei Selector when tied */}
        {redScore === blueScore && (!useSenshu || senshu === "None") && kikenCorner === "None" && (
          <div className="px-4 py-2 bg-zinc-900 border-t border-zinc-800 flex flex-wrap items-center justify-center gap-3">
            <span className="text-xs font-bold uppercase text-zinc-300">
              Hantei (Tie-Breaker Winner to Advance):
            </span>
            {[
              { id: "Red", label: `AKA — ${match.red_name}` },
              { id: "Blue", label: `AO — ${match.blue_name}` },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHanteiWinner(opt.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  hanteiWinner === opt.id
                    ? opt.id === "Red"
                      ? "bg-red-600 text-white"
                      : "bg-sky-500 text-white"
                    : "bg-zinc-800 text-zinc-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Confirm / Save Action Bar */}
        <div className="px-4 py-3 bg-zinc-950 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Match notes..."
            className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveProgress}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-800 hover:bg-zinc-700 text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save Live Score"}
            </button>
            <button
              type="button"
              onClick={requestConfirmResult}
              disabled={confirming || match.status === "Completed"}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {confirming ? "Confirming..." : "Confirm Match Result & Advance"}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => {
          if (!confirming) setPendingAction(null);
        }}
        onConfirm={async () => {
          await pendingAction?.run?.();
          setPendingAction(null);
        }}
        title={pendingAction?.title || "Confirm"}
        message={pendingAction?.message || ""}
        confirmText={pendingAction?.confirmText || "Confirm"}
        loading={confirming}
      />
    </div>
  );
}
