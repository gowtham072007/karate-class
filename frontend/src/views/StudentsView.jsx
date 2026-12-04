import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  Layers,
  Phone,
  MapPin,
  Calendar,
  Award,
  CheckCircle2,
  Camera,
  Upload,
} from "lucide-react";
import { api } from "../api";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import StudentAvatar from "../components/StudentAvatar";
import CameraCaptureModal from "../components/CameraCaptureModal";
import {
  BELT_RANKS,
  formatCurrency,
  formatDateNice,
  getTodayISO,
} from "../utils/format";

const emptyStudentForm = {
  student_code: "",
  name: "",
  date_of_birth: "",
  age: 12,
  gender: "Male",
  phone: "",
  parent_guardian_contact: "",
  address: "",
  joining_date: getTodayISO(),
  batch_id: "",
  belt_rank: "White Belt",
  monthly_fee: 1500,
  status: "Active",
  photo_url: "",
  notes: "",
};

function computeAgeFromDob(dobStr) {
  if (!dobStr) return null;
  const dob = new Date(`${dobStr}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
  return age >= 3 && age <= 100 ? age : null;
}

export default function StudentsView({
  batches,
  onRefreshBatches,
  currency = "₹",
  userRole = "admin",
  notify,
  onDataChanged,
}) {
  const isMaster = userRole === "master_admin";
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(emptyStudentForm);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Batch manager modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchForm, setBatchForm] = useState({ name: "", description: "", default_fee: 1500 });
  const [editingBatch, setEditingBatch] = useState(null);
  const [deleteBatchTarget, setDeleteBatchTarget] = useState(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getStudents({
        search,
        batch_id: batchFilter,
        gender: genderFilter,
        status: statusFilter,
      });
      setStudents(list);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [search, batchFilter, genderFilter, statusFilter, notify]);

  useEffect(() => {
    const t = setTimeout(loadStudents, 150);
    return () => clearTimeout(t);
  }, [loadStudents]);

  const openAddModal = async () => {
    setEditingStudent(null);
    let nextCode = "";
    try {
      const res = await api.getNextStudentCode();
      nextCode = res.student_code;
    } catch {
      nextCode = "";
    }
    const defaultBatch = batches[0];
    setForm({
      ...emptyStudentForm,
      student_code: nextCode,
      batch_id: defaultBatch ? String(defaultBatch.id) : "",
      monthly_fee: defaultBatch ? defaultBatch.default_fee : 1500,
    });
    setFormOpen(true);
  };

  const openEditModal = (stu) => {
    setEditingStudent(stu);
    setForm({
      student_code: stu.student_code,
      name: stu.name,
      date_of_birth: stu.date_of_birth || "",
      age: stu.age,
      gender: stu.gender,
      phone: stu.phone,
      parent_guardian_contact: stu.parent_guardian_contact || "",
      address: stu.address || "",
      joining_date: stu.joining_date,
      batch_id: stu.batch_id ? String(stu.batch_id) : "",
      belt_rank: stu.belt_rank || "White Belt",
      monthly_fee: stu.monthly_fee,
      status: stu.status,
      photo_url: stu.photo_url || "",
      notes: stu.notes || "",
    });
    setFormOpen(true);
  };

  const uploadStudentPhotoDataUrl = async (filename, dataUrl) => {
    setUploadingPhoto(true);
    try {
      const res = await api.uploadStudentPhoto({
        filename,
        content_base64: dataUrl,
      });
      setForm((prev) => ({ ...prev, photo_url: res.photo_url }));
      notify("Student photo saved");
      return true;
    } catch (err) {
      notify(err.message, "error");
      return false;
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/\.(jpe?g|png)$/i.test(file.name)) {
      notify("Please select a JPG, JPEG, or PNG photo", "error");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      notify("Photo must be under 3 MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      await uploadStudentPhotoDataUrl(file.name, String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const openViewModal = async (stu) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const d = await api.getStudentDetail(stu.id);
      setDetailData(d);
    } catch (err) {
      notify(err.message, "error");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleBatchChangeInForm = (newBatchId) => {
    const matched = batches.find((b) => String(b.id) === String(newBatchId));
    setForm((prev) => ({
      ...prev,
      batch_id: newBatchId,
      monthly_fee: !editingStudent && matched ? matched.default_fee : prev.monthly_fee,
    }));
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        age: Number(form.age),
        monthly_fee: Number(form.monthly_fee),
        batch_id: form.batch_id ? Number(form.batch_id) : null,
      };
      if (editingStudent) {
        await api.updateStudent(editingStudent.id, payload);
        notify("Student updated successfully");
      } else {
        await api.createStudent(payload);
        notify("New student added to the academy");
      }
      setFormOpen(false);
      await loadStudents();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteStudent(deleteTarget.id);
      notify(`Deleted student ${deleteTarget.name}`);
      setDeleteTarget(null);
      await loadStudents();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: batchForm.name,
        description: batchForm.description,
        default_fee: Number(batchForm.default_fee || 0),
      };
      if (editingBatch) {
        await api.updateBatch(editingBatch.id, payload);
        notify("Batch updated");
      } else {
        await api.createBatch(payload);
        notify("Batch created");
      }
      setEditingBatch(null);
      setBatchForm({ name: "", description: "", default_fee: 1500 });
      await onRefreshBatches();
      await loadStudents();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleDeleteBatch = async () => {
    if (!deleteBatchTarget) return;
    try {
      await api.deleteBatch(deleteBatchTarget.id);
      notify(`Deleted batch "${deleteBatchTarget.name}"`);
      setDeleteBatchTarget(null);
      await onRefreshBatches();
      await loadStudents();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Student Directory
          </h2>
          <p className="text-xs text-zinc-500">
            Add, edit, view, assign batches, and manage academy students
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingBatch(null);
              setBatchForm({ name: "", description: "", default_fee: 1500 });
              setBatchModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white border border-zinc-300 text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4 text-red-600" />
            Manage Batches ({batches.length})
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, phone..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600"
          />
        </div>
        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
        >
          <option value="All">All Genders</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {/* Students Table */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-950 text-white text-xs uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Student ID</th>
                <th className="py-3.5 px-4 font-semibold">Name &amp; Belt</th>
                <th className="py-3.5 px-4 font-semibold">Age / Gender</th>
                <th className="py-3.5 px-4 font-semibold">Phone</th>
                <th className="py-3.5 px-4 font-semibold">Batch</th>
                <th className="py-3.5 px-4 font-semibold">Joining Date</th>
                <th className="py-3.5 px-4 font-semibold">Monthly Fee</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                {isMaster && <th className="py-3.5 px-4 font-semibold">Entered By</th>}
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={isMaster ? 10 : 9} className="py-10 text-center text-zinc-400">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={isMaster ? 10 : 9} className="py-10 text-center text-zinc-500 font-medium">
                    No Data Available
                  </td>
                </tr>
              ) : (
                students.map((stu) => (
                  <tr key={stu.id} className="hover:bg-zinc-50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-red-600">
                      {stu.student_code}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <StudentAvatar name={stu.name} photoUrl={stu.photo_url} size="sm" />
                        <div>
                          <p className="font-bold text-zinc-950">{stu.name}</p>
                          <p className="text-xs text-zinc-500">{stu.belt_rank}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-zinc-700">
                      {stu.age} yrs • {stu.gender}
                    </td>
                    <td className="py-3 px-4 text-zinc-700">{stu.phone}</td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold bg-zinc-100 text-zinc-800">
                        {stu.batch_name}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-zinc-600">
                      {formatDateNice(stu.joining_date)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-zinc-900">
                      {formatCurrency(stu.monthly_fee, currency)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          stu.status === "Active"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-zinc-200 text-zinc-700"
                        }`}
                      >
                        {stu.status}
                      </span>
                    </td>
                    {isMaster && (
                      <td className="py-3 px-4 text-xs text-zinc-500">
                        {stu.created_by_name || "-"}
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openViewModal(stu)}
                          title="View Details"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200/70 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(stu)}
                          title="Edit Student"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isMaster && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(stu)}
                            title="Delete Student"
                            className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingStudent ? "Edit Student Profile" : "Enroll New Student"}
        subtitle="Complete student details and batch assignment"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          {/* Student Photo Upload & Direct Camera Capture */}
          <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
            <StudentAvatar
              name={form.name || "K"}
              photoUrl={form.photo_url}
              size="xl"
            />
            <div className="flex-1 min-w-[200px]">
              <p className="text-xs font-bold uppercase text-zinc-700">
                Student Photo (Optional)
              </p>
              <p className="text-[11px] text-zinc-500">
                Upload JPG/PNG or capture live with your device camera • Shown on Kumite Scoreboard &amp; Leaderboard
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-zinc-200" />
                {uploadingPhoto ? "Uploading..." : "Upload Photo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,.jpg,.jpeg,.png"
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                disabled={uploadingPhoto}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5" />
                Take Photo
              </button>
              {form.photo_url && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, photo_url: "" }))}
                  className="px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-600 bg-zinc-200 hover:bg-zinc-300 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Student ID *
              </label>
              <input
                type="text"
                required
                value={form.student_code}
                onChange={(e) => setForm({ ...form, student_code: e.target.value })}
                placeholder="e.g. KRT-011"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Student full name"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(e) => {
                  const dobVal = e.target.value;
                  const calcAge = computeAgeFromDob(dobVal);
                  setForm({
                    ...form,
                    date_of_birth: dobVal,
                    ...(calcAge !== null ? { age: calcAge } : {}),
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Age *
              </label>
              <input
                type="number"
                min={3}
                max={100}
                required
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Gender *
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Phone Number *
              </label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Enter phone number"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Parent / Guardian Contact
              </label>
              <input
                type="text"
                value={form.parent_guardian_contact}
                onChange={(e) =>
                  setForm({ ...form, parent_guardian_contact: e.target.value })
                }
                placeholder="Parent or guardian name / phone"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Joining Date *
              </label>
              <input
                type="date"
                required
                value={form.joining_date}
                onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Assign Batch
              </label>
              <select
                value={form.batch_id}
                onChange={(e) => handleBatchChangeInForm(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                <option value="">Unassigned</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Belt Rank
              </label>
              <select
                value={form.belt_rank}
                onChange={(e) => setForm({ ...form, belt_rank: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                {BELT_RANKS.map((rank) => (
                  <option key={rank} value={rank}>
                    {rank}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Monthly Fee ({currency}) *
              </label>
              <input
                type="number"
                min={0}
                step="50"
                required
                value={form.monthly_fee}
                onChange={(e) => setForm({ ...form, monthly_fee: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Address
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Residential address"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Notes / Medical / Guardian Info
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional training notes..."
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-100">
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
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : editingStudent ? "Save Changes" : "Create Student"}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Student Detail Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Student Profile & History"
        maxWidth="max-w-2xl"
      >
        {detailLoading || !detailData ? (
          <div className="py-10 text-center text-zinc-400">Loading profile...</div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-zinc-950 text-white">
              <div className="flex items-center gap-3">
                <StudentAvatar
                  name={detailData.student.name}
                  photoUrl={detailData.student.photo_url}
                  size="lg"
                />
                <div>
                  <span className="text-xs font-mono font-bold text-red-400">
                    {detailData.student.student_code}
                  </span>
                  <h4 className="text-xl font-extrabold">{detailData.student.name}</h4>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {detailData.student.batch_name} • {detailData.student.belt_rank}
                    {detailData.student.date_of_birth ? ` • DOB: ${detailData.student.date_of_birth}` : ""}
                    {detailData.student.parent_guardian_contact ? ` • Guardian: ${detailData.student.parent_guardian_contact}` : ""}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span
                  className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                    detailData.student.status === "Active"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-zinc-800 text-zinc-300"
                  }`}
                >
                  {detailData.student.status}
                </span>
                <p className="text-sm font-bold mt-2">
                  Fee: {formatCurrency(detailData.student.monthly_fee, currency)}/mo
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-red-600 shrink-0" />
                <span>{detailData.student.phone}</span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-red-600 shrink-0" />
                <span>Joined {formatDateNice(detailData.student.joining_date)}</span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center gap-2.5 sm:col-span-2">
                <MapPin className="w-4 h-4 text-red-600 shrink-0" />
                <span>{detailData.student.address || "No address provided"}</span>
              </div>
            </div>

            {/* Attendance Summary */}
            <div className="p-4 rounded-xl border border-zinc-200 bg-white">
              <div className="flex items-center justify-between mb-2">
                <h5 className="text-sm font-bold text-zinc-950 flex items-center gap-2">
                  <Award className="w-4 h-4 text-red-600" />
                  Overall Attendance Summary
                </h5>
                <span className="text-sm font-black text-red-600">
                  {detailData.attendance_summary.percentage}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-zinc-100 overflow-hidden mb-2">
                <div
                  className="h-full bg-red-600 rounded-full"
                  style={{ width: `${detailData.attendance_summary.percentage}%` }}
                />
              </div>
              <p className="text-xs text-zinc-500">
                Present: <b>{detailData.attendance_summary.present_days}</b> days • Absent:{" "}
                <b>{detailData.attendance_summary.absent_days}</b> days • Total:{" "}
                <b>{detailData.attendance_summary.total_days}</b> classes
              </p>
            </div>

            {/* Payment History */}
            <div>
              <h5 className="text-sm font-bold text-zinc-950 mb-2">
                Fee Payment History ({detailData.payments.length})
              </h5>
              {detailData.payments.length === 0 ? (
                <p className="text-xs text-zinc-500 py-3 text-center border border-zinc-200 rounded-xl">
                  No Data Available
                </p>
              ) : (
                <div className="border border-zinc-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-zinc-100 text-zinc-600 uppercase">
                      <tr>
                        <th className="py-2 px-3">Receipt</th>
                        <th className="py-2 px-3">Month</th>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Method</th>
                        <th className="py-2 px-3 text-right">Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {detailData.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 px-3 font-mono font-semibold">{p.receipt_no}</td>
                          <td className="py-2 px-3">{p.billing_month}</td>
                          <td className="py-2 px-3">{formatDateNice(p.payment_date)}</td>
                          <td className="py-2 px-3">{p.payment_method}</td>
                          <td className="py-2 px-3 text-right font-bold text-emerald-700">
                            {formatCurrency(p.amount_paid, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Batch Manager Modal */}
      <Modal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title="Manage Academy Batches"
        subtitle="Create or edit training groups and default monthly fees"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveBatch} className="space-y-3 p-4 rounded-xl bg-zinc-50 border border-zinc-200 mb-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Batch Name *
              </label>
              <input
                type="text"
                required
                value={batchForm.name}
                onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
                placeholder="e.g. Evening Teens"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Default Fee ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={batchForm.default_fee}
                onChange={(e) => setBatchForm({ ...batchForm, default_fee: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>
          <div>
            <input
              type="text"
              value={batchForm.description}
              onChange={(e) => setBatchForm({ ...batchForm, description: e.target.value })}
              placeholder="Short description (optional)"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
          <div className="flex justify-end gap-2">
            {editingBatch && (
              <button
                type="button"
                onClick={() => {
                  setEditingBatch(null);
                  setBatchForm({ name: "", description: "", default_fee: 1500 });
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-200 text-zinc-700 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {editingBatch ? "Update Batch" : "Add Batch"}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {batches.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center border border-zinc-200 rounded-xl">
              No Data Available
            </p>
          ) : (
            batches.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 bg-white"
            >
              <div>
                <p className="font-bold text-sm text-zinc-950">{b.name}</p>
                <p className="text-xs text-zinc-500">
                  {b.student_count ?? 0} active students • Default Fee:{" "}
                  {formatCurrency(b.default_fee, currency)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingBatch(b);
                    setBatchForm({
                      name: b.name,
                      description: b.description || "",
                      default_fee: b.default_fee,
                    });
                  }}
                  className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                {isMaster && (
                  <button
                    type="button"
                    onClick={() => setDeleteBatchTarget(b)}
                    className="p-1.5 rounded-lg text-zinc-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )))}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteStudent}
        loading={deleting}
        title="Delete Student"
        message={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.name} (${deleteTarget.student_code})? This will also remove their attendance and fee payment history.`
            : ""
        }
      />

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        uploading={uploadingPhoto}
        onUsePhoto={async (dataUrl, fname) => {
          const ok = await uploadStudentPhotoDataUrl(fname, dataUrl);
          if (ok) setCameraOpen(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteBatchTarget)}
        onClose={() => setDeleteBatchTarget(null)}
        onConfirm={handleDeleteBatch}
        title="Delete Batch"
        message={
          deleteBatchTarget
            ? `Delete batch "${deleteBatchTarget.name}"? Students in this batch will become Unassigned.`
            : ""
        }
      />
    </div>
  );
}
