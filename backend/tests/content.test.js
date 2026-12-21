import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ADMIN, createAdmin, createTestContext, loginAgent } from './helpers.js'

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

async function setup(t, { now } = {}) {
  const uploadDir = mkdtempSync(path.join(tmpdir(), 'ziyokor-uploads-'))
  const ctx = createTestContext({ env: { UPLOAD_DIR: uploadDir }, now: now ?? (() => new Date('2026-12-18T05:00:00Z')) })
  t.after(() => {
    ctx.close()
    rmSync(uploadDir, { recursive: true, force: true })
  })
  await createAdmin(ctx)
  const agent = await loginAgent(ctx)
  return { ctx, agent, uploadDir }
}

async function seedStudent(agent, { name = 'Aziza Karimova', phone = '+998901234567', joined = '2026-12-01' } = {}) {
  const { body: course } = await agent.post('/api/admin/courses').send({ name: `Ingliz tili ${phone.slice(-4)}`, monthlyPrice: 500000 }).expect(201)
  const { body: group } = await agent
    .post('/api/admin/groups')
    .send({ name: `G-${phone.slice(-4)}`, courseId: course.id, lessonDays: [1, 3, 5], startTime: '14:00', endTime: '15:30', room: phone.slice(-4) })
    .expect(201)
  const { body: student } = await agent
    .post('/api/admin/students')
    .send({ fullName: name, phone, enrolledDate: joined, enrollment: { groupId: group.id, joinedDate: joined, monthlyFee: 500000 } })
    .expect(201)
  return { course, group, student }
}

test('phase 5 endpoints require a logged-in admin; the website content does not', async (t) => {
  const { ctx } = await setup(t)
  const anonymous = ctx.agent()
  for (const [method, url] of [
    ['get', '/api/admin/results'], ['post', '/api/admin/results'], ['get', '/api/admin/settings'], ['put', '/api/admin/settings/center'],
    ['post', '/api/admin/settings/logo'], ['post', '/api/admin/settings/photo'], ['delete', '/api/admin/settings/photo'], ['get', '/api/admin/profile'], ['post', '/api/admin/profile/password'], ['get', '/api/admin/testimonials'],
    ['post', '/api/admin/teachers/1/photo'],
  ]) {
    await anonymous[method](url).send({}).expect(401)
  }
  await anonymous.get('/api/public/site').expect(200)
  await anonymous.get('/api/admin/results/options').expect(401)
})

// ── Results ──────────────────────────────────────────────────────────────────

test('results: validation, filters, editing, profile and the website (short names only)', async (t) => {
  const { agent, ctx } = await setup(t)
  const { student } = await seedStudent(agent)
  const base = { studentId: student.id, examName: 'CEFR Multilevel', examDate: '2026-12-10' }

  assert.ok((await agent.post('/api/admin/results').send(base).expect(400)).body.fields.overall, 'at least one score')
  assert.ok((await agent.post('/api/admin/results').send({ ...base, examDate: '2026-12-25', overall: 60 }).expect(400)).body.fields.examDate)
  assert.ok((await agent.post('/api/admin/results').send({ ...base, listening: 101 }).expect(400)).body.fields.listening)
  assert.ok((await agent.post('/api/admin/results').send({ ...base, reading: 6.55 }).expect(400)).body.fields.reading)
  assert.ok((await agent.post('/api/admin/results').send({ ...base, cefrLevel: 'D1' }).expect(400)).body.fields.cefrLevel)
  assert.ok((await agent.post('/api/admin/results').send({ ...base, studentId: 999, overall: 5 }).expect(400)).body.fields.studentId)

  const { body: first } = await agent
    .post('/api/admin/results')
    .send({ ...base, listening: 62, reading: 58, writing: 51, speaking: 60, overall: 57.8, cefrLevel: 'B2', note: 'Yaxshi natija' })
    .expect(201)
  assert.equal(first.studentName, 'Aziza Karimova')
  assert.equal(first.isPublic, false)
  const { body: ielts } = await agent.post('/api/admin/results').send({ ...base, examName: 'IELTS', examDate: '2026-11-20', overall: 6.5, cefrLevel: 'B2' }).expect(201)

  const { body: list } = await agent.get('/api/admin/results?cefr=B2').expect(200)
  assert.equal(list.total, 2)
  assert.equal(list.items[0].id, first.id, 'newest exam first')
  assert.equal(list.levels.B2, 2)
  assert.equal((await agent.get('/api/admin/results?q=ielts').expect(200)).body.total, 1)
  assert.equal((await agent.get('/api/admin/results?published=true').expect(200)).body.total, 0)
  assert.equal((await agent.get('/api/admin/results?from=2026-12-01').expect(200)).body.total, 1)

  // Publishing shows the result on the website with a shortened name and no phone.
  const { body: published } = await agent.put(`/api/admin/results/${first.id}`).send({ ...base, overall: 57.8, cefrLevel: 'B2', isPublic: true }).expect(200)
  assert.equal(published.isPublic, true)
  assert.equal(published.listening, null, 'update replaces all fields')
  const { body: site } = await ctx.agent().get('/api/public/site').expect(200)
  assert.deepEqual(site.results.map((r) => [r.name, r.overall, r.cefrLevel]), [['Aziza K.', 57.8, 'B2']])
  assert.ok(!JSON.stringify(site).includes('901234567'), 'no student phone on the website')
  assert.ok(!JSON.stringify(site).includes('Karimova'), 'no full student name on the website')

  const { body: profile } = await agent.get(`/api/admin/students/${student.id}`).expect(200)
  assert.equal(profile.results.length, 2)

  await agent.delete(`/api/admin/results/${ielts.id}`).expect(200)
  await agent.get(`/api/admin/results/${ielts.id}`).expect(404)
})

test('results: national certificate (subject, score, grade), other results and the type filter', async (t) => {
  const { agent, ctx } = await setup(t)
  const { student } = await seedStudent(agent)
  const base = { studentId: student.id, examDate: '2026-12-10' }

  // National certificate: a subject and a score or grade are required; grades are A+ … C.
  const missing = (await agent.post('/api/admin/results').send({ ...base, examType: 'milliy' }).expect(400)).body.fields
  assert.ok(missing.subject && missing.grade)
  assert.ok((await agent.post('/api/admin/results').send({ ...base, examType: 'milliy', subject: 'Matematika', grade: 'D' }).expect(400)).body.fields.grade)
  assert.ok((await agent.post('/api/admin/results').send({ ...base, examType: 'toefl', overall: 5 }).expect(400)).body.fields.examType)
  const { body: milliy } = await agent
    .post('/api/admin/results')
    .send({ ...base, examType: 'milliy', examName: 'Milliy sertifikat', subject: 'Matematika', overall: 61.5, grade: 'B+', isPublic: true })
    .expect(201)
  assert.deepEqual([milliy.examType, milliy.subject, milliy.overall, milliy.grade], ['milliy', 'Matematika', 61.5, 'B+'])

  // Other results (an olympiad) need a name; scores are optional.
  assert.ok((await agent.post('/api/admin/results').send({ ...base, examType: 'other' }).expect(400)).body.fields.examName)
  const { body: olympiad } = await agent.post('/api/admin/results').send({ ...base, examType: 'other', examName: 'Matematika olimpiadasi, 1-o‘rin', isPublic: true }).expect(201)

  // The grade belongs to the national certificate only; a client sending no type gets CEFR.
  const { body: cefr } = await agent.post('/api/admin/results').send({ ...base, examName: 'CEFR Multilevel', overall: 57, cefrLevel: 'B2', grade: 'A' }).expect(201)
  assert.deepEqual([cefr.examType, cefr.grade], ['cefr', null])

  assert.equal((await agent.get('/api/admin/results?type=milliy').expect(200)).body.total, 1)
  assert.equal((await agent.get('/api/admin/results?type=other').expect(200)).body.items[0].id, olympiad.id)
  await agent.get('/api/admin/results?type=toefl').expect(400)

  // The website gets type, subject and grade, still with short names only.
  const { body: site } = await ctx.agent().get('/api/public/site').expect(200)
  assert.equal(site.results.length, 2, 'the unpublished CEFR result is not shown')
  const shown = Object.fromEntries(site.results.map((r) => [r.examType, r]))
  assert.deepEqual([shown.milliy.name, shown.milliy.subject, shown.milliy.overall, shown.milliy.grade], ['Aziza K.', 'Matematika', 61.5, 'B+'])
  assert.equal(shown.other.examName, 'Matematika olimpiadasi, 1-o‘rin')

  const { body: profile } = await agent.get(`/api/admin/students/${student.id}`).expect(200)
  assert.deepEqual(profile.results.map((r) => r.examType).sort(), ['cefr', 'milliy', 'other'])
})

// ── Settings, logo and teacher photos ────────────────────────────────────────

test('settings: nothing invented by default, validation, system settings', async (t) => {
  const { agent } = await setup(t)
  const { body: initial } = await agent.get('/api/admin/settings').expect(200)
  assert.equal(initial.center.name, 'ZIYOKOR')
  assert.equal(initial.center.phone, '')
  assert.equal(initial.center.address, '')
  assert.equal(initial.center.logoUrl, null)
  assert.equal(initial.center.photoUrl, null)
  assert.deepEqual(initial.system, { dueDay: 10, reminderDaysBefore: 3, showStats: true })

  const bad = await agent.put('/api/admin/settings/center').send({ name: 'Z', phone: '12345', email: 'yo‘q', telegram: 'javascript:alert(1)' }).expect(400)
  for (const field of ['name', 'phone', 'email', 'telegram']) assert.ok(bad.body.fields[field], field)

  const center = { name: 'ZIYOKOR o‘quv markazi', phone: '+998 90 123 45 67', address: 'Toshkent sh., Chilonzor tumani', hours: 'Du–Sh 09:00–20:00', telegram: '@ziyokor_markaz', instagram: 'https://instagram.com/ziyokor' }
  const { body: saved } = await agent.put('/api/admin/settings/center').send(center).expect(200)
  assert.equal(saved.center.phone, '+998901234567')
  assert.equal(saved.center.telegram, '@ziyokor_markaz')
  assert.equal(saved.center.email, '')

  assert.ok((await agent.put('/api/admin/settings/system').send({ dueDay: 31, reminderDaysBefore: 3, showStats: true }).expect(400)).body.fields.dueDay)
  const { body: system } = await agent.put('/api/admin/settings/system').send({ dueDay: 5, reminderDaysBefore: 2, showStats: false }).expect(200)
  assert.deepEqual(system.system, { dueDay: 5, reminderDaysBefore: 2, showStats: false })
  const { body: site } = await agent.get('/api/public/site').expect(200)
  assert.equal(site.center.address, 'Toshkent sh., Chilonzor tumani')
  assert.equal(site.stats, null, 'statistics hidden')
})

test('settings: the map place accepts Google\'s embed code or a link and keeps only the point', async (t) => {
  const { agent } = await setup(t)
  const save = (mapQuery) => agent.put('/api/admin/settings/center').send({ name: 'ZIYOKOR', mapQuery })
  const embed =
    '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1704.3393660718714!2d71.06014899386999!3d40.54254486089779!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x38bae45a7504cebd%3A0x53727a6bde86150!2sG3V6%2B6Q6%2C%20Uchkupryuk!5e0!3m2!1suz!2s!4v1797842113951!5m2!1suz!2s" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>'
  assert.equal((await save(embed).expect(200)).body.center.mapQuery, '40.542545, 71.060149', 'embed code → its point')
  assert.equal((await agent.get('/api/public/site').expect(200)).body.center.mapQuery, '40.542545, 71.060149')
  assert.equal((await save('https://www.google.com/maps/place/Markaz/@40.5425449,71.060149,17z/data=!3m1').expect(200)).body.center.mapQuery, '40.542545, 71.060149', 'place link → its point')
  assert.equal((await save('https://www.google.com/maps/search/?api=1&query=40.5425%2C71.0601').expect(200)).body.center.mapQuery, '40.542500, 71.060100', 'search link → its point')
  for (const bad of ['https://maps.app.goo.gl/AbCdEf123', '<iframe src="https://example.com"></iframe>', 'x'.repeat(201)]) {
    assert.ok((await save(bad).expect(400)).body.fields.mapQuery, bad.slice(0, 40))
  }
  assert.equal((await save('Uchko‘prik, Farg‘ona viloyati').expect(200)).body.center.mapQuery, 'Uchko‘prik, Farg‘ona viloyati', 'a place name stays as written')
  assert.equal((await save('40.542545, 71.060149').expect(200)).body.center.mapQuery, '40.542545, 71.060149', 'coordinates stay as written')
})

test('settings: sayings shown after an application (one per line, none by default)', async (t) => {
  const { agent } = await setup(t)
  assert.equal((await agent.get('/api/admin/settings').expect(200)).body.center.wisdom, '', 'nothing invented: the website uses its own default')
  assert.equal((await agent.get('/api/public/site').expect(200)).body.center.wisdom, '')

  const base = { name: 'ZIYOKOR' }
  const tooMany = Array.from({ length: 11 }, (_, i) => `Hikmat ${i + 1}`).join('\n')
  assert.ok((await agent.put('/api/admin/settings/center').send({ ...base, wisdom: tooMany }).expect(400)).body.fields.wisdom, 'at most 10 sayings')
  assert.ok((await agent.put('/api/admin/settings/center').send({ ...base, wisdom: 'a'.repeat(121) }).expect(400)).body.fields.wisdom, 'a saying of up to 120 characters')

  const { body: saved } = await agent
    .put('/api/admin/settings/center')
    .send({ ...base, wisdom: '  O‘qigan inson xor bo‘lmaydi.  \r\n\n\n   Ilm — nur.\n  ' })
    .expect(200)
  assert.equal(saved.center.wisdom, 'O‘qigan inson xor bo‘lmaydi.\nIlm — nur.', 'trimmed, blank lines dropped')
  assert.equal((await agent.get('/api/public/site').expect(200)).body.center.wisdom, 'O‘qigan inson xor bo‘lmaydi.\nIlm — nur.')

  assert.equal((await agent.put('/api/admin/settings/center').send({ ...base, wisdom: '' }).expect(200)).body.center.wisdom, '', 'cleared again')
})

test('logo and teacher photos: real images only, old files removed, served with safe headers', async (t) => {
  const { agent, uploadDir } = await setup(t)
  const files = () => readdirSync(uploadDir).filter((f) => !f.startsWith('.'))

  const svg = `data:image/svg+xml;base64,${Buffer.from('<svg onload="alert(1)"/>').toString('base64')}`
  assert.ok((await agent.post('/api/admin/settings/logo').send({ image: svg }).expect(400)).body.fields.image)
  const fake = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`
  assert.ok((await agent.post('/api/admin/settings/logo').send({ image: fake }).expect(400)).body.fields.image)
  const huge = `data:image/png;base64,${Buffer.alloc(1_100_000).toString('base64')}`
  await agent.post('/api/admin/settings/logo').send({ image: huge }).expect(400)
  assert.deepEqual(files(), [])

  const { body: first } = await agent.post('/api/admin/settings/logo').send({ image: PNG }).expect(200)
  assert.match(first.center.logoUrl, /^\/uploads\/logo-[0-9a-f]{18}\.png$/)
  const served = await agent.get(first.center.logoUrl).expect(200)
  assert.equal(served.headers['content-type'], 'image/png')
  assert.equal(served.headers['x-content-type-options'], 'nosniff')
  assert.match(served.headers['content-security-policy'], /sandbox/)
  await agent.get('/uploads/logo-000000000000000000.png').expect(404)
  await agent.get('/uploads/../package.json').expect(404)

  const { body: second } = await agent.post('/api/admin/settings/logo').send({ image: PNG }).expect(200)
  assert.notEqual(second.center.logoUrl, first.center.logoUrl)
  assert.deepEqual(files(), [path.basename(second.center.logoUrl)], 'old logo deleted')
  await agent.delete('/api/admin/settings/logo').expect(200)
  assert.deepEqual(files(), [])

  // Centre photo for the website: same checks, its own file, public on the site.
  assert.ok((await agent.post('/api/admin/settings/photo').send({ image: fake }).expect(400)).body.fields.image)
  const { body: photo } = await agent.post('/api/admin/settings/photo').send({ image: PNG }).expect(200)
  assert.match(photo.center.photoUrl, /^\/uploads\/photo-[0-9a-f]{18}\.png$/)
  assert.equal(photo.center.logoUrl, null)
  assert.equal((await agent.get('/api/public/site').expect(200)).body.center.photoUrl, photo.center.photoUrl)
  const { body: photo2 } = await agent.post('/api/admin/settings/photo').send({ image: PNG }).expect(200)
  assert.deepEqual(files(), [path.basename(photo2.center.photoUrl)], 'old photo deleted')
  const { body: noPhoto } = await agent.delete('/api/admin/settings/photo').expect(200)
  assert.equal(noPhoto.center.photoUrl, null)
  assert.deepEqual(files(), [])

  // Teacher photo: shown on the website only for public, active teachers.
  const { body: teacher } = await agent.post('/api/admin/teachers').send({ fullName: 'Dilnoza Rahimova', specialization: 'IELTS', isPublic: false }).expect(201)
  const { body: withPhoto } = await agent.post(`/api/admin/teachers/${teacher.id}/photo`).send({ image: PNG }).expect(200)
  assert.match(withPhoto.photoUrl, /^\/uploads\/teacher-/)
  assert.equal((await agent.get('/api/public/site').expect(200)).body.teachers.length, 0)
  await agent.put(`/api/admin/teachers/${teacher.id}`).send({ fullName: 'Dilnoza Rahimova', specialization: 'IELTS', isPublic: true }).expect(200)
  const { body: site } = await agent.get('/api/public/site').expect(200)
  assert.deepEqual(site.teachers.map((x) => [x.fullName, x.photoUrl]), [['Dilnoza Rahimova', withPhoto.photoUrl]])
  assert.ok(!('phone' in site.teachers[0]))
  await agent.delete(`/api/admin/teachers/${teacher.id}`).expect(200)
  assert.deepEqual(files(), [], 'photo removed with the teacher')
  await agent.post('/api/admin/teachers/999/photo').send({ image: PNG }).expect(404)
  assert.deepEqual(files(), [])
})

test('website details: course teachers and times, teacher experience, certificates, about texts', async (t) => {
  const { agent, ctx, uploadDir } = await setup(t)
  const files = () => readdirSync(uploadDir).filter((f) => !f.startsWith('.'))
  const publicSite = async () => (await ctx.agent().get('/api/public/site').expect(200)).body

  // Teachers: experience is saved and published as written; unpublished teachers stay anonymous.
  assert.ok((await agent.post('/api/admin/teachers').send({ fullName: 'Uzun Tajriba', experience: 'x'.repeat(101) }).expect(400)).body.fields.experience)
  const { body: shown } = await agent.post('/api/admin/teachers').send({ fullName: 'Dilnoza Rahimova', specialization: 'IELTS', experience: '  8 yil  ', isPublic: true }).expect(201)
  assert.equal(shown.experience, '8 yil')
  const { body: hidden } = await agent.post('/api/admin/teachers').send({ fullName: 'Yashirin Ustoz', isPublic: false }).expect(201)
  const { body: course } = await agent.post('/api/admin/courses').send({ name: 'Ingliz tili', monthlyPrice: 450000, durationMonths: 6 }).expect(201)
  const group = (name, teacherId, days, start, end, extra = {}) =>
    agent.post('/api/admin/groups').send({ name, courseId: course.id, teacherId, lessonDays: days, startTime: start, endTime: end, room: name, ...extra }).expect(201)
  await group('A1', shown.id, [1, 3, 5], '14:00', '15:30')
  await group('A2', hidden.id, [2, 4, 6], '09:00', '10:30')
  // Same time as A1 with another (unpublished) teacher: the time is listed once.
  await group('A3', hidden.id, [1, 3, 5], '14:00', '15:30')
  const { body: paused } = await group('A4', shown.id, [7], '10:00', '11:00')
  await agent.put(`/api/admin/groups/${paused.id}`).send({ name: 'A4', courseId: course.id, teacherId: shown.id, lessonDays: [7], startTime: '10:00', endTime: '11:00', room: 'A4', status: 'paused' }).expect(200)

  let site = await publicSite()
  assert.deepEqual(site.teachers.map((x) => [x.fullName, x.experience]), [['Dilnoza Rahimova', '8 yil']])
  const [c] = site.courses
  assert.equal(c.monthlyPrice, 450000)
  assert.deepEqual(c.teachers, [{ id: shown.id, fullName: 'Dilnoza Rahimova' }], 'only published teachers are named, once')
  assert.deepEqual(c.schedule, [
    { days: [2, 4, 6], startTime: '09:00', endTime: '10:30' },
    { days: [1, 3, 5], startTime: '14:00', endTime: '15:30' },
  ], 'active groups only, each time once')

  // About texts and the map location are saved with the centre details.
  const center = { name: 'ZIYOKOR', about: 'Markaz haqida.', approach: 'Amaliy darslar.', mission: 'Sifatli ta’lim.', mapQuery: '41.311, 69.279' }
  assert.ok((await agent.put('/api/admin/settings/center').send({ ...center, approach: 'x'.repeat(1501) }).expect(400)).body.fields.approach)
  await agent.put('/api/admin/settings/center').send(center).expect(200)
  site = await publicSite()
  assert.deepEqual([site.center.approach, site.center.mission, site.center.mapQuery], ['Amaliy darslar.', 'Sifatli ta’lim.', '41.311, 69.279'])

  // Certificates: a real image, shown with a published result, old files removed.
  const { student } = await seedStudent(agent)
  const { body: result } = await agent.post('/api/admin/results').send({ studentId: student.id, examName: 'IELTS', examDate: '2026-12-05', overall: 7, isPublic: true }).expect(201)
  assert.equal(result.certificateUrl, null)
  const fake = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`
  await agent.post(`/api/admin/results/${result.id}/certificate`).send({ image: fake }).expect(400)
  await agent.post('/api/admin/results/999/certificate').send({ image: PNG }).expect(404)
  assert.deepEqual(files(), [])
  const { body: first } = await agent.post(`/api/admin/results/${result.id}/certificate`).send({ image: PNG }).expect(200)
  assert.match(first.certificateUrl, /^\/uploads\/certificate-[0-9a-f]{18}\.png$/)
  const { body: second } = await agent.post(`/api/admin/results/${result.id}/certificate`).send({ image: PNG }).expect(200)
  assert.deepEqual(files(), [path.basename(second.certificateUrl)], 'old certificate deleted')
  assert.equal((await publicSite()).results[0].certificateUrl, second.certificateUrl)
  // Editing the result keeps its certificate.
  await agent.put(`/api/admin/results/${result.id}`).send({ studentId: student.id, examName: 'IELTS', examDate: '2026-12-05', overall: 7.5, isPublic: true }).expect(200)
  assert.equal((await agent.get(`/api/admin/results/${result.id}`).expect(200)).body.certificateUrl, second.certificateUrl)
  const { body: removed } = await agent.delete(`/api/admin/results/${result.id}/certificate`).expect(200)
  assert.equal(removed.certificateUrl, null)
  assert.deepEqual(files(), [])

  // Deleting the result, or the student, also deletes the certificate file.
  await agent.post(`/api/admin/results/${result.id}/certificate`).send({ image: PNG }).expect(200)
  await agent.delete(`/api/admin/results/${result.id}`).expect(200)
  assert.deepEqual(files(), [], 'removed with the result')
  const { student: other } = await seedStudent(agent, { name: 'Bobur Aliyev', phone: '+998907654321' })
  const { body: r2 } = await agent.post('/api/admin/results').send({ studentId: other.id, examName: 'CEFR', examDate: '2026-12-06', cefrLevel: 'B2' }).expect(201)
  await agent.post(`/api/admin/results/${r2.id}/certificate`).send({ image: PNG }).expect(200)
  await agent.delete(`/api/admin/students/${other.id}`).expect(200)
  assert.deepEqual(files(), [], 'removed with the student')
})


test('profile and password change: current password required, other sessions revoked', async (t) => {
  const { ctx, agent } = await setup(t)
  const otherDevice = await loginAgent(ctx)

  const { body: named } = await agent.put('/api/admin/profile').send({ fullName: 'Asosiy Admin', username: ADMIN.username }).expect(200)
  assert.equal(named.admin.fullName, 'Asosiy Admin')
  assert.ok((await agent.put('/api/admin/profile').send({ fullName: 'Asosiy Admin', username: 'boshqaruvchi' }).expect(400)).body.fields.currentPassword)
  assert.ok((await agent.put('/api/admin/profile').send({ fullName: 'Asosiy Admin', username: 'boshqaruvchi', currentPassword: 'xato' }).expect(400)).body.fields.currentPassword)
  assert.ok((await agent.put('/api/admin/profile').send({ fullName: 'Asosiy Admin', username: 'a b' }).expect(400)).body.fields.username)
  const { body: renamed } = await agent.put('/api/admin/profile').send({ fullName: 'Asosiy Admin', username: 'boshqaruvchi', currentPassword: ADMIN.password }).expect(200)
  assert.equal(renamed.admin.username, 'boshqaruvchi')

  const change = (body) => agent.post('/api/admin/profile/password').send(body)
  assert.ok((await change({ currentPassword: 'xato', newPassword: 'Yangi-Kuchli-Parol-77', confirmPassword: 'Yangi-Kuchli-Parol-77' }).expect(400)).body.fields.currentPassword)
  assert.ok((await change({ currentPassword: ADMIN.password, newPassword: 'Yangi-Kuchli-Parol-77', confirmPassword: 'boshqa' }).expect(400)).body.fields.confirmPassword)
  assert.ok((await change({ currentPassword: ADMIN.password, newPassword: '123', confirmPassword: '123' }).expect(400)).body.fields.newPassword)
  assert.ok((await change({ currentPassword: ADMIN.password, newPassword: ADMIN.password, confirmPassword: ADMIN.password }).expect(400)).body.fields.newPassword)
  await change({ currentPassword: ADMIN.password, newPassword: 'Yangi-Kuchli-Parol-77', confirmPassword: 'Yangi-Kuchli-Parol-77' }).expect(200)

  await agent.get('/api/admin/profile').expect(200)
  await otherDevice.get('/api/admin/profile').expect(401)
  const { body: notices } = await agent.get('/api/admin/notifications?type=system').expect(200)
  assert.equal(notices.items[0].title, 'Parol o‘zgartirildi')
  await loginAgent(ctx, { username: 'boshqaruvchi', password: 'Yangi-Kuchli-Parol-77' })
  await ctx.agent().post('/api/auth/login').send({ username: 'boshqaruvchi', password: ADMIN.password }).expect(401)
})

// ── Testimonials and the website ─────────────────────────────────────────────

test('testimonials and website content: only published and public items', async (t) => {
  const { agent, ctx } = await setup(t)
  assert.ok((await agent.post('/api/admin/testimonials').send({ authorName: 'A', text: 'qisqa' }).expect(400)).body.fields.text)
  const { body: draft } = await agent.post('/api/admin/testimonials').send({ authorName: 'Malika opa', authorRole: 'Ota-ona', text: 'Farzandim ingliz tilini qiziqib o‘rganmoqda.' }).expect(201)
  const { body: shown } = await agent.post('/api/admin/testimonials').send({ authorName: 'Jasur aka', authorRole: 'Ota-ona', text: 'O‘qituvchilar juda e’tiborli.', isPublished: true }).expect(201)
  assert.equal((await agent.get('/api/admin/testimonials').expect(200)).body.items.length, 2)

  await agent.post('/api/admin/courses').send({ name: 'Ichki kurs', monthlyPrice: 100000, isPublic: false }).expect(201)
  await agent.post('/api/admin/courses').send({ name: 'Ingliz tili (CEFR)', description: 'To‘rt ko‘nikma', monthlyPrice: 500000 }).expect(201)
  const { body: site } = await ctx.agent().get('/api/public/site').expect(200)
  assert.deepEqual(site.testimonials.map((x) => x.authorName), ['Jasur aka'])
  assert.deepEqual(site.courses.map((c) => c.name), ['Ingliz tili (CEFR)'])
  // Course cards on the website show the monthly price (owner's request, 2026-12-19).
  assert.equal(site.courses[0].monthlyPrice, 500000)
  assert.deepEqual([site.courses[0].teachers, site.courses[0].schedule], [[], []])
  assert.deepEqual(site.stats, { students: 0, teachers: 0, courses: 1, groups: 0 })

  await agent.put(`/api/admin/testimonials/${draft.id}`).send({ authorName: 'Malika opa', text: 'Farzandim ingliz tilini qiziqib o‘rganmoqda.', isPublished: true, sortOrder: 0 }).expect(200)
  await agent.delete(`/api/admin/testimonials/${shown.id}`).expect(200)
  assert.deepEqual((await ctx.agent().get('/api/public/site').expect(200)).body.testimonials.map((x) => x.authorName), ['Malika opa'])
})

// ── Automatic notifications ──────────────────────────────────────────────────

test('reminders: one notice before the payment day and one after it, never repeated', async (t) => {
  let now = new Date('2026-12-06T05:00:00Z')
  const { ctx, agent } = await setup(t, { now: () => now })
  await seedStudent(agent, { name: 'Ali Valiyev', phone: '+998901112233' })
  const { student: paid } = await seedStudent(agent, { name: 'Vali Aliyev', phone: '+998901112244' })
  await agent.post('/api/admin/payments').send({ studentId: paid.id, amount: 500000, paidDate: '2026-12-05', method: 'cash', idempotencyKey: 'reminder-test-key-0001' }).expect(201)
  const reminders = ctx.services.reminders
  const notices = (type) => ctx.db.prepare('SELECT * FROM notifications WHERE type = ?').all(type)

  // Payment day 10, reminder 3 days before: nothing on the 6th.
  assert.deepEqual(reminders.run(), [])
  now = new Date('2026-12-07T05:00:00Z')
  assert.deepEqual(reminders.run(), ['payment_due'])
  assert.deepEqual(reminders.run(), [], 'not repeated')
  assert.match(notices('payment_due')[0].message, /^1 nafar o‘quvchi dekabr oyi uchun/)
  assert.equal(notices('payment_due')[0].link, '/admin/payments?tab=debtors')

  now = new Date('2026-12-10T05:00:00Z')
  assert.deepEqual(reminders.run(), ['debt'])
  assert.deepEqual(reminders.run(), [])
  const [debt] = notices('debt')
  assert.equal(debt.priority, 'high')
  assert.match(debt.message, /1 nafar o‘quvchining qarzi bor, jami 500 000 so‘m/)

  const { body: list } = await agent.get('/api/admin/notifications?type=debt').expect(200)
  assert.equal(list.items.length, 1)
  assert.equal(list.unreadByType.debt, 1)
  assert.equal(list.unreadByType.payment_due, 1)
})

test('every image upload accepts a full-size photo (up to 1 MB), and larger bodies are refused', async (t) => {
  const { agent } = await setup(t)
  // A real PNG signature followed by ~900 KB of data: the size of a 1600 px photo.
  const bytes = Buffer.alloc(900_000, 7)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes)
  const big = `data:image/png;base64,${bytes.toString('base64')}`
  assert.ok(big.length > 1_100_000 && big.length < 1_350_000, 'same range the browser resizer allows')

  const { student } = await seedStudent(agent)
  const { body: result } = await agent.post('/api/admin/results').send({ studentId: student.id, examName: 'IELTS', examDate: '2026-12-05', overall: 7 }).expect(201)
  const { body: teacher } = await agent.post('/api/admin/teachers').send({ fullName: 'Sinov O‘qituvchi', phone: '+998901112233' }).expect(201)
  const routes = ['/api/admin/settings/logo', '/api/admin/settings/photo', `/api/admin/teachers/${teacher.id}/photo`, `/api/admin/results/${result.id}/certificate`]
  for (const route of routes) {
    const res = await agent.post(route).send({ image: big })
    assert.equal(res.status, 200, `${route}: ${res.status} ${JSON.stringify(res.body)}`)
  }

  // Over the image limit: refused before it reaches the handler.
  const huge = `data:image/png;base64,${Buffer.alloc(1_200_000, 7).toString('base64')}`
  assert.equal((await agent.post(routes[3]).send({ image: huge }).expect(413)).body.code, 'PAYLOAD_TOO_LARGE')
  // Every other route keeps the small limit.
  assert.equal((await agent.post('/api/admin/courses').send({ name: 'x'.repeat(200_000), monthlyPrice: 1 }).expect(413)).body.code, 'PAYLOAD_TOO_LARGE')
})
