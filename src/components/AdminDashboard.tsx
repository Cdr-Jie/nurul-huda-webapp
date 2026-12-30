import { Link } from 'react-router-dom';
import {
  ArrowUpRight, Boxes, CalendarDays, ChevronRight, CircleHelp,
  LayoutGrid, ShieldCheck, UsersRound, Wallet,
} from 'lucide-react';

const modules = [
  { name: 'Acara Majlis', icon: CalendarDays, path: '/admin/events', detail: 'Urus acara dan kalendar masjid' },
  { name: 'Pengurusan Ahli', icon: UsersRound, path: '/admin/users', detail: 'Urus akaun ahli dan peranan pengguna' },
  { name: 'Kewangan/Tabung', icon: Wallet, path: '/admin/finance', detail: 'Semak transaksi dan baki tabung' },
  { name: 'Aset Masjid', icon: Boxes, path: '/admin/assets', detail: 'Urus inventori dan rekod pinjaman' },
];

export default function AdminDashboard({ role }: { role: string }) {
  const visible = modules.filter(item => item.path !== '/admin/users' || role === 'superadmin');

  return (
    <main className="admin-home" lang="ms">
      <header className="admin-banner">
        <div className="relative z-10">
          <span className="flex items-center gap-2 text-yellow-300 text-xs font-bold uppercase tracking-widest">
            <ShieldCheck size={19} aria-hidden /> Masjid Nurul Huda
          </span>
          <h1>Panel Pengurusan</h1>
        </div>
      </header>

      <nav aria-labelledby="module-heading">
        <h2 id="module-heading">
          <LayoutGrid size={20} aria-hidden /> Modul pengurusan
        </h2>
        <div className="admin-modules">
          {visible.map(({ path, icon: Icon, name, detail }) => (
            <Link key={path} to={path} className="admin-module">
              <span className="module-icon"><Icon size={27} strokeWidth={1.8} aria-hidden /></span>
              <span>
                <strong>{name}</strong>
                <span className="module-detail">{detail}</span>
              </span>
              <ArrowUpRight className="module-arrow" size={20} aria-hidden />
            </Link>
          ))}
        </div>
        <Link className="admin-help" to="/admin/bantuan">
          <CircleHelp size={22} aria-hidden />
          Pusat Bantuan
          <ChevronRight className="ml-auto" size={20} aria-hidden />
        </Link>
      </nav>
    </main>
  );
}
