import assert from 'assert';
import crypto from 'crypto';
import http from 'http';

process.env.NODE_ENV = 'test';

const { app, io } = await import('../server.js');
const { default: dbStore } = await import('../src/models/store.js');

let server;
let baseUrl;

const request = async (method, path, { body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
};

const getNextMonday = () => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 7);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().split('T')[0];
};

async function runIntegrationTests() {
  dbStore.reset();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  let passed = 0;
  let failed = 0;

  const test = async (name, fn) => {
    try {
      await fn();
      console.log(`  PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  FAIL: ${name}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  };

  console.log('\nStarting MediFlow AI HTTP Security & Integration Test Suite...\n');

  let patientAToken = '';
  let patientAId = '';
  let patientBToken = '';
  let patientBId = '';
  let doctorToken = '';
  let doctorId = '';
  let adminToken = '';
  let recepToken = '';
  let bookedAppointmentId = '';
  const nextMonday = getNextMonday();

  await test('Health endpoint reports truthful database connectivity and security headers', async () => {
    const res = await request('GET', '/api/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.database.connected, false);
    assert.strictEqual(res.data.database.mode, 'IN_MEMORY_DEV_ONLY');
    assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
  });

  await test('OpenAPI specification endpoint is available', async () => {
    const res = await request('GET', '/api/docs/openapi.json');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.openapi, '3.0.3');
  });

  await test('Public registration rejects privilege escalation to ADMIN role', async () => {
    const email = `pat_a_${Date.now()}@example.com`;
    const res = await request('POST', '/api/auth/register', {
      body: {
        name: 'Synthetic Patient A',
        email,
        password: 'StrongPassword#2026',
        role: 'ADMIN'
      }
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.data.user.role, 'PATIENT', 'Role must be locked to PATIENT');
    assert.strictEqual(res.data.user.passwordHash, undefined, 'Must not leak passwordHash');
    assert.strictEqual(res.data.user.verificationTokenHash, undefined, 'Must not leak verificationTokenHash');
    patientAToken = res.data.token;
    patientAId = res.data.user.id;
  });

  await test('Second synthetic patient registers with weak password rejected first', async () => {
    const weak = await request('POST', '/api/auth/register', {
      body: { name: 'Weak Pass', email: `weak_${Date.now()}@example.com`, password: '123' }
    });
    assert.strictEqual(weak.status, 400);

    const res = await request('POST', '/api/auth/register', {
      body: {
        name: 'Synthetic Patient B',
        email: `pat_b_${Date.now()}@example.com`,
        password: 'StrongPassword#2026'
      }
    });
    assert.strictEqual(res.status, 201);
    patientBToken = res.data.token;
    patientBId = res.data.user.id;
  });

  await test('Login with wrong password returns 401', async () => {
    const res = await request('POST', '/api/auth/login', {
      body: { email: 'admin@medibook.ai', password: 'WrongPassword!' }
    });
    assert.strictEqual(res.status, 401);
  });

  await test('Seed staff accounts authenticate cleanly', async () => {
    const doc = await request('POST', '/api/auth/login', {
      body: { email: 'amit.verma@medibook.ai', password: 'Password@123', role: 'doctor' }
    });
    assert.strictEqual(doc.status, 200);
    doctorToken = doc.data.token;
    doctorId = doc.data.user.docId || 'doc_1';

    const adm = await request('POST', '/api/auth/login', {
      body: { email: 'admin@medibook.ai', password: 'Password@123', role: 'admin' }
    });
    assert.strictEqual(adm.status, 200);
    adminToken = adm.data.token;

    const rec = await request('POST', '/api/auth/login', {
      body: { email: 'receptionist@medibook.ai', password: 'Password@123', role: 'receptionist' }
    });
    assert.strictEqual(rec.status, 200);
    recepToken = rec.data.token;
  });

  await test('Unauthenticated reset-password and invalid reset tokens are rejected', async () => {
    const noToken = await request('POST', '/api/auth/reset-password', {
      body: { email: 'admin@medibook.ai', newPassword: 'HackedPassword123!' }
    });
    assert.strictEqual(noToken.status, 400);

    const badToken = await request('POST', '/api/auth/reset-password', {
      body: { email: 'admin@medibook.ai', resetToken: 'invalid-token', newPassword: 'HackedPassword123!' }
    });
    assert.strictEqual(badToken.status, 400);
  });

  await test('Forgot-password prevents email enumeration and does not leak default passwords', async () => {
    const resUnknown = await request('POST', '/api/auth/forgot-password', {
      body: { email: 'nobody@nonexistent.example' }
    });
    assert.strictEqual(resUnknown.status, 200);
    assert(!String(resUnknown.data.message).includes('Password@123'));
  });

  await test('Valid single-use password reset token works once and cannot be reused', async () => {
    const email = `reset_${Date.now()}@example.com`;
    await request('POST', '/api/auth/register', {
      body: { name: 'Reset User', email, password: 'OldPassword#123' }
    });
    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
    const usr = await dbStore.findUserByEmail(email);
    await dbStore.updateUser(usr.id, {
      passwordResetTokenHash: hashed,
      passwordResetExpiresAt: new Date(Date.now() + 60000).toISOString()
    });

    const first = await request('POST', '/api/auth/reset-password', {
      body: { email, resetToken: rawToken, newPassword: 'NewPassword#456' }
    });
    assert.strictEqual(first.status, 200);

    const reuse = await request('POST', '/api/auth/reset-password', {
      body: { email, resetToken: rawToken, newPassword: 'AnotherPassword#789' }
    });
    assert.strictEqual(reuse.status, 400, 'Reset token must be single-use');

    const loginNew = await request('POST', '/api/auth/login', {
      body: { email, password: 'NewPassword#456' }
    });
    assert.strictEqual(loginNew.status, 200);
  });

  await test('Unauthenticated access to seed reset, receptionist, audit logs, and CSV export returns 401', async () => {
    assert.strictEqual((await request('POST', '/api/seed/reset')).status, 401);
    assert.strictEqual((await request('GET', '/api/receptionist/queue')).status, 401);
    assert.strictEqual((await request('GET', '/api/analytics/audit-logs')).status, 401);
    assert.strictEqual((await request('GET', '/api/analytics/export/appointments')).status, 401);
    assert.strictEqual((await request('GET', `/api/notifications/${patientAId}`)).status, 401);
  });

  await test('Patient role is rejected from admin, receptionist, and doctor-only endpoints (403)', async () => {
    assert.strictEqual((await request('GET', '/api/receptionist/queue', { token: patientAToken })).status, 403);
    assert.strictEqual((await request('GET', '/api/analytics/audit-logs', { token: patientAToken })).status, 403);
    assert.strictEqual((await request('GET', '/api/analytics/export/appointments', { token: patientAToken })).status, 403);
    assert.strictEqual(
      (await request('POST', '/api/prescriptions', {
        token: patientAToken,
        body: { patientId: patientAId, diagnosis: 'Unauthorized self-rx' }
      })).status,
      403
    );
  });

  await test('Cross-patient medical record and notification access returns 403', async () => {
    const recUpload = await request('POST', '/api/records', {
      token: patientAToken,
      body: { fileName: 'synthetic_blood_panel.pdf', description: 'Synthetic lab report' }
    });
    assert.strictEqual(recUpload.status, 201);

    const badExt = await request('POST', '/api/records', {
      token: patientAToken,
      body: { fileName: 'malware.exe', description: 'Should reject' }
    });
    assert.strictEqual(badExt.status, 400);

    const crossRec = await request('GET', `/api/records/${patientAId}`, { token: patientBToken });
    assert.strictEqual(crossRec.status, 403);

    const crossDel = await request('DELETE', `/api/records/${recUpload.data.id}`, { token: patientBToken });
    assert.strictEqual(crossDel.status, 403);

    const crossNotif = await request('GET', `/api/notifications/${patientAId}`, { token: patientBToken });
    assert.strictEqual(crossNotif.status, 403);
  });

  await test('Doctor cannot modify another doctor profile (403)', async () => {
    const res = await request('PUT', '/api/doctors/doc_2', {
      token: doctorToken,
      body: { consultationFee: 9999 }
    });
    assert.strictEqual(res.status, 403);
  });

  await test('Concurrent booking race condition allows exactly one reservation (201 + 409)', async () => {
    const payload = {
      doctorId,
      appointmentDate: nextMonday,
      startTime: '11:00 AM',
      consultationType: 'VIDEO',
      reasonForVisit: 'Concurrency race verification'
    };

    const [res1, res2] = await Promise.all([
      request('POST', '/api/appointments', { token: patientAToken, body: payload }),
      request('POST', '/api/appointments', { token: patientBToken, body: payload })
    ]);

    const statuses = [res1.status, res2.status].sort();
    assert.deepStrictEqual(statuses, [201, 409], `Expected [201, 409], got ${JSON.stringify(statuses)}`);
    const winner = res1.status === 201 ? res1 : res2;
    bookedAppointmentId = winner.data.id || winner.data.appointment?.id;
    assert(bookedAppointmentId, 'Winning appointment must return ID');
  });

  await test('Full lifecycle: reschedule -> receptionist check-in -> doctor prescription -> patient read', async () => {
    const targetOwnerToken = (await request('GET', `/api/appointments/${bookedAppointmentId}`, { token: patientAToken })).status === 200
      ? patientAToken
      : patientBToken;
    const targetPatientId = targetOwnerToken === patientAToken ? patientAId : patientBId;

    const resched = await request('PATCH', `/api/appointments/${bookedAppointmentId}/reschedule`, {
      token: targetOwnerToken,
      body: { date: nextMonday, timeSlot: '02:00 PM', reason: 'Schedule adjustment' }
    });
    assert.strictEqual(resched.status, 200);

    const checkIn = await request('POST', `/api/receptionist/check-in/${bookedAppointmentId}`, {
      token: recepToken
    });
    assert.strictEqual(checkIn.status, 200);

    const rx = await request('POST', '/api/prescriptions', {
      token: doctorToken,
      body: {
        appointmentId: bookedAppointmentId,
        patientId: targetPatientId,
        diagnosis: 'Synthetic test consultation completed',
        medications: [{ name: 'Synthetic Vitamin D', dosage: '1-0-0', duration: '7 days' }],
        advice: 'Follow up as needed.'
      }
    });
    assert.strictEqual(rx.status, 201);

    const patRxList = await request('GET', '/api/prescriptions', { token: targetOwnerToken });
    assert.strictEqual(patRxList.status, 200);
    assert(patRxList.data.some((p) => p.id === rx.data.id), 'Patient must see issued prescription');
  });

  await test('Admin can access audit logs and CSV export', async () => {
    const logs = await request('GET', '/api/analytics/audit-logs?limit=10', { token: adminToken });
    assert.strictEqual(logs.status, 200);
    assert(Array.isArray(logs.data) && logs.data.length > 0);

    const csv = await request('GET', '/api/analytics/export/appointments', { token: adminToken });
    assert.strictEqual(csv.status, 200);
    assert(typeof csv.data === 'string' && csv.data.includes('AppointmentNumber'));
  });

  io.close();
  await new Promise((resolve) => server.close(resolve));
  console.log(`\nHTTP Security & Integration Results: ${passed} Passed, ${failed} Failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

runIntegrationTests().catch((err) => {
  console.error('Fatal integration test error:', err);
  if (server) server.close();
  process.exit(1);
});
