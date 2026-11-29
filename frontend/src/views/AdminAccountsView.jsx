import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  ShieldCheck,
  UserCog,
  Eye,
  EyeOff,
  KeyRound,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { api } from "../api";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";

export default function AdminAccountsView({ currentUser, onMasterUpdated, notify }) {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add/Edit Admin Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [showPwd, setShowPwd] = useState(false);
  const [form, setForm] = useState({
    username: "",
    full_name: "",
    password: "",
    recovery_key: "",
    is_active: true,
  });
  const [saving, setSaving] = useState(false);

  // Delete Admin
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Master Admin Security Modal
  const [masterOpen, setMasterOpen] = useState(false);
  const [masterShowPwd, setMasterShowPwd] = useState(false);
  const [masterForm, setMasterForm] = useState({
    username: currentUser?.username || "",
    full_name: currentUser?.full_name || "Master Admin",
    current_password: "",
    new_password: "",
    new_recovery_key: "",
  });
  const [savingMaster, setSavingMaster] = useState(false);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getAdminAccounts();
      setAdmins(list);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const openAdd = () => {
    setEditingAdmin(null);
    setShowPwd(false);
    setForm({
      username: "",
      full_name: "",
      password: "",
      recovery_key: "",
      is_active: true,
    });
    setFormOpen(true);
  };

  const openEdit = (adm) => {
    setEditingAdmin(adm);
    setShowPwd(false);
    setForm({
      username: adm.username,
      full_name: adm.full_name,
      password: "",
      recovery_key: "",
      is_active: Boolean(adm.is_active),
    });
    setFormOpen(true);
  };

  const handleSaveAdmin = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingAdmin) {
        const payload = {
          username: form.username.trim(),
          full_name: form.full_name.trim(),
          is_active: Boolean(form.is_active),
          ...(form.password.trim() ? { password: form.password.trim() } : {}),
          ...(form.recovery_key.trim() ? { recovery_key: form.recovery_key.trim() } : {}),
        };
        await api.updateAdminAccount(editingAdmin.id, payload);
        notify(`Updated Admin "${form.username}"`);
      } else {
        await api.createAdminAccount({
          username: form.username.trim(),
          full_name: form.full_name.trim(),
          password: form.password,
          recovery_key: form.recovery_key.trim(),
          is_active: Boolean(form.is_active),
        });
        notify(`Created Admin account "${form.username}"`);
      }
      setFormOpen(false);
      await loadAdmins();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteAdminAccount(deleteTarget.id);
      notify(`Deleted Admin account "${deleteTarget.username}"`);
      setDeleteTarget(null);
      await loadAdmins();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveMasterProfile = async (e) => {
    e.preventDefault();
    setSavingMaster(true);
    try {
      const res = await api.updateMasterProfile({
        username: masterForm.username.trim(),
        full_name: masterForm.full_name.trim(),
        current_password: masterForm.current_password,
        new_password: masterForm.new_password.trim() || null,
        new_recovery_key: masterForm.new_recovery_key.trim() || null,
      });
      notify("Master Admin credentials updated");
      setMasterOpen(false);
      onMasterUpdated?.(res.token, res.user);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingMaster(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Admin Accounts &amp; Master Security
          </h2>
          <p className="text-xs text-zinc-500">
            Create, edit, reset passwords, enable/disable, and delete academy Admin accounts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setMasterForm({
                username: currentUser?.username || "",
                full_name: currentUser?.full_name || "Master Admin",
                current_password: "",
                new_password: "",
                new_recovery_key: "",
              });
              setMasterShowPwd(false);
              setMasterOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-zinc-950 hover:bg-zinc-800 text-white cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-red-500" />
            Master Credentials
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Admin Account
          </button>
        </div>
      </div>

      {/* Single Master Admin Info Banner */}
      <div className="rounded-2xl bg-zinc-950 text-white p-5 border border-zinc-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-red-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-red-400">
              Single Master Admin Account
            </span>
            <h3 className="text-base font-extrabold">
              {currentUser?.full_name}{" "}
              <span className="font-mono text-xs text-zinc-400">
                (@{currentUser?.username})
              </span>
            </h3>
          </div>
        </div>
        <div className="text-xs text-zinc-400">
          Total Admins: <b className="text-white">{admins.length}</b> • Active:{" "}
          <b className="text-emerald-400">
            {admins.filter((a) => a.is_active).length}
          </b>
        </div>
      </div>

      {/* Admin Accounts Table */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-950 text-white text-xs uppercase">
              <tr>
                <th className="py-3.5 px-4">Username</th>
                <th className="py-3.5 px-4">Full Name</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Records Entered</th>
                <th className="py-3.5 px-4">Recovery Key</th>
                <th className="py-3.5 px-4">Last Login</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    Loading Admin accounts...
                  </td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500 font-medium">
                    No Data Available
                  </td>
                </tr>
              ) : (
                admins.map((adm) => (
                  <tr key={adm.id} className="hover:bg-zinc-50">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-red-600">
                      @{adm.username}
                    </td>
                    <td className="py-3 px-4 font-bold text-zinc-950">
                      <span className="inline-flex items-center gap-2">
                        <UserCog className="w-4 h-4 text-zinc-400" />
                        {adm.full_name}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {adm.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                          <Ban className="w-3 h-3" /> Disabled
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-zinc-800">
                      {adm.records_created ?? 0}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">
                      {adm.has_recovery_key ? "Configured" : "Not Set"}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-500">
                      {adm.last_login_at || "Never"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(adm)}
                          title="Edit / Reset Password"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(adm)}
                          title="Delete Admin"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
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

      {/* Add / Edit Admin Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingAdmin ? "Edit Admin Account" : "Create Admin Account"}
        subtitle="Manage Admin credentials, recovery key, and active access"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveAdmin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Admin display name"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Username *
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="Login username"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              {editingAdmin ? "New Password (leave blank to keep current)" : "Password *"}
            </label>
            <div className="relative">
              <input
                type={showPwd ? "text" : "password"}
                required={!editingAdmin}
                minLength={editingAdmin ? undefined : 6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editingAdmin ? "Enter new password to reset" : "Minimum 6 characters"}
                className="w-full px-3 pr-10 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              {editingAdmin ? "New Recovery Key (optional)" : "Recovery Key (for Forgot Password)"}
            </label>
            <input
              type="text"
              value={form.recovery_key}
              onChange={(e) => setForm({ ...form, recovery_key: e.target.value })}
              placeholder="Optional secret recovery key"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="w-4 h-4 accent-red-600"
            />
            <span className="text-sm font-semibold text-zinc-800">
              Account Active (allow Admin login)
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              {saving ? "Saving..." : editingAdmin ? "Save Changes" : "Create Admin"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Master Admin Security Modal */}
      <Modal
        open={masterOpen}
        onClose={() => setMasterOpen(false)}
        title="Master Admin Credentials"
        subtitle="Update your Master Admin username, password, or recovery key"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveMasterProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={masterForm.full_name}
              onChange={(e) =>
                setMasterForm({ ...masterForm, full_name: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Master Username *
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={masterForm.username}
              onChange={(e) =>
                setMasterForm({ ...masterForm, username: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Current Password *
            </label>
            <div className="relative">
              <input
                type={masterShowPwd ? "text" : "password"}
                required
                value={masterForm.current_password}
                onChange={(e) =>
                  setMasterForm({ ...masterForm, current_password: e.target.value })
                }
                className="w-full px-3 pr-10 py-2 rounded-xl border border-zinc-300 text-sm"
              />
              <button
                type="button"
                onClick={() => setMasterShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                {masterShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              New Password (optional)
            </label>
            <input
              type={masterShowPwd ? "text" : "password"}
              minLength={6}
              value={masterForm.new_password}
              onChange={(e) =>
                setMasterForm({ ...masterForm, new_password: e.target.value })
              }
              placeholder="Leave blank to keep current password"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              New Recovery Key (optional)
            </label>
            <input
              type="text"
              value={masterForm.new_recovery_key}
              onChange={(e) =>
                setMasterForm({ ...masterForm, new_recovery_key: e.target.value })
              }
              placeholder="Leave blank to keep current recovery key"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setMasterOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingMaster}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              {savingMaster ? "Saving..." : "Update Master Account"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteAdmin}
        loading={deleting}
        title="Delete Admin Account"
        message={
          deleteTarget
            ? `Delete Admin account "${deleteTarget.full_name}" (@${deleteTarget.username})? Existing records entered by this Admin will remain preserved in the database.`
            : ""
        }
      />
    </div>
  );
}
