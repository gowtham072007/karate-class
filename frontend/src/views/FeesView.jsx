import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Receipt,
  Settings2,
  Trash2,
  CheckCircle2,
  Clock,
  IndianRupee,
  History,
} from "lucide-react";
import { api } from "../api";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import ReceiptModal from "../components/ReceiptModal";
import {
  formatCurrency,
  formatDateNice,
  formatMonthLabel,
  getCurrentMonthISO,
  getTodayISO,
} from "../utils/format";

export default function FeesView({ batches, currency = "₹", notify, onDataChanged }) {
  const [tab, setTab] = useState("monthly"); // monthly | history
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [batchId, setBatchId] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [monthlyData, setMonthlyData] = useState({ summary: {}, records: [] });
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Payment Modal
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    student_id: "",
    billing_month: getCurrentMonthISO(),
    amount_paid: 1500,
    payment_date: getTodayISO(),
    payment_method: "Cash",
    notes: "",
  });
  const [savingPay, setSavingPay] = useState(false);

  // Set Fee Modal
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeTarget, setFeeTarget] = useState(null);
  const [feeAmount, setFeeAmount] = useState(1500);
  const [feeMode, setFeeMode] = useState("recurring");
  const [savingFee, setSavingFee] = useState(false);

  // Receipt Modal
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptData, setReceiptData] = useState(null);

  // Delete payment
  const [deletePayTarget, setDeletePayTarget] = useState(null);

  const loadMonthly = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMonthlyFeesStatus({
        month,
        batch_id: batchId,
        status: statusFilter,
        search,
      });
      setMonthlyData(res);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [month, batchId, statusFilter, search, notify]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getPayments({
        month: month || undefined,
        batch_id: batchId,
        payment_method: methodFilter,
        search,
      });
      setPayments(list);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [month, batchId, methodFilter, search, notify]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (tab === "monthly") loadMonthly();
      else loadHistory();
    }, 120);
    return () => clearTimeout(t);
  }, [tab, loadMonthly, loadHistory]);

  const openRecordPayment = (row = null) => {
    const firstRow = row || monthlyData.records[0];
    setPayForm({
      student_id: row ? String(row.student_id) : firstRow ? String(firstRow.student_id) : "",
      billing_month: month || getCurrentMonthISO(),
      amount_paid: row
        ? row.balance > 0
          ? row.balance
          : row.monthly_fee
        : firstRow
        ? firstRow.balance > 0
          ? firstRow.balance
          : firstRow.monthly_fee
        : 1500,
      payment_date: getTodayISO(),
      payment_method: "Cash",
      notes: "",
    });
    setPayOpen(true);
  };

  const handlePaymentStudentChange = (sid) => {
    const found = monthlyData.records.find((r) => String(r.student_id) === String(sid));
    setPayForm((prev) => ({
      ...prev,
      student_id: sid,
      amount_paid: found ? (found.balance > 0 ? found.balance : found.monthly_fee) : prev.amount_paid,
    }));
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!payForm.student_id) {
      notify("Please select a student", "error");
      return;
    }
    setSavingPay(true);
    try {
      const receipt = await api.recordPayment({
        student_id: Number(payForm.student_id),
        billing_month: payForm.billing_month,
        amount_paid: Number(payForm.amount_paid),
        payment_date: payForm.payment_date,
        payment_method: payForm.payment_method,
        notes: payForm.notes,
      });
      notify(`Payment recorded • Receipt ${receipt.receipt_no}`);
      setPayOpen(false);
      setReceiptData(receipt);
      setReceiptOpen(true);
      await loadMonthly();
      await loadHistory();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingPay(false);
    }
  };

  const openSetFeeModal = (row) => {
    setFeeTarget(row);
    setFeeAmount(row.monthly_fee);
    setFeeMode("recurring");
    setFeeModalOpen(true);
  };

  const handleSaveStudentFee = async (e) => {
    e.preventDefault();
    if (!feeTarget) return;
    setSavingFee(true);
    try {
      await api.setStudentFee({
        student_id: feeTarget.student_id,
        monthly_fee: Number(feeAmount),
        billing_month: month,
        apply_mode: feeMode,
      });
      notify(`Updated monthly fee for ${feeTarget.name}`);
      setFeeModalOpen(false);
      await loadMonthly();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingFee(false);
    }
  };

  const openReceiptById = async (paymentId) => {
    try {
      const data = await api.getReceipt(paymentId);
      setReceiptData(data);
      setReceiptOpen(true);
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const handleDeletePayment = async () => {
    if (!deletePayTarget) return;
    try {
      await api.deletePayment(deletePayTarget.id);
      notify(`Deleted payment ${deletePayTarget.receipt_no}`);
      setDeletePayTarget(null);
      await loadHistory();
      await loadMonthly();
      onDataChanged?.();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  const summary = monthlyData.summary || {};

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950 tracking-tight">
            Fees &amp; Receipts Management
          </h2>
          <p className="text-xs text-zinc-500">
            Set student monthly fees, record payments, track dues, and print receipts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-zinc-200/70 p-1">
            <button
              type="button"
              onClick={() => setTab("monthly")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === "monthly"
                  ? "bg-zinc-950 text-white"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <IndianRupee className="w-3.5 h-3.5" />
              Monthly Status
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === "history"
                  ? "bg-zinc-950 text-white"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Payment History
            </button>
          </div>

          <button
            type="button"
            onClick={() => openRecordPayment(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Monthly Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-zinc-950 text-white p-4">
          <p className="text-[11px] font-bold uppercase text-zinc-400">
            Expected ({formatMonthLabel(month || getCurrentMonthISO())})
          </p>
          <p className="text-2xl font-black mt-1">
            {formatCurrency(summary.total_expected ?? 0, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-zinc-200 p-4">
          <p className="text-[11px] font-bold uppercase text-zinc-500">Collected</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {formatCurrency(summary.total_collected ?? 0, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-zinc-200 p-4">
          <p className="text-[11px] font-bold uppercase text-zinc-500">Pending Dues</p>
          <p className="text-2xl font-black text-red-600 mt-1">
            {formatCurrency(summary.total_pending ?? 0, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-zinc-200 p-4">
          <p className="text-[11px] font-bold uppercase text-zinc-500">Paid / Pending</p>
          <p className="text-2xl font-black text-zinc-950 mt-1">
            <span className="text-emerald-600">{summary.paid_count ?? 0}</span>
            <span className="text-zinc-300 mx-1.5">/</span>
            <span className="text-red-600">{summary.pending_count ?? 0}</span>
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, ID, receipt #..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
        />
        <select
          value={batchId}
          onChange={(e) => setBatchId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
        >
          <option value="">All Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        {tab === "monthly" ? (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <option value="All">All Statuses</option>
            <option value="Paid">Paid Only</option>
            <option value="Pending">Pending Only</option>
          </select>
        ) : (
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <option value="All">All Payment Methods</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
            <option value="Bank Transfer">Bank Transfer</option>
          </select>
        )}
      </div>

      {/* Main Table */}
      {tab === "monthly" ? (
        <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-950 text-white text-xs uppercase">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Batch</th>
                  <th className="py-3.5 px-4 text-right">Monthly Fee</th>
                  <th className="py-3.5 px-4 text-right">Paid</th>
                  <th className="py-3.5 px-4 text-right">Balance</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-zinc-400">
                      Loading fee ledger...
                    </td>
                  </tr>
                ) : monthlyData.records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-zinc-500 font-medium">
                      No Data Available
                    </td>
                  </tr>
                ) : (
                  monthlyData.records.map((r) => (
                    <tr key={r.student_id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-bold text-red-600 mr-2">
                          {r.student_code}
                        </span>
                        <span className="font-bold text-zinc-950">{r.name}</span>
                        <p className="text-xs text-zinc-500">{r.phone}</p>
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{r.batch_name}</td>
                      <td className="py-3 px-4 text-right font-semibold text-zinc-900">
                        {formatCurrency(r.monthly_fee, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {formatCurrency(r.amount_paid, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-red-600">
                        {formatCurrency(r.balance, currency)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            r.status === "Paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {r.status === "Paid" ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openSetFeeModal(r)}
                            title="Set Monthly Fee"
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                            Set Fee
                          </button>
                          {r.balance > 0 && (
                            <button
                              type="button"
                              onClick={() => openRecordPayment(r)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                            >
                              Pay
                            </button>
                          )}
                          {r.latest_payment_id && (
                            <button
                              type="button"
                              onClick={() => openReceiptById(r.latest_payment_id)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-zinc-950 hover:bg-zinc-800 text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              Receipt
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
      ) : (
        <div className="rounded-2xl bg-white border border-zinc-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-950 text-white text-xs uppercase">
                <tr>
                  <th className="py-3.5 px-4">Receipt #</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Batch</th>
                  <th className="py-3.5 px-4">Billing Month</th>
                  <th className="py-3.5 px-4">Payment Date</th>
                  <th className="py-3.5 px-4">Method</th>
                  <th className="py-3.5 px-4 text-right">Amount Paid</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-zinc-400">
                      Loading payment history...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-zinc-500 font-medium">
                      No Data Available
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-red-600">
                        {p.receipt_no}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-zinc-950">{p.student_name}</p>
                        <p className="text-xs text-zinc-500">{p.student_code}</p>
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{p.batch_name}</td>
                      <td className="py-3 px-4 font-medium">{formatMonthLabel(p.billing_month)}</td>
                      <td className="py-3 px-4 text-zinc-600">{formatDateNice(p.payment_date)}</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-800">
                          {p.payment_method}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {formatCurrency(p.amount_paid, currency)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReceiptById(p.id)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-zinc-950 hover:bg-zinc-800 text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletePayTarget(p)}
                            title="Delete Payment"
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
      )}

      {/* Record Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record Fee Payment"
        subtitle="Generate an official receipt automatically"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Student *
            </label>
            <select
              required
              value={payForm.student_id}
              onChange={(e) => handlePaymentStudentChange(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              <option value="">Select student...</option>
              {monthlyData.records.map((r) => (
                <option key={r.student_id} value={r.student_id}>
                  {r.student_code} — {r.name} (Due: {formatCurrency(r.balance, currency)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Billing Month *
              </label>
              <input
                type="month"
                required
                value={payForm.billing_month}
                onChange={(e) => setPayForm({ ...payForm, billing_month: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Amount ({currency}) *
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={payForm.amount_paid}
                onChange={(e) => setPayForm({ ...payForm, amount_paid: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={payForm.payment_date}
                onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
                Payment Method
              </label>
              <select
                value={payForm.payment_method}
                onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Notes / Reference
            </label>
            <input
              type="text"
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              placeholder="Transaction ref or remarks (optional)"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setPayOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPay}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              {savingPay ? "Recording..." : "Save & Generate Receipt"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Set Monthly Fee Modal */}
      <Modal
        open={feeModalOpen}
        onClose={() => setFeeModalOpen(false)}
        title="Set Monthly Student Fee"
        subtitle={feeTarget ? `${feeTarget.name} (${feeTarget.student_code})` : ""}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveStudentFee} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">
              Monthly Fee Amount ({currency}) *
            </label>
            <input
              type="number"
              min={0}
              step="50"
              required
              value={feeAmount}
              onChange={(e) => setFeeAmount(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-base font-bold focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-zinc-600">
              Apply Change To
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-zinc-200 cursor-pointer hover:bg-zinc-50">
              <input
                type="radio"
                name="feeMode"
                checked={feeMode === "recurring"}
                onChange={() => setFeeMode("recurring")}
                className="accent-red-600"
              />
              <div>
                <p className="text-sm font-bold text-zinc-900">
                  Update Recurring Fee &amp; Current Month
                </p>
                <p className="text-xs text-zinc-500">
                  Applies to {formatMonthLabel(month)} and future months
                </p>
              </div>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-zinc-200 cursor-pointer hover:bg-zinc-50">
              <input
                type="radio"
                name="feeMode"
                checked={feeMode === "month_only"}
                onChange={() => setFeeMode("month_only")}
                className="accent-red-600"
              />
              <div>
                <p className="text-sm font-bold text-zinc-900">
                  Only for {formatMonthLabel(month)}
                </p>
                <p className="text-xs text-zinc-500">
                  One-time adjustment (discount/extra workshop) for this month
                </p>
              </div>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setFeeModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingFee}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              {savingFee ? "Updating..." : "Update Fee"}
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        receipt={receiptData}
      />

      <ConfirmDialog
        open={Boolean(deletePayTarget)}
        onClose={() => setDeletePayTarget(null)}
        onConfirm={handleDeletePayment}
        title="Delete Payment Record"
        message={
          deletePayTarget
            ? `Are you sure you want to delete receipt ${deletePayTarget.receipt_no} (${formatCurrency(
                deletePayTarget.amount_paid,
                currency
              )})?`
            : ""
        }
      />
    </div>
  );
}
