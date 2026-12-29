import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const { data: candidates } = await supabase.from('bookings').select('id,booking_number,customer_name,stage').like('booking_number', 'DEMO-%').eq('stage', 1).limit(1);
let id, number;
if (candidates?.length) {
  id = candidates[0].id; number = candidates[0].booking_number;
  console.log('Using demo booking', number);
} else {
  const { data } = await supabase.from('bookings').insert({
    booking_number: `DEMO8-${Date.now()}`, booking_date: new Date().toISOString().slice(0, 10),
    customer_name: 'Walkthrough Customer', customer_mobile: '9876599999',
    model: 'Activa 6G', colour: 'Pearl White', branch: 'Hadapsar RedWing', business_line: 'RedWing',
    state: 'submitted', stage: 1, status: 'Create', total_due_paise: 12000000, verified_paise: 12000000, outstanding_paise: 0,
  }).select('id,booking_number').single();
  id = data.id; number = data.booking_number;
  console.log('Created walkthrough booking', number);
}

const steps = [
  [2, { state: 'submitted', status: 'Receipts' }],
  [3, { status: 'Documents' }],
  [4, { accounts_cleared_at: new Date().toISOString(), status: 'Accounts' }],
  [5, { rto_passing_number: 'RT-WALK-8', rto_passing_doc_path: 'walk/rto.pdf', rto_done_doc_path: 'walk/rto.pdf', status: 'RTO' }],
  [6, { technician_name: 'Ramesh Kumar', accessories_issued_at: new Date().toISOString(), status: 'PDI' }],
  [7, { hsrp_ordered_at: new Date().toISOString(), hsrp_order_number: 'HSRP-WALK-8', hsrp_received: true, hsrp_received_at: new Date().toISOString(), status: 'HSRP' }],
  [8, { delivered_at: new Date().toISOString(), status: 'Delivered' }],
];
for (const [stage, patch] of steps) {
  const { error } = await supabase.from('bookings').update({ ...patch, stage, stage_started_at: new Date().toISOString() }).eq('id', id);
  if (error) { console.error(`Stage ${stage} FAILED`, error.message); process.exit(1); }
  await supabase.from('stage_events').insert({ booking_id: id, from_stage: stage - 1, to_stage: stage, action: `Walkthrough activity ${stage}`, notes: null });
  console.log(`Activity ${stage} ✓`);
}
const { data: final } = await supabase.from('bookings').select('stage,status').eq('id', id).maybeSingle();
console.log(`Walk complete: ${number} → activity ${final.stage}, status ${final.status}`);
