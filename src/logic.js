// Pure app logic: no React Native imports, so it runs under plain Node for tests.
//
// place: { id, name, lat, lng, radius, isClock, updatedAt, deleted, dirty }
//   isClock = this is where you clock in/out (the shop). Other places just log visits.
// punch: { id, placeId, type, at, source, updatedAt, deleted, dirty }
//   type 'arrive' | 'leave'  -> crossing the edge of a place (auto, from GPS)
//   type 'in' | 'out'        -> a clock time you set by hand; overrides the GPS-derived one
//   dirty = changed on this phone and not yet uploaded.

import { fmtDur, fmtTime } from './format.js';

export const DEFAULT_RADIUS = 150;
export const MAX_PLACES = 20; // iOS can watch at most 20 regions per app.

// Switching tracking on makes the phone immediately report which places you're inside.
// That isn't an arrival, so crossings this soon after arming only update `presence`.
export const ARM_GRACE_MS = 60 * 1000;

// Leaving and coming straight back this fast is GPS drift at the edge (or a U-turn):
// the departure is dropped instead of logging both.
export const BOUNCE_MS = 3 * 60 * 1000;

export const defaultState = {
  version: 3,
  userId: null,
  places: [],
  punches: [],
  presence: {}, // placeId -> true (inside) / false (outside)
  armedAt: null,
  lastSyncAt: null,
};

export function uuid() {
  // RFC 4122 v4 format (Supabase column type is uuid).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const ms = (iso) => new Date(iso).getTime();
const nowIso = () => new Date().toISOString();

export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return { ...defaultState };
  if (raw.version === 3) return { ...defaultState, ...raw };
  // v1 (single work site + shop). Keep the shop as a clock place; the old work-site log isn't shop time.
  const s = { ...defaultState };
  if (raw.shopLocation) {
    s.places = [newPlace({ name: 'Shop', lat: raw.shopLocation.lat, lng: raw.shopLocation.lng, radius: raw.radius, isClock: true })];
  }
  return s;
}

// ---- Places ----

export function newPlace({ name, lat, lng, radius = DEFAULT_RADIUS, isClock = false }) {
  return { id: uuid(), name, lat, lng, radius: radius || DEFAULT_RADIUS, isClock, updatedAt: nowIso(), deleted: false, dirty: true };
}

export const livePlaces = (state) => state.places.filter((p) => !p.deleted);
export const clockPlace = (state) => livePlaces(state).find((p) => p.isClock) || null;

export function savePlace(state, place) {
  const stamped = { ...place, updatedAt: nowIso(), dirty: true, deleted: false };
  let places = state.places.some((p) => p.id === place.id)
    ? state.places.map((p) => (p.id === place.id ? stamped : p))
    : [...state.places, stamped];
  // Only one clock place at a time.
  if (stamped.isClock) {
    places = places.map((p) => (p.id !== stamped.id && p.isClock ? { ...p, isClock: false, updatedAt: nowIso(), dirty: true } : p));
  }
  return { ...state, places };
}

export function deletePlace(state, id) {
  const presence = { ...state.presence };
  delete presence[id];
  return {
    ...state,
    presence,
    places: state.places.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: nowIso(), dirty: true } : p)),
  };
}

// ---- Punches ----

const livePunches = (state, placeId) =>
  state.punches.filter((p) => !p.deleted && (!placeId || p.placeId === placeId)).sort((a, b) => ms(b.at) - ms(a.at));

// Handle an enter/exit from the phone's geofence. Returns { state, logged }.
export function applyAutoEvent(state, placeId, type, at = new Date()) {
  const now = at.getTime();
  const base = { ...state, presence: { ...state.presence, [placeId]: type === 'arrive' } };

  if (!state.places.some((p) => p.id === placeId && !p.deleted)) return { state: base, logged: null };
  if (state.armedAt && now - ms(state.armedAt) < ARM_GRACE_MS) return { state: base, logged: null };

  const last = livePunches(state, placeId).find((p) => p.type === 'arrive' || p.type === 'leave');
  if (last && last.type === type) return { state: base, logged: null };

  if (type === 'arrive' && last && last.type === 'leave' && last.source === 'auto' && now - ms(last.at) < BOUNCE_MS) {
    const punches = state.punches.map((p) => (p.id === last.id ? { ...p, deleted: true, updatedAt: at.toISOString(), dirty: true } : p));
    return { state: { ...base, punches }, logged: null };
  }

  const punch = { id: uuid(), placeId, type, at: at.toISOString(), source: 'auto', updatedAt: at.toISOString(), deleted: false, dirty: true };
  return { state: { ...base, punches: [...state.punches, punch] }, logged: punch };
}

export function addPunch(state, placeId, type, at = new Date(), source = 'manual') {
  const punch = { id: uuid(), placeId, type, at: new Date(at).toISOString(), source, updatedAt: nowIso(), deleted: false, dirty: true };
  return { ...state, punches: [...state.punches, punch] };
}

export function updatePunch(state, id, at) {
  return {
    ...state,
    punches: state.punches.map((p) => (p.id === id ? { ...p, at: new Date(at).toISOString(), updatedAt: nowIso(), dirty: true } : p)),
  };
}

export function deletePunch(state, id) {
  return { ...state, punches: state.punches.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: nowIso(), dirty: true } : p)) };
}

// Set the clock-in or clock-out time for one day by hand (replaces any earlier manual one that day).
export function setClockTime(state, placeId, kind /* 'in' | 'out' */, at) {
  const key = dayKey(at);
  const existing = livePunches(state, placeId).find((p) => p.type === kind && dayKey(p.at) === key);
  return existing ? updatePunch(state, existing.id, at) : addPunch(state, placeId, kind, at, 'manual');
}

// ---- Days ----

export function dayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfWeek(date = new Date()) {
  // Weeks run Monday to Sunday.
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// Work out one day at one place from its punches.
//  Clock place (shop): in = first arrival; out = the LAST time you got back after leaving.
//    A midday stop for material is replaced by the final return, so it never ends your day early.
//  Other places: in = first arrival; out = last departure.
//  A manual 'in' / 'out' that day always wins.
export function summarizeDay(punches, { isClock = false, isToday = false, now = new Date() } = {}) {
  const asc = punches.filter((p) => !p.deleted).sort((a, b) => ms(a.at) - ms(b.at));
  const manualIn = asc.find((p) => p.type === 'in');
  const manualOut = [...asc].reverse().find((p) => p.type === 'out');

  const inPunch = manualIn || asc.find((p) => p.type === 'arrive') || null;
  let outPunch = manualOut || null;

  if (!outPunch && inPunch) {
    const after = asc.filter((p) => ms(p.at) > ms(inPunch.at));
    if (isClock) {
      let sawLeave = false;
      for (const p of after) {
        if (p.type === 'leave') sawLeave = true;
        else if (p.type === 'arrive' && sawLeave) outPunch = p;
      }
    } else {
      outPunch = [...after].reverse().find((p) => p.type === 'leave') || null;
    }
  }
  if (outPunch && inPunch && ms(outPunch.at) <= ms(inPunch.at)) outPunch = null;

  // For today at the shop, a return can still be replaced by a later one.
  const lastCrossing = [...asc].reverse().find((p) => p.type === 'arrive' || p.type === 'leave');
  const outIsFinal = !!outPunch && (!isToday || outPunch.type === 'out' || !isClock);
  const awayAfterOut = isToday && isClock && outPunch && outPunch.type === 'arrive' && lastCrossing?.type === 'leave' && ms(lastCrossing.at) > ms(outPunch.at);

  let spanMs = null;
  if (inPunch) {
    if (outPunch) spanMs = ms(outPunch.at) - ms(inPunch.at);
    else if (isToday) spanMs = now.getTime() - ms(inPunch.at);
  }

  return {
    punches: asc,
    in: inPunch,
    out: outPunch,
    spanMs,
    running: isToday && !!inPunch && !outPunch,
    outIsFinal,
    awayAfterOut: !!awayAfterOut,
  };
}

export function daysForPlace(state, placeId, { from, to, now = new Date() } = {}) {
  const place = state.places.find((p) => p.id === placeId);
  const todayKey = dayKey(now);
  const byDay = new Map();
  for (const p of livePunches(state, placeId)) {
    const t = ms(p.at);
    if (from && t < from.getTime()) continue;
    if (to && t >= to.getTime()) continue;
    const k = dayKey(p.at);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(p);
  }
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, ps]) => ({
      key,
      date: new Date(ps[0].at),
      ...summarizeDay(ps, { isClock: !!place?.isClock, isToday: key === todayKey, now }),
    }));
}

export function weekTotalMs(days) {
  return days.reduce((sum, d) => sum + (d.spanMs && d.spanMs > 0 ? d.spanMs : 0), 0);
}

export function weekReport(state, placeId, weekStart, now = new Date()) {
  const place = state.places.find((p) => p.id === placeId);
  const days = daysForPlace(state, placeId, { from: weekStart, to: addDays(weekStart, 7), now }).reverse();
  const label = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const lines = [`${place?.name || 'Shop'} times, week of ${label}`, ''];
  if (!days.length) lines.push('No punches this week.');
  for (const d of days) {
    const day = d.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const inT = d.in ? fmtTime(d.in.at) : '??';
    const outT = d.out ? fmtTime(d.out.at) : d.running ? 'still on' : '??';
    lines.push(`${day}: in ${inT}, out ${outT}${d.out && d.spanMs ? ` (${fmtDur(d.spanMs)})` : ''}`);
  }
  lines.push('', `Total: ${fmtDur(weekTotalMs(days.filter((d) => d.out)))}`);
  return lines.join('\n');
}

// ---- Sync merge ----

// After uploading, clear `dirty` on rows that haven't changed since, then take newer rows from the server.
// `pushed` maps id -> updatedAt that was uploaded.
export function mergeRemote(state, remote, pushed = new Map()) {
  const mergeList = (local, incoming) => {
    const byId = new Map(local.map((r) => [r.id, pushed.get(r.id) === r.updatedAt ? { ...r, dirty: false } : r]));
    for (const r of incoming) {
      const mine = byId.get(r.id);
      if (!mine) byId.set(r.id, { ...r, dirty: false });
      else if (!mine.dirty && ms(r.updatedAt) > ms(mine.updatedAt)) byId.set(r.id, { ...r, dirty: false });
    }
    return [...byId.values()];
  };
  return {
    ...state,
    places: mergeList(state.places, remote.places || []),
    punches: mergeList(state.punches, remote.punches || []),
    lastSyncAt: nowIso(),
  };
}

export const placeToRow = (p, userId) => ({
  id: p.id, user_id: userId, name: p.name, lat: p.lat, lng: p.lng, radius: p.radius,
  is_clock: p.isClock, deleted: p.deleted, updated_at: p.updatedAt,
});
export const rowToPlace = (r) => ({
  id: r.id, name: r.name, lat: r.lat, lng: r.lng, radius: r.radius, isClock: r.is_clock, deleted: r.deleted, updatedAt: r.updated_at,
});
export const punchToRow = (p, userId) => ({
  id: p.id, user_id: userId, place_id: p.placeId, type: p.type, at: p.at, source: p.source, deleted: p.deleted, updated_at: p.updatedAt,
});
export const rowToPunch = (r) => ({
  id: r.id, placeId: r.place_id, type: r.type, at: r.at, source: r.source, deleted: r.deleted, updatedAt: r.updated_at,
});
