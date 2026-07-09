const holidays = require("../config/holidays");

// Build a Set of holiday date strings for O(1) lookup
const holidaySet = new Set(holidays.map((h) => h.date));

// Local-timezone YYYY-MM-DD (avoids UTC off-by-one from toISOString)
function isoLocal(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

// Count working days between start and end (inclusive),
// excluding weekends (Sat/Sun) and configured public holidays.
function workingDays(start, end) {
  const s = new Date(start);
  s.setHours(0, 0, 0, 0);
  const e = new Date(end);
  e.setHours(0, 0, 0, 0);
  if (e < s) return 0;

  let count = 0;
  const cursor = new Date(s);
  while (cursor <= e) {
    const dow = cursor.getDay(); // 0 = Sun, 6 = Sat
    if (dow !== 0 && dow !== 6 && !holidaySet.has(isoLocal(cursor))) {
      count++;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

module.exports = { workingDays, holidays, holidaySet };
