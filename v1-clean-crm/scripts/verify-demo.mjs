import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function pool(items, concurrency, worker) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) await worker(items[cursor++]);
  });
  await Promise.all(runners);
}

const { data: bookingRows } = await supabase.from('bookings').select('id,booking_number,stage').like('booking_number', 'DEMO-%').order('booking_number');
const bookings = bookingRows ?? [];
const ids = bookings.map((b) => b.id);
const stageOf = new Map(bookings.map((b) => [b.id, b.stage]));

console.log('=== DEMO VERIFICATION ===');
console.log(`Demo bookings: ${bookings.length}`);
const byStage = new Map(Array.from({ length: 8 }, (_, i) => [i + 1, []]));
for (const b of bookings) byStage.get(b.stage)?.push(b.booking_number);
for (let s = 1; s <= 8; s++) {
  console.log(`  stage ${s}: ${byStage.get(s).length} ${byStage.get(s).slice(0, 3).join(', ')}`);
}
const missingStages = [...byStage.entries()].filter(([, list]) => list.length === 0).map(([s]) => s);
console.log(`  stages 1-8 all represented: ${missingStages.length === 0 ? 'YES' : 'NO (missing ' + missingStages.join(',') + ')'}`);

const { data: docsData } = await supabase.from('documents').select('id,booking_id,category,storage_path,approved,approved_at,is_current').in('booking_id', ids);
const currentDocs = (docsData ?? []).filter((d) => d.is_current);
let withFile = 0;
const missingFiles = [];
await pool(currentDocs, 10, async (d) => {
  const { data, error } = await supabase.storage.from('documents').info(d.storage_path);
  if (!error && data) withFile++;
  else missingFiles.push(d.storage_path);
});
console.log(`Current documents with a real file in storage: ${withFile}/${currentDocs.length}`);
if (missingFiles.length) console.log(`  missing (${missingFiles.length}): ${[...new Set(missingFiles)].slice(0, 10).join(', ')}`);

const approved = currentDocs.filter((d) => d.approved && d.approved_at);
const pending = currentDocs.filter((d) => !d.approved || !d.approved_at);
const pendingByBooking = new Map();
for (const d of pending) pendingByBooking.set(d.booking_id, (pendingByBooking.get(d.booking_id) ?? 0) + 1);
console.log(`Document approvals: ${approved.length} approved / ${pending.length} pending`);
for (const [bookingId, count] of pendingByBooking) {
  const b = bookings.find((x) => x.id === bookingId);
  console.log(`  pending booking: ${b?.booking_number ?? bookingId} (${count} docs: ${pending.filter((d) => d.booking_id === bookingId).map((d) => d.category).join(', ')})`);
}

const { data: eventsData } = await supabase.from('stage_events').select('id,booking_id,to_stage').in('booking_id', ids);
const stale = (eventsData ?? []).filter((e) => e.to_stage > stageOf.get(e.booking_id));
const seen = new Set((eventsData ?? []).map((e) => `${e.booking_id}:${e.to_stage}`));
let missingEvents = 0;
for (const b of bookings) for (let s = 2; s <= b.stage; s++) if (!seen.has(`${b.id}:${s}`)) missingEvents++;
console.log(`Stage events: ${eventsData?.length ?? 0} total, ${stale.length} with to_stage > booking stage, ${missingEvents} missing historical events`);
if (stale.length) console.log(`  stale sample: ${stale.slice(0, 5).map((e) => e.to_stage + '>' + stageOf.get(e.booking_id)).join(', ')}`);

const { data: commentsData } = await supabase.from('phase_comments').select('id,booking_id,text,row_key').in('booking_id', ids);
const comments = commentsData ?? [];
const rowKeyed = comments.filter((c) => c.row_key);
const multilineBookings = new Set(comments.filter((c) => (c.text ?? '').includes('\n') && c.row_key).map((c) => c.booking_id));
console.log(`Phase comments: ${comments.length} total, ${rowKeyed.length} with row_key, ${multilineBookings.size} bookings with multi-line row comments`);
for (const bookingId of multilineBookings) {
  const b = bookings.find((x) => x.id === bookingId);
  console.log(`  ${b?.booking_number ?? bookingId}: ${comments.filter((c) => c.booking_id === bookingId && c.row_key).map((c) => c.row_key).join(', ')}`);
}

const pastStage2 = bookings.filter((b) => b.stage > 2).map((b) => b.id);
const { data: receiptsData } = await supabase.from('receipts').select('id,booking_id,status').in('booking_id', pastStage2);
const unverified = (receiptsData ?? []).filter((r) => r.status !== 'verified');
console.log(`Receipts past stage 2: ${(receiptsData ?? []).length} total, ${unverified.length} not verified`);

const ok = missingStages.length === 0 && missingFiles.length === 0 && stale.length === 0
  && missingEvents === 0 && unverified.length === 0 && pendingByBooking.size === 1
  && [...pendingByBooking.values()][0] === 2 && multilineBookings.size >= 2;
console.log(`RESULT: ${ok ? 'PASS' : 'FAIL'}`);
process.exitCode = ok ? 0 : 1;
