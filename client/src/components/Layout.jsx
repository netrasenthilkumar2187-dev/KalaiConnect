import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Compass, Handshake, LayoutDashboard, Lightbulb, LogOut, Menu,
  Settings, ShieldCheck, Sparkles, User, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';

export default function Layout({ children, fullBleed = false }) {
  const { user, unreadCount, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate('/');
  };

  const navClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <Link to={user ? '/dashboard' : '/'} className="brand" onClick={closeMenu}>
            <span className="brand-mark"><Sparkles size={19} /></span>
            <span className="brand-text">Kalai<span>Connect</span></span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            {user && (
              <NavLink to="/dashboard" className={navClass}>
                <LayoutDashboard size={16} /> Home
              </NavLink>
            )}
            <NavLink to="/discover" className={navClass}>
              <Compass size={16} /> Discover
            </NavLink>
            <NavLink to="/posts" className={navClass}>
              <Lightbulb size={16} /> Explore
            </NavLink>
            {user && (
              <NavLink to="/collaborations" className={navClass}>
                <Handshake size={16} /> Collabs
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={navClass}>
                <ShieldCheck size={16} /> Admin
              </NavLink>
            )}
          </nav>

          <div className="nav-actions">
            {user ? (
              <>
                <Link to="/notifications" className="icon-btn" aria-label="Notifications" title="Notifications">
                  <Bell size={18} />
                  {unreadCount > 0 && <span className="notif-dot">{unreadCount > 99 ? '99+' : unreadCount}</span>}
                </Link>
                <Link to={`/profile/${user.id}`} className="nav-desktop-only flex items-center gap-2 nav-link" style={{ padding: '0.28rem 0.65rem 0.28rem 0.3rem' }}>
                  <Avatar src={user.avatar_url} name={user.name} size="sm" />
                  <span style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name.split(' ')[0]}</span>
                </Link>
                <Link to="/settings" className="icon-btn nav-desktop-only" aria-label="Settings" title="Account settings">
                  <Settings size={17} />
                </Link>
                <button type="button" className="icon-btn nav-desktop-only" onClick={handleLogout} aria-label="Log out" title="Log out">
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <div className="nav-desktop-only flex items-center gap-2">
                <Link to="/login" className={`btn btn-ghost btn-sm ${location.pathname === '/login' ? 'active' : ''}`}>Log in</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Join Free</Link>
              </div>
            )}

            <button
              type="button"
              className="icon-btn mobile-toggle"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        <div className={`mobile-menu ${menuOpen ? 'open' : ''}`}>
          {user && <NavLink to="/dashboard" className={navClass} onClick={closeMenu}><LayoutDashboard size={16} /> Home</NavLink>}
          <NavLink to="/discover" className={navClass} onClick={closeMenu}><Compass size={16} /> Discover People</NavLink>
          <NavLink to="/posts" className={navClass} onClick={closeMenu}><Lightbulb size={16} /> Ideas, Opportunities & Wanted</NavLink>
          {user ? (
            <>
              <NavLink to="/collaborations" className={navClass} onClick={closeMenu}><Handshake size={16} /> Collaborations</NavLink>
              <NavLink to="/notifications" className={navClass} onClick={closeMenu}><Bell size={16} /> Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}</NavLink>
              <NavLink to={`/profile/${user.id}`} className={navClass} onClick={closeMenu}><User size={16} /> My Profile</NavLink>
              <NavLink to="/settings" className={navClass} onClick={closeMenu}><Settings size={16} /> Settings</NavLink>
              {user.role === 'admin' && (
                <NavLink to="/admin" className={navClass} onClick={closeMenu}><ShieldCheck size={16} /> Admin Dashboard</NavLink>
              )}
              <button type="button" className="btn btn-danger btn-sm mt-2" onClick={handleLogout}>
                <LogOut size={15} /> Log out
              </button>
            </>
          ) : (
            <div className="flex gap-2 mt-2">
              <Link to="/login" className="btn btn-ghost w-full" onClick={closeMenu}>Log in</Link>
              <Link to="/register" className="btn btn-primary w-full" onClick={closeMenu}>Join Free</Link>
            </div>
          )}
        </div>
      </header>

      <main className={`main-content ${fullBleed ? 'full-bleed' : ''}`}>{children}</main>

      <footer className="footer">
        <div className="footer-inner">
          <div className="flex items-center gap-2">
            <span className="brand-mark" style={{ width: 28, height: 28, borderRadius: 9 }}><Sparkles size={14} /></span>
            <strong style={{ color: '#f7f4ff' }}>KalaiConnect</strong>
            <span>— Your Talent, Your Opportunity</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/discover">Discover</Link>
            <Link to="/posts?type=idea">Ideas</Link>
            <Link to="/posts?type=opportunity">Opportunities</Link>
            <Link to="/posts?type=wanted">Wanted</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
