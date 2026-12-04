import React, { useCallback, useEffect, useState } from "react";
import {
  Database,
  Download,
  Upload,
  Plus,
  Trash2,
  RotateCcw,
  HardDrive,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { api } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";

export default function DatabaseView({ notify, onDataChanged }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [restoreConfirm, setRestoreConfirm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDatabaseStatus();
      setStatus(res);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      const res = await api.createDatabaseBackup();
      setStatus(res.status);
      notify(res.message || "Backup snapshot created");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setCreating(false);
    }
  };

  const handleDownload = async (filename = "") => {
    setDownloading(true);
    try {
      await api.downloadDatabaseBackup(filename);
      notify(filename ? `Downloaded ${filename}` : "Downloaded live database backup");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDownloading(false);
    }
  };

  const handleFileUploadSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".db")) {
      notify("Please select a valid .db SQLite backup file", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRestoreConfirm({
        mode: "upload",
        label: file.name,
        payload: {
          filename: file.name,
          content_base64: String(reader.result),
        },
      });
    };
    reader.readAsDataURL(file);
  };

  const executeRestore = async () => {
    if (!restoreConfirm) return;
    setRestoring(true);
    try {
      const res = await api.restoreDatabase(restoreConfirm.payload);
      setStatus(res.status);
      setRestoreConfirm(null);
      notify(res.message || "Database restored successfully");
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setRestoring(false);
    }
  };

  const handleDeleteBackup = async () => {
    if (!deleteTarget) return;
    try {
      const res = await api.deleteDatabaseBackup(deleteTarget.filename);
      setStatus(res.status);
      setDeleteTarget(null);
      notify(`Deleted backup ${deleteTarget.filename}`);
    } catch (err) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Database Backup &amp; Restore
          </h2>
          <p className="text-xs text-zinc-500">
            Master Admin control panel for{" "}
            {status?.engine === "postgresql"
              ? "Supabase PostgreSQL database metrics & JSON snapshots"
              : "SQLite database snapshots, downloads, and safe restores"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadStatus}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-zinc-300 hover:bg-zinc-100 text-xs font-bold text-zinc-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleCreateBackup}
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4 text-red-500" />
            {creating ? "Creating..." : "Create Backup Snapshot"}
          </button>
          <button
            type="button"
            onClick={() => handleDownload("")}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer shadow-sm"
          >
            <Download className="w-4 h-4" />
            {downloading
              ? "Downloading..."
              : status?.engine === "postgresql"
              ? "Export Full Backup (.json)"
              : "Download Live .db"}
          </button>
          {status?.engine !== "postgresql" && (
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-xs font-extrabold cursor-pointer">
              <Upload className="w-4 h-4" />
              Upload &amp; Restore (.db)
              <input
                type="file"
                accept=".db"
                onChange={handleFileUploadSelect}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* Database Overview Card */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs space-y-4">
        {loading || !status ? (
          <div className="py-10 text-center text-zinc-400 text-sm">
            Loading SQLite database metrics...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                <p className="text-[11px] font-bold uppercase text-zinc-500 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-red-600" />
                  Database File
                </p>
                <p className="text-sm font-extrabold text-zinc-950 mt-1 truncate">
                  {status.database_file}
                </p>
                <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                  {status.database_path}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                <p className="text-[11px] font-bold uppercase text-zinc-500 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-red-600" />
                  File Size
                </p>
                <p className="text-lg font-black text-zinc-950 mt-1">
                  {status.size_display}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Journal Mode: {status.journal_mode?.toUpperCase()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                <p className="text-[11px] font-bold uppercase text-zinc-500">
                  Last Modified
                </p>
                <p className="text-sm font-extrabold text-zinc-950 mt-1">
                  {status.last_modified || "—"}
                </p>
                <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                  {status.engine === "postgresql"
                    ? "Supabase PostgreSQL Connected"
                    : "SQLite WAL Active"}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-950 text-white border-b-4 border-red-600">
                <p className="text-[11px] font-bold uppercase text-red-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Saved Snapshots
                </p>
                <p className="text-2xl font-black mt-1">{status.backups.length}</p>
                <p className="text-[11px] text-zinc-400">Stored in data/backups/</p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-600 mb-2">
                Live Table Record Counts
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {status.table_counts.map((t) => (
                  <div
                    key={t.table}
                    className="px-3 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-zinc-700 truncate">
                      {t.label}
                    </span>
                    <span className="font-black text-sm text-zinc-950">
                      {t.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Saved Backup Snapshots Table */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 bg-zinc-50">
          <h3 className="text-base font-extrabold text-zinc-950">
            Server Backup Snapshots
          </h3>
          <p className="text-xs text-zinc-500">
            Restoring automatically creates a pre-restore safety backup before applying the selected snapshot
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-950 text-white text-xs uppercase">
              <tr>
                <th className="py-3 px-4">Snapshot Filename</th>
                <th className="py-3 px-4">Created At</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {!status || status.backups.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-zinc-500 font-medium">
                    No backup snapshots created yet — Click &ldquo;Create Backup Snapshot&rdquo; above.
                  </td>
                </tr>
              ) : (
                status.backups.map((b) => (
                  <tr key={b.filename} className="hover:bg-zinc-50">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-zinc-950">
                      {b.filename}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">{b.created_at}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-zinc-700">
                      {b.size_display}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownload(b.filename)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                        {status?.engine !== "postgresql" && b.filename.endsWith(".db") && (
                          <button
                            type="button"
                            onClick={() =>
                              setRestoreConfirm({
                                mode: "snapshot",
                                label: b.filename,
                                payload: { backup_filename: b.filename },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(b)}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Delete Snapshot"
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

      <ConfirmDialog
        open={Boolean(restoreConfirm)}
        onClose={() => {
          if (!restoring) setRestoreConfirm(null);
        }}
        onConfirm={executeRestore}
        loading={restoring}
        title="Restore SQLite Database"
        message={
          restoreConfirm
            ? `Restore the live Karate Academy database from "${restoreConfirm.label}"? A safety backup of the current database will be saved automatically first.`
            : ""
        }
        confirmText="Restore Database"
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteBackup}
        title="Delete Backup Snapshot"
        message={
          deleteTarget ? `Permanently delete backup "${deleteTarget.filename}"?` : ""
        }
      />
    </div>
  );
}
