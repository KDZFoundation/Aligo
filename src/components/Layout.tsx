import React, { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { AppNotification } from '../types';
import LanguageSwitcher from './LanguageSwitcher';
import { Button } from './ui/button';
import {
  Bell,
  CheckCheck,
  HeartHandshake,
  LogIn,
  LogOut,
  Menu,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';

export default function Layout() {
  const {
    user,
    profile,
    isDemoMode,
    isAdmin,
    logout,
    demoNotifications,
    markDemoNotificationRead,
    markAllDemoNotificationsRead,
  } = useAuth();
  const { t, language } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [liveNotifications, setLiveNotifications] = useState<AppNotification[]>([]);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user || isDemoMode) {
      setLiveNotifications([]);
      return;
    }

    const q = query(collection(db, 'notifications'), where('recipientId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as AppNotification));
        list.sort((a, b) => {
          const ta = (a.createdAt as any)?.toDate ? (a.createdAt as any).toDate().getTime() : new Date(a.createdAt || 0).getTime();
          const tb = (b.createdAt as any)?.toDate ? (b.createdAt as any).toDate().getTime() : new Date(b.createdAt || 0).getTime();
          return (tb || 0) - (ta || 0);
        });
        setLiveNotifications(list);
      },
      (err) => {
        console.warn('Notifications listener warning:', err);
      }
    );

    return () => unsub();
  }, [user, isDemoMode]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const notifications = isDemoMode ? demoNotifications : liveNotifications;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkRead = async (notif: AppNotification) => {
    if (!notif.id || notif.read) return;
    if (isDemoMode) {
      markDemoNotificationRead(notif.id);
      return;
    }
    try {
      await updateDoc(doc(db, 'notifications', notif.id), { read: true });
    } catch (err) {
      console.warn('Mark read error:', err);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    if (isDemoMode) {
      markAllDemoNotificationsRead();
      return;
    }
    await Promise.all(
      liveNotifications
        .filter((n) => !n.read && n.id)
        .map((n) =>
          updateDoc(doc(db, 'notifications', n.id!), { read: true }).catch((err) =>
            console.warn('Mark read error:', err)
          )
        )
    );
  };

  const handleDeleteNotification = async (e: React.MouseEvent, id?: string) => {
    e.stopPropagation();
    if (!id) return;
    if (isDemoMode) {
      markDemoNotificationRead(id);
      return;
    }
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (err) {
      console.warn('Delete notification error:', err);
    }
  };

  const handleNotificationClick = async (notif: AppNotification) => {
    await handleMarkRead(notif);
    setIsNotifOpen(false);
    if (notif.type === 'verification_updated') {
      navigate('/profile');
    } else if (notif.projectId) {
      navigate(`/projects/${notif.projectId}`);
    } else {
      navigate('/dashboard');
    }
  };

  const formatNotifDate = (val: any) => {
    if (!val) return '';
    const d = val?.toDate ? val.toDate() : new Date(val);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(language === 'en' ? 'en-US' : 'pl-PL', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleLogout = async () => {
    await logout();
    setIsMobileMenuOpen(false);
    setIsNotifOpen(false);
    navigate('/');
  };

  const navLinks = [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.about_platform'), path: '/about-platform' },
    { name: t('nav.projects'), path: '/projects', authRequired: true },
    { name: t('nav.gamification'), path: '/about-platform#grywalizacja' },
    { name: t('nav.knowledge_zones'), path: '/about-platform#strefy-wiedzy' },
    { name: t('nav.about_us'), path: '/about-us' },
    { name: t('nav.contact'), path: '/contact' },
  ];

  const filteredLinks = navLinks.filter((link) => !link.authRequired || user);

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-50 transition-all duration-200 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="bg-gradient-to-br from-blue-600 to-emerald-500 text-white p-2 rounded-xl shadow-sm group-hover:shadow-md transition-all">
              <HeartHandshake className="h-6 w-6" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-700">Aligo</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8">
            {filteredLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`text-sm font-semibold transition-colors ${isActive(link.path) ? 'text-blue-600' : 'text-slate-600 hover:text-blue-600'}`}
              >
                {link.name}
              </Link>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher variant="pill" />
            {user ? (
              <div className="flex items-center gap-2">
                {isDemoMode && (
                  <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    Demo
                  </span>
                )}
                {isAdmin && (
                  <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                    Admin
                  </span>
                )}

                {/* Notification Bell */}
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setIsNotifOpen((v) => !v)}
                    aria-label={language === 'en' ? 'Notifications' : 'Powiadomienia'}
                    className="relative p-2 rounded-full text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {isNotifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
                      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                        <span className="font-bold text-sm text-slate-900">
                          {language === 'en' ? 'Notifications' : 'Powiadomienia'}
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            {language === 'en' ? 'Mark all read' : 'Oznacz wszystkie'}
                          </button>
                        )}
                      </div>

                      <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-sm text-slate-400">
                            {language === 'en' ? 'No notifications yet.' : 'Brak powiadomień.'}
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              onClick={() => handleNotificationClick(n)}
                              className={`p-4 cursor-pointer transition-colors hover:bg-slate-50 flex items-start justify-between gap-3 ${
                                !n.read ? 'bg-blue-50/50' : 'bg-white'
                              }`}
                            >
                              <div className="space-y-1 min-w-0">
                                <p className={`text-xs leading-relaxed ${!n.read ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>
                                  {language === 'en' ? n.messageEn : n.messagePl}
                                </p>
                                <p className="text-[11px] text-slate-400">{formatNotifDate(n.createdAt)}</p>
                              </div>
                              {!isDemoMode && n.id && (
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteNotification(e, n.id)}
                                  className="p-1 text-slate-300 hover:text-red-500 shrink-0"
                                  title={language === 'en' ? 'Dismiss' : 'Usuń'}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link to="/profile">
                  <Button variant="ghost" className="gap-2 font-semibold text-slate-700 hover:text-blue-600 hover:bg-blue-50">
                    <UserIcon className="h-4 w-4" />
                    <span className="max-w-[130px] truncate">{profile?.organizationName || t('nav.profile')}</span>
                  </Button>
                </Link>
                <Link to="/dashboard">
                  <Button className="bg-blue-600 hover:bg-blue-700 rounded-full px-5">
                    {t('nav.dashboard')}
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  title={t('nav.logout')}
                  className="text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-full"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <Link to="/auth">
                <Button className="bg-blue-600 hover:bg-blue-700 rounded-full px-6 gap-2">
                  <LogIn className="h-4 w-4" />
                  {t('nav.login', 'Zaloguj')}
                </Button>
              </Link>
            )}
          </div>

          {/* Mobile Menu Toggle & Switcher */}
          <div className="md:hidden flex items-center gap-2">
            {user && unreadCount > 0 && (
              <Link
                to="/dashboard"
                className="relative p-2 text-blue-600"
                aria-label={language === 'en' ? 'Notifications' : 'Powiadomienia'}
              >
                <Bell className="h-5 w-5" />
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-600"></span>
              </Link>
            )}
            <LanguageSwitcher variant="compact" />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={language === 'en' ? 'Toggle menu' : 'Otwórz menu'}
              className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-6 space-y-1 shadow-lg absolute w-full">
            {filteredLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block px-3 py-3 rounded-md text-base font-medium ${isActive(link.path) ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50 hover:text-blue-600'}`}
              >
                {link.name}
              </Link>
            ))}
            <div className="pt-4 mt-2 border-t border-slate-100 space-y-3">
              <div className="px-3 flex justify-between items-center">
                <span className="text-sm font-medium text-slate-500">{t('nav.switch_lang')}</span>
                <LanguageSwitcher variant="pill" />
              </div>
              {user ? (
                <div className="flex flex-col gap-2 px-3 pt-2">
                  <Link to="/dashboard" onClick={() => setIsMobileMenuOpen(false)}>
                    <Button variant="outline" className="w-full justify-start gap-2">
                      <UserIcon className="h-4 w-4" />
                      {profile?.organizationName || t('nav.user_panel')}
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    onClick={handleLogout}
                    className="w-full justify-start gap-2 text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('nav.logout', 'Wyloguj')}
                  </Button>
                </div>
              ) : (
                <div className="px-3 pt-2">
                  <Link to="/auth" onClick={() => setIsMobileMenuOpen(false)}>
                    <Button className="w-full bg-blue-600 hover:bg-blue-700 gap-2">
                      <LogIn className="h-4 w-4" />
                      {t('nav.login', 'Zaloguj')}
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-grow flex flex-col">
        <Outlet />
      </main>

      <footer className="bg-slate-950 text-slate-400 py-16 border-t border-slate-900 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          <div className="space-y-6">
            <div className="flex items-center gap-2 text-white">
              <div className="bg-blue-600 p-1.5 rounded-lg">
                <HeartHandshake className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight">Aligo</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400 max-w-xs">
              {t('footer.tagline')}
            </p>
            <div className="pt-2">
              <LanguageSwitcher variant="pill" className="bg-slate-900 border-slate-800" />
            </div>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-6 tracking-wide text-sm uppercase">{t('footer.platform')}</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to="/about-platform" className="hover:text-white transition-colors flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-blue-500"></span> {t('nav.about_platform')}</Link></li>
              <li><Link to="/ngo-zone" className="hover:text-white transition-colors flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-blue-500"></span> {t('footer.ngo_zone')}</Link></li>
              <li><Link to="/business-zone" className="hover:text-white transition-colors flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-blue-500"></span> {t('footer.business_zone')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-6 tracking-wide text-sm uppercase">{t('footer.information')}</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to="/privacy" className="hover:text-white transition-colors">{t('footer.privacy')}</Link></li>
              <li><Link to="/terms" className="hover:text-white transition-colors">{t('footer.terms')}</Link></li>
              <li><Link to="/funding" className="hover:text-white transition-colors">{t('footer.funding')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-6 tracking-wide text-sm uppercase">{t('footer.contact')}</h3>
            <ul className="space-y-3 text-sm">
              <li className="text-white font-medium">Fundacja D-ARKA</li>
              <li>Ogrodniki 10E</li>
              <li>82-316 Milejewo</li>
              <li>KRS: 0000874086</li>
              <li><a href="mailto:dariusz@d-arka.pl" className="text-blue-400 hover:text-blue-300 transition-colors">dariusz@d-arka.pl</a></li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-8 border-t border-slate-800/50 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="text-sm text-slate-500">
            &copy; {new Date().getFullYear()} Aligo. {t('footer.rights')}
          </div>
          <div className="flex gap-4">
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-white transition-colors">
              <span className="sr-only">Facebook</span>
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" /></svg>
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-white transition-colors">
              <span className="sr-only">LinkedIn</span>
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" /></svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
