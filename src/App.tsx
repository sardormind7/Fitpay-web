import { useEffect, useState, useSyncExternalStore } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import {
  Activity, Bell, Building2, CalendarDays, ChevronDown,
  CircleDollarSign, CreditCard, Dumbbell, LayoutDashboard, Menu, Moon,
  Search, Settings, Sun, Users, WalletCards, X,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import { applicationRepository } from './services/repository'
import {
  DashboardPage, SettingsPage, ExpensesPage, GenericPage, MemberProfilePage,
  MembersPage, NotificationsPage, PaymentsPage, AttendancePage, ReportsPage,
} from './features/Pages'

type Theme = 'dark' | 'light'
type IconType = typeof LayoutDashboard

const navItems: { label: string; path: string; icon: IconType }[] = [
  { label: 'Boshqaruv paneli', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Zallar va filiallar', path: '/gyms', icon: Building2 },
  { label: 'A\'zolar', path: '/members', icon: Users },
  { label: 'Obuna rejalari', path: '/plans', icon: Dumbbell },
  { label: 'Obunalar', path: '/subscriptions', icon: CreditCard },
  { label: 'To\'lovlar', path: '/payments', icon: WalletCards },
  { label: 'Davomat', path: '/attendance', icon: CalendarDays },
  { label: 'Xarajatlar', path: '/expenses', icon: CircleDollarSign },
  { label: 'Hisobotlar', path: '/reports', icon: Activity },
  { label: 'Bildirishnomalar', path: '/notifications', icon: Bell },
  { label: 'Sozlamalar', path: '/settings', icon: Settings },
]

function App() {
  const [theme, setTheme] = useState<Theme>(() => (
    (localStorage.getItem('fitpay-theme') as Theme | null)
    || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
  ))
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sessionChecked, setSessionChecked] = useState(() => !supabase)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

  useEffect(() => {
    const show = (event: Event) => {
      const message = (event as CustomEvent<string>).detail
      setToastMessage(message)
      window.setTimeout(() => setToastMessage(''), 2800)
    }
    window.addEventListener('fitpay:toast', show)
    return () => window.removeEventListener('fitpay:toast', show)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('fitpay-theme', theme)
  }, [theme])

  useEffect(() => {
    if (!supabase) {
      return
    }
    supabase.auth.getSession().then(({ data }) => setIsAuthenticated(Boolean(data.session)))
      .finally(() => setSessionChecked(true))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(Boolean(session))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!sessionChecked) return <LoadingScreen />

  return (
    <MotionConfig reducedMotion="user">
    <div className="app-shell">
      <GlassSidebar
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileNavOpen}
        closeMobile={() => setMobileNavOpen(false)}
      />
      <main className={`main-area ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <Topbar
          theme={theme}
          setTheme={setTheme}
          openMobile={() => setMobileNavOpen(true)}
          authenticated={isAuthenticated}
        />
        <AnimatePresence mode="wait">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<ProtectedPage authenticated={isAuthenticated}><DashboardPage /></ProtectedPage>} />
            <Route path="/members/:memberId" element={<ProtectedPage authenticated={isAuthenticated}><MemberProfilePage /></ProtectedPage>} />
            <Route path="/members" element={<ProtectedPage authenticated={isAuthenticated}><MembersPage /></ProtectedPage>} />
            <Route path="/reports" element={<ProtectedPage authenticated={isAuthenticated}><ReportsPage /></ProtectedPage>} />
            <Route path="/notifications" element={<ProtectedPage authenticated={isAuthenticated}><NotificationsPage /></ProtectedPage>} />
            <Route path="/payments" element={<ProtectedPage authenticated={isAuthenticated}><PaymentsPage /></ProtectedPage>} />
            <Route path="/attendance" element={<ProtectedPage authenticated={isAuthenticated}><AttendancePage /></ProtectedPage>} />
            <Route path="/expenses" element={<ProtectedPage authenticated={isAuthenticated}><ExpensesPage /></ProtectedPage>} />
            <Route path="/settings" element={<ProtectedPage authenticated={isAuthenticated}><SettingsPage /></ProtectedPage>} />
            {navItems.slice(1).filter((item) => !['/members', '/reports', '/notifications', '/payments', '/attendance', '/expenses', '/settings'].includes(item.path)).map((item) => (
              <Route
                key={item.path}
                path={item.path}
                element={<ProtectedPage authenticated={isAuthenticated}><GenericPage label={item.label} path={item.path} /></ProtectedPage>}
              />
            ))}
            <Route path="/login" element={<AuthPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AnimatePresence>
      </main>
      {toastMessage && <div className="toast-message" role="status">{toastMessage}</div>}
    </div>
    </MotionConfig>
  )
}

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="brand-mark"><Dumbbell size={24} /></div>
      <p>FITPAY</p>
    </div>
  )
}

function GlassSidebar({
  collapsed, setCollapsed, mobileOpen, closeMobile,
}: {
  collapsed: boolean
  setCollapsed: (value: boolean) => void
  mobileOpen: boolean
  closeMobile: () => void
}) {
  return (
    <>
      <AnimatePresence>{mobileOpen && <motion.button className="mobile-backdrop" aria-label="Yopish" onClick={closeMobile} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}</AnimatePresence>
      <motion.aside className={`glass-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .35 }}>
        <div className="sidebar-brand">
          <div className="brand-mark"><Dumbbell size={21} /></div>
          {!collapsed && <span>FITPAY</span>}
          <button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label="Yon panelni yig‘ish">
            {collapsed ? <Menu size={18} /> : <X size={18} />}
          </button>
        </div>
        <nav className="sidebar-nav" aria-label="Asosiy navigatsiya">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                title={collapsed ? item.label : undefined}
                onClick={closeMobile}
              >
                {({ isActive }) => <>
                  {isActive && <motion.span className="nav-active-indicator" layoutId="sidebar-active-indicator" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <Icon size={19} strokeWidth={1.8} />
                {!collapsed && <span>{item.label}</span>}
                </>}
              </NavLink>
            )
          })}
        </nav>
        {!collapsed && (
          <div className="sidebar-account">
            <div className="avatar">FP</div>
            <div>
              <strong>FITPAY</strong>
              <small>Hisob</small>
            </div>
            <ChevronDown size={16} />
          </div>
        )}
      </motion.aside>
    </>
  )
}

function Topbar({
  theme, setTheme, openMobile, authenticated,
}: {
  theme: Theme
  setTheme: (theme: Theme) => void
  openMobile: () => void
  authenticated: boolean
}) {
  const navigate = useNavigate()
  const [globalSearch, setGlobalSearch] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const state = useSyncExternalStore(applicationRepository.subscribe, applicationRepository.getSnapshot, applicationRepository.getSnapshot)
  const unread = state.notifications.filter((item) => !item.isRead).length
  return (
    <motion.header className="glass-navbar" initial={{ opacity: 0, y: -7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3, delay: .04 }}>
      <button className="mobile-menu" onClick={openMobile} aria-label="Menyuni ochish"><Menu size={20} /></button>
      <div className="gym-selectors">
        <button className="selector static-selector" onClick={() => navigate('/gyms')}><span>{state.gymName || 'Zal tanlanmagan'}</span><ChevronDown size={14} /></button>
        <button className="selector branch-selector static-selector" onClick={() => navigate('/gyms')}><span>{state.branches.length ? 'Barcha filiallar' : 'Filial yo‘q'}</span><ChevronDown size={14} /></button>
      </div>
      <div className="topbar-search">
        <Search size={16} />
        <input aria-label="Global qidiruv" placeholder="Qidirish..." value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} onKeyDown={(event) => {
          if (event.key === 'Enter' && globalSearch.trim()) {
            navigate(`/members?search=${encodeURIComponent(globalSearch.trim())}`)
            setGlobalSearch('')
          }
        }} />
        <kbd>⌘ K</kbd>
      </div>
      <div className="topbar-actions">
        <button className="icon-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Mavzuni almashtirish">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="notification-anchor">
          <button className="icon-button notification-button" aria-label="Bildirishnomalar" onClick={() => setNotificationsOpen(!notificationsOpen)}>
            <Bell size={18} />{unread > 0 && <span className="notification-count">{unread > 99 ? '99+' : unread}</span>}
          </button>
          <AnimatePresence>
            {notificationsOpen && <motion.div className="notification-dropdown glass-dropdown" initial={{ opacity: 0, y: -5, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: .98 }} transition={{ duration: .16 }}>
              <div className="dropdown-heading"><strong>Bildirishnomalar</strong><button onClick={() => { applicationRepository.markAllNotificationsRead(); navigate('/notifications'); setNotificationsOpen(false) }}>Barchasi</button></div>
              {state.notifications.slice(0, 5).map((item, index) => <motion.button className={`dropdown-notice ${item.isRead ? '' : 'unread'}`} key={item.id} initial={{ opacity: 0, x: 5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * .035 }} onClick={() => { applicationRepository.markNotificationRead(item.id); navigate(item.href); setNotificationsOpen(false) }}><strong>{item.title}</strong><small>{item.message}</small></motion.button>)}
              {!state.notifications.length && <p className="dropdown-empty">Bildirishnomalar yo‘q</p>}
            </motion.div>}
          </AnimatePresence>
        </div>
        {authenticated ? (
          <button className="profile-button" onClick={async () => { await supabase?.auth.signOut(); navigate('/login') }}>
            <div className="avatar">U</div>
          </button>
        ) : (
          <button className="glass-button" onClick={() => navigate('/login')}>Kirish</button>
        )}
      </div>
    </motion.header>
  )
}

function ProtectedPage({ authenticated, children }: { authenticated: boolean; children: ReactNode }) {
  const location = useLocation()
  if (!authenticated) return <Navigate to="/login" state={{ from: location }} replace />
  return (
    <motion.div
      className="route-transition"
      key={location.pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: .24, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

function PageFrame({ title, subtitle, action, children }: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
}) {
  const location = useLocation()
  return (
    <motion.section
      className="page-content"
      key={location.pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
      transition={{ duration: 0.22 }}
    >
      <div className="page-heading">
        <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
        {action}
      </div>
      {children}
    </motion.section>
  )
}

function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!supabase) {
      setError('Avval .env faylida Supabase URL va anon key ni sozlang.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) throw authError
        navigate('/dashboard')
      } else if (mode === 'register') {
        const { error: authError } = await supabase.auth.signUp({ email, password })
        if (authError) throw authError
        setMessage('Hisob yaratildi. E-pochtangizni tasdiqlang.')
      } else {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email)
        if (authError) throw authError
        setMessage('Parolni tiklash havolasi yuborildi.')
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Xatolik yuz berdi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.section className="auth-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="auth-card glass-card">
        <div className="auth-brand"><div className="brand-mark"><Dumbbell size={24} /></div><span>FITPAY</span></div>
        <h1>{mode === 'login' ? 'Xush kelibsiz' : mode === 'register' ? 'Hisob yaratish' : 'Parolni tiklash'}</h1>
        <p>{mode === 'login' ? 'FITPAY boshqaruv paneliga kiring' : 'Zalni boshqarishni boshlang'}</p>
        <form onSubmit={submit}>
          <label>E-pochta<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@fitpay.uz" /></label>
          {mode !== 'forgot' && <label>Parol<input type="password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Kamida 6 belgi" /></label>}
          {error && <div className="form-error">{error}</div>}
          {message && <div className="form-success">{message}</div>}
          <button className="glass-button primary auth-submit" disabled={busy}>{busy ? 'Iltimos kuting...' : mode === 'login' ? 'Kirish' : mode === 'register' ? 'Ro‘yxatdan o‘tish' : 'Havolani yuborish'}</button>
        </form>
        <div className="auth-links">
          {mode !== 'login' && <button onClick={() => setMode('login')}>Kirish</button>}
          {mode === 'login' && <button onClick={() => setMode('forgot')}>Parolni unutdingizmi?</button>}
          {mode !== 'register' && <button onClick={() => setMode('register')}>Ro‘yxatdan o‘tish</button>}
        </div>
      </div>
    </motion.section>
  )
}

function NotFound() {
  return <PageFrame title="Sahifa topilmadi" subtitle="404"><div className="glass-card empty-state"><h3>Bu sahifa mavjud emas</h3><p>Yon paneldan mavjud bo‘limni tanlang.</p></div></PageFrame>
}

export default App
