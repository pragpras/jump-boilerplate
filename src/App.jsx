import { useMemo, useEffect, useState } from "react";

const API = "https://date.nager.at/api/v3/publicholidays/2025/US";
const KEY = "holidayCalcHist"

const msPDay = 24 * 60 * 60 * 1000;

function localMidnight(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysUntil(yyyyMmDd) {
  const [y, m, da] = yyyyMmDd.split("-").map(Number);
  const target = new Date(y, (m - 1), da);
  const d = new Date();
  const today = localMidnight(new Date());
  const diff = Math.round((localMidnight(target) - today) / msPDay);
  return diff;
}

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveHistory(rows) {
  localStorage.setItem(KEY, JSON.stringify(rows));
}

export default function App() {
  const [holidays, setHolidays] = useState([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [history, setHistory] = useState(loadHistory);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(""); try {
        const res = await fetch(API);
        if (!res.ok) throw new Error();
        const data = await res.json();
        setHolidays(data);
      } catch (e) {
        setErr(e.message)
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const todayLabel = useMemo(() => {
    const now = new Date();
    return now.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selected) return;

    setLoading(true);
    setErr("");

    try {
      const res = await fetch(API, { cache: "no-store" });
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const fresh = await res.json();

      const holiday = fresh.find(h => h.date === selected);
      if (!holiday) throw new Error("Selected holiday not found");

      const delta = daysUntil(holiday.date);

      const row = {
        id: crypto.randomUUID(),
        savedAt: new Date().toISOString(),
        holiday: holiday.localName || holiday.name,
        date: holiday.date,
        daysUntil: delta
      };
      setHistory(prev => [row, ...prev])
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  function clearHistory() {
    if (confirm("Clear?")) {
      setHistory([]);
    }
  }

  return (
    <div className="container">
      <h1>Days Until Holiday (US, 2025)</h1>

      <div className="card">
        <div className="row">
          <small className="muted">Today: {todayLabel}</small>
          <span className="badge">Data source: Nager.Date</span>
        </div>

        <form onSubmit={handleSubmit} className="row">
          <label htmlFor="holiday">Choose a holiday</label>
          <select
            id="holiday"
            value="selected"
            onChange={e => setSelected(e.target.value)}
            disabled={loading || !holidays.length}
          >
            {!holidays.length && <option>Loading...</option>}
            {holidays.map(h => (
              <option key={h.date} value={h.date}>
                {fmtHolidayOption(h)}
              </option>
            ))}
          </select>
          <button className="primary" type="submit" disabled={loading}>
            {loading ? "Working" : "Calculate and Save"}
          </button>
          <button type="button" onClick={clearHistory} disabled={!history.length}>
            Clear History
          </button>
        </form>

        {err && <div className="card error">Error: {err}</div>}
      </div>

      <HistoryTable rows={history} />
    </div>
  )
}

function fmtHolidayOption(h) {
  const d = new Date(h.date + "T00:00:00");
  const weekday = d.toLocaleDateString(undefined, { weekday: "short" });
  const name = h.localName || h.name;
  return `${name} - ${h.date} (${weekday})`;
}

function HistoryTable({ rows }) {
  return (
    <div className="card">
      <h2>History</h2>
      {!rows.length ? (
        <p className="muted">Nothing to see here yet.</p>
      ) : (
        <div>
          <table>
            <thead>
              <tr>
                <th>Saved At</th>
                <th>Holiday</th>
                <th>Date</th>
                <th>Days</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const status = r.daysUntil < 0 ? "Passed" : (r.daysUntil === 0 ? "Today" : "Upcoming");
                return (
                  <tr key={r.id}>
                    <td>{new Date(r.savedAt).toLocaleDateString()}</td>
                    <td>{r.holiday}</td>
                    <td>{r.date}</td>
                    <td>{r.daysUntil}</td>
                    <td>
                      <span className="badge">{status}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}