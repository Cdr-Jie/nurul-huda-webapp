// @vitest-environment node
import { expect, it, vi } from 'vitest'
import request from 'supertest'
import express, { type Express } from 'express'
import { admin, financeadmin, superadmin, user } from '../src/lib/permissions'

const query = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: () => query }) }))
vi.mock('dotenv', () => ({ default: { config: vi.fn() } }))
vi.mock('pg', () => ({ Pool: class {} }))
vi.mock('better-auth', () => ({ betterAuth: (config: unknown) => config }))
vi.mock('better-auth/node', () => ({
  toNodeHandler: () => async (req: express.Request, res: express.Response) => {
    if (req.path.endsWith('/unavailable')) throw new Error('Synthetic auth failure')
    res.sendStatus(204)
  },
}))
vi.mock('@better-auth/passkey', () => ({ passkey: () => ({}) }))
vi.mock('better-auth/plugins', () => ({ admin: () => ({}) }))

it('reserves account updates for superadmins', () => {
  for (const role of [admin, financeadmin, user]) expect(role.statements.user).not.toContain('update')
  expect(superadmin.statements.user).toContain('update')
})

it('exercises both Express apps without starting the development server or reading environment files', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const deployed = (await import('../api/index')).default
  const listen = vi.spyOn(express.application, 'listen').mockImplementationOnce((...args: unknown[]) => {
    const ready = args.at(-1)
    if (typeof ready === 'function') ready()
    return {} as ReturnType<Express['listen']>
  })
  await import('../server')
  await vi.waitFor(() => expect(listen).toHaveBeenCalledOnce())
  const local = listen.mock.contexts[0] as Express
  await request(local).get('/health').expect(200, { status: 'ok' })
  for (const app of [deployed, local]) {
    const api = request(app)
    app.use(((error, _req, res, next) => {
      if (res.headersSent) return next(error)
      res.status(503).json({ error: error.message })
    }) as express.ErrorRequestHandler)
    await api.get('/api/auth/session').expect(204)
    await api.get('/api/auth/unavailable').expect(503, { error: 'Synthetic auth failure' })
    query.eq.mockClear()
    query.order.mockResolvedValueOnce({ data: [{ title: 'Public' }] })
    await api.get('/api/events').expect(200, [{ title: 'Public' }])
    expect(query.eq.mock.calls).toEqual([['approval_status', 'approved'], ['is_active', true]])
    query.order.mockResolvedValueOnce({ data: null })
    await api.get('/api/events').expect(200, [])
    query.order.mockResolvedValueOnce({ error: { message: 'unavailable' } })
    await api.get('/api/events').expect(500)
    query.order.mockRejectedValueOnce(new Error('offline'))
    await api.get('/api/events').expect(500)
  }
})
