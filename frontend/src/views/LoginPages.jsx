import React, { useState } from "react";
import {
  Shield,
  ShieldCheck,
  UserCog,
  Eye,
  EyeOff,
  ArrowRight,
  KeyRound,
  Lock,
  User,
  Sun,
  Moon,
  CheckCircle2,
} from "lucide-react";
import { api } from "../api";
import Modal from "../components/Modal";

export default function LoginPages({
  mode, // "master" | "admin"
  onSwitchMode,
  masterConfigured,
  academyName = "Karate Academy",
  onAuthSuccess,
  theme,
  onToggleTheme,
  notify,
}) {
  const isMaster = mode === "master";
  const needsSetup = isMaster && !masterConfigured;

  // Login form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // First-time Master Admin setup fields
  const [setupFullName, setSetupFullName] = useState("Master Admin");
  const [setupConfirm, setSetupConfirm] = useState("");
  const [setupRecoveryKey, setSetupRecoveryKey] = useState("");

  // Forgot password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [fpUsername, setFpUsername] = useState("");
  const [fpRecoveryKey, setFpRecoveryKey] = useState("");
  const [fpNewPassword, setFpNewPassword] = useState("");
  const [fpShowPwd, setFpShowPwd] = useState(false);
  const [fpSaving, setFpSaving] = useState(false);
  const [fpMessage, setFpMessage] = useState("");
  const [fpError, setFpError] = useState("");

  const handleModeSwitch = (targetMode) => {
    setErrorMsg("");
    setPassword("");
    setShowPassword(false);
    onSwitchMode(targetMode);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (needsSetup) {
      if (password !== setupConfirm) {
        setErrorMsg("Passwords do not match.");
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.masterSetup({
          username: username.trim(),
          full_name: setupFullName.trim() || "Master Admin",
          password,
          recovery_key: setupRecoveryKey.trim(),
        });
        notify("Master Admin account initialized");
        onAuthSuccess(res.token, res.user);
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = isMaster
        ? await api.masterLogin({ username: username.trim(), password })
        : await api.adminLogin({ username: username.trim(), password });
      notify(`Welcome, ${res.user.full_name}`);
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setFpError("");
    setFpMessage("");
    setFpSaving(true);
    try {
      const payload = {
        username: fpUsername.trim(),
        recovery_key: fpRecoveryKey.trim(),
        new_password: fpNewPassword,
      };
      const res = isMaster
        ? await api.masterForgotPassword(payload)
        : await api.adminForgotPassword(payload);
      setFpMessage(res.message);
      setFpNewPassword("");
      setFpRecoveryKey("");
    } catch (err) {
      setFpError(err.message);
    } finally {
      setFpSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100">
      {/* Top Bar */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-600/30">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-black uppercase tracking-wider">
              {academyName}
            </h1>
            <p className="text-[11px] text-zinc-500 font-semibold">
              Two-Level Academy Access Portal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-xs font-bold cursor-pointer"
          >
            {theme === "dark" ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-zinc-700" />
                Dark
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Container */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          {/* Left Dojo Branding Panel */}
          <div
            className={`lg:col-span-5 p-8 flex flex-col justify-between text-white ${
              isMaster
                ? "bg-zinc-950 border-b lg:border-b-0 lg:border-r border-zinc-800"
                : "bg-gradient-to-br from-red-700 via-red-600 to-zinc-950"
            }`}
          >
            <div>
              <span
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                  isMaster
                    ? "bg-red-600 text-white"
                    : "bg-black/35 text-white border border-white/20"
                }`}
              >
                {isMaster ? (
                  <ShieldCheck className="w-3.5 h-3.5" />
                ) : (
                  <UserCog className="w-3.5 h-3.5" />
                )}
                {isMaster ? "Master Admin Portal" : "Admin Staff Portal"}
              </span>

              <h2 className="text-3xl font-black tracking-tight mt-5 leading-tight">
                {needsSetup
                  ? "Initialize Master Admin"
                  : isMaster
                  ? "Master Admin Control"
                  : "Academy Admin Login"}
              </h2>

              <p className="text-sm text-zinc-300 mt-3 leading-relaxed">
                {needsSetup
                  ? "Create the single Master Admin account for this academy. Once created, no additional Master Admin accounts can be registered."
                  : isMaster
                  ? "Full authority over academy management, Admin account creation, password resets, system configuration, and audit oversight."
                  : "Manage daily students, attendance, fees & receipts, timetable, class rules, Kata & Kumite scorecards, and permitted reports."}
              </p>
            </div>

            {/* Switch Portal Box */}
            <div className="mt-8 pt-6 border-t border-white/15 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                {isMaster ? "Are you an Academy Admin?" : "Are you the Master Admin?"}
              </p>
              <button
                type="button"
                onClick={() => handleModeSwitch(isMaster ? "admin" : "master")}
                className="w-full inline-flex items-center justify-between px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-sm font-bold text-white transition-colors cursor-pointer"
              >
                <span>
                  {isMaster ? "Go to Admin Login" : "Go to Master Admin Login"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            {/* Top Portal Switch Pills */}
            <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1 mb-6 self-start">
              <button
                type="button"
                onClick={() => handleModeSwitch("master")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  isMaster
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 dark:text-zinc-300 hover:text-zinc-950"
                }`}
              >
                Master Admin Login
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("admin")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  !isMaster
                    ? "bg-red-600 text-white"
                    : "text-zinc-600 dark:text-zinc-300 hover:text-zinc-950"
                }`}
              >
                Admin Login
              </button>
            </div>

            <h3 className="text-2xl font-extrabold text-zinc-950 dark:text-white tracking-tight">
              {needsSetup
                ? "Create Master Admin Account"
                : isMaster
                ? "Sign in as Master Admin"
                : "Sign in as Admin"}
            </h3>
            <p className="text-xs text-zinc-500 mt-1 mb-6">
              {needsSetup
                ? "One-time setup — only one Master Admin account is allowed."
                : isMaster
                ? "Enter your Master Admin credentials to access the full academy."
                : "Use the Admin credentials provided by your Master Admin."}
            </p>

            {errorMsg && (
              <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {needsSetup && (
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={setupFullName}
                    onChange={(e) => setSetupFullName(e.target.value)}
                    placeholder="e.g. Chief Master"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Username *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={isMaster ? "Master Admin username" : "Admin username"}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={needsSetup ? 6 : 1}
                    autoComplete={needsSetup ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={setupConfirm}
                      onChange={(e) => setSetupConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                      Password Recovery Key *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        minLength={4}
                        value={setupRecoveryKey}
                        onChange={(e) => setSetupRecoveryKey(e.target.value)}
                        placeholder="Secret key used for Forgot Password"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
                      />
                    </div>
                  </div>
                </>
              )}

              {!needsSetup && (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFpUsername(username);
                      setFpError("");
                      setFpMessage("");
                      setForgotOpen(true);
                    }}
                    className="text-xs font-bold text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3 rounded-xl text-sm font-black text-white transition-colors cursor-pointer shadow-sm ${
                  isMaster
                    ? "bg-zinc-950 hover:bg-red-600"
                    : "bg-red-600 hover:bg-red-700"
                } disabled:opacity-60`}
              >
                {submitting
                  ? "Verifying..."
                  : needsSetup
                  ? "Create Master Admin & Enter"
                  : isMaster
                  ? "Login to Master Admin Dashboard"
                  : "Login to Admin Dashboard"}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={isMaster ? "Master Admin Password Reset" : "Admin Password Reset"}
        subtitle={
          isMaster
            ? "Verify your Master Admin username and recovery key"
            : "Reset using your Admin recovery key, or ask the Master Admin to reset your password"
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleForgotSubmit} className="space-y-4">
          {fpMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{fpMessage}</span>
            </div>
          )}
          {fpError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {fpError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Username *
            </label>
            <input
              type="text"
              required
              value={fpUsername}
              onChange={(e) => setFpUsername(e.target.value)}
              placeholder="Enter username"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Recovery Key *
            </label>
            <input
              type="text"
              required
              value={fpRecoveryKey}
              onChange={(e) => setFpRecoveryKey(e.target.value)}
              placeholder="Enter recovery key"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              New Password (min 6 chars) *
            </label>
            <div className="relative">
              <input
                type={fpShowPwd ? "text" : "password"}
                required
                minLength={6}
                value={fpNewPassword}
                onChange={(e) => setFpNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full px-3 pr-10 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              <button
                type="button"
                onClick={() => setFpShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                {fpShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={fpSaving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              {fpSaving ? "Resetting..." : "Reset Password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
