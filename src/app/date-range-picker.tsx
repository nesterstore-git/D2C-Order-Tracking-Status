"use client";

import { useMemo, useState } from "react";

type DateRangePickerProps = {
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
};

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toDate(value: string) {
  return new Date(`${value}T00:00:00`);
}

function toValue(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function addMonths(value: Date, months: number) {
  return new Date(value.getFullYear(), value.getMonth() + months, 1);
}

function formatRange(from: string, to: string) {
  const format = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  return `${format.format(toDate(from))} – ${format.format(toDate(to))}`;
}

export function DateRangePicker({ from, to, onApply }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [month, setMonth] = useState(() => new Date(toDate(to).getFullYear(), toDate(to).getMonth(), 1));
  const months = useMemo(() => [month, addMonths(month, 1)], [month]);

  function selectDate(value: string) {
    if (!draftFrom || (draftFrom && draftTo) || value < draftFrom) {
      setDraftFrom(value);
      setDraftTo("");
      return;
    }
    setDraftTo(value);
  }

  function apply() {
    if (!draftFrom || !draftTo) return;
    onApply(draftFrom, draftTo);
    setOpen(false);
  }

  function cancel() {
    setDraftFrom(from);
    setDraftTo(to);
    setOpen(false);
  }

  return <div className="date-picker">
    <button className="date-trigger" type="button" onClick={() => setOpen((visible) => !visible)} aria-expanded={open}>
      <span className="calendar-icon">▣</span><span>Placed</span><strong>{formatRange(from, to)}</strong><span className="caret">⌄</span>
    </button>
    {open && <div className="calendar-popover" role="dialog" aria-label="Choose an order date range">
      <div className="calendar-heading"><span>Custom date range</span><div><button type="button" onClick={() => setMonth((current) => addMonths(current, -1))} aria-label="Previous month">‹</button><button type="button" onClick={() => setMonth((current) => addMonths(current, 1))} aria-label="Next month">›</button></div></div>
      <div className="calendar-months">{months.map((currentMonth) => <CalendarMonth key={currentMonth.toISOString()} month={currentMonth} from={draftFrom} to={draftTo} onSelect={selectDate} />)}</div>
      <div className="calendar-footer"><span>{draftFrom && draftTo ? formatRange(draftFrom, draftTo) : "Select an end date"}</span><div><button type="button" className="text-button" onClick={cancel}>Cancel</button><button type="button" className="apply-button" disabled={!draftFrom || !draftTo} onClick={apply}>Apply</button></div></div>
    </div>}
  </div>;
}

function CalendarMonth({ month, from, to, onSelect }: { month: Date; from: string; to: string; onSelect: (value: string) => void }) {
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const today = toValue(new Date());
  return <section className="calendar-month"><h3>{month.toLocaleString("en-IN", { month: "long", year: "numeric" })}</h3><div className="calendar-grid weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}{Array.from({ length: days }, (_, index) => {
    const value = toValue(new Date(month.getFullYear(), month.getMonth(), index + 1));
    const selected = value === from || value === to;
    const between = Boolean(from && to && value > from && value < to);
    return <button type="button" key={value} className={`${selected ? "selected" : ""} ${between ? "between" : ""} ${value === today ? "today" : ""}`} onClick={() => onSelect(value)}>{index + 1}</button>;
  })}</div></section>;
}
