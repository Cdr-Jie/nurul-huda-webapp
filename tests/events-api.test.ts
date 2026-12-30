// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import request from 'supertest'
import express from 'express'
import { eventRouter } from '../src/lib/eventRouter'

const db = new PGlite()
const bureau = '00000000-0000-0000-0000-000000000001'
const actor = { role: 'admin', id: 'author', biro_id: bureau }
const session = { impersonatedBy: '' }
vi.mock('../src/lib/auth', () => ({
  auth: { api: { getSession: () => ({ user: actor, session }) } },
  database: { query: async (sql: string, args: unknown[]) => {
    const result = await db.query(sql, args)
    return { rows: result.rows, rowCount: result.affectedRows }
  } },
}))
const api = request(express().use(express.json()).use('/', eventRouter))
const fields = {
  title: 'Seminar', date: '2027-04-23', organizer: 'Team', description: '',
  image_url: null, host_letter_url: null, biro_id: bureau, is_active: true,
}
beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create table "user" (id text);
    grant update on "user" to anon;
    create table events(id serial primary key,title text,date date,description text,
      organizer text,image_url text,host_letter_url text,is_active boolean,biro_id uuid,
      created_at timestamptz default now());
    insert into events(title,is_active) values ('Published',true),('Draft',false);
    create policy legacy_public on events for all using(true);
  `)
  for (const file of ['002-account-writes','003-event-review']) {
    await db.exec(readFileSync('migrations/'+file+'.sql', 'utf8'))
  }
}, 60000)
afterAll(() => db.close())

async function publicTitles() {
  await db.exec('set role anon')
  try {
    const result = await db.query<{ title: string }>('select title from events order by id')
    return result.rows.map(row => row.title)
  } finally {
    await db.exec('reset role')
  }
}

it('restricts public reads and prevents direct changes despite the old policy', async () => {
  expect(await publicTitles()).toEqual(['Published'])
  await db.exec('set role anon')
  try {
    for (const sql of ['select reviewed_by from events', "update events set approval_status='approved'", 'update "user" set id=null']) {
      await expect(db.query(sql)).rejects.toThrow(/permission denied/)
    }
  } finally { await db.exec('reset role') }
})

it('rejects unauthorized requests, malformed dates and assignments outside the bureau', async () => {
  actor.role = 'user'
  await api.get('/').expect(403)
  actor.role = 'admin'
  session.impersonatedBy = 'other'
  await api.get('/').expect(403)
  session.impersonatedBy = ''
  await api.post('/').send('invalid').expect(400)
  await api.post('/').send({ action: 'create', fields: { ...fields, date: 'invalid' } }).expect(400)
  await api.post('/').send({ action: 'create', fields: { ...fields, biro_id: null } }).expect(403)
})

it('requires independent review of each revision and protects approved events from stale writes', async () => {
  await api.post('/').send({ action: 'create', fields, approval_status: 'approved' }).expect(201)
  expect(await publicTitles()).toEqual(['Published'])
  const { body } = await api.get('/').expect(200)
  const event = body.find((row: typeof fields) => row.title === fields.title)
  expect(event).toMatchObject({ approval_status: 'pending', submitted_by: actor.id, revision: 1 })
  const review = { action: 'review', decision: 'approved', id: event.id, revision: 1 }
  await api.post('/').send(review).expect(403)
  actor.role = 'superadmin'
  await api.post('/').send(review).expect(409)
  actor.id = 'reviewer'
  await api.post('/').send(review).expect(200)
  await api.post('/').send(review).expect(409)
  expect(await publicTitles()).toEqual(['Published', 'Seminar'])
  const calendar = await api.get('/?calendar=1').expect(200)
  expect(calendar.body).toHaveLength(2)
  actor.role = 'admin'
  actor.id = 'author'
  await api.post('/').send({ action: 'edit', id: event.id, revision: 2, fields }).expect(200)
  expect(await publicTitles()).toEqual(['Published'])
  actor.biro_id = ''
  await api.post('/').send({ action: 'delete', id: event.id, revision: 3 }).expect(409)
  actor.role = 'superadmin'
  actor.id = 'reviewer'
  await api.post('/').send({ ...review, revision: 3, decision: 'rejected' }).expect(200)
  await api.post('/').send({ action: 'toggle', id: event.id, revision: 4 }).expect(200)
  expect(await publicTitles()).toEqual(['Published'])
  await api.post('/').send({ action: 'delete', id: event.id, revision: 5 }).expect(200)
  expect((await api.get('/')).body).toHaveLength(2)
}, 15000)
