import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import CrossingDetail from './pages/CrossingDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import MyCrossings from './pages/MyCrossings';
import RoutePlanner from './pages/RoutePlanner';
import Operator from './pages/Operator';
import Admin from './pages/Admin';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-paper text-ink">
          <Navbar />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/crossings/:id" element={<CrossingDetail />} />
              <Route path="/route" element={<RoutePlanner />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/my"
                element={
                  <ProtectedRoute>
                    <MyCrossings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/operator"
                element={
                  <ProtectedRoute roles={['OPERATOR', 'ADMIN']}>
                    <Operator />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['ADMIN']}>
                    <Admin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="*"
                element={
                  <div className="py-24 text-center">
                    <p className="font-mono-num text-xs font-semibold uppercase tracking-widest text-steel">404</p>
                    <h1 className="mt-2 font-display text-2xl font-bold text-ink">Page not found</h1>
                    <p className="mt-1 text-sm text-steel">That track does not lead anywhere.</p>
                    <Link
                      to="/"
                      className="mt-5 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white hover:bg-navy-soft"
                    >
                      Back to live board
                    </Link>
                  </div>
                }
              />
            </Routes>
          </main>
          <footer className="border-t border-line bg-surface/80 py-4 text-xs text-steel">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
              <span>RailGate — Predictive Railway Level Crossing Intelligence</span>
              <span>Closure windows combine timetables, train delays &amp; crossing history (estimates, not interlocking signals).</span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
