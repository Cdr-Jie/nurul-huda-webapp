import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import EventsManager from '../src/components/EventsManager'
import EventCalendar from '../src/components/EventCalendar'
import EventsPage from '../src/pages/EventsPage'
import EventsSection from '../src/components/EventsSection'

const session = { user: { role: 'superadmin', id: 'reviewer', biro_id: '1' } }
const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn() }
const bucket = { upload: vi.fn(), remove: vi.fn(), getPublicUrl: () => ({ data: { publicUrl: 'https://example.org/file' } }) }
vi.mock('../src/lib/auth-client', () => ({ authClient: { useSession: () => ({ data: session }) } }))
vi.mock('../src/supabaseClient', () => ({ supabase: { from: () => query, storage: { from: () => bucket } } }))
vi.mock('../src/utils/imageUpload', () => ({ compressImage: (file: File) => file }))
vi.mock('xlsx', () => ({ utils: { json_to_sheet: vi.fn(), book_new: vi.fn(), book_append_sheet: vi.fn() }, writeFile: vi.fn() }))
import { utils } from 'xlsx'

const event = {
  id: 'a', revision: 4, title: 'Kuliah', date: '2099-01-15', description: 'Sample lecture',
  organizer: 'Committee', is_active: true, biro_id: '1', approval_status: 'pending', submitted_by: 'author',
  image_url: 'https://example.org/event-images/x.jpg', host_letter_url: 'https://example.org/event-letters/x.pdf',
}
const past = { ...event, id: 'b', title: 'Archive', organizer: 'Staff', date: '2000-02-01', is_active: false,
  image_url: null, host_letter_url: null, approval_status: 'rejected' }
const http = vi.fn()
const response = (data: unknown, status = 200) => ({ ok: status < 400, status, json: async () => data })
const click = (name: string) => fireEvent.click(screen.getByText(name))
const change = (input: Element, value: string) => fireEvent.change(input, { target: { value } })
const command = () => JSON.parse(http.mock.calls.find(([, options]) => options?.method === 'POST')?.[1].body ?? '{}')
const renderPage = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>)
async function manager() {
  renderPage(<EventsManager />)
  await screen.findByText('Kuliah')
}
beforeEach(() => {
  vi.clearAllMocks()
  session.user.role = 'superadmin'
  query.order.mockResolvedValue({ data: [{ id: '1', name: 'Biro A' }] })
  bucket.upload.mockResolvedValue({})
  bucket.remove.mockResolvedValue({})
  http.mockResolvedValue(response([event, past]))
  vi.stubGlobal('fetch', http)
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL() { return 'blob:fixture' }
    static revokeObjectURL() {}
  })
})
afterEach(() => { cleanup(); vi.useRealTimers() })

it.each([['Lulus', 'approved'], ['Tolak', 'rejected']])('sends %s for the displayed revision', async (label, decision) => {
  await manager()
  click(label)
  await waitFor(() => expect(http).toHaveBeenCalledTimes(3))
  expect(command()).toEqual({ action: 'review', id: 'a', revision: 4, decision })
  expect(http.mock.calls[1][1].credentials).toBe('include')
})
it('hides self-review and reports stale toggles', async () => {
  http.mockResolvedValueOnce(response([{ ...event, submitted_by: 'reviewer' }]))
  await manager()
  expect(screen.queryByText('Lulus')).toBeNull()
  http.mockResolvedValueOnce(response({}, 409))
  fireEvent.click(screen.getAllByText('Aktif')[0])
  expect((await screen.findByRole('alert')).textContent).toMatch(/berubah/)
  expect(command().action).toBe('toggle')
})
it('filters, sorts and exports only matching approval states', async () => {
  await manager()
  for (const name of ['Acara', 'Acara', 'Tarikh', 'Penganjur', 'Status']) click(name)
  const input = screen.getByPlaceholderText(/Cari mengikut/)
  change(input, 'missing')
  click('Padam carian')
  change(input, 'Committee')
  expect(screen.queryByText('Archive')).toBeNull()
  click('Export')
  expect(utils.json_to_sheet).toHaveBeenCalledWith([expect.objectContaining({ Tajuk: 'Kuliah', Kelulusan: 'pending' })])
  fireEvent.click(input.parentElement!.querySelector('button')!)
  expect(screen.getByText('Archive')).toBeTruthy()
  click('Kalendar')
})
it('validates required fields and submits new attachments', async () => {
  await manager()
  click('Tambah Acara')
  click('Simpan')
  expect(screen.getByText(/Sila isi/)).toBeTruthy()
  change(screen.getByPlaceholderText('cth. Kuliah Subuh'), 'Class')
  change(document.querySelector('input[type=date]')!, '2027-01-12')
  change(screen.getByPlaceholderText('cth. Divisi Dakwah'), 'Team')
  change(screen.getByPlaceholderText(/Huraian ringkas/), 'Description')
  change(screen.getByRole('combobox'), '')
  fireEvent.click(screen.getByText('Tunjuk di laman utama').parentElement!.nextElementSibling!)
  click('Klik untuk muat naik gambar')
  const inputs = document.querySelectorAll('input[type=file]')
  for (const input of inputs) fireEvent.change(input, { target: { files: [new File(['x'], 'test.jpg')] } })
  click('Simpan')
  await waitFor(() => expect(command().action).toBe('create'))
  expect(bucket.upload).toHaveBeenCalledTimes(2)
  expect(command().fields).toMatchObject({ title: 'Class', is_active: false, biro_id: null, host_letter_url: 'https://example.org/file' })
})
it('keeps the edit dialog open when saving fails', async () => {
  session.user.role = 'admin'
  await manager()
  expect(screen.queryByText('Tolak')).toBeNull()
  fireEvent.click(screen.getAllByTitle('Edit')[0])
  http.mockResolvedValueOnce(response({}, 403))
  click('Kemaskini')
  await screen.findByText(/tidak dibenarkan/)
  expect(command().action).toBe('edit')
  click('Batal')
})
it('deletes attachments only after a successful delete', async () => {
  http.mockResolvedValueOnce(response([event]))
  await manager()
  fireEvent.click(screen.getByTitle('Padam'))
  http.mockResolvedValueOnce(response({}, 500))
  click('Ya, Padam')
  await screen.findByRole('alert')
  expect(bucket.remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByTitle('Padam'))
  click('Ya, Padam')
  await waitFor(() => expect(bucket.remove).toHaveBeenCalledTimes(2))
  expect(bucket.remove.mock.calls).toEqual([[['x.jpg']], [['x.pdf']]])
  expect(screen.queryByText('Kuliah')).toBeNull()
})
it('shows denied access and load failures', async () => {
  session.user.role = 'user'
  http.mockResolvedValueOnce(response({}, 403))
  renderPage(<EventsManager />)
  expect(screen.getByRole('alert').textContent).toMatch(/Akses/)
  await waitFor(() => expect(http).toHaveBeenCalled())
})
it('retries the calendar, opens an event, then navigates year boundaries', async () => {
  vi.setSystemTime(new Date(2099, 0, 10))
  session.user.role = 'admin'
  http.mockRejectedValueOnce(new Error('offline'))
  renderPage(<EventCalendar />)
  fireEvent.click(await screen.findByText('Cuba lagi'))
  fireEvent.click(await screen.findByTitle('Kuliah'))
  expect(screen.getByText('Sample lecture')).toBeTruthy()
  expect(http.mock.calls[0][0]).toContain('?calendar=1')
  click('Tutup')
  fireEvent.click(screen.getByTitle('Bulan sebelumnya'))
  expect(screen.queryByTitle('Kuliah')).toBeNull()
  fireEvent.click(screen.getByTitle('Bulan seterusnya'))
  expect(screen.getByTitle('Kuliah')).toBeTruthy()
  fireEvent.click(screen.getByTitle('Bulan seterusnya'))
  fireEvent.click(screen.getByTitle('Bulan sebelumnya'))
  click('Kembali ke Pungurusan Acara')
})
it('requests only active approved events and filters past events by organizer', async () => {
  query.order.mockResolvedValueOnce({ data: [event, past] })
  renderPage(<EventsPage />)
  await screen.findByText('Kuliah')
  expect(query.eq.mock.calls).toEqual([['approval_status', 'approved'], ['is_active', true]])
  click('Lepas')
  expect(screen.queryByText('Kuliah')).toBeNull()
  click('Semua')
  const search = screen.getByPlaceholderText(/Cari acara/)
  change(search, 'staff')
  expect(screen.getByText('Archive')).toBeTruthy()
  fireEvent.click(search.parentElement!.querySelector('button')!)
  expect(screen.getByText('Kuliah')).toBeTruthy()
  change(search, 'no match')
  click('Padam carian')
  expect(screen.getByText('Kuliah')).toBeTruthy()
})
it('limits the home section to the three nearest future events', async () => {
  http.mockResolvedValueOnce(response([past, ...[4, 1, 3, 2].map(id => ({
    ...event, id, date: '2099-01-0' + id, title: 'Event ' + id,
  }))]))
  renderPage(<EventsSection />)
  await screen.findByText('Event 1')
  expect(screen.getAllByText(/^Event [0-9]/).map(element => element.textContent)).toEqual(['Event 1','Event 2','Event 3'])
  expect(screen.queryByText('Archive')).toBeNull()
})
it('handles unavailable and empty event feeds', async () => {
  http.mockResolvedValueOnce(response({}, 500))
  renderPage(<EventsSection />)
  await screen.findByText(/Acara sedang dimuat/)
  cleanup()
  http.mockResolvedValueOnce(response([]))
  renderPage(<EventsSection />)
  await screen.findByText(/Tiada acara akan datang/)
})

it('persists a desktop toggle and allows cancelling deletion without an extra write', async () => {
  http.mockResolvedValueOnce(response([{ ...event, approval_status: 'approved' }]))
  await manager()
  fireEvent.click(screen.getByTitle('Padam'))
  click('Batal')
  expect(http).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getAllByText('Aktif').at(-1)!)
  await waitFor(() => expect(http).toHaveBeenCalledTimes(3))
  expect(command()).toEqual({ action: 'toggle', id: 'a', revision: 4 })
  click('Kembali ke Menu Pengurusan')
})

it('reports a rejected home feed request', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  http.mockRejectedValueOnce(new Error('offline'))
  renderPage(<EventsSection />)
  await screen.findByText(/Gagal memuatkan acara/)
})
