import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import { DashboardHeader } from '@/components/layout/DashboardSidebar';
import OrganizerSidebar from '@/components/layout/OrganizerSidebar';
import Button from '@/components/legacy/Button';
import Spinner from '@/components/legacy/Spinner';
import { getEventRegistrations, getMyEvents, type EventRegistration } from '@/services/eventService';
import type { Event, EventStatus } from '@/types/event';
import calendarEventImage from '@/assets/calendar-event.avif';

const statuses: Array<{ status: EventStatus; label: string; color: string }> = [
  { status: 'PUBLISHED', label: 'Published', color: '#103276' },
  { status: 'DRAFT', label: 'Draft', color: '#0669f5' },
  { status: 'COMPLETED', label: 'Completed', color: '#5d8ff7' },
  { status: 'CANCELLED', label: 'Cancelled', color: '#9fb3d9' },
];

const monthKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}`;

function getMonthlyEventSummary(events: Event[]) {
  const now = new Date();
  const startYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(startYear, 7 + index, 1);
    return {
      key: monthKey(date),
      label: date.toLocaleDateString('en-ZA', { month: 'short' }),
      fullLabel: date.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' }),
      total: 0,
      published: 0,
    };
  });
  const monthLookup = new Map(months.map(month => [month.key, month]));
  for (const event of events) {
    const createdAt = new Date(event.createdAt);
    if (!Number.isFinite(createdAt.getTime()) || createdAt > now) continue;
    const month = monthLookup.get(monthKey(createdAt));
    if (!month) continue;
    month.total += 1;
    if (event.status === 'PUBLISHED') month.published += 1;
  }
  return months;
}

const formatPercent = (percent: number) => {
  if (percent > 0 && percent < 0.1) return '<0.1%';
  if (percent > 99.9 && percent < 100) return '>99.9%';
  return `${Number(percent.toFixed(1))}%`;
};

function EventCalendar({ events }: { events: Event[] }) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const firstDay = month.getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthEvents = events
    .map(event => ({ event, date: new Date(event.startTime) }))
    .filter(({ date }) => Number.isFinite(date.getTime()) && date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth())
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const cells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  const monthName = month.toLocaleDateString('en-ZA', { month: 'long' });
  const selectedEvents = monthEvents.filter(({ date }) => date.getDate() === selectedDay);

  function changeMonth(offset: number) {
    setMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1));
    setSelectedDay(null);
  }

  return (
    <section aria-labelledby="report-event-calendar" className="min-w-0 overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm">
      <h2 id="report-event-calendar" className="sr-only">Event calendar</h2>
      <div className="relative flex min-h-24 items-center justify-between gap-2 overflow-hidden bg-white px-3 py-3 sm:min-h-28 sm:px-4">
        <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)} className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-neutral-700 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500">‹</button>
        <div className="relative min-w-0 flex-1 text-center" aria-live="polite">
          <p className="truncate font-serif text-3xl font-semibold italic leading-none text-neutral-950 sm:text-4xl">{monthName}</p>
          <p className="mt-1 text-sm font-bold tracking-widest text-neutral-800">{month.getFullYear()}</p>
        </div>
        <button type="button" aria-label="Next month" onClick={() => changeMonth(1)} className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-neutral-700 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500">›</button>
      </div>
      <div className="grid grid-cols-7 bg-[#37314d] text-center text-[10px] font-semibold uppercase tracking-wide text-white">
        {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => (
          <span key={day} className="py-1.5"><span className="hidden sm:inline">{day}</span><span className="sm:hidden">{day.slice(0, 3)}</span></span>
        ))}
      </div>
      <div className="grid grid-cols-7 border-l border-t border-neutral-300">
        {Array.from({ length: cells }, (_, index) => {
          const day = index - firstDay + 1;
          if (day < 1 || day > daysInMonth) return <div key={`empty-${index}`} aria-hidden="true" className="min-h-14 border-b border-r border-neutral-300 bg-neutral-50/40 sm:min-h-20" />;
          const dayEvents = monthEvents.filter(({ date }) => date.getDate() === day);
          const count = dayEvents.length;
          const label = `${day} ${monthName} ${month.getFullYear()}: ${count} ${count === 1 ? 'event' : 'events'}`;
          if (dayEvents.length === 1) {
            const event = dayEvents[0].event;
            return (
              <Link key={day} to={`/organizer/events/${event.id}`} aria-label={`${label}. View ${event.title}`} className="min-h-14 min-w-0 border-b border-r border-neutral-300 bg-green-50 p-1 text-left hover:bg-green-200 focus-visible:relative focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700 sm:min-h-20 sm:p-1.5">
                <span className="block text-xs font-semibold text-neutral-900">{day}</span>
                <span aria-hidden="true" className="mt-1 inline-block max-w-full rounded bg-green-100 px-1 py-0.5 text-[10px] font-semibold leading-tight text-green-900">1 event</span>
                <img src={calendarEventImage} alt="" className="mt-1 h-5 max-w-full object-contain sm:h-8" />
              </Link>
            );
          }
          if (count > 0) return (
            <button key={day} type="button" aria-label={label} aria-expanded={selectedDay === day} aria-controls="calendar-event-details" onClick={() => setSelectedDay(current => current === day ? null : day)} className={`flex min-h-14 min-w-0 flex-col items-start justify-start border-b border-r border-neutral-300 p-1 text-left hover:bg-green-200 focus-visible:relative focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700 sm:min-h-20 sm:p-1.5 ${selectedDay === day ? 'bg-green-200' : 'bg-green-50'}`}>
              <span className="block text-xs font-semibold text-neutral-900">{day}</span>
              <span aria-hidden="true" className="mt-1 inline-block max-w-full rounded bg-green-100 px-1 py-0.5 text-[10px] font-semibold leading-tight text-green-900">{count} {count === 1 ? 'event' : 'events'}</span>
              <img src={calendarEventImage} alt="" className="mt-1 h-5 max-w-full object-contain sm:h-8" />
            </button>
          );
          return (
            <div key={day} aria-label={label} className="min-h-14 min-w-0 border-b border-r border-neutral-300 bg-white p-1 text-left sm:min-h-20 sm:p-1.5">
              <span className="block text-xs font-semibold text-neutral-900">{day}</span>
            </div>
          );
        })}
      </div>
      <p className="px-3 py-2 text-xs text-neutral-500">Select a date to view its event details. Dates with multiple events let you choose an event. All statuses are included.</p>
      <div id="calendar-event-details" aria-live="polite">
        {selectedDay !== null && (
          <div className="border-t border-neutral-200 px-3 py-3 sm:px-4">
            <h3 className="text-sm font-bold text-neutral-900">Choose an event on {selectedDay} {monthName} {month.getFullYear()}</h3>
            {selectedEvents.length === 0 ? <p className="mt-2 text-sm text-neutral-500">No events on this date.</p> : (
              <ul className="mt-2 space-y-3">
                {selectedEvents.map(({ event }) => (
                  <li key={event.id}>
                    <Link to={`/organizer/events/${event.id}`} className="block rounded-lg border border-neutral-200 p-3 text-sm hover:border-green-500 hover:bg-green-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700">
                      <h4 className="font-semibold text-neutral-900">{event.title}</h4>
                      <p className="mt-1 text-neutral-600">{new Date(event.startTime).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })} – {new Date(event.endTime).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                      <p className="mt-1 text-neutral-600">{event.venue} · {event.status}</p>
                      <p className="mt-2 whitespace-pre-wrap text-neutral-600">{event.description}</p>
                      <span className="mt-2 inline-block font-semibold text-brand-700">View event details<span className="sr-only"> for {event.title}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function BookingHeatmapCalendar({
  registrations,
  loading,
  unavailable,
}: {
  registrations: EventRegistration[] | null;
  loading: boolean;
  unavailable: boolean;
}) {
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - 364);
  const start = new Date(cutoff);
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(today);
  end.setDate(end.getDate() + (6 - end.getDay()));

  const dateKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const dailyCounts = new Map<string, number>();
  for (const registration of registrations ?? []) {
    if (registration.status === 'CANCELLED') continue;
    const date = new Date(registration.createdAt);
    if (!Number.isFinite(date.getTime()) || date > now || date < cutoff) continue;
    const key = dateKey(date);
    dailyCounts.set(key, (dailyCounts.get(key) ?? 0) + 1);
  }

  const weeks: Date[][] = [];
  for (const weekStart = new Date(start); weekStart <= end; weekStart.setDate(weekStart.getDate() + 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + index);
      return date;
    }));
  }
  const maximum = Math.max(1, ...dailyCounts.values());
  const total = [...dailyCounts.values()].reduce((sum, count) => sum + count, 0);
  const levels = ['bg-neutral-100', 'bg-green-200', 'bg-green-400', 'bg-green-600', 'bg-green-800'];

  return (
    <section aria-labelledby="report-booking-heatmap" className="min-w-0 rounded-lg border border-neutral-200 bg-white p-3">
      <h2 id="report-booking-heatmap" className="font-bold text-neutral-900" style={{ fontSize: '0.875rem', lineHeight: 1.25 }}>Booking activity</h2>
      <p className="mt-1 text-sm text-neutral-500">Daily registrations over the past year.</p>
      {loading ? (
        <div role="status" className="mt-5 flex items-center gap-3 text-sm text-neutral-700"><Spinner /> Loading booking activity…</div>
      ) : unavailable ? (
        <p className="mt-5 text-sm text-neutral-500">Booking activity is unavailable.</p>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto pb-2">
            <div className="flex min-w-max gap-1" role="img" aria-label={`Daily booking heat map for the past year, ${total} registrations in total.`}>
              <div aria-hidden="true" className="grid shrink-0 grid-rows-[16px_repeat(7,12px)] gap-1 text-[9px] leading-3 text-neutral-500">
                <span />
                {['Sun', '', 'Tue', '', 'Thu', '', 'Sat'].map((day, index) => <span key={index}>{day}</span>)}
              </div>
              {weeks.map((week, index) => {
                const monthStart = week.find(date => date.getDate() === 1);
                return (
                  <div key={dateKey(week[0])} className="flex shrink-0 flex-col gap-1">
                    <span className="h-4 whitespace-nowrap text-[9px] leading-4 text-neutral-500">
                      {monthStart && index > 0 ? monthStart.toLocaleDateString('en-ZA', { month: 'short' }) : ''}
                    </span>
                    {week.map(date => {
                      const count = dailyCounts.get(dateKey(date)) ?? 0;
                      const level = count === 0 ? 0 : Math.min(4, Math.ceil(count / maximum * 4));
                      const label = `${date.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}: ${count} ${count === 1 ? 'registration' : 'registrations'}`;
                      return (
                        <span
                          key={dateKey(date)}
                          title={label}
                          className={`h-3 w-3 rounded-[3px] ${levels[level]}`}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
            <span>{total} registration{total === 1 ? '' : 's'} in the displayed year</span>
            <span className="flex items-center gap-1.5" aria-label="Activity scale from less to more">
              Less
              {levels.map(level => <span key={level} aria-hidden="true" className={`h-3 w-3 rounded-[3px] ${level}`} />)}
              More
            </span>
          </div>
        </>
      )}
    </section>
  );
}

function StatusChart({ events }: { events: Event[] }) {
  const [selected, setSelected] = useState<EventStatus | null>(null);
  const counts = statuses.map(item => {
    const count = events.filter(event => event.status === item.status).length;
    const percent = events.length ? count / events.length * 100 : 0;
    return { ...item, count, percent, angle: percent * 3.6 };
  });
  const slices = counts.filter(item => item.count > 0).reduce<Array<(typeof counts)[number] & { start: number }>>((result, item) => {
    const previous = result[result.length - 1];
    return [...result, { ...item, start: previous ? previous.start + previous.angle : 0 }];
  }, []);
  const selectedSlice = counts.find(item => item.status === selected);

  return (
    <section className="min-w-0" aria-labelledby="report-status">
      <h2 id="report-status" className="font-bold text-neutral-900" style={{ fontSize: '0.875rem', lineHeight: 1.25 }}>Event status</h2>
      <p className="mt-1 text-sm text-neutral-500">All events by their current status. Total: {events.length}.</p>
      {events.length === 0 ? <p className="mt-6 text-sm text-neutral-500">No events to report yet.</p> : (
        <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative w-56 max-w-full shrink-0">
            <svg viewBox="0 0 200 200" className="block w-full" aria-label="Events by status">
              {slices.map(item => {
                const start = (item.start - 90) * Math.PI / 180;
                const end = (item.start + item.angle - 90) * Math.PI / 180;
                const path = `M 100 100 L ${100 + 98 * Math.cos(start)} ${100 + 98 * Math.sin(start)} A 98 98 0 ${item.angle > 180 ? 1 : 0} 1 ${100 + 98 * Math.cos(end)} ${100 + 98 * Math.sin(end)} Z`;
                const label = `${item.label}: ${item.count} (${formatPercent(item.percent)})`;
                const interaction = {
                  onMouseEnter: () => setSelected(item.status),
                  onMouseLeave: () => setSelected(null),
                  onFocus: () => setSelected(item.status),
                  onBlur: () => setSelected(null),
                };
                const mid = (item.start + item.angle / 2 - 90) * Math.PI / 180;
                const radius = slices.length === 1 ? 0 : 65;
                return (
                  <g key={item.status}>
                    {slices.length === 1
                      ? <circle cx="100" cy="100" r="98" fill={item.color} tabIndex={0} role="img" aria-label={label} {...interaction} />
                      : <path d={path} fill={item.color} tabIndex={0} role="img" aria-label={label} {...interaction} />}
                    {item.percent >= 4 && <text x={100 + radius * Math.cos(mid)} y={100 + radius * Math.sin(mid)} textAnchor="middle" dominantBaseline="middle" fill="white" fontSize="12" fontWeight="bold" pointerEvents="none">{formatPercent(item.percent)}</text>}
                  </g>
                );
              })}
            </svg>
            {selectedSlice && (
              <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded bg-[#071523] px-3 py-2 text-xs text-white shadow-lg">
                <p className="font-bold">{selectedSlice.label}</p>
                <p className="mt-1 flex items-center gap-1"><span className="inline-block h-3 w-3 border border-white" style={{ backgroundColor: selectedSlice.color }} />{selectedSlice.label}: {selectedSlice.count} ({formatPercent(selectedSlice.percent)})</p>
              </div>
            )}
          </div>
          <ul className="w-full space-y-3">
            {counts.map(item => <li key={item.status} className="flex items-center justify-between gap-3 text-sm text-neutral-700"><span className="flex items-center gap-2"><span aria-hidden="true" className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</span><span className="font-bold">{item.count} <span className="font-normal">({formatPercent(item.percent)})</span></span></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}

function CategoryChart({ events }: { events: Event[] }) {
  const counts = new Map<string, number>();
  for (const event of events) counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
  const categories = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const maximum = Math.max(1, ...categories.map(([, count]) => count));
  const step = Math.max(1, Math.ceil(maximum / 4));
  const tickCount = Math.ceil(maximum / step);
  const scaleMaximum = tickCount * step;
  const axisWidth = Math.max(40, String(scaleMaximum).length * 9 + 8);
  const yAxisLabelWidth = 28;
  const leftAxisWidth = axisWidth + yAxisLabelWidth;
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => index * step);
  const barColors = ['#80a6d7', '#baa2ee', '#f47d82', '#e6cc54'];

  return (
    <section className="min-w-0" aria-labelledby="report-categories">
      <h2 id="report-categories" className="font-bold text-neutral-900" style={{ fontSize: '0.875rem', lineHeight: 1.25 }}>Events by category</h2>
      <p className="mt-1 text-sm text-neutral-500">Number of events in each category.</p>
      {categories.length === 0 ? <p className="mt-6 text-sm text-neutral-500">No events to report yet.</p> : (
        <div className="mt-6 overflow-x-auto">
          <div style={{ minWidth: `${Math.max(300, categories.length * 80 + leftAxisWidth)}px` }}>
            <div className="flex">
              <div aria-hidden="true" className="relative h-48 shrink-0" style={{ width: yAxisLabelWidth }}>
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap text-xs font-semibold text-neutral-700">
                  Number of events
                </span>
              </div>
              <div aria-hidden="true" className="relative h-48 shrink-0" style={{ width: axisWidth }}>
                {ticks.map(tick => (
                  <span key={tick} className="absolute right-2 translate-y-1/2 text-xs text-neutral-500" style={{ bottom: `${tick / scaleMaximum * 100}%` }}>
                    {tick}
                  </span>
                ))}
              </div>
              <div className="relative h-48 flex-1 border-b border-l border-neutral-400">
                {ticks.filter(tick => tick > 0).map(tick => (
                  <div key={tick} aria-hidden="true" className="absolute left-0 right-0 border-t border-neutral-200" style={{ bottom: `${tick / scaleMaximum * 100}%` }} />
                ))}
                <ul className="relative flex h-full" aria-label="Events by category">
                  {categories.map(([category, count], index) => (
                    <li key={category} className="relative flex h-full flex-1 items-end justify-center">
                      <span className="sr-only">{category}: {count} {count === 1 ? 'event' : 'events'}</span>
                      <div aria-hidden="true" className="w-12 max-w-[70%]" style={{ height: `${count / scaleMaximum * 100}%`, backgroundColor: barColors[index % barColors.length] }} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div aria-hidden="true" className="flex" style={{ marginLeft: leftAxisWidth }}>
              {categories.map(([category]) => (
                <span key={category} className="flex-1 break-words px-1 pt-2 text-center text-xs text-neutral-700">{category}</span>
              ))}
            </div>
            <p className="mt-3 text-center text-xs font-semibold text-neutral-700" style={{ marginLeft: leftAxisWidth }}>Event category</p>
          </div>
        </div>
      )}
    </section>
  );
}

function EventSummaryChart({ events, booked, capacity }: { events: Event[]; booked: number; capacity: number }) {
  const months = getMonthlyEventSummary(events);

  const maximum = Math.max(1, ...months.map(month => month.total));
  const step = Math.max(1, Math.ceil(maximum / 4));
  const scaleMaximum = 4 * step;
  const ticks = Array.from({ length: 5 }, (_, index) => index * step);
  const left = 42;
  const right = 430;
  const top = 28;
  const bottom = 178;
  const points = months.map((month, index) => ({
    ...month,
    x: left + index * (right - left) / (months.length - 1),
    totalY: bottom - month.total / scaleMaximum * (bottom - top),
  }));
  const line = points.map((point, index) => {
    if (index === 0) return `M ${point.x} ${point.totalY}`;
    const previous = points[index - 1];
    const middle = (previous.x + point.x) / 2;
    return `C ${middle} ${previous.totalY}, ${middle} ${point.totalY}, ${point.x} ${point.totalY}`;
  }).join(' ');
  const totalEvents = events.length;
  const publishedEvents = events.filter(event => event.status === 'PUBLISHED').length;
  const startLabel = months[0].fullLabel;
  const endLabel = months[months.length - 1].fullLabel;

  return (
    <section aria-labelledby="report-summary" className="min-w-0 xl:col-span-3">
      <h2 id="report-summary" className="font-bold text-neutral-900" style={{ fontSize: '0.875rem', lineHeight: 1.25 }}>Event summary</h2>
      <p className="mt-1 text-xs text-neutral-500">Events created each month from {startLabel} through {endLabel}.</p>
      <div className="mt-3 overflow-x-auto">
        <svg viewBox="0 0 460 210" className="block w-full min-w-[400px]" role="img" aria-label={`Line chart of events created by month from ${startLabel} through ${endLabel}`}>
          <text x={left} y="14" fontSize="10" fill="#64748b">Events</text>
          {ticks.map(tick => {
            const y = bottom - tick / scaleMaximum * (bottom - top);
            return (
              <g key={tick}>
                <line x1={left} y1={y} x2={right} y2={y} stroke="#e5e7eb" />
                <text x={left - 7} y={y} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="#64748b">{tick}</text>
              </g>
            );
          })}
          <path d={line} fill="none" stroke="#65d900" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {points.map(point => (
            <g key={point.key}>
              <text x={point.x} y={bottom + 17} textAnchor="middle" fontSize="10" fill="#64748b">{point.label}</text>
              <circle cx={point.x} cy={point.totalY} r="8" fill="transparent">
                <title>{`${point.fullLabel}: ${point.total} total events, ${point.published} currently published`}</title>
              </circle>
            </g>
          ))}
        </svg>
      </div>
      <ul className="sr-only">
        {months.map(month => <li key={month.key}>{month.fullLabel}: {month.total} total events, {month.published} currently published</li>)}
      </ul>
      <dl className="mt-2 divide-y divide-neutral-200">
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-sm text-neutral-600">Total events</dt>
          <dd className="text-sm font-bold text-neutral-900">{totalEvents}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-sm text-neutral-600">Published events</dt>
          <dd className="text-sm font-bold text-neutral-900">{publishedEvents}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-sm text-neutral-600">Booked places / capacity</dt>
          <dd className="text-sm font-bold text-neutral-900">{booked} / {capacity}</dd>
        </div>
      </dl>
      <p className="mt-1 text-xs text-neutral-500">Booked places across all events, including cancelled events.</p>
    </section>
  );
}

export default function OrganizerReports() {
  const [events, setEvents] = useState<Event[] | null>(null);
  const [registrations, setRegistrations] = useState<EventRegistration[] | null>(null);
  const [error, setError] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getMyEvents()
      .then(async response => {
        const loadedEvents = response.data.data;
        if (!active) return;
        setEvents(loadedEvents);
        const results = await Promise.allSettled(loadedEvents.map(event => getEventRegistrations(event.id)));
        if (!active) return;
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          setBookingError(`Bookings could not be loaded for ${failed} ${failed === 1 ? 'event' : 'events'}.`);
          return;
        }
        setRegistrations(results.flatMap(result => result.status === 'fulfilled' ? result.value.data.data : []));
      })
      .catch(loadError => {
        if (active) setError(axios.isAxiosError<{ message?: string }>(loadError)
          ? loadError.response?.data?.message ?? 'Reports could not be loaded.'
          : 'Reports could not be loaded.');
      });
    return () => { active = false; };
  }, [attempt]);

  const retry = () => {
    setEvents(null);
    setRegistrations(null);
    setError('');
    setBookingError('');
    setAttempt(value => value + 1);
  };
  const booked = events?.reduce((sum, event) => sum + Math.max(0, event.capacity - event.availableCapacity), 0) ?? 0;
  const capacity = events?.reduce((sum, event) => sum + event.capacity, 0) ?? 0;

  return (
    <PageWrapper appearance="light">
      <div className="flex flex-col lg:flex-row">
        <OrganizerSidebar />
        <section className="min-w-0 flex-1 p-4 sm:p-6">
          <DashboardHeader title="Reports" topBarSubtitle="Insights across your events and registrations." showNavigation={false} />
          {events && (
            <section aria-labelledby="completed-event-reports" className="mb-5 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 id="completed-event-reports" className="text-lg font-bold text-neutral-900">Final event reports</h2>
                  <p className="mt-1 text-sm text-neutral-500">Review final attendance, vendor, and revenue figures for completed events.</p>
                </div>
              </div>
              {events.some(event => event.status === 'COMPLETED') ? (
                <ul className="mt-4 divide-y divide-neutral-100">
                  {events.filter(event => event.status === 'COMPLETED').map(event => (
                    <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div>
                        <p className="font-semibold text-neutral-900">{event.title}</p>
                        <p className="mt-0.5 text-xs text-neutral-500">{new Date(event.startTime).toLocaleDateString('en-ZA', { dateStyle: 'long' })} · {event.venue}</p>
                      </div>
                      <Link to={`/organizer/reports/events/${event.id}`} className="rounded-lg bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800">View final report</Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-4 rounded-lg bg-neutral-50 p-4 text-sm text-neutral-500">A final report will be available when an event is completed.</p>}
            </section>
          )}
          {error ? (
            <div role="alert" className="rounded-xl bg-rose-50 p-5 text-rose-800">
              <p>{error}</p><Button type="button" className="mt-3" onClick={retry}>Try again</Button>
            </div>
          ) : !events ? (
            <div role="status" className="flex items-center gap-3 py-12 text-neutral-700"><Spinner /> Loading reports…</div>
          ) : (
            <section aria-labelledby="reports-visualization-title" className="rounded-3xl bg-[#f2e5e9] p-3 sm:p-5">
              <div className="overflow-hidden rounded-2xl bg-white p-3 shadow-sm sm:p-5">
                <h2 id="reports-visualization-title" className="organizer-visualization-header rounded-t-xl px-4 py-3 text-center text-sm font-bold text-white" style={{ color: '#fff', fontSize: '0.875rem', lineHeight: 1.25 }}>
                  Data Visualization
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-6">
                  <div className="min-w-0 overflow-hidden rounded-lg border border-neutral-200 bg-white p-3 xl:col-span-3">
                    <CategoryChart events={events} />
                  </div>
                  <div className="min-w-0 overflow-hidden rounded-lg border border-neutral-200 bg-white p-3 xl:col-span-3">
                    <StatusChart events={events} />
                  </div>
                  <div className="min-w-0 space-y-2 xl:col-span-3">
                    <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-3">
                      <EventSummaryChart events={events} booked={booked} capacity={capacity} />
                    </div>
                    <BookingHeatmapCalendar
                      registrations={registrations}
                      loading={!registrations && !bookingError}
                      unavailable={Boolean(bookingError)}
                    />
                  </div>
                  <div className="min-w-0 xl:col-span-3">
                    <EventCalendar events={events} />
                  </div>
                </div>
                {bookingError && (
                  <div role="alert" className="mt-4 rounded-lg border border-neutral-200 bg-white p-4 text-sm text-rose-800">
                    <p>{bookingError}</p><Button type="button" className="mt-3" onClick={retry}>Try again</Button>
                  </div>
                )}
              </div>
            </section>
          )}
        </section>
      </div>
    </PageWrapper>
  );
}
