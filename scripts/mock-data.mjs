#!/usr/bin/env node
// Chuyển bộ dữ liệu mock của Supabase LOCAL (xem docs/MOI-TRUONG.md mục 6).
//   node scripts/mock-data.mjs small    reset database local rồi nạp bộ (1): website mới hoạt động
//   node scripts/mock-data.mjs large    reset database local rồi nạp bộ (2): website đã hoạt động lâu
//   node scripts/mock-data.mjs demo     reset database local rồi chỉ nạp 20 tài khoản demo
//   node scripts/mock-data.mjs status   xem database local đang chứa bộ nào
// Chỉ làm việc với container Supabase local (supabase_db_<project_id>); không bao giờ kết nối database trên cloud.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEED_DIR = join(ROOT, 'supabase', 'seed');
const SETS = {
  demo: ['01_demo.sql'],
  small: ['01_demo.sql', '02_bulk_lib.sql', '03_small.sql'],
  large: ['01_demo.sql', '02_bulk_lib.sql', '03_large.sql'],
};
// địa chỉ database BÊN TRONG container Supabase local (mật khẩu mặc định của Supabase CLI, không phải bí mật)
const DB_URL = 'postgresql://postgres:postgres@127.0.0.1:5432/postgres';

function projectId() {
  const toml = readFileSync(join(ROOT, 'supabase', 'config.toml'), 'utf8');
  const m = toml.match(/^project_id\s*=\s*"([^"]+)"/m);
  if (!m) throw new Error('Không đọc được project_id trong supabase/config.toml');
  return m[1];
}
const CONTAINER = `supabase_db_${projectId()}`;

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

function containerRunning() {
  const r = spawnSync('docker', ['inspect', '-f', '{{.State.Running}}', CONTAINER], { encoding: 'utf8' });
  if (r.error) fail('Không chạy được lệnh docker. Hãy cài và mở Docker Desktop.');
  return r.status === 0 && r.stdout.trim() === 'true';
}

function psql(sql, { quiet = false } = {}) {
  const args = ['exec', '-i', '-e', `PGOPTIONS=-c client_min_messages=${quiet ? 'warning' : 'notice'}`, CONTAINER,
    // -A -t: chỉ in giá trị (không tiêu đề cột, không dòng "(1 row)") để status() đọc được JSON
    'psql', DB_URL, '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-A', '-t', '-f', '-'];
  const r = spawnSync('docker', args, { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw r.error;
  return r;
}

function status() {
  const r = psql(`select json_build_object(
      'users', (select count(*) from auth.users),
      'bulk', (select count(*) from auth.users where email like '%uit-connect.test'),
      'posts', (select count(*) from public."Post"),
      'problems', (select count(*) from public."Post" where post_type = 'business_problem'),
      'connections', (select count(*) from public."ConnectionRequest"),
      'teams', (select count(*) from public."StudentTeam"),
      'notifications', (select count(*) from public."Notification"))::text;`, { quiet: true });
  if (r.status !== 0) fail(`Không đọc được database local:\n${r.stderr}`);
  const line = r.stdout.trim().split('\n').pop();
  const s = JSON.parse(line);
  const set = s.users === 0 ? 'trống (chưa nạp dữ liệu mock)'
    : s.bulk === 0 ? 'demo (20 tài khoản)'
    : s.bulk < 1000 ? 'small — bộ (1) website mới hoạt động'
    : 'large — bộ (2) website đã hoạt động lâu';
  console.log(`Database local: ${set}`);
  console.log(`  tài khoản ${s.users} · nhóm ${s.teams} · bài đăng ${s.posts} (bài toán ${s.problems}) · kết nối ${s.connections} · thông báo ${s.notifications}`);
}

function load(name) {
  console.log(`→ Reset database local (chạy lại toàn bộ migration, xóa dữ liệu cũ)…`);
  // Windows cần shell để chạy npx.cmd; truyền cả lệnh thành một chuỗi cố định (tránh cảnh báo DEP0190 của Node)
  const reset = process.platform === 'win32'
    ? spawnSync('npx supabase db reset --local --no-seed', { cwd: ROOT, stdio: 'inherit', shell: true })
    : spawnSync('npx', ['supabase', 'db', 'reset', '--local', '--no-seed'], { cwd: ROOT, stdio: 'inherit' });
  if (reset.error || reset.status !== 0) fail('supabase db reset thất bại (xem lỗi ở trên).');

  for (const file of SETS[name]) {
    const started = Date.now();
    console.log(`→ Nạp supabase/seed/${file}${file === '03_large.sql' ? ' (mất vài phút)' : ''}…`);
    const r = psql(readFileSync(join(SEED_DIR, file), 'utf8'));
    const notices = (r.stderr || '').split('\n').filter((l) => l.includes('[mock]')).map((l) => l.replace(/^.*NOTICE:\s*/, '   '));
    if (notices.length) console.log(notices.join('\n'));
    if (r.status !== 0) fail(`Nạp ${file} thất bại:\n${r.stderr}`);
    console.log(`   xong sau ${Math.round((Date.now() - started) / 1000)} giây`);
  }
  status();
}

const cmd = process.argv[2] ?? 'status';
if (!['demo', 'small', 'large', 'status'].includes(cmd)) {
  fail(`Lệnh không hợp lệ "${cmd}". Dùng: demo | small | large | status`);
}
if (!containerRunning()) {
  fail(`Supabase local chưa chạy (không thấy container ${CONTAINER}). Chạy "npx supabase start" trước.`);
}
if (cmd === 'status') status();
else load(cmd);
