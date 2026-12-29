import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

function esc(val) {
  return String(val ?? '—')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Wraps a JPEG buffer inside a valid single-page PDF (/Filter /DCTDecode).
 */
function jpegToPdf(jpegBuf, width = 900, height = 600) {
  const pageW = Math.round(width * 0.65);
  const pageH = Math.round(height * 0.65);
  const streamCmd = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;

  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
  const obj3 = `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`;
  const obj4Header = `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBuf.length} >>\nstream\n`;
  const obj4Footer = '\nendstream\nendobj\n';
  const obj5 = `5 0 obj\n<< /Length ${Buffer.byteLength(streamCmd)} >>\nstream\n${streamCmd}endstream\nendobj\n`;

  const chunks = [];
  const offsets = [0];
  let cursor = 0;

  const pushStr = (s) => {
    const b = Buffer.from(s, 'latin1');
    chunks.push(b);
    cursor += b.length;
  };
  const pushBuf = (b) => {
    chunks.push(b);
    cursor += b.length;
  };

  pushStr('%PDF-1.4\n');
  offsets.push(cursor); pushStr(obj1);
  offsets.push(cursor); pushStr(obj2);
  offsets.push(cursor); pushStr(obj3);
  offsets.push(cursor); pushStr(obj4Header); pushBuf(jpegBuf); pushStr(obj4Footer);
  offsets.push(cursor); pushStr(obj5);

  const xrefOffset = cursor;
  let xref = `xref\n0 6\n0000000000 65535 f \n`;
  for (let i = 1; i <= 5; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  pushStr(xref);

  return Buffer.concat(chunks);
}

function buildDocumentSvg(category, b) {
  const name = esc(b.customer_name || 'DEMO CUSTOMER');
  const mobile = esc(b.customer_mobile || '9876543210');
  const address = esc([b.address, b.city, b.pincode].filter(Boolean).join(', ') || 'Hadapsar, Pune 411028');
  const model = esc(`${b.model || 'Activa 6G'} · ${b.colour || 'Pearl White'}`);
  const bookingNo = esc(b.booking_number || 'DEMO-0001');
  const date = esc(String(b.booking_date || '2026-12-01').slice(0, 10));
  const chassis = esc(b.chassis_number || `ME4JF502LMT04${b.chassis_last4 || '4821'}`);
  const branch = esc(b.branch || 'Hadapsar RedWing');
  const financier = esc(b.financier || 'Cash');
  const cat = String(category || '').toLowerCase();

  // 1. Aadhaar Card Scan
  if (cat.includes('aadhaar')) {
    return {
      w: 900, h: 580,
      svg: `<svg width="900" height="580" viewBox="0 0 900 580" xmlns="http://www.w3.org/2000/svg">
        <rect width="900" height="580" fill="#F8FAFC"/>
        <rect x="30" y="28" width="840" height="524" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/>
        <rect x="30" y="28" width="840" height="22" rx="6" fill="#FF9933"/>
        <rect x="30" y="50" width="840" height="22" fill="#FFFFFF"/>
        <rect x="30" y="72" width="840" height="22" fill="#138808"/>
        <text x="450" y="67" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0F172A">GOVERNMENT OF INDIA · DEMO AADHAAR CARD</text>
        <rect x="64" y="128" width="160" height="195" rx="10" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
        <circle cx="144" cy="196" r="38" fill="#94A3B8"/>
        <path d="M84 305 C84 258 204 258 204 305 Z" fill="#94A3B8"/>
        <text x="260" y="162" font-family="Arial, sans-serif" font-size="16" fill="#64748B">Name / नाम</text>
        <text x="260" y="192" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#0F172A">${name}</text>
        <text x="260" y="232" font-family="Arial, sans-serif" font-size="16" fill="#64748B">Mobile</text>
        <text x="260" y="260" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#0F172A">${mobile}</text>
        <text x="260" y="298" font-family="Arial, sans-serif" font-size="16" fill="#64748B">Address</text>
        <text x="260" y="324" font-family="Arial, sans-serif" font-size="18" fill="#1E293B">${address}</text>
        <rect x="690" y="130" width="140" height="140" fill="#0F172A" opacity="0.88"/>
        <rect x="705" y="145" width="35" height="35" fill="#FFFFFF"/>
        <rect x="780" y="145" width="35" height="35" fill="#FFFFFF"/>
        <rect x="705" y="220" width="35" height="35" fill="#FFFFFF"/>
        <rect x="755" y="195" width="40" height="40" fill="#FFFFFF"/>
        <line x1="60" y1="380" x2="840" y2="380" stroke="#CC0000" stroke-width="3"/>
        <text x="450" y="438" text-anchor="middle" font-family="Courier New, monospace" font-size="40" font-weight="bold" letter-spacing="4" fill="#0F172A">4821 9034 7712</text>
        <text x="450" y="485" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#CC0000">DEMO SAMPLE · YASH HONDA CRM · ${bookingNo}</text>
      </svg>`
    };
  }

  // 2. PAN Card Scan
  if (cat.includes('pan')) {
    return {
      w: 900, h: 580,
      svg: `<svg width="900" height="580" viewBox="0 0 900 580" xmlns="http://www.w3.org/2000/svg">
        <rect width="900" height="580" fill="#EFF6FF"/>
        <rect x="30" y="28" width="840" height="524" rx="22" fill="#DBEAFE" stroke="#1D4ED8" stroke-width="3"/>
        <rect x="30" y="28" width="840" height="84" rx="18" fill="#1E3A8A"/>
        <text x="64" y="68" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">INCOME TAX DEPARTMENT</text>
        <text x="64" y="96" font-family="Arial, sans-serif" font-size="16" fill="#BFDBFE">GOVT. OF INDIA · DEMO PAN CARD</text>
        <text x="64" y="160" font-family="Arial, sans-serif" font-size="15" fill="#1E40AF">Permanent Account Number</text>
        <text x="64" y="204" font-family="Courier New, monospace" font-size="38" font-weight="bold" letter-spacing="3" fill="#0F172A">ABCDE1234F</text>
        <text x="64" y="256" font-family="Arial, sans-serif" font-size="15" fill="#1E40AF">Name</text>
        <text x="64" y="288" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#0F172A">${name}</text>
        <text x="64" y="336" font-family="Arial, sans-serif" font-size="15" fill="#1E40AF">Booking Ref / Mobile</text>
        <text x="64" y="366" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0F172A">${bookingNo} · ${mobile}</text>
        <rect x="650" y="140" width="175" height="210" rx="10" fill="#FFFFFF" stroke="#3B82F6" stroke-width="2"/>
        <circle cx="737" cy="212" r="40" fill="#93C5FD"/>
        <path d="M675 330 C675 280 800 280 800 330 Z" fill="#93C5FD"/>
        <text x="64" y="450" font-family="Arial, sans-serif" font-size="15" fill="#1E40AF">Signature</text>
        <path d="M64 495 Q120 465 180 492 T290 485" stroke="#0F172A" stroke-width="3" fill="none"/>
        <text x="650" y="500" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#1E3A8A">DEMO SPECIMEN</text>
      </svg>`
    };
  }

  // 3. HSRP Number Plate Photo
  if (cat.includes('hsrp')) {
    return {
      w: 900, h: 520,
      svg: `<svg width="900" height="520" viewBox="0 0 900 520" xmlns="http://www.w3.org/2000/svg">
        <rect width="900" height="520" fill="#1E293B"/>
        <rect x="80" y="110" width="740" height="280" rx="20" fill="#FFFFFF" stroke="#0F172A" stroke-width="8"/>
        <rect x="102" y="132" width="76" height="236" rx="8" fill="#1D4ED8"/>
        <text x="140" y="295" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#FFFFFF">IND</text>
        <text x="505" y="240" text-anchor="middle" font-family="Arial, sans-serif" font-size="82" font-weight="bold" letter-spacing="6" fill="#0F172A">MH 12</text>
        <text x="505" y="335" text-anchor="middle" font-family="Arial, sans-serif" font-size="82" font-weight="bold" letter-spacing="6" fill="#0F172A">YH ${esc(b.chassis_last4 || '4821')}</text>
        <text x="450" y="455" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#CBD5E1">Yash Honda · ${bookingNo} · ${model}</text>
      </svg>`
    };
  }

  // 4. Chassis Pencil Print
  if (cat.includes('chassis')) {
    return {
      w: 900, h: 480,
      svg: `<svg width="900" height="480" viewBox="0 0 900 480" xmlns="http://www.w3.org/2000/svg">
        <rect width="900" height="480" fill="#F8FAFC"/>
        <rect x="40" y="40" width="820" height="400" rx="16" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/>
        <rect x="40" y="40" width="820" height="64" rx="12" fill="#CC0000"/>
        <text x="72" y="80" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">CHASSIS PENCIL PRINT · VERIFIED</text>
        <rect x="80" y="150" width="740" height="120" rx="10" fill="#E2E8F0" stroke="#64748B" stroke-width="2" stroke-dasharray="8 6"/>
        <text x="450" y="225" text-anchor="middle" font-family="Courier New, monospace" font-size="42" font-weight="bold" letter-spacing="4" fill="#1E293B">${chassis}</text>
        <text x="80" y="330" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0F172A">Model: ${model}</text>
        <text x="80" y="366" font-family="Arial, sans-serif" font-size="18" fill="#475569">Booking: ${bookingNo} · Customer: ${name}</text>
        <text x="80" y="400" font-family="Arial, sans-serif" font-size="16" fill="#059669" font-weight="bold">✓ Physical verification completed at ${branch}</text>
      </svg>`
    };
  }

  // 5. General Official Document (Form 21, Sales Invoice, Insurance, Booking Form, Bills, Receipts, RTO Done)
  const title = esc(category || 'Official Document').toUpperCase();
  return {
    w: 900, h: 1120,
    svg: `<svg width="900" height="1120" viewBox="0 0 900 1120" xmlns="http://www.w3.org/2000/svg">
      <rect width="900" height="1120" fill="#F1F5F9"/>
      <rect x="36" y="36" width="828" height="1048" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="36" y="36" width="828" height="116" rx="14" fill="#CC0000"/>
      <text x="72" y="88" font-family="Arial, sans-serif" font-size="30" font-weight="bold" fill="#FFFFFF">YASH HONDA · ${branch}</text>
      <text x="72" y="124" font-family="Arial, sans-serif" font-size="18" fill="#FEE2E2">${title} (DEMO RECORD)</text>

      <rect x="72" y="186" width="756" height="140" rx="10" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="2"/>
      <text x="96" y="222" font-family="Arial, sans-serif" font-size="15" font-weight="bold" fill="#64748B">BOOKING &amp; DOCUMENT REFERENCE</text>
      <text x="96" y="260" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#0F172A">${bookingNo}</text>
      <text x="96" y="296" font-family="Arial, sans-serif" font-size="18" fill="#334155">Date: ${date}   ·   Document: ${title}</text>

      <text x="72" y="376" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#CC0000">CUSTOMER DETAILS</text>
      <line x1="72" y1="390" x2="828" y2="390" stroke="#E2E8F0" stroke-width="2"/>
      <text x="72" y="432" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0F172A">Name: ${name}</text>
      <text x="72" y="468" font-family="Arial, sans-serif" font-size="18" fill="#334155">Mobile: ${mobile}</text>
      <text x="72" y="504" font-family="Arial, sans-serif" font-size="18" fill="#334155">Address: ${address}</text>

      <text x="72" y="576" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#CC0000">VEHICLE &amp; HYPOTHECATION DETAILS</text>
      <line x1="72" y1="590" x2="828" y2="590" stroke="#E2E8F0" stroke-width="2"/>
      <text x="72" y="632" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0F172A">Vehicle: ${model}</text>
      <text x="72" y="668" font-family="Arial, sans-serif" font-size="18" fill="#334155">Chassis / VIN: ${chassis}</text>
      <text x="72" y="704" font-family="Arial, sans-serif" font-size="18" fill="#334155">Financier: ${financier}</text>

      <rect x="72" y="764" width="756" height="170" rx="10" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="2"/>
      <text x="96" y="806" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#059669">✓ PARIVAHAN / VAHAN DMS READY</text>
      <text x="96" y="844" font-family="Arial, sans-serif" font-size="17" fill="#065F46">Compressed &amp; formatted for Yash Honda Booking System.</text>
      <text x="96" y="878" font-family="Arial, sans-serif" font-size="17" fill="#065F46">Verified for Stage Workflow &amp; RTO Processing.</text>

      <text x="72" y="1020" font-family="Arial, sans-serif" font-size="16" fill="#64748B">Authorized Signatory · Yash Honda</text>
      <rect x="610" y="965" width="218" height="72" rx="10" fill="none" stroke="#CC0000" stroke-width="3"/>
      <text x="719" y="1008" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#CC0000">YASH HONDA SEAL</text>
    </svg>`
  };
}

async function generateScanBuffer(category, booking, isImage) {
  const { svg } = buildDocumentSvg(category, booking);
  const pipeline = sharp(Buffer.from(svg));
  if (isImage) {
    return {
      bytes: await pipeline.jpeg({ quality: 82 }).toBuffer(),
      contentType: 'image/jpeg',
    };
  }
  const { data, info } = await pipeline.jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true });
  return {
    bytes: jpegToPdf(data, info.width, info.height),
    contentType: 'application/pdf',
  };
}

async function pool(items, concurrency, worker) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      await worker(item);
    }
  });
  await Promise.all(runners);
}

const { data: bookingsData } = await supabase
  .from('bookings')
  .select('id,booking_number,booking_date,branch,customer_name,customer_mobile,address,city,pincode,model,colour,chassis_number,chassis_last4,financier,rto_passing_doc_path,rto_done_doc_path,tax_evidence_path,tax_receipt_path,hsrp_front_path,hsrp_back_path')
  .like('booking_number', 'DEMO-%');

const bookings = bookingsData ?? [];
const byBookingId = new Map(bookings.map((b) => [b.id, b]));
const ids = bookings.map((b) => b.id);

const { data: documentsData, error: docError } = await supabase
  .from('documents')
  .select('id,booking_id,category,storage_path,mime_type')
  .in('booking_id', ids);

if (docError) {
  console.error('Failed to query demo documents:', docError.message);
  process.exit(1);
}

const targets = new Map();
for (const d of documentsData ?? []) {
  targets.set(d.storage_path, {
    category: d.category,
    booking: byBookingId.get(d.booking_id) ?? {},
    mimeType: d.mime_type,
    documentIds: [d.id, ...(targets.get(d.storage_path)?.documentIds ?? [])],
  });
}

for (const b of bookings) {
  const extras = [
    [b.rto_passing_doc_path, 'RTO passing document'],
    [b.rto_done_doc_path, 'RTO done document'],
    [b.tax_evidence_path, 'Tax payment evidence'],
    [b.tax_receipt_path, 'Tax receipt'],
    [b.hsrp_front_path, 'HSRP front photo'],
    [b.hsrp_back_path, 'HSRP back photo'],
  ];
  for (const [path, cat] of extras) {
    if (typeof path === 'string' && path.startsWith('demo/') && !targets.has(path)) {
      const isImg = /\.(png|jpe?g|webp)$/i.test(path);
      targets.set(path, {
        category: cat,
        booking: b,
        mimeType: isImg ? 'image/jpeg' : 'application/pdf',
        documentIds: [],
      });
    }
  }
}

let uploaded = 0;
let failed = 0;
const failures = [];

await pool([...targets.entries()], 6, async ([storagePath, meta]) => {
  const ext = storagePath.split('.').pop()?.toLowerCase();
  const isImage =
    ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp' || String(meta.mimeType).startsWith('image/');
  const { bytes, contentType } = await generateScanBuffer(meta.category, meta.booking, isImage);

  const { error } = await supabase.storage
    .from('documents')
    .upload(storagePath, bytes, { contentType, upsert: true, cacheControl: '3600' });

  if (error) {
    failed++;
    failures.push(`${storagePath}: ${error.message}`);
    return;
  }
  uploaded++;
  for (const docId of meta.documentIds) {
    await supabase.from('documents').update({ size_bytes: bytes.length, mime_type: contentType }).eq('id', docId);
  }
});

console.log(`Uploaded ${uploaded} realistic demo document scans (${failed} failures).`);
if (failures.length) {
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
