# Karate Academy — Management System

A complete, single-member, no-login Karate Academy Management System built with **FastAPI**, **SQLite**, **React**, **Tailwind CSS**, **jsPDF**, and **openpyxl**. Starts with a clean, empty database containing only records entered by the member.

## Key Features
- **No Login / Single Dashboard**: Opens directly into one unified management dashboard controlled by a single member.
- **Dashboard**: Total students, today's present & absent counts, total & monthly fees collected, pending fees, today's classes, 10-day attendance trend, 6-month fee chart, and Dojo Class Rules.
- **Student Management**: Add, edit, view profile/history, delete, search/filter, and assign batches.
- **Attendance Management**: Daily Present/Absent marking (single & bulk), date/batch/student filters, monthly attendance reports, and attendance percentage tracking.
- **Fees & Receipts**: Set recurring or month-only student fees, record payments, track Paid/Pending balances, search payment history, and print/save official payment receipts.
- **Timetable Management**: Weekly class schedules with batches, instructors, timings, and highlighted Today's Timetable.
- **Class Rules & Full-Screen Mode**: Manage Dojo Kun rules on the main dashboard and launch a high-contrast Full-Screen Dojo Display Mode.
- **Reports & Exports**: Daily Attendance, Monthly Attendance, Monthly Fees Collection, Pending Fees, and Student Performance & Summary reports with **PDF** and **Excel (`.xlsx`)** exports.

## Deploy to Render (1-Click Blueprint)

1. Click the Render Blueprint deploy link:
   `https://render.com/deploy?repo=https://github.com/gowtham072007/karate-class`
2. Or in the [Render Dashboard](https://dashboard.render.com/), choose **New + → Blueprint** (or **Web Service**), connect `gowtham072007/karate-class`, and Render will automatically detect `render.yaml` and `Dockerfile`.
   > **Note on SQLite persistence:** Render's Free plan uses an ephemeral filesystem, so SQLite data resets to an empty database when the container redeploys or spins down. For permanent cloud persistence across restarts, attach a Render Persistent Disk mounted at `/app/data` on a paid plan (or point `KARATE_DB_PATH` to a persistent path).

## Quick Start (Local)

```bash
pip install -r requirements.txt
npm install --prefix frontend
npm run build --prefix frontend
python app.py
```

Open `http://127.0.0.1:8000` in your browser.

## Run Tests

```bash
python -m pytest tests/test_api.py -v
```
