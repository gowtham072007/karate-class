import React, { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  IndianRupee,
  Clock,
  ScrollText,
  FileBarChart2,
  Trophy,
  Menu,
  X,
  Maximize2,
  Settings,
  Shield,
  Sun,
  Moon,
} from "lucide-react";
import { api } from "./api";
import ToastContainer from "./components/Toast";
import FullScreenRules from "./components/FullScreenRules";
import SettingsModal from "./components/SettingsModal";
import DashboardView from "./views/DashboardView";
import StudentsView from "./views/StudentsView";
import AttendanceView from "./views/AttendanceView";
import FeesView from "./views/FeesView";
import TimetableView from "./views/TimetableView";
import RulesView from "./views/RulesView";
import ReportsView from "./views/ReportsView";
import ScorecardView from "./views/ScorecardView";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: Users },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "fees", label: "Fees & Receipts", icon: IndianRupee },
  { id: "timetable", label: "Timetable", icon: Clock },
  { id: "rules", label: "Class Rules", icon: ScrollText },
  { id: "scorecard", label: "Scorecard", icon: Trophy },
  { id: "reports", label: "Reports", icon: FileBarChart2 },
];

export default function App() {
  const [activeView, setActiveView] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboardData, setDashboardData] = useState(null);
  const [loadingDash, setLoadingDash] = useState(true);
  const [batches, setBatches] = useState([]);
  const [settings, setSettings] = useState({});
  const [fullscreenRulesOpen, setFullscreenRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("karate_theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    const isDark = theme === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem("karate_theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const notify = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshDashboard = useCallback(async () => {
    try {
      const dash = await api.getDashboard();
      setDashboardData(dash);
      if (dash.settings) setSettings(dash.settings);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoadingDash(false);
    }
  }, [notify]);

  const refreshBatches = useCallback(async () => {
    try {
      const list = await api.getBatches();
      setBatches(list);
    } catch (err) {
      notify(err.message, "error");
    }
  }, [notify]);

  useEffect(() => {
    refreshDashboard();
    refreshBatches();
  }, [refreshDashboard, refreshBatches]);

  const handleNavigate = (viewId) => {
    setActiveView(viewId);
    setMobileMenuOpen(false);
    if (viewId === "dashboard") {
      refreshDashboard();
    }
  };

  const currency = settings.currency_symbol || "₹";
  const academyName = settings.academy_name || "Karate Academy";

  return (
    <div className="min-h-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 transition-colors">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Black & Red Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-68 bg-zinc-950 text-white flex flex-col border-r border-zinc-800 transition-transform duration-200 shrink-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center shrink-0 shadow-lg shadow-red-600/30">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-black tracking-wide uppercase truncate">
                {academyName}
              </h1>
              <p className="text-[11px] text-zinc-400 font-medium truncate">
                Single-Dojo Console
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-red-600 text-white shadow-md shadow-red-600/20"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Quick Actions */}
        <div className="p-3 border-t border-zinc-800 space-y-2">
          {/* Theme Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                theme === "light"
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                theme === "dark"
                  ? "bg-red-600 text-white shadow-xs"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
          <button
            type="button"
            onClick={() => setFullscreenRulesOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-red-500" />
            Dojo Rules Display
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Academy Settings
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-zinc-950 tracking-tight">
                {NAV_ITEMS.find((n) => n.id === activeView)?.label || "Dashboard"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle theme"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 text-xs font-bold transition-colors cursor-pointer"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-zinc-700" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-red-600" />
              Direct Dojo Control
            </span>
            <button
              type="button"
              onClick={() => setFullscreenRulesOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-red-600 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Rules TV Mode</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeView === "dashboard" && (
            <DashboardView
              data={dashboardData}
              loading={loadingDash}
              onNavigate={handleNavigate}
              onOpenFullscreenRules={() => setFullscreenRulesOpen(true)}
            />
          )}
          {activeView === "students" && (
            <StudentsView
              batches={batches}
              onRefreshBatches={refreshBatches}
              currency={currency}
              notify={notify}
              onDataChanged={refreshDashboard}
            />
          )}
          {activeView === "attendance" && (
            <AttendanceView
              batches={batches}
              notify={notify}
              onDataChanged={refreshDashboard}
            />
          )}
          {activeView === "fees" && (
            <FeesView
              batches={batches}
              currency={currency}
              notify={notify}
              onDataChanged={refreshDashboard}
            />
          )}
          {activeView === "timetable" && (
            <TimetableView
              batches={batches}
              notify={notify}
              onDataChanged={refreshDashboard}
            />
          )}
          {activeView === "rules" && (
            <RulesView
              notify={notify}
              onOpenFullscreenRules={() => setFullscreenRulesOpen(true)}
              onDataChanged={refreshDashboard}
            />
          )}
          {activeView === "scorecard" && (
            <ScorecardView academy={settings} notify={notify} />
          )}
          {activeView === "reports" && (
            <ReportsView batches={batches} notify={notify} />
          )}
        </main>
      </div>

      <FullScreenRules
        open={fullscreenRulesOpen}
        onClose={() => setFullscreenRulesOpen(false)}
        rules={dashboardData?.rules || []}
        academyName={academyName}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaved={(updated) => {
          setSettings(updated);
          refreshDashboard();
        }}
        notify={notify}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
