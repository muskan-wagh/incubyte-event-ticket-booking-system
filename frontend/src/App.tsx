import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Register } from './pages/Register';
import { Login } from './pages/Login';
import { Events } from './pages/Events';
import { EventDetails } from './pages/EventDetails';
import { MyBookings } from './pages/MyBookings';
import { Admin } from './pages/Admin';

function Footer() {
  return (
    <footer className="border-t border-line py-6">
      <div className="page-container flex flex-col items-center justify-between gap-1.5 text-[12px] text-ink-ghost sm:flex-row">
        <p>Incubyte Events</p>
        <p>Built with React, Express and Supabase</p>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <div className="flex-1">
                <Routes>
                  <Route path="/" element={<Navigate to="/events" replace />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/events" element={<ProtectedRoute><Events /></ProtectedRoute>} />
                  <Route path="/events/:id" element={<ProtectedRoute><EventDetails /></ProtectedRoute>} />
                  <Route path="/bookings" element={<ProtectedRoute><MyBookings /></ProtectedRoute>} />
                  <Route path="/admin" element={<ProtectedRoute adminOnly><Admin /></ProtectedRoute>} />
                  <Route path="*" element={<Navigate to="/events" replace />} />
                </Routes>
              </div>
              <Footer />
            </div>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
