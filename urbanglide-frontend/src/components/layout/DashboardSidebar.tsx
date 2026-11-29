import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/context/useAuth';
import { DashboardAmbient } from '@/components/shared/DashboardVisuals';
import {
  FiZap, FiHome, FiMapPin, FiList, FiUsers,
  FiCreditCard, FiStar, FiUser, FiLogOut, FiMenu, FiBell
} from 'react-icons/fi';

const userNavItems = [
  { label: 'Overview', path: '/dashboard', icon: FiHome },
  { label: 'Book Ride', path: '/dashboard/book', icon: FiMapPin },
  { label: 'My Rides', path: '/dashboard/rides', icon: FiList },
  { label: 'Payments', path: '/dashboard/payments', icon: FiCreditCard },
  { label: 'Subscriptions', path: '/dashboard/subscriptions', icon: FiStar },
  { label: 'Profile', path: '/dashboard/profile', icon: FiUser },
];

const driverNavItems = [
  { label: 'Driver Dashboard', path: '/dashboard/driver', icon: FiUsers },
  { label: 'Profile', path: '/dashboard/profile', icon: FiUser },
];

const profileNavItem = [
  { label: 'Profile', path: '/dashboard/profile', icon: FiUser },
];

interface SidebarProps {
  mobile?: boolean;
  onClose?: () => void;
}

const SidebarContent: React.FC<SidebarProps> = ({ onClose }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role?.trim().toUpperCase();
  const navItems = role === 'USER'
    ? userNavItems
    : role === 'DRIVER'
      ? driverNavItems
      : profileNavItem;

  const handleLogout = () => {
    logout();
    navigate('/');
    onClose?.();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-5 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)' }}>
          <FiZap className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold text-base" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          Urban<span className="text-gradient-cyan">Glide</span>
        </span>
      </div>

      {/* User info */}
      <div className="px-4 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
          <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)', color: '#050b18' }}>
            {user?.username?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {user?.username}
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
              {user?.role}
            </div>
          </div>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto no-scrollbar">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`sidebar-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom actions */}
      <div className="px-3 py-4 border-t space-y-1" style={{ borderColor: 'var(--border)' }}>
        <button
          onClick={handleLogout}
          className="sidebar-link w-full text-left"
          style={{ color: '#ef4444' }}
        >
          <FiLogOut className="w-4 h-4 flex-shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};

interface DashboardSidebarProps {
  children: React.ReactNode;
}

const DashboardSidebar: React.FC<DashboardSidebarProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r flex-shrink-0"
        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}>
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 z-40"
              style={{ background: 'rgba(0,0,0,0.6)' }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="lg:hidden fixed left-0 top-0 bottom-0 z-50 w-64 border-r"
              style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}
            >
              <SidebarContent onClose={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between px-4 lg:px-6 py-4 border-b flex-shrink-0"
          style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-lg"
              style={{ color: 'var(--text-secondary)' }}
              onClick={() => setMobileOpen(true)}
            >
              <FiMenu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block">
              <h1 className="text-sm font-semibold" style={{ color: 'var(--text-primary)', fontFamily: 'Space Grotesk, sans-serif' }}>
                Welcome back, <span className="text-gradient-cyan">{user?.username}</span>
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                UrbanGlide Mobility Dashboard
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
              style={{ background: 'var(--bg-elevated)' }}>
              <FiBell className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
            </div>
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)', color: '#050b18' }}>
              {user?.username?.[0]?.toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="relative isolate flex-1 overflow-y-auto p-4 lg:p-6">
          <DashboardAmbient />
          <div className="relative z-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardSidebar;
