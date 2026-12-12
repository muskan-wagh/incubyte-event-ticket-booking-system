import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
    isActive ? 'bg-neutral-100 text-ink' : 'text-ink-faint hover:bg-neutral-50 hover:text-ink'
  }`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const signOut = () => { logout(); setOpen(false); navigate('/login'); };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <nav className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6" aria-label="Main navigation">
        <Link to="/events" className="flex items-baseline gap-1.5" onClick={() => setOpen(false)}>
          <span className="text-[15px] font-semibold tracking-tight text-ink">Incubyte</span>
          <span className="text-[13px] font-medium text-ink-ghost">Events</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <NavLink to="/events" className={linkClass}>Events</NavLink>
          {user && <NavLink to="/bookings" className={linkClass}>My bookings</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <span className="max-w-[180px] truncate text-[13px] text-ink-faint">{user.full_name || user.email}</span>
              <button type="button" onClick={signOut} className="btn-secondary !px-2.5 !py-1.5 text-[13px]">
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost !px-2.5 !py-1.5 text-[13px]">Log in</Link>
              <Link to="/register" className="btn-primary !px-2.5 !py-1.5 text-[13px]">Sign up</Link>
            </>
          )}
        </div>

        <button type="button" className="rounded-md p-1.5 text-ink-muted hover:bg-neutral-100 md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
          onClick={() => setOpen((value) => !value)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-line bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/events" className={linkClass} onClick={() => setOpen(false)}>Events</NavLink>
            {user && (
              <NavLink to="/bookings" className={linkClass} onClick={() => setOpen(false)}>My bookings</NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={linkClass} onClick={() => setOpen(false)}>Admin</NavLink>
            )}
            <div className="mt-2 border-t border-line pt-3">
              {user ? (
                <button type="button" onClick={signOut} className="btn-secondary w-full">Log out</button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/login" className="btn-secondary" onClick={() => setOpen(false)}>Log in</Link>
                  <Link to="/register" className="btn-primary" onClick={() => setOpen(false)}>Sign up</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
