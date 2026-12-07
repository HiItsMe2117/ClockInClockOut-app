import { supabase } from './supabase';
import { loadState, mutate } from './storage';
import { mergeRemote, placeToRow, rowToPlace, punchToRow, rowToPunch } from './logic';

const PAGE = 1000;
let running = null;

async function fetchAll(table) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    // Row-level security means this only ever returns the signed-in person's rows.
    const { data, error } = await supabase.from(table).select('*').order('id').range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

async function upsertChunks(table, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + 500));
    if (error) throw error;
  }
}

// Upload anything changed on this phone, then (unless pull=false) download changes from other devices.
// Punches are always saved on the phone first, so a failed sync just means it tries again later.
export function syncNow({ pull = true } = {}) {
  if (running) return running;
  running = (async () => {
    if (!supabase) return { ok: false, reason: 'not-configured' };
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return { ok: false, reason: 'signed-out' };
    const userId = session.user.id;

    const state = await loadState();
    if (state.userId !== userId) return { ok: false, reason: 'user-mismatch' };

    const dirtyPlaces = state.places.filter((p) => p.dirty);
    const dirtyPunches = state.punches.filter((p) => p.dirty);
    const pushed = new Map([...dirtyPlaces, ...dirtyPunches].map((r) => [r.id, r.updatedAt]));

    // Places first: punches reference them.
    await upsertChunks('places', dirtyPlaces.map((p) => placeToRow(p, userId)));
    await upsertChunks('punches', dirtyPunches.map((p) => punchToRow(p, userId)));

    const remote = pull
      ? { places: (await fetchAll('places')).map(rowToPlace), punches: (await fetchAll('punches')).map(rowToPunch) }
      : { places: [], punches: [] };

    await mutate((s) => (s.userId === userId ? mergeRemote(s, remote, pushed) : s));
    return { ok: true };
  })()
    .catch((e) => ({ ok: false, reason: e?.message || 'error' }))
    .finally(() => {
      running = null;
    });
  return running;
}
