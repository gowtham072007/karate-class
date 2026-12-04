import React from "react";
import {
  Users,
  UserCheck,
  UserX,
  IndianRupee,
  AlertCircle,
  CalendarClock,
  Maximize2,
  ScrollText,
  ArrowRight,
  Clock,
  MapPin,
} from "lucide-react";
import { AttendanceBarChart, FeeCollectionChart } from "../components/Charts";
import { formatCurrency, formatDateNice, formatTime12h } from "../utils/format";

export default function DashboardView({
  data,
  loading,
  onNavigate,
  onOpenFullscreenRules,
}) {
  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-zinc-200" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-2xl bg-zinc-200" />
          <div className="h-72 rounded-2xl bg-zinc-200" />
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const todayClasses = data?.today_classes || [];
  const rules = data?.rules || [];
  const currency = data?.settings?.currency_symbol || "₹";

  const cards = [
    {
      label: "Total Students",
      value: stats.total_students ?? 0,
      sub: `${stats.active_students ?? 0} Active members`,
      icon: Users,
      accent: "bg-zinc-950 text-white",
      iconWrap: "bg-zinc-800 text-white",
      action: () => onNavigate("students"),
    },
    {
      type: "attendance",
      label: "Today's Attendance (Present & Absent)",
      present: stats.today_present ?? 0,
      absent: stats.today_absent ?? 0,
      sub: `${stats.today_unmarked ?? 0} unmarked today • ${formatDateNice(stats.today_date)}`,
      action: () => onNavigate("attendance"),
    },
    {
      label: "Total Fees Collected",
      value: formatCurrency(stats.total_fees_collected ?? 0, currency),
      sub: `${formatCurrency(stats.month_fees_collected ?? 0, currency)} this month`,
      icon: IndianRupee,
      accent: "bg-red-600 text-white",
      iconWrap: "bg-red-700/70 text-white",
      action: () => onNavigate("fees"),
    },
    {
      label: "Pending Fees",
      value: formatCurrency(stats.pending_fees ?? 0, currency),
      sub: `${stats.pending_students_count ?? 0} students due (${stats.current_month || ""})`,
      icon: AlertCircle,
      accent: "bg-white text-zinc-950 border border-zinc-200",
      iconWrap: "bg-amber-50 text-amber-600 border border-amber-200",
      action: () => onNavigate("fees"),
    },
    {
      label: "Today's Classes",
      value: stats.today_classes_count ?? 0,
      sub: `${stats.today_weekday || "Today"} schedule`,
      icon: CalendarClock,
      accent: "bg-white text-zinc-950 border border-zinc-200",
      iconWrap: "bg-zinc-100 text-zinc-900 border border-zinc-200",
      action: () => onNavigate("timetable"),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          if (c.type === "attendance") {
            return (
              <button
                key={c.label}
                type="button"
                onClick={c.action}
                className="sm:col-span-2 lg:col-span-2 group text-left rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 cursor-pointer bg-white text-zinc-950 border border-zinc-200"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    {c.label}
                  </p>
                  <span className="text-xs font-medium text-zinc-500">
                    {c.sub}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 items-center">
                  <div className="flex items-center justify-between gap-3 pr-2 border-r border-zinc-200">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Present
                      </p>
                      <p className="text-3xl font-extrabold tracking-tight mt-1 text-zinc-950">
                        {c.present}
                      </p>
                    </div>
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 bg-emerald-50 text-emerald-600 border border-emerald-200">
                      <UserCheck className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 pl-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-red-600">
                        Absent
                      </p>
                      <p className="text-3xl font-extrabold tracking-tight mt-1 text-zinc-950">
                        {c.absent}
                      </p>
                    </div>
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 bg-red-50 text-red-600 border border-red-200">
                      <UserX className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              </button>
            );
          }

          const Icon = c.icon;
          const isDark = c.accent.includes("bg-zinc-950") || c.accent.includes("bg-red-600");
          return (
            <button
              key={c.label}
              type="button"
              onClick={c.action}
              className={`group text-left rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${c.accent}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      isDark ? "text-white/75" : "text-zinc-500"
                    }`}
                  >
                    {c.label}
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight mt-2">
                    {c.value}
                  </p>
                  <p
                    className={`text-xs mt-1.5 font-medium ${
                      isDark ? "text-white/80" : "text-zinc-500"
                    }`}
                  >
                    {c.sub}
                  </p>
                </div>
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${c.iconWrap}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-zinc-950">
                10-Day Attendance Trend
              </h3>
              <p className="text-xs text-zinc-500">
                Daily present vs absent headcount
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("attendance")}
              className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
            >
              Mark Attendance <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <AttendanceBarChart data={data?.attendance_trend || []} />
        </div>

        <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-zinc-950">
                6-Month Fee Collection
              </h3>
              <p className="text-xs text-zinc-500">
                Collected vs pending tuition overview
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("fees")}
              className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
            >
              Manage Fees <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <FeeCollectionChart
            data={data?.fee_chart || []}
            currency={currency}
          />
        </div>
      </div>

      {/* Today's Classes + Academy Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Today's Classes */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-zinc-950">
                Today&apos;s Classes ({stats.today_weekday || "Today"})
              </h3>
              <p className="text-xs text-zinc-500">
                Scheduled training sessions for today
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("timetable")}
              className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
            >
              Full Timetable <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayClasses.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-zinc-400">
              <CalendarClock className="w-10 h-10 mb-2 text-zinc-300" />
              <p className="text-sm font-medium text-zinc-600">
                No Data Available
              </p>
              <button
                type="button"
                onClick={() => onNavigate("timetable")}
                className="mt-2 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
              >
                + Add a schedule
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {todayClasses.map((cls) => (
                <div
                  key={cls.id}
                  className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 hover:border-red-300 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTime12h(cls.start_time)} – {formatTime12h(cls.end_time)}
                    </span>
                    <span className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {cls.room}
                    </span>
                  </div>
                  <p className="font-bold text-sm text-zinc-950 mt-2">
                    {cls.batch_name}
                  </p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    {cls.session_focus} • <span className="font-semibold">{cls.instructor}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Academy Class Rules displayed on Main Dashboard */}
        <div className="lg:col-span-7 rounded-2xl bg-zinc-950 text-white border border-zinc-800 p-5 shadow-sm flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center">
                <ScrollText className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold tracking-tight">
                  Dojo Class Rules (Dojo Kun)
                </h3>
                <p className="text-xs text-zinc-400">
                  Displayed on academy dashboard • {rules.length} active rules
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate("rules")}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
              >
                Edit Rules
              </button>
              <button
                type="button"
                onClick={onOpenFullscreenRules}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-sm"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Full-Screen Display
              </button>
            </div>
          </div>

          {rules.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-zinc-400 text-sm">
              No Data Available
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="p-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-red-600/60 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-red-600/20 border border-red-600/40 text-red-400 font-extrabold text-xs flex items-center justify-center shrink-0">
                      {rule.rule_number}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-white leading-snug">
                        {rule.title}
                      </h4>
                      <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                        {rule.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Payments Strip */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-zinc-950">
              Recent Fee Payments
            </h3>
            <p className="text-xs text-zinc-500">Latest recorded tuition receipts</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("fees")}
            className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
          >
            View All Payments <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <th className="py-2.5 px-3 font-semibold">Receipt #</th>
                <th className="py-2.5 px-3 font-semibold">Student</th>
                <th className="py-2.5 px-3 font-semibold">Batch</th>
                <th className="py-2.5 px-3 font-semibold">Month</th>
                <th className="py-2.5 px-3 font-semibold">Method</th>
                <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {(data?.recent_payments || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500 font-medium">
                    No Data Available
                  </td>
                </tr>
              ) : (
                data.recent_payments.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50">
                    <td className="py-2.5 px-3 font-mono text-xs font-bold text-zinc-900">
                      {p.receipt_no}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-zinc-900">
                      {p.student_name}{" "}
                      <span className="text-xs font-normal text-zinc-500">
                        ({p.student_code})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600">{p.batch_name}</td>
                    <td className="py-2.5 px-3 text-zinc-600">{p.billing_month}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-800">
                        {p.payment_method}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                      {formatCurrency(p.amount_paid, currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Master Admin Only: Admin Oversight & Recent Activity */}
      {data?.master_overview && (
        <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-zinc-950">
                Master Admin Oversight — Admin Accounts Activity
              </h3>
              <p className="text-xs text-zinc-500">
                {data.master_overview.active_admins} active / {data.master_overview.total_admins} total Admin accounts
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("admins")}
              className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
            >
              Manage Admin Accounts <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                  <th className="py-2.5 px-3 font-semibold">Module</th>
                  <th className="py-2.5 px-3 font-semibold">Record</th>
                  <th className="py-2.5 px-3 font-semibold">Entered By Admin</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data.master_overview.admin_activity.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-zinc-500 font-medium">
                      No Data Available
                    </td>
                  </tr>
                ) : (
                  data.master_overview.admin_activity.map((act, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50">
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-zinc-100 text-zinc-800">
                          {act.module}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-zinc-900">
                        {act.item}
                      </td>
                      <td className="py-2.5 px-3 text-red-600 font-semibold text-xs">
                        {act.admin_name}
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs text-zinc-500">
                        {act.created_at}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
