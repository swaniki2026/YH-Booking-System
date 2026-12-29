import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const number = `SMOKE-${Date.now()}`;
const { data: booking, error } = await supabase.from('bookings').insert({
  booking_number: number,
  booking_date: new Date().toISOString().slice(0, 10),
  customer_name: 'Smoke Test', customer_mobile: '9999900000',
  model: 'Activa 6G', colour: 'Pearl White',
  branch: 'Hadapsar RedWing', business_line: 'RedWing',
  state: 'submitted', stage: 1, status: 'Booking created',
  total_due_paise: 100000, verified_paise: 100000, outstanding_paise: 0,
}).select('id').single();
if (error) { console.error('CREATE FAILED', error.message); process.exit(1); }
const id = booking.id;
console.log('Created booking', number);

const steps = [
  [2, { manager_approved_at: new Date().toISOString(), chassis_last4: '1234' }],
  [3, { accounts_cleared_at: new Date().toISOString() }],
  [4, { invoice_ok_rto_at: new Date().toISOString(), invoice_ok_pdi_at: new Date().toISOString() }],
  [5, { accessories_issued_at: new Date().toISOString(), technician_name: 'Test Tech' }],
  [6, { rto_passing_number: 'RT-TEST', rto_done_doc_path: 'test/rto.pdf' }],
  [7, { tax_doc_number: 'TAX-TEST', tax_evidence_path: 'test/tax.pdf' }],
  [8, { tax_receipt_path: 'test/taxreceipt.pdf' }],
  [9, { hsrp_ordered_at: new Date().toISOString(), hsrp_received: true }],
  [10, { ready_at: new Date().toISOString() }],
  [11, { delivered_at: new Date().toISOString() }],
];

let ok = true;
for (const [stage, patch] of steps) {
  const { error: e } = await supabase.from('bookings').update({ ...patch, stage, stage_started_at: new Date().toISOString() }).eq('id', id);
  if (e) { console.error(`Stage ${stage} FAILED: ${e.message}`); ok = false; break; }
  await supabase.from('stage_events').insert({ booking_id: id, from_stage: stage - 1, to_stage: stage, action: `Smoke stage ${stage}`, notes: null });
  console.log(`Stage ${stage}: OK`);
}

const { data: final } = await supabase.from('bookings').select('stage,status').eq('id', id).maybeSingle();
console.log('Final stage:', final?.stage);
await supabase.from('bookings').delete().eq('id', id);
console.log(ok ? 'SMOKE TEST PASSED (test booking removed)' : 'SMOKE TEST FAILED');
process.exit(ok ? 0 : 1);
