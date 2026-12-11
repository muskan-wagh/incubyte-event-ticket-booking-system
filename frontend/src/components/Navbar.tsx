import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, LogOut, Menu, Ticket, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
  }`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const signOut = () => { logout(); setOpen(false); navigate('/login'); };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6" aria-label="Main navigation">
        <Link to="/events" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-md shadow-brand-600/30">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-base font-extrabold tracking-tight text-slate-900">Incubyte<span className="text-brand-600">Events</span></span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <NavLink to="/events" className={linkClass}>Events</NavLink>
          {user && <NavLink to="/bookings" className={linkClass}>My Bookings</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="text-sm text-slate-500">{user.full_name || user.email}</span>
              <button type="button" onClick={signOut} className="btn-secondary">
                <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">Log in</Link>
              <Link to="/register" className="btn-primary">Get started</Link>
            </>
          )}
        </div>

        <button type="button" className="rounded-lg p-2 text-slate-600 md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
          onClick={() => setOpen((value) => !value)}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/events" className={linkClass} onClick={() => setOpen(false)}>
              <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" />Events</span>
            </NavLink>
            {user && (
              <NavLink to="/bookings" className={linkClass} onClick={() => setOpen(false)}>
                <span className="flex items-center gap-2"><Ticket className="h-4 w-4" />My Bookings</span>
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={linkClass} onClick={() => setOpen(false)}>
                <span className="flex items-center gap-2"><LayoutDashboard className="h-4 w-4" />Admin</span>
              </NavLink>
            )}
            <div className="mt-2 border-t border-slate-100 pt-3">
              {user ? (
                <button type="button" onClick={signOut} className="btn-secondary w-full">
                  <LogOut className="h-4 w-4" />Log out
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/login" className="btn-secondary" onClick={() => setOpen(false)}>Log in</Link>
                  <Link to="/register" className="btn-primary" onClick={() => setOpen(false)}>Register</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
