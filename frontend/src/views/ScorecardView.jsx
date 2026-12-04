import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  Swords,
  FileBarChart2,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  Columns,
  Monitor,
} from "lucide-react";
import { api } from "../api";
import Modal from "../components/Modal";
import KataScorecardTab from "./scorecard/KataScorecardTab";
import KumiteScoreboardTab from "./scorecard/KumiteScoreboardTab";
import ScorecardReportsTab from "./scorecard/ScorecardReportsTab";

export default function ScorecardView({ academy = {}, userRole = "admin", notify }) {
  const isMaster = userRole === "master_admin";
  const [tab, setTab] = useState("kata"); // kata | kumite | reports
  const [screenMode, setScreenMode] = useState("normal"); // normal | half | full
  const [students, setStudents] = useState([]);
  const [config, setConfig] = useState({
    kata_scoring_method: "drop_high_low_sum",
    kata_min_score: 0,
    kata_max_score: 10,
    kumite_default_duration: 120,
    kumite_mercy_spread: 8,
    kumite_max_penalties: 4,
    kumite_use_senshu: true,
  });

  const [configOpen, setConfigOpen] = useState(false);
  const [configForm, setConfigForm] = useState(config);
  const [savingConfig, setSavingConfig] = useState(false);

  const loadInitial = useCallback(async () => {
    try {
      const [stuList, cfg] = await Promise.all([
        api.getStudents({ status: "Active" }),
        api.getScorecardConfig(),
      ]);
      setStudents(stuList);
      setConfig(cfg);
      setConfigForm(cfg);
    } catch (err) {
      notify(err.message, "error");
    }
  }, [notify]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (screenMode !== "full") return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setScreenMode("normal");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screenMode]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const updated = await api.updateScorecardConfig({
        ...configForm,
        kata_min_score: Number(configForm.kata_min_score),
        kata_max_score: Number(configForm.kata_max_score),
        kumite_default_duration: Number(configForm.kumite_default_duration),
        kumite_mercy_spread: Number(configForm.kumite_mercy_spread),
        kumite_max_penalties: Number(configForm.kumite_max_penalties),
        kumite_use_senshu: Boolean(configForm.kumite_use_senshu),
      });
      setConfig(updated);
      setConfigForm(updated);
      setConfigOpen(false);
      notify("Scorecard rules saved");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingConfig(false);
    }
  };

  const renderScreenModeToggle = (compact = false) => (
    <div
      className="inline-flex items-center rounded-xl bg-zinc-200/75 p-1"
      role="group"
      aria-label="Scorecard screen mode"
    >
      <button
        type="button"
        onClick={() => setScreenMode("normal")}
        title="Normal View"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
          screenMode === "normal"
            ? "bg-zinc-950 text-white shadow-xs"
            : "text-zinc-600 hover:text-zinc-950"
        }`}
      >
        <Monitor className="w-3.5 h-3.5" />
        {!compact && <span>Normal</span>}
      </button>
      <button
        type="button"
        onClick={() => setScreenMode("half")}
        title="Half Screen Mode (50% Split View)"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
          screenMode === "half"
            ? "bg-red-600 text-white shadow-xs"
            : "text-zinc-600 hover:text-zinc-950"
        }`}
      >
        <Columns className="w-3.5 h-3.5" />
        <span>Half Screen</span>
      </button>
      <button
        type="button"
        onClick={() => setScreenMode("full")}
        title="Full Screen Mode (Press Esc to Exit)"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
          screenMode === "full"
            ? "bg-red-600 text-white shadow-xs"
            : "text-zinc-600 hover:text-zinc-950"
        }`}
      >
        {screenMode === "full" ? (
          <Minimize2 className="w-3.5 h-3.5" />
        ) : (
          <Maximize2 className="w-3.5 h-3.5" />
        )}
        <span>Full Screen</span>
      </button>
    </div>
  );

  const isOverlayFull = screenMode === "full" && tab !== "kumite";

  return (
    <div
      className={
        isOverlayFull
          ? "fixed inset-0 z-[95] bg-zinc-50 overflow-y-auto p-4 sm:p-6 space-y-5"
          : "space-y-6 animate-fade-slide"
      }
    >
      {/* Header & Main Module Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Kata &amp; Kumite Scorecard
          </h2>
          <p className="text-xs text-zinc-500">
            Official 5-judge Kata panel scoring, live Kumite electronic scoreboard, and competition reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-zinc-200/75 p-1">
            <button
              type="button"
              onClick={() => setTab("kata")}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === "kata"
                  ? "bg-zinc-950 text-white shadow-xs"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Kata Scorecard
            </button>
            <button
              type="button"
              onClick={() => setTab("kumite")}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === "kumite"
                  ? "bg-red-600 text-white shadow-xs"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              Kumite Scoreboard
            </button>
            <button
              type="button"
              onClick={() => setTab("reports")}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === "reports"
                  ? "bg-zinc-950 text-white shadow-xs"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <FileBarChart2 className="w-3.5 h-3.5" />
              Scorecard Reports
            </button>
          </div>

          {renderScreenModeToggle()}

          {isMaster && (
            <button
              type="button"
              onClick={() => {
                setConfigForm(config);
                setConfigOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white border border-zinc-300 hover:bg-zinc-100 text-zinc-800 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-red-600" />
              Configure Rules
            </button>
          )}
        </div>
      </div>

      {tab === "kata" && (
        <KataScorecardTab
          students={students}
          config={config}
          academy={academy}
          screenMode={screenMode}
          onChangeScreenMode={setScreenMode}
          onOpenConfig={
            isMaster
              ? () => {
                  setConfigForm(config);
                  setConfigOpen(true);
                }
              : null
          }
          notify={notify}
        />
      )}

      {tab === "kumite" && (
        <KumiteScoreboardTab
          students={students}
          config={config}
          academy={academy}
          screenMode={screenMode}
          onChangeScreenMode={setScreenMode}
          onOpenConfig={
            isMaster
              ? () => {
                  setConfigForm(config);
                  setConfigOpen(true);
                }
              : null
          }
          notify={notify}
        />
      )}

      {tab === "reports" && (
        <div className={screenMode === "half" ? "w-full lg:w-1/2 mx-auto" : ""}>
          <ScorecardReportsTab
            students={students}
            academy={academy}
            notify={notify}
          />
        </div>
      )}

      {/* Rules & Scoring Configuration Modal */}
      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title="Competition Scoring Rules Configuration"
        subtitle="Configure Kata scoring calculation and Kumite winner criteria"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveConfig} className="space-y-5">
          <div className="space-y-3 p-4 rounded-xl bg-zinc-50 border border-zinc-200">
            <h4 className="text-xs font-black uppercase tracking-wider text-zinc-900">
              Kata Scoring Rules
            </h4>
            <div>
              <label className="block text-xs font-bold text-zinc-600 mb-1">
                Default Final Score Calculation Method
              </label>
              <select
                value={configForm.kata_scoring_method}
                onChange={(e) =>
                  setConfigForm({ ...configForm, kata_scoring_method: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
              >
                <option value="drop_high_low_sum">
                  WKF Standard — Drop High &amp; Low (Sum of 3 Middle Judges)
                </option>
                <option value="drop_high_low_avg">
                  Drop High &amp; Low (Average of 3 Middle Judges)
                </option>
                <option value="all_sum">Sum of All 5 Judges</option>
                <option value="all_avg">Average of All 5 Judges</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-600 mb-1">
                  Min Judge Score
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={configForm.kata_min_score}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, kata_min_score: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-600 mb-1">
                  Max Judge Score
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  max={100}
                  value={configForm.kata_max_score}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, kata_max_score: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 p-4 rounded-xl bg-zinc-50 border border-zinc-200">
            <h4 className="text-xs font-black uppercase tracking-wider text-zinc-900">
              Kumite Competition Rules
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-600 mb-1">
                  Default Duration (sec)
                </label>
                <input
                  type="number"
                  min={15}
                  max={1800}
                  value={configForm.kumite_default_duration}
                  onChange={(e) =>
                    setConfigForm({
                      ...configForm,
                      kumite_default_duration: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-600 mb-1">
                  Auto-Win Point Spread
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={configForm.kumite_mercy_spread}
                  onChange={(e) =>
                    setConfigForm({
                      ...configForm,
                      kumite_mercy_spread: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-600 mb-1">
                  Max Penalties (DQ)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={configForm.kumite_max_penalties}
                  onChange={(e) =>
                    setConfigForm({
                      ...configForm,
                      kumite_max_penalties: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(configForm.kumite_use_senshu)}
                onChange={(e) =>
                  setConfigForm({
                    ...configForm,
                    kumite_use_senshu: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-red-600"
              />
              <span className="text-xs font-bold text-zinc-800">
                Enable Senshu (First unopposed point breaks ties at time up)
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingConfig}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              {savingConfig ? "Saving..." : "Save Configuration"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
