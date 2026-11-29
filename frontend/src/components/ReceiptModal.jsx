import React from "react";
import { Printer, CheckCircle2, Shield } from "lucide-react";
import Modal from "./Modal";
import { formatCurrency, formatDateNice, formatMonthLabel } from "../utils/format";

export default function ReceiptModal({ open, onClose, receipt }) {
  if (!open || !receipt) return null;

  const academy = receipt.academy || {};
  const currency = academy.currency_symbol || "₹";

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Official Fee Payment Receipt"
      subtitle={`Receipt #${receipt.receipt_no}`}
      maxWidth="max-w-2xl"
    >
      <div id="printable-receipt" className="bg-white text-zinc-950">
        {/* Receipt Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-zinc-950">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-zinc-950 text-white flex items-center justify-center border-2 border-red-600">
              <Shield className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight uppercase text-zinc-950">
                {academy.academy_name || "Karate Academy"}
              </h2>
              {academy.academy_subtitle && (
                <p className="text-xs text-zinc-600 font-medium">
                  {academy.academy_subtitle}
                </p>
              )}
              <p className="text-xs text-zinc-500 mt-0.5">
                {academy.academy_address} {academy.academy_phone ? `• ${academy.academy_phone}` : ""}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold uppercase tracking-wider">
              Tuition Receipt
            </span>
            <p className="font-mono text-sm font-bold text-zinc-950 mt-2">
              {receipt.receipt_no}
            </p>
            <p className="text-xs text-zinc-500">
              Date: {formatDateNice(receipt.payment_date)}
            </p>
          </div>
        </div>

        {/* Student & Billing Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5 border-b border-zinc-200 text-sm">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Student Details
            </p>
            <p className="font-bold text-base text-zinc-950">
              {receipt.student_name}
            </p>
            <p className="text-zinc-600">
              Student ID: <span className="font-mono font-semibold text-zinc-900">{receipt.student_code}</span>
            </p>
            <p className="text-zinc-600">
              Batch: <span className="font-semibold text-zinc-900">{receipt.batch_name}</span>
            </p>
            <p className="text-zinc-600">
              Belt Rank: <span className="font-semibold text-zinc-900">{receipt.belt_rank}</span>
            </p>
          </div>

          <div className="space-y-1.5 sm:text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Payment Info
            </p>
            <p className="text-zinc-600">
              Billing Month:{" "}
              <span className="font-bold text-zinc-950">
                {formatMonthLabel(receipt.billing_month)}
              </span>
            </p>
            <p className="text-zinc-600">
              Method:{" "}
              <span className="font-semibold text-zinc-900">
                {receipt.payment_method}
              </span>
            </p>
            <p className="text-zinc-600">
              Phone: <span className="font-semibold text-zinc-900">{receipt.phone}</span>
            </p>
            <div className="pt-1">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  receipt.month_status === "Paid"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Month Status: {receipt.month_status}
              </span>
            </div>
          </div>
        </div>

        {/* Amount Breakdown Table */}
        <div className="py-5">
          <table className="w-full text-sm border border-zinc-200 rounded-xl overflow-hidden">
            <thead className="bg-zinc-950 text-white text-xs uppercase">
              <tr>
                <th className="py-2.5 px-4 text-left">Description</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              <tr>
                <td className="py-3 px-4 font-medium">
                  Monthly Karate Training Fee ({formatMonthLabel(receipt.billing_month)})
                </td>
                <td className="py-3 px-4 text-right font-semibold">
                  {formatCurrency(receipt.effective_monthly_fee, currency)}
                </td>
              </tr>
              <tr className="bg-emerald-50/60">
                <td className="py-3 px-4 font-bold text-emerald-900">
                  Amount Paid (This Receipt)
                </td>
                <td className="py-3 px-4 text-right font-black text-base text-emerald-700">
                  {formatCurrency(receipt.amount_paid, currency)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-zinc-600">
                  Total Paid for {formatMonthLabel(receipt.billing_month)}
                </td>
                <td className="py-2.5 px-4 text-right font-semibold text-zinc-800">
                  {formatCurrency(receipt.total_paid_for_month, currency)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-zinc-800">
                  Remaining Balance
                </td>
                <td
                  className={`py-2.5 px-4 text-right font-bold ${
                    receipt.balance_remaining > 0 ? "text-red-600" : "text-emerald-700"
                  }`}
                >
                  {formatCurrency(receipt.balance_remaining, currency)}
                </td>
              </tr>
            </tbody>
          </table>

          {receipt.notes && (
            <p className="text-xs text-zinc-600 mt-3">
              <span className="font-semibold">Notes:</span> {receipt.notes}
            </p>
          )}
        </div>

        {/* Footer Signature */}
        <div className="pt-6 mt-2 border-t border-dashed border-zinc-300 flex items-end justify-between text-xs text-zinc-500">
          <div>
            <p className="font-semibold text-zinc-800">Thank you for training with us!</p>
            <p>Computer-generated official academy fee receipt.</p>
          </div>
          <div className="text-right">
            <div className="w-40 border-b border-zinc-400 mb-1 h-6" />
            <p className="font-bold text-zinc-800 uppercase tracking-wider">
              Authorized Dojo Signature
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-zinc-100 no-print">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 cursor-pointer"
        >
          Close
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer shadow-sm"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
      </div>
    </Modal>
  );
}
