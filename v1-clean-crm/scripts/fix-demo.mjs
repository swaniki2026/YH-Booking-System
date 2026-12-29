import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const nowIso = () => new Date().toISOString();
const { data: profileRows } = await supabase.from('profiles').select('id,name').order('name');
const actor = profileRows?.[0]?.id ?? null;

const { data: bookingRows } = await supabase.from('bookings').select('*').like('booking_number', 'DEMO-%').order('booking_number');
const bookings = bookingRows ?? [];
if (!bookings.length) {
  console.error('No demo bookings found. Run seed-demo.mjs first.');
  process.exit(1);
}
const ids = bookings.map((b) => b.id);
const seqOf = (b) => Number(String(b.booking_number).split('-').pop()) || 0;

const { data: existingComments } = await supabase.from('phase_comments').select('booking_id,text').in('booking_id', ids);
const gateHint = (existingComments ?? []).find((c) => /pan|aadhaar|document/i.test(c.text ?? ''))?.booking_id;
const gate = bookings.find((b) => b.id === gateHint && b.stage === 1)
  ?? bookings.find((b) => b.stage === 1)
  ?? bookings[0];

function maxAllowedStage(b) {
  if (b.delivered_at) return 8;
  if (b.hsrp_ordered_at && b.hsrp_received) return 7;
  if (b.technician_name && b.accessories_issued_at) return 6;
  if (b.rto_passing_number && b.rto_done_doc_path) return 5;
  return 4;
}

const targets = new Map(bookings.map((b) => [b.id, Math.min(b.stage, maxAllowedStage(b))]));
const stageReady = {
  5: (b) => Boolean(b.rto_passing_number && b.rto_done_doc_path),
  6: (b) => Boolean(b.technician_name && b.accessories_issued_at),
  7: (b) => Boolean(b.hsrp_ordered_at && b.hsrp_received),
  8: (b) => Boolean(b.delivered_at),
};
function dataPatchFor(b, stage) {
  const n = seqOf(b);
  const patch = {};
  if (stage >= 5 && !(b.rto_passing_number && b.rto_done_doc_path)) {
    Object.assign(patch, {
      rto_passing_number: `RT-${1000 + n}`, rto_passing_date: b.booking_date,
      rto_passing_doc_path: `demo/${n}/rto.pdf`, rto_done_doc_path: `demo/${n}/rto.pdf`,
    });
  }
  if (stage >= 6 && !(b.technician_name && b.accessories_issued_at)) {
    Object.assign(patch, {
      technician_name: 'Ramesh Kumar', accessories_issued_at: nowIso(),
      invoice_ok_rto_at: nowIso(), invoice_ok_pdi_at: nowIso(),
    });
  }
  if (stage >= 7 && !(b.hsrp_ordered_at && b.hsrp_received)) {
    Object.assign(patch, {
      hsrp_ordered_at: nowIso(), hsrp_order_number: `HSRP-${3000 + n}`,
      hsrp_received: true, hsrp_received_at: nowIso(),
    });
  }
  if (stage >= 8 && !b.delivered_at) Object.assign(patch, { delivered_at: nowIso() });
  return patch;
}

let promoted = 0;
for (let stage = 1; stage <= 8; stage++) {
  if ([...targets.values()].includes(stage)) continue;
  const candidates = bookings.filter((b) => targets.get(b.id) < stage);
  const ready = candidates.find((b) => !stageReady[stage] || stageReady[stage](b));
  const chosen = ready ?? [...candidates].sort((a, b) => targets.get(b.id) - targets.get(a.id))[0];
  if (!chosen) {
    console.warn(`Could not create a demo booking at stage ${stage}`);
    continue;
  }
  const patch = dataPatchFor(chosen, stage);
  if (Object.keys(patch).length) {
    const { error } = await supabase.from('bookings').update(patch).eq('id', chosen.id);
    if (error) console.error(`Data patch failed for ${chosen.booking_number}:`, error.message);
    Object.assign(chosen, patch);
  }
  targets.set(chosen.id, stage);
  promoted++;
}

let stageChanges = 0;
for (const b of bookings) {
  const stage = targets.get(b.id);
  if (stage === b.stage) continue;
  const { error } = await supabase.from('bookings').update({
    stage, status: stage === 8 ? 'Delivered' : `Stage ${stage}`, stage_started_at: nowIso(),
  }).eq('id', b.id);
  if (error) console.error(`Stage update failed for ${b.booking_number}:`, error.message);
  else stageChanges++;
  b.stage = stage;
}

const { data: docsData } = await supabase.from('documents').select('*').in('booking_id', ids);
const currentDocs = (docsData ?? []).filter((d) => d.is_current);
const gateDocs = currentDocs.filter((d) => d.booking_id === gate.id).sort((a, b) => a.storage_path.localeCompare(b.storage_path));
const identityCategories = ['PAN card', 'Aadhaar / identity proof', 'Electricity bill', 'Water bill'];
const assigned = [];
const pendingDocIds = new Set();
for (const doc of gateDocs.slice(0, 4)) {
  let category = /aadhaar/i.test(doc.category) ? 'Aadhaar / identity proof'
    : /address|electricity/i.test(doc.category) ? 'Electricity bill' : null;
  if (!category || assigned.includes(category)) category = identityCategories.find((c) => !assigned.includes(c));
  assigned.push(category);
  const approved = category === 'PAN card' || category === 'Aadhaar / identity proof';
  if (!approved) pendingDocIds.add(doc.id);
  await supabase.from('documents').update({
    category, approved, approved_at: approved ? nowIso() : null, approved_by: approved ? actor : null,
  }).eq('id', doc.id);
}
for (let i = assigned.length; i < 4; i++) {
  const category = identityCategories.find((c) => !assigned.includes(c));
  assigned.push(category);
  const approved = category === 'PAN card' || category === 'Aadhaar / identity proof';
  if (!approved) pendingDocIds.add(`new:${category}`);
  const { error } = await supabase.from('documents').insert({
    booking_id: gate.id, category, storage_path: `demo/${seqOf(gate)}/doc-${i}.pdf`,
    version: 1, mime_type: 'application/pdf', size_bytes: 0, compressed: true, is_current: true,
    approved, approved_at: approved ? nowIso() : null, approved_by: approved ? actor : null, uploaded_by: actor,
  });
  if (error) console.error('Gate document insert failed:', error.message);
}
for (const doc of currentDocs) {
  if (pendingDocIds.has(doc.id) || (doc.approved && doc.approved_at)) continue;
  await supabase.from('documents').update({
    approved: true, approved_at: doc.approved_at ?? nowIso(), approved_by: doc.approved_by ?? actor,
  }).eq('id', doc.id);
}

const { data: eventsData } = await supabase.from('stage_events').select('id,booking_id,to_stage').in('booking_id', ids);
const staleEvents = (eventsData ?? []).filter((e) => e.to_stage > targets.get(e.booking_id));
for (const e of staleEvents) await supabase.from('stage_events').delete().eq('id', e.id);
const kept = new Set((eventsData ?? []).filter((e) => !staleEvents.includes(e)).map((e) => `${e.booking_id}:${e.to_stage}`));
let eventsAdded = 0;
for (const b of bookings) {
  for (let stage = 2; stage <= targets.get(b.id); stage++) {
    if (kept.has(`${b.id}:${stage}`)) continue;
    const { error } = await supabase.from('stage_events').insert({
      booking_id: b.id, from_stage: stage - 1, to_stage: stage,
      action: `Demo advance to ${stage}`, notes: null, actor_id: actor, created_at: nowIso(),
    });
    if (!error) eventsAdded++;
  }
}

const pastStage2 = bookings.filter((b) => b.stage > 2).map((b) => b.id);
const { data: pendingReceipts } = await supabase.from('receipts').select('id').in('booking_id', pastStage2).neq('status', 'verified');
if (pendingReceipts?.length) {
  await supabase.from('receipts').update({ status: 'verified' }).in('id', pendingReceipts.map((r) => r.id));
}

const mid = bookings.find((b) => b.stage === 5)
  ?? bookings.find((b) => b.stage >= 4 && b.stage <= 7)
  ?? bookings[0];
const delivered = bookings.find((b) => b.stage === 8) ?? bookings[0];
const commentSpecs = [
  { booking: gate, activity: 1, comments: [
    ['PAN card', 'PAN card scan received at the counter.\nDetails match the customer record on file.'],
    ['Electricity bill', 'Electricity bill is still pending from the customer.\nFollow-up scheduled for tomorrow morning.'],
  ] },
  { booking: mid, activity: mid.stage, comments: [
    ['RTO passing number', 'RTO passing number received from the agency.\nCopy of the passing document is attached for reference.'],
    ['RTO completion document', 'RTO completion document verified by the RTO executive.\nNo discrepancy found in the chassis number.'],
  ] },
  { booking: delivered, activity: 8, comments: [
    ['Ready for delivery', 'PDI completed and HSRP fitted on the vehicle.\nVehicle is ready for customer handover.'],
    ['Delivery date', 'Delivery date confirmed with the customer.\nInvoice and warranty documents handed over at delivery.'],
  ] },
];
const commentRows = [];
commentSpecs.forEach((spec, si) => spec.comments.forEach(([rowKey, text], ci) => {
  commentRows.push({
    booking_id: spec.booking.id, activity: spec.activity, author: actor, text, row_key: rowKey,
    created_at: new Date(Date.now() + (si * 10 + ci) * 1000).toISOString(),
  });
}));
const { error: commentError } = await supabase.from('phase_comments').insert(commentRows);
if (commentError) console.error('Comment insert failed:', commentError.message);

console.log(`Normalized ${bookings.length} demo bookings: stage corrections ${stageChanges}, promoted ${promoted}, stale events removed ${staleEvents.length}, events added ${eventsAdded}.`);
console.log(`Documents: ${currentDocs.length} current, ${pendingDocIds.size} intentionally pending on gate booking; receipts verified: ${pendingReceipts?.length ?? 0} updated; comments inserted: ${commentRows.length}.`);
console.log(`Gate demo      -> ${gate.booking_number} | ${gate.id}`);
console.log(`Mid-workflow   -> ${mid.booking_number} | ${mid.id} | stage ${mid.stage}`);
console.log(`Delivered demo -> ${delivered.booking_number} | ${delivered.id}`);
