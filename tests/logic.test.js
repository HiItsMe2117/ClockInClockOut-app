import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultState, newPlace, savePlace, applyAutoEvent, daysForPlace, setClockTime,
  weekTotalMs, migrate, exportCsv, weekReport, monthReport, startOfWeek, startOfMonth, addMonths,
  groupIntoWeeks, periodStats, ARM_GRACE_MS,
} from '../src/logic.js';

const at = (hhmm, day = '2026-12-07') => new Date(`${day}T${hhmm}:00`);

function setup() {
  const shop = { ...newPlace({ name: 'Shop', lat: 1, lng: 2, isClock: true }) };
  const gym = { ...newPlace({ name: 'Gym', lat: 3, lng: 4 }) };
  let s = { ...defaultState, places: [shop, gym], armedAt: new Date('2026-12-01T00:00:00').toISOString() };
  return { s, shop, gym };
}

function crossings(s, placeId, list) {
  for (const [type, time, day] of list) s = applyAutoEvent(s, placeId, type, at(time, day)).state;
  return s;
}

test('shop: in = morning arrival, out = final return (midday material run ignored)', () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [
    ['arrive', '06:50'], ['leave', '07:15'],
    ['arrive', '12:05'], ['leave', '12:20'], // back for material
    ['arrive', '16:30'], ['leave', '16:40'], // drop off van, go home
  ]);
  const [day] = daysForPlace(s, shop.id, { now: at('20:00') });
  assert.equal(new Date(day.in.at).getHours(), 6);
  assert.equal(new Date(day.out.at).getHours(), 16);
  assert.equal(new Date(day.out.at).getMinutes(), 30);
  assert.equal(day.spanMs, (9 * 60 + 40) * 60000);
});

test('shop: still out on the job -> running, no clock out yet', () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [['arrive', '06:50'], ['leave', '07:15']]);
  const [day] = daysForPlace(s, shop.id, { now: at('10:50') });
  assert.equal(day.out, null);
  assert.equal(day.running, true);
  assert.equal(day.spanMs, 4 * 3600000);
});

test('GPS bounce at the fence edge does not create punches', () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [['arrive', '06:50'], ['leave', '06:52'], ['arrive', '06:53']]);
  const live = s.punches.filter((p) => !p.deleted);
  assert.equal(live.length, 1);
  assert.equal(live[0].type, 'arrive');
});

test('duplicate enter events are ignored', () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [['arrive', '06:50'], ['arrive', '06:51']]);
  assert.equal(s.punches.length, 1);
});

test('crossings right after turning tracking on are not punches', () => {
  let { s, shop } = setup();
  const t = at('07:00');
  s = { ...s, armedAt: new Date(t.getTime() - ARM_GRACE_MS / 2).toISOString() };
  const r = applyAutoEvent(s, shop.id, 'arrive', t);
  assert.equal(r.logged, null);
  assert.equal(r.state.presence[shop.id], true);
});

test('manual clock out overrides GPS', () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [['arrive', '06:50'], ['leave', '07:15'], ['arrive', '16:30']]);
  s = setClockTime(s, shop.id, 'out', at('16:45'));
  s = setClockTime(s, shop.id, 'out', at('16:50')); // edit again: replaces, not duplicates
  const [day] = daysForPlace(s, shop.id, { now: at('20:00') });
  assert.equal(new Date(day.out.at).getMinutes(), 50);
  assert.equal(s.punches.filter((p) => p.type === 'out').length, 1);
});

test('non-clock place: in = arrival, out = departure', () => {
  let { s, gym } = setup();
  s = crossings(s, gym.id, [['arrive', '18:00'], ['leave', '19:10']]);
  const [day] = daysForPlace(s, gym.id, { now: at('22:00') });
  assert.equal(day.spanMs, 70 * 60000);
});

test('only one clock place at a time', () => {
  let { s, gym, shop } = setup();
  s = savePlace(s, { ...gym, isClock: true });
  assert.equal(s.places.find((p) => p.id === shop.id).isClock, false);
  assert.equal(s.places.find((p) => p.id === gym.id).isClock, true);
});

test('week total sums days', () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [
    ['arrive', '07:00', '2026-12-07'], ['leave', '07:30', '2026-12-07'], ['arrive', '15:00', '2026-12-07'],
    ['leave', '15:10', '2026-12-07'],
    ['arrive', '07:00', '2026-12-08'], ['leave', '07:30', '2026-12-08'], ['arrive', '16:00', '2026-12-08'],
  ]);
  const days = daysForPlace(s, shop.id, { now: at('20:00', '2026-12-08') });
  assert.equal(weekTotalMs(days), 17 * 3600000);
});

test('CSV export lists every live punch with its place', () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [['arrive', '06:50'], ['leave', '07:15']]);
  const csv = exportCsv(s).split('\n');
  assert.equal(csv.length, 3);
  assert.match(csv[1], /"2026-12-07","6:50 AM","Shop","arrived","auto"/);
});

test('weekly report is labelled with the person\'s name', () => {
  let { s, shop } = setup();
  s = { ...crossings(s, shop.id, [['arrive', '07:00'], ['leave', '07:30'], ['arrive', '15:00']]), name: 'Cody' };
  const text = weekReport(s, shop.id, startOfWeek(at('12:00')), at('20:00'));
  assert.match(text, /^Cody: Shop times/);
  assert.match(text, /arrived 7:00 AM, back 3:00 PM \(8h 0m\)/);
});

test('month report groups days into weeks with subtotals', () => {
  let { s, shop } = setup();
  // Fri Dec 4, Mon Dec 7, Tue Dec 8 2026: two different Mon–Sun weeks.
  s = crossings(s, shop.id, [
    ['arrive', '07:00', '2026-12-04'], ['leave', '07:30', '2026-12-04'], ['arrive', '15:00', '2026-12-04'],
    ['arrive', '07:00', '2026-12-07'], ['leave', '07:30', '2026-12-07'], ['arrive', '16:00', '2026-12-07'],
    ['arrive', '06:30', '2026-12-08'], ['leave', '07:00', '2026-12-08'], ['arrive', '16:30', '2026-12-08'],
  ]);
  const text = monthReport({ ...s, name: 'Cody' }, shop.id, startOfMonth(at('12:00', '2026-12-10')), at('20:00', '2026-12-10'));
  assert.match(text, /^Cody: Shop times, December 2026/);
  assert.match(text, /Week of Nov 30 \(8h 0m\)/);
  assert.match(text, /Week of Dec 7 \(19h 0m\)/);
  assert.match(text, /Total: 27h 0m over 3 days/);
});

test("a missed evening departure doesn't swallow the next morning's arrival", () => {
  let { s, shop } = setup();
  s = crossings(s, shop.id, [
    ['arrive', '07:00', '2026-12-07'], ['leave', '07:30', '2026-12-07'], ['arrive', '16:00', '2026-12-07'],
    // (phone never reported leaving that evening)
    ['arrive', '06:45', '2026-12-08'],
  ]);
  const [tue] = daysForPlace(s, shop.id, { now: at('12:00', '2026-12-08') });
  assert.equal(tue.key, '2026-12-08');
  assert.equal(new Date(tue.in.at).getMinutes(), 45);
});

test('month boundaries and stats', () => {
  assert.equal(addMonths(new Date('2027-01-31T12:00:00'), 1).getMonth(), 1); // Jan 31 -> Feb, not March
  assert.equal(startOfMonth(new Date('2026-12-19T15:00:00')).getDate(), 1);
  const days = [
    { key: '2026-12-01', date: new Date('2026-12-01T08:00:00'), in: {}, out: {}, spanMs: 8 * 3600000 },
    { key: '2026-12-02', date: new Date('2026-12-02T08:00:00'), in: {}, out: {}, spanMs: 10 * 3600000 },
    { key: '2026-12-03', date: new Date('2026-12-03T08:00:00'), in: {}, out: null, spanMs: null },
  ];
  assert.deepEqual(periodStats(days), { daysLogged: 2, totalMs: 18 * 3600000, avgMs: 9 * 3600000 });
  assert.equal(groupIntoWeeks(days).length, 1);
});

test('migrates v1 shop location into a clock place', () => {
  const s = migrate({ shopLocation: { lat: 5, lng: 6 }, radius: 200, log: [] });
  assert.equal(s.places.length, 1);
  assert.equal(s.places[0].isClock, true);
  assert.equal(s.places[0].radius, 200);
});
