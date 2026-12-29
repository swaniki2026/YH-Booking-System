import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const now = () => new Date().toISOString();
const { data: profiles } = await supabase.from('profiles').select('id,mobile,name').order('name');
const people = profiles ?? [];
const byMobile = (m) => people.find((p) => p.mobile === m)?.id ?? people[0]?.id;
const sales = [byMobile('9767724244'), byMobile('9900112233'), byMobile('9767724246')];
const branches = ['Hadapsar RedWing', 'Service RedWing', 'Service BigWing', 'Izeil office', 'BigWing Sales', 'Phursungi', 'Wadki ESD Godown'];
const models = ['Activa 6G', 'Dio', 'Unicorn', 'Honda Shine', 'Hornet 2.0'];
const colours = ['Pearl White', 'Metallic Grey', 'Gloss Red', 'Matte Black'];
const financiers = ['HDFC Bank', 'Bajaj Finance', 'IDFC First Bank', null];
const customers = ['A. Deshmukh','S. Pawar','M. Kulkarni','R. Jadhav','P. Shirke','N. Rao','D. More','K. Rao','V. Patil','S. Jadhav','A. Joshi','R. Kulkarni','P. Desai','M. Shetty','T. Rao'];
const modes = ['Cash', 'UPI', 'Bank transfer'];
const STATUS = { 1: 'Create', 2: 'Receipts', 3: 'Documents', 4: 'Accounts', 5: 'RTO', 6: 'PDI', 7: 'HSRP', 8: 'Delivered' };
const stageDistribution = [4, 4, 4, 5, 4, 3, 3, 2];

async function listStorage(prefix) {
  const found = [];
  const { data } = await supabase.storage.from('documents').list(prefix, { limit: 1000 });
  for (const item of data ?? []) {
    const path = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id === null) found.push(...await listStorage(path));
    else found.push(path);
  }
  return found;
}

const { data: old } = await supabase.from('bookings').select('id').like('booking_number', 'DEMO-%');
for (const b of old ?? []) await supabase.from('bookings').delete().eq('id', b.id);
await supabase.from('quotes').delete().like('quote_number', 'QDEMO-%');
const staleFiles = await listStorage('demo');
for (let i = 0; i < staleFiles.length; i += 100) {
  await supabase.storage.from('documents').remove(staleFiles.slice(i, i + 100));
}
console.log(`Cleaned ${old?.length ?? 0} old demo bookings and ${staleFiles.length} old demo files.`);

let seq = 0;
let created = 0;
const gateIds = [];
const midIds = [];
const deliveredIds = [];
for (let stage = 1; stage <= 8; stage++) {
  for (let n = 0; n < stageDistribution[stage - 1]; n++) {
    seq++;
    const daysAgo = Math.max(0, 12 - Math.floor(seq / 2));
    const date = new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);
    const due = 6000000 + (seq * 1370000) % 9000000;
    const verified = stage > 2 ? due : Math.floor(due * 0.4);
    const customer = customers[(seq - 1) % customers.length];
    const mobile = `98${String(70000000 + seq * 137).slice(-8)}`;
    const financier = financiers[seq % financiers.length];
    const financeMode = financier ? 'finance' : 'cash';
    const stamp = now();
    const { data: b, error } = await supabase.from('bookings').insert({
      booking_number: `DEMO-2611-${String(seq).padStart(4, '0')}`,
      booking_date: date,
      created_at: new Date(Date.now() - daysAgo * 86400000 + 10 * 3600000).toISOString(),
      customer_name: customer, customer_mobile: mobile, customer_email: `${customer.toLowerCase().replace(/[^a-z]/g,'')}@example.com`,
      customer_surname: 'Patil', father_name: 'Ramesh Patil', address: 'Sample Address', city: 'Pune', pincode: '411028', age: 25 + (seq % 20),
      model: models[seq % models.length], colour: colours[seq % colours.length],
      branch: branches[seq % branches.length], business_line: seq % 2 ? 'RedWing' : 'BigWing',
      sales_executive_id: sales[seq % sales.length], financier, finance_mode: financeMode,
      hp_charge_paise: financeMode === 'finance' ? 50000 : 0,
      stage, status: STATUS[stage], state: 'submitted', stage_started_at: stamp,
      totals: { ex_showroom: due - 200000 },
      total_due_paise: due, verified_paise: verified, outstanding_paise: due - verified,
      submitted_at: stamp,
      manager_approved_at: stage >= 3 ? stamp : null,
      chassis_last4: stage >= 3 ? String(1000 + seq) : null,
      accounts_cleared_at: stage >= 4 ? stamp : null,
      edp_completed_at: stage >= 5 ? stamp : null,
      fully_paid_at: stage >= 6 ? stamp : null,
      invoice_ok_rto_at: stage >= 5 ? stamp : null,
      invoice_ok_pdi_at: stage >= 5 ? stamp : null,
      accessories_issued_at: stage >= 6 ? stamp : null,
      technician_name: stage >= 6 ? 'Ramesh Kumar' : null,
      rto_passing_number: stage >= 5 ? `RT-${1000 + seq}` : null,
      rto_passing_date: stage >= 5 ? date : null,
      rto_passing_doc_path: stage >= 5 ? `demo/${seq}/rto.pdf` : null,
      rto_done_doc_path: stage >= 5 ? `demo/${seq}/rto.pdf` : null,
      tax_doc_number: stage >= 4 ? `TAX-${2000 + seq}` : null,
      tax_evidence_path: stage >= 4 ? `demo/${seq}/tax.pdf` : null,
      tax_receipt_path: stage >= 5 ? `demo/${seq}/taxreceipt.pdf` : null,
      hsrp_ordered_at: stage >= 7 ? stamp : null,
      hsrp_order_number: stage >= 7 ? `HSRP-${3000 + seq}` : null,
      hsrp_received: stage >= 7,
      hsrp_received_at: stage >= 7 ? stamp : null,
      hsrp_front_path: stage >= 7 ? `demo/${seq}/hsrp-front.png` : null,
      hsrp_back_path: stage >= 7 ? `demo/${seq}/hsrp-back.png` : null,
      delivered_at: stage >= 8 ? stamp : null,
    }).select('id').single();
    if (error) { console.error('booking failed', error.message); continue; }
    created++;
    const id = b.id;
    if (stage === 1 && gateIds.length === 0) gateIds.push(id);
    if (stage === 5 && midIds.length === 0) midIds.push(id);
    if (stage === 8 && deliveredIds.length === 0) deliveredIds.push(id);
    await supabase.from('price_components').insert([
      { booking_id: id, component_key: 'ex_showroom', label: 'Ex-showroom price', included: true, amount_paise: due - 200000 },
      { booking_id: id, component_key: 'insurance', label: 'Insurance amount', included: true, amount_paise: 120000 },
      { booking_id: id, component_key: 'standard', label: 'STD accessories', included: true, amount_paise: 50000 },
      { booking_id: id, component_key: 'rsa', label: 'RSA', included: true, amount_paise: 19900 },
      { booking_id: id, component_key: 'extended_warranty', label: 'Extended warranty', included: true, amount_paise: 29900 },
      { booking_id: id, component_key: 'helmets', label: 'Helmets', included: true, amount_paise: 89900 },
      { booking_id: id, component_key: 'hypothecation', label: 'HP charges', included: true, amount_paise: financeMode === 'finance' ? 50000 : 0 },
    ]);
    await supabase.from('receipts').insert([
      { booking_id: id, reference: `RCP-${80000 + seq}`, received_on: date, amount_paise: verified, payment_mode: modes[seq % 3], mode_reference: `REF-${seq}`, status: stage > 2 ? 'verified' : 'pending', entered_by: sales[0] },
    ]);
    await supabase.from('consents').insert({ booking_id: id, accepted: true, accepted_at: stamp, accepted_by: sales[0] });

    const specs = [
      ['PAN card', 'pdf'], ['Aadhaar / identity proof', 'pdf'], ['Electricity bill', 'pdf'], ['Water bill', 'pdf'],
    ];
    if (stage >= 3) specs.push(['Sales invoice', 'pdf'], ['Insurance', 'pdf'], ['Form 21', 'pdf'], ['Accessories invoice', 'pdf']);
    if (stage >= 5) specs.push(['RTO passing number', 'pdf'], ['RTO done document', 'pdf']);
    if (stage >= 6) specs.push(['Accessories list', 'pdf'], ['Technician', 'pdf']);
    if (stage >= 7) specs.push(['HSRP front photo', 'png'], ['HSRP back photo', 'png']);
    const isGate = id === gateIds[0];
    await supabase.from('documents').insert(specs.map(([category, ext], i) => {
      const approved = !isGate || (category !== 'Electricity bill' && category !== 'Water bill');
      return {
        booking_id: id, category, storage_path: `demo/${seq}/doc-${i}.${ext}`, version: 1,
        mime_type: ext === 'png' ? 'image/png' : 'application/pdf', size_bytes: 0, compressed: true, is_current: true,
        approved, approved_at: approved ? stamp : null, approved_by: approved ? sales[0] : null, uploaded_by: sales[0],
      };
    }));
    for (let s = 2; s <= stage; s++) {
      await supabase.from('stage_events').insert({ booking_id: id, from_stage: s - 1, to_stage: s, action: `Demo advance to ${s}`, notes: null, actor_id: sales[0], created_at: stamp });
    }
  }
}

const gate = gateIds[0];
const mid = midIds[0];
const delivered = deliveredIds[0];
const commentSpecs = [
  [gate, 1, [
    ['PAN card', 'PAN card scan received at the counter.\nDetails match the customer record on file.'],
    ['Electricity bill', 'Electricity bill is still pending from the customer.\nFollow-up scheduled for tomorrow morning.'],
  ]],
  [mid, 5, [
    ['RTO passing number', 'RTO passing number received from the agency.\nCopy of the passing document is attached for reference.'],
    ['RTO completion document', 'RTO completion document verified by the RTO executive.\nNo discrepancy found in the chassis number.'],
  ]],
  [delivered, 8, [
    ['Ready for delivery', 'PDI completed and HSRP fitted on the vehicle.\nVehicle is ready for customer handover.'],
    ['Delivery date', 'Delivery date confirmed with the customer.\nInvoice and warranty documents handed over at delivery.'],
  ]],
];
const commentRows = [];
commentSpecs.forEach(([bookingId, activity, rows], si) => rows.forEach(([rowKey, text], ci) => {
  commentRows.push({ booking_id: bookingId, activity, author: sales[0], text, row_key: rowKey, created_at: new Date(Date.now() + (si * 10 + ci) * 1000).toISOString() });
}));
await supabase.from('phase_comments').insert(commentRows);

for (let i = 1; i <= 4; i++) {
  await supabase.from('quotes').insert({
    quote_number: `QDEMO-${100 + i}`, mobile: `98765${String(40000 + i)}`, customer_name: customers[i],
    model: models[i], total_paise: 5000000 + i * 100000, status: i === 1 ? 'converted' : 'open', created_by: sales[0],
  });
}
console.log(`Seeded ${created} demo bookings across stages 1-8 with ${commentRows.length} row comments.`);
console.log(`Run: node --env-file=.env.local scripts/seed-demo-files.mjs  (uploads real sample files for every document path)`);
console.log(`Gate: ${gate} | Mid-workflow: ${mid} | Delivered: ${delivered}`);
