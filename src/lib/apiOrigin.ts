// The auth URL can include /api/auth. Other routes start at the same origin.
export const apiOrigin = new URL(
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3001' : '/'),
  window.location.origin,
).origin;

export async function eventRequest<T>(command?: object, calendar = false): Promise<T> {
  const response = await fetch(apiOrigin + '/api/admin/events' + (calendar ? '?calendar=1' : ''), {
    credentials: 'include',
    ...(command && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    }),
  });
  if (response.status === 409) throw new Error('Acara telah berubah. Muat semula halaman.');
  if (response.status === 403) throw new Error('Anda tidak dibenarkan melakukan tindakan ini.');
  if (!response.ok) throw new Error('Permintaan acara gagal. Sila cuba lagi.');
  return response.json();
}
