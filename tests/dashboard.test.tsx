import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminPage from '../src/pages/admin/AdminPage'
import App from '../src/App'

const session = vi.hoisted(() => ({
  data: { user: { role: 'user', email: 'demo@example.org' }, session: { impersonatedBy: '' } },
  isPending: false, refetch: vi.fn(),
}))
vi.mock('../src/lib/auth-client', () => ({
  useSession: () => session,
  authClient: { useSession: () => session, admin: {
    stopImpersonating: (_: unknown, options: { onSuccess(): void }) => options.onSuccess(),
  } },
}))
vi.mock('../src/supabaseClient', () => ({ supabase: {} }))
vi.mock('../src/components/Navbar', () => ({ default: () => <nav>Menu</nav> }))
vi.mock('../src/pages/UserPage', () => ({ default: () => <div>Members</div> }))
vi.mock('../src/pages/HomePage', () => ({ default: () => <div>Home</div> }))

afterEach(() => {
  cleanup()
  session.isPending = false
  session.data.session.impersonatedBy = ''
  window.history.replaceState({}, '', '/')
})
it.each(['admin', 'financeadmin', 'superadmin', 'user'])('checks the complete module list for %s', role => {
  session.data.user.role = role
  render(<MemoryRouter><AdminPage /></MemoryRouter>)
  const paths = screen.getAllByRole('link').map(link => link.getAttribute('href'))
  expect(paths).toEqual(role === 'user' ? ['/'] : [
    '/admin/events', ...(role === 'superadmin' ? ['/admin/users'] : []),
    '/admin/finance', '/admin/assets', '/admin/bantuan',
  ])
})
it('shows no modules while the session is unresolved', () => {
  session.isPending = true
  render(<MemoryRouter><AdminPage /></MemoryRouter>)
  expect(screen.queryByRole('link')).toBeNull()
})
it('keeps public routes outside the theme', () => {
  session.isPending = true
  const view = render(<App />)
  expect(screen.getByText('Loading...')).toBeTruthy()
  session.isPending = false
  view.rerender(<App />)
  expect(screen.getByText('Home').closest('.admin-theme')).toBeNull()
})
it('themes admin navigation and restores the user list after impersonation', () => {
  window.history.replaceState({}, '', '/admin')
  session.data.user.role = 'admin'
  session.data.session.impersonatedBy = 'owner'
  render(<App />)
  expect(screen.getByText('Panel Pengurusan').closest('.admin-theme')).toBeTruthy()
  fireEvent.click(screen.getByTitle(/Stop impersonating/))
  expect(screen.getByText('Members')).toBeTruthy()
  expect(session.refetch).toHaveBeenCalled()
})
