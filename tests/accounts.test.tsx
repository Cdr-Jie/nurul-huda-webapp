import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import UserRow from '../src/components/UserRow'
import Settings from '../src/components/NewSettingsManagement'

const user = { id: 'a', name: 'Ali Hassan', email: 'demo@example.org', role: 'admin',
  createdAt: '2026-01-01', biro_id: '1', image: 'https://example.org/old.jpg' }
const bureau = [{ id: '1', name: 'Biro' }]
const admin = { updateUser: vi.fn(), removeUser: vi.fn(), banUser: vi.fn(), unbanUser: vi.fn() }
const passkey = { listUserPasskeys: vi.fn(), addPasskey: vi.fn(), deletePasskey: vi.fn() }
const authClient = { admin, passkey, updateUser: vi.fn(), changePassword: vi.fn(), deleteUser: vi.fn(),
  useSession: vi.fn() }
const avatar = 'https://example.org/new.jpg'
const bucket = { upload: vi.fn(), getPublicUrl: () => ({ data: { publicUrl: avatar } }) }
vi.mock('../src/lib/auth-client', () => ({ get authClient() { return authClient } }))
vi.mock('../src/supabaseClient', () => ({ supabase: {
  storage: { from: () => bucket },
  from: () => ({ select: () => ({ order: () => ({ data: bureau }) }) }),
} }))
vi.mock('../src/utils/imageUpload', () => ({ compressImage: (file: File) => file }))
const refresh = vi.fn()
const click = (text: string) => fireEvent.click(screen.getByText(text))
const change = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } })
function upload(type = 'image/jpeg', size = 12) {
  const file = new File([new Uint8Array(size)], 'photo.jpg', { type })
  fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [file] } })
}
function row(overrides = {}, canEdit = true) {
  render(<table><tbody><UserRow user={{ ...user, ...overrides }} selfId="other" biroList={bureau}
    refetchUsers={refresh} canEdit={canEdit} /></tbody></table>)
}
beforeEach(() => {
  vi.clearAllMocks()
  for (const fn of [admin.updateUser, bucket.upload, authClient.updateUser, authClient.changePassword,
    passkey.addPasskey, passkey.deletePasskey]) fn.mockResolvedValue({})
  authClient.useSession.mockReturnValue({ data: { user } })
  passkey.listUserPasskeys.mockResolvedValue({ data: [{ id: 'key', name: 'Device', createdAt: user.createdAt }] })
})
afterEach(cleanup)

it('falls back to initials on a broken image and hides restricted controls', () => {
  row({ role: 'financeadmin' }, false)
  fireEvent.error(document.querySelector('img')!)
  expect(screen.getByText('AH')).toBeTruthy()
  expect(screen.queryByTitle('Edit Maklumat')).toBeNull()
})

it('validates size, format and decoding before accepting an avatar', async () => {
  row({ image: null, role: 'user' })
  fireEvent.click(screen.getByTitle('Edit Maklumat'))
  upload('image/gif')
  expect(screen.getByText(/Pilih gambar/)).toBeTruthy()
  upload('image/png', 2097153)
  expect(screen.getByText(/Pilih gambar/)).toBeTruthy()
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error()))
  upload()
  expect(await screen.findByText(/tidak dapat dibaca/)).toBeTruthy()
  expect(bucket.upload).not.toHaveBeenCalled()
  click('Batal')
})

it('crops, previews and saves a replacement, with retry on storage failure', async () => {
  const drawImage = vi.fn()
  const close = vi.fn()
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 300, height: 200, close }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage, fillRect: vi.fn() } as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AA==')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ blob: async () => new Blob() }))
  row()
  fireEvent.click(screen.getByTitle('Edit Maklumat'))
  upload()
  await waitFor(() => expect(screen.getByAltText('Pratonton').getAttribute('src')).toMatch(/^data:/))
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 50, 0, 200, 200, 0, 0, 160, 160)
  expect(close).toHaveBeenCalled()
  bucket.upload.mockResolvedValueOnce({ error: true })
  click('Simpan')
  await screen.findByText(/Gagal memuat naik/)
  expect(admin.updateUser).not.toHaveBeenCalled()
  click('Simpan')
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
  expect(admin.updateUser).toHaveBeenCalledWith({ userId: 'a', data: expect.objectContaining({ image: avatar }) })
})

it('removes the reference and validates edits without another upload', async () => {
  row({ role: 'superadmin' })
  fireEvent.click(screen.getByTitle('Edit Maklumat'))
  click('Buang gambar')
  change('cth. Ahmad bin Ali', ' ')
  click('Simpan')
  expect(screen.getByText('Nama diperlukan.')).toBeTruthy()
  change('cth. Ahmad bin Ali', ' Ali ')
  change('cth. Setiausaha', 'Staff')
  change('cth. +60 12 345 6789', '123')
  const [role, biro] = screen.getAllByRole('combobox')
  fireEvent.change(role, { target: { value: 'admin' } })
  fireEvent.change(biro, { target: { value: '' } })
  admin.updateUser.mockResolvedValueOnce({ error: { message: 'Denied' } })
  click('Simpan')
  await screen.findByText('Denied')
  click('Simpan')
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
  expect(admin.updateUser).toHaveBeenCalledWith({ userId: 'a', data: {
    name: 'Ali', image: null, role: 'admin', biro_id: null, phone: '123', position: 'Staff',
  } })
  expect(bucket.upload).not.toHaveBeenCalled()
})

it.each([true, false])('requires confirmation for a ban change (banned=%s)', async banned => {
  row({ banned })
  const open = () => fireEvent.click(screen.getByTitle(banned ? 'Nyahsekat' : 'Sekat Pengguna'))
  open()
  click('Batal')
  open()
  if (!banned) change('cth. Melanggar terma penggunaan', 'Reason')
  fireEvent.click(screen.getAllByText(banned ? 'Nyahsekat' : 'Sekat').at(-1)!)
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
  expect(banned ? admin.unbanUser : admin.banUser).toHaveBeenCalledWith(expect.objectContaining({ userId: 'a' }))
})

it('cancels then confirms a removal', async () => {
  row()
  fireEvent.click(screen.getByTitle('Padam Pengguna'))
  click('Batal')
  expect(admin.removeUser).not.toHaveBeenCalled()
  fireEvent.click(screen.getByTitle('Padam Pengguna'))
  click('Ya, Padam')
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
  expect(admin.removeUser).toHaveBeenCalledWith({ userId: 'a' })
})

async function settings() {
  render(<Settings />)
  await screen.findByText('Device')
}
it('updates only editable profile fields, including the uploaded photo', async () => {
  vi.stubGlobal('URL', class extends URL { static createObjectURL() { return 'blob:fixture' } })
  await settings()
  change('cth. Ahmad bin Ali', '  ')
  click('Simpan Profil')
  expect(screen.getByText(/Nama tidak/)).toBeTruthy()
  change('cth. Ahmad bin Ali', 'Amir')
  change('+60 12 345 6789', '123')
  change('cth. Setiausaha', 'Chair')
  upload()
  click('Simpan Profil')
  await screen.findByText(/Profil berjaya/)
  expect(authClient.updateUser).toHaveBeenCalledWith({ name: 'Amir', phone: '123', position: 'Chair', image: avatar })
})
it('surfaces rejected profile updates', async () => {
  authClient.updateUser.mockResolvedValueOnce({ error: true })
  await settings()
  click('Simpan Profil')
  await screen.findByText(/Ralat ketika menyimpan/)
})
it('checks password confirmation and revokes other sessions on change', async () => {
  await settings()
  click('Papar')
  expect((screen.getByPlaceholderText('Taip semula') as HTMLInputElement).type).toBe('text')
  click('Sembunyi')
  const submit = () => fireEvent.submit(screen.getByPlaceholderText('Taip semula').closest('form')!)
  submit()
  change('••••••••', 'original')
  change('Min. 8 aksara', 'short')
  submit()
  change('Taip semula', 'short')
  submit()
  expect(authClient.changePassword).not.toHaveBeenCalled()
  change('Min. 8 aksara', 'replacement')
  change('Taip semula', 'replacement')
  submit()
  await screen.findByText(/berjaya ditukar/)
  expect(authClient.changePassword).toHaveBeenCalledWith(expect.objectContaining({ revokeOtherSessions: true }))
})
it('creates and deletes a named passkey and refreshes the list', async () => {
  await settings()
  const submit = () => fireEvent.submit(screen.getByPlaceholderText('cth. Passkey utama').closest('form')!)
  submit()
  expect(passkey.addPasskey).not.toHaveBeenCalled()
  change('cth. Passkey utama', 'Laptop')
  submit()
  await waitFor(() => expect(passkey.listUserPasskeys).toHaveBeenCalledTimes(2))
  expect(passkey.addPasskey).toHaveBeenCalledWith({ name: 'Laptop' })
  click('Padam')
  click('Batal')
  click('Padam')
  fireEvent.click(screen.getAllByText('Padam').at(-1)!)
  await waitFor(() => expect(passkey.listUserPasskeys).toHaveBeenCalledTimes(3))
  expect(passkey.deletePasskey).toHaveBeenCalledWith({ id: 'key' })
})
it('blocks deletion without a matching email and reports failure', async () => {
  authClient.deleteUser.mockRejectedValueOnce(new Error())
  await settings()
  click('Padam Akaun')
  expect((screen.getByText('Ya, Padam') as HTMLButtonElement).disabled).toBe(true)
  click('Batal')
  click('Padam Akaun')
  change('Taip e-mel anda', user.email)
  click('Ya, Padam')
  await screen.findByText(/Gagal memadam akaun/)
})

it('handles a failed passkey request without claiming success', async () => {
  await settings()
  passkey.addPasskey.mockRejectedValueOnce(new Error())
  change('cth. Passkey utama', 'Phone')
  fireEvent.submit(screen.getByPlaceholderText('cth. Passkey utama').closest('form')!)
  const toast = await screen.findByText(/Ralat ketika menambah passkey/)
  fireEvent.click(toast.nextElementSibling!)
  expect(screen.queryByText(/Ralat ketika menambah passkey/)).toBeNull()
  passkey.deletePasskey.mockResolvedValueOnce({ error: {} })
  click('Padam')
  fireEvent.click(screen.getAllByText('Padam').at(-1)!)
  await screen.findByText(/Gagal memadam passkey/)
  expect(screen.getByText('Device')).toBeTruthy()
})

it('renders the login prompt without a session', async () => {
  authClient.useSession.mockReturnValue({ data: null })
  render(<Settings />)
  expect(await screen.findByText(/Sila log masuk/)).toBeTruthy()
  expect(screen.queryByText('Simpan Profil')).toBeNull()
})

it('keeps the list unchanged on an unsuccessful account removal', async () => {
  vi.stubGlobal('alert', vi.fn())
  admin.removeUser.mockRejectedValueOnce(new Error('Denied'))
  row({ image: null, name: '', banned: true, emailVerified: false, biro_id: null })
  fireEvent.click(screen.getByTitle('Padam Pengguna'))
  click('Ya, Padam')
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Denied'))
  expect(refresh).not.toHaveBeenCalled()
})
