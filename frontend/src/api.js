const API_BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  return res.json();
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export const api = {
  getDashboard: () => request("/dashboard"),
  getSettings: () => request("/settings"),
  updateSettings: (data) =>
    request("/settings", { method: "PUT", body: JSON.stringify(data) }),

  // Batches
  getBatches: () => request("/batches"),
  createBatch: (data) =>
    request("/batches", { method: "POST", body: JSON.stringify(data) }),
  updateBatch: (id, data) =>
    request(`/batches/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteBatch: (id) => request(`/batches/${id}`, { method: "DELETE" }),

  // Students
  getNextStudentCode: () => request("/students/next-code"),
  getStudents: (params) => request(`/students${buildQuery(params)}`),
  getStudentDetail: (id) => request(`/students/${id}`),
  createStudent: (data) =>
    request("/students", { method: "POST", body: JSON.stringify(data) }),
  updateStudent: (id, data) =>
    request(`/students/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteStudent: (id) => request(`/students/${id}`, { method: "DELETE" }),

  // Attendance
  getDailyAttendance: (params) =>
    request(`/attendance/daily${buildQuery(params)}`),
  markAttendance: (data) =>
    request("/attendance/mark", { method: "POST", body: JSON.stringify(data) }),
  getMonthlyAttendance: (params) =>
    request(`/attendance/monthly${buildQuery(params)}`),

  // Fees
  getMonthlyFeesStatus: (params) =>
    request(`/fees/monthly-status${buildQuery(params)}`),
  setStudentFee: (data) =>
    request("/fees/student-fee", { method: "PUT", body: JSON.stringify(data) }),
  getPayments: (params) => request(`/fees/payments${buildQuery(params)}`),
  recordPayment: (data) =>
    request("/fees/payments", { method: "POST", body: JSON.stringify(data) }),
  deletePayment: (id) => request(`/fees/payments/${id}`, { method: "DELETE" }),
  getReceipt: (id) => request(`/fees/receipt/${id}`),

  // Timetable
  getTimetable: (params) => request(`/timetable${buildQuery(params)}`),
  createTimetable: (data) =>
    request("/timetable", { method: "POST", body: JSON.stringify(data) }),
  updateTimetable: (id, data) =>
    request(`/timetable/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteTimetable: (id) => request(`/timetable/${id}`, { method: "DELETE" }),

  // Rules
  getRules: () => request("/rules"),
  createRule: (data) =>
    request("/rules", { method: "POST", body: JSON.stringify(data) }),
  updateRule: (id, data) =>
    request(`/rules/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteRule: (id) => request(`/rules/${id}`, { method: "DELETE" }),

  // Reports
  getReport: (type, params) => request(`/reports/${type}${buildQuery(params)}`),
  getReportExcelUrl: (type, params) =>
    `${API_BASE}/reports/${type}/excel${buildQuery(params)}`,

  // Scorecard (Kata & Kumite)
  getScorecardConfig: () => request("/scorecard/config"),
  updateScorecardConfig: (data) =>
    request("/scorecard/config", { method: "PUT", body: JSON.stringify(data) }),

  getKataScores: (params) => request(`/scorecard/kata${buildQuery(params)}`),
  createKataScore: (data) =>
    request("/scorecard/kata", { method: "POST", body: JSON.stringify(data) }),
  updateKataScore: (id, data) =>
    request(`/scorecard/kata/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteKataScore: (id) =>
    request(`/scorecard/kata/${id}`, { method: "DELETE" }),

  getKumiteMatches: (params) => request(`/scorecard/kumite${buildQuery(params)}`),
  createKumiteMatch: (data) =>
    request("/scorecard/kumite", { method: "POST", body: JSON.stringify(data) }),
  updateKumiteMatch: (id, data) =>
    request(`/scorecard/kumite/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteKumiteMatch: (id) =>
    request(`/scorecard/kumite/${id}`, { method: "DELETE" }),

  getScorecardReports: (params) =>
    request(`/scorecard/reports${buildQuery(params)}`),
};
