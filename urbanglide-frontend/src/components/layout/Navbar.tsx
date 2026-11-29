import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/context/useAuth';
import { FiMenu, FiX, FiZap, FiLogOut, FiLogIn } from 'react-icons/fi';

const Navbar: React.FC = () => {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinks = [
    { label: 'Features', href: '/#features' },
    { label: 'Plans', href: '/#plans' },
    { label: 'Services', href: '/#services' },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass border-b" style={{ borderColor: 'var(--border)' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)' }}>
              <FiZap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              Urban<span className="text-gradient-cyan">Glide</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-6">
            {navLinks.map(link => (
              <a key={link.label} href={link.href}
                className="text-sm font-medium transition-colors duration-200 hover:text-[#00d4ff]"
                style={{ color: 'var(--text-secondary)' }}>
                {link.label}
              </a>
            ))}
          </div>

          {/* Auth buttons */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)', color: '#050b18' }}>
                    {user?.username?.[0]?.toUpperCase()}
                  </div>
                  <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    {user?.username}
                  </span>
                </div>
                <Link to="/dashboard" className="btn-primary text-xs px-4 py-2">
                  Dashboard
                </Link>
                <button onClick={handleLogout} className="btn-secondary text-xs px-3 py-2 flex items-center gap-1">
                  <FiLogOut className="w-3 h-3" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary text-xs px-4 py-2 flex items-center gap-1">
                  <FiLogIn className="w-3 h-3" />
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary text-xs px-4 py-2">
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 rounded-lg"
            style={{ color: 'var(--text-secondary)' }}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <FiX className="w-5 h-5" /> : <FiMenu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden glass border-t"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="px-4 py-4 space-y-3">
              {navLinks.map(link => (
                <a key={link.label} href={link.href}
                  className="block text-sm font-medium py-2"
                  style={{ color: 'var(--text-secondary)' }}
                  onClick={() => setMenuOpen(false)}>
                  {link.label}
                </a>
              ))}
              <div className="pt-2 border-t flex flex-col gap-2" style={{ borderColor: 'var(--border)' }}>
                {isAuthenticated ? (
                  <>
                    <Link to="/dashboard" className="btn-primary text-sm" onClick={() => setMenuOpen(false)}>
                      Dashboard
                    </Link>
                    <button onClick={() => { handleLogout(); setMenuOpen(false); }} className="btn-secondary text-sm flex items-center justify-center gap-2">
                      <FiLogOut className="w-4 h-4" />
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn-secondary text-sm flex items-center justify-center gap-2" onClick={() => setMenuOpen(false)}>
                      <FiLogIn className="w-4 h-4" />
                      Sign in
                    </Link>
                    <Link to="/register" className="btn-primary text-sm" onClick={() => setMenuOpen(false)}>
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
