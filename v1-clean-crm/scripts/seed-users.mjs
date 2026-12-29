import { createClient } from '@supabase/supabase-js';

const users = [
  { mobile: '9767724244', name: 'A. Patil', role: 'Sales Executive', groups: ['Sales'], branches: ['Hadapsar RedWing', 'Phursungi'] },
  { mobile: '9767724246', name: 'B. Desai', role: 'Back Office', groups: ['Back Office'], branches: ['Hadapsar RedWing'] },
  { mobile: '9876543210', name: 'S. Kulkarni', role: 'Accounts', groups: ['Accounts'], branches: ['Hadapsar RedWing', 'Phursungi'] },
  { mobile: '9822334455', name: 'P. More', role: 'Data Entry', groups: ['Data Entry'], branches: ['Hadapsar RedWing'] },
  { mobile: '9767724247', name: 'D. Jadhav', role: 'PDI Inspector', groups: ['PDI'], branches: ['Hadapsar RedWing', 'Service RedWing'] },
  { mobile: '9900112233', name: 'R. Shetty', role: 'Branch Manager', groups: ['Management', 'Sales'], branches: ['Hadapsar RedWing', 'Phursungi'] },
  { mobile: '9767724245', name: 'Admin User', role: 'Admin', groups: ['Admin'], branches: ['Hadapsar RedWing', 'Phursungi'] },
  { mobile: '9000000001', name: 'CEO', role: 'CEO', groups: ['Management'], branches: ['Hadapsar RedWing', 'Phursungi'] },
  { mobile: '9000000002', name: 'Owner', role: 'Owner', groups: ['Management'], branches: ['Hadapsar RedWing', 'Phursungi'] },
  { mobile: '9767724248', name: 'M. Deshmukh', role: 'Sales Manager / GM', groups: ['Sales Manager / GM'], branches: ['Hadapsar RedWing', 'Phursungi'] },
  { mobile: '9767724249', name: 'I. Rao', role: 'Invoice Dept', groups: ['Invoice Dept'], branches: ['Hadapsar RedWing'] },
  { mobile: '9767724250', name: 'B. Kulkarni', role: 'Billing', groups: ['Billing'], branches: ['Hadapsar RedWing'] },
  { mobile: '9767724251', name: 'S. Jadhav', role: 'Store Keeper', groups: ['Store Keeper'], branches: ['Hadapsar RedWing'] },
  { mobile: '9767724252', name: 'R. Patil', role: 'RTO', groups: ['RTO'], branches: ['Hadapsar RedWing'] },
];

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);
const { data: existingData } = await supabase.auth.admin.listUsers({ perPage: 1000 });
const existing = new Map((existingData?.users ?? []).map((u) => [u.email, u]));

for (const u of users) {
  const email = `${u.mobile}@yashhonda.local`;
  let authUser = existing.get(email);
  if (!authUser) {
    const { data, error } = await supabase.auth.admin.createUser({
      email, password: u.mobile, email_confirm: true,
      user_metadata: { name: u.name, mobile: u.mobile },
    });
    if (error) { console.log(`FAILED ${u.mobile}: ${error.message}`); continue; }
    authUser = data.user;
  }
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: authUser.id, mobile: u.mobile, name: u.name, role: u.role,
    groups: u.groups, branch_ids: u.branches, active: true,
    must_change_password: false, contact_override: 'inherit',
  }, { onConflict: 'id' });
  console.log(`${profileError ? 'PROFILE ERROR' : 'OK'} ${u.mobile} ${u.name} (${u.role})`);
}
