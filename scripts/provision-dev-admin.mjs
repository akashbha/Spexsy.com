import fs from 'node:fs';
import path from 'node:path';

function loadEnvLocal() {
  const filePath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

if (process.env.APP_ENV === 'production') {
  console.error('Refusing to run dev admin provisioning in production.');
  process.exit(1);
}

const emailArgIndex = process.argv.indexOf('--email');
const email = (emailArgIndex >= 0 ? process.argv[emailArgIndex + 1] : '')?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: node scripts/provision-dev-admin.mjs --email <admin-email>');
  process.exit(1);
}

const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
const serviceKey = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!supabaseUrl || !serviceKey) {
  console.error('SUPABASE_URL and SUPABASE_SECRET_KEY are required in .env.local.');
  process.exit(1);
}

async function main() {
  const listRes = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=200`, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
  });
  if (!listRes.ok) {
    throw new Error(`Failed to list Supabase Auth users (${listRes.status})`);
  }
  const listData = await listRes.json();
  const users = Array.isArray(listData?.users) ? listData.users : [];
  let user = users.find((u) => String(u.email || '').toLowerCase() === email);

  if (!user) {
    const createRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        email_confirm: true,
        user_metadata: { role: 'admin', provisioned_by: 'dev-cli' },
      }),
    });
    if (!createRes.ok) {
      throw new Error(`Failed to create Supabase Auth admin user (${createRes.status})`);
    }
    user = await createRes.json();
  }

  const outPath = path.resolve(process.cwd(), '.local-dev-admin.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        email,
        authUserId: user.id,
        fullName: 'SPEXSY Dev Administrator',
        assignedStoreIds: ['spexsy-kengeri', 'spexsy-mallathalli'],
        provisionedAt: new Date().toISOString(),
      },
      null,
      2
    )
  );
  console.log(`Provisioned dev admin ${email} (authUserId=${user.id}) -> .local-dev-admin.json`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
