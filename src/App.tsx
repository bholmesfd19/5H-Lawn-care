import { useState } from 'react'
import { SignedIn, SignedOut, SignIn, UserButton, useAuth, useUser } from '@clerk/clerk-react'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown,
  CircleDollarSign, ClipboardList, Clock3, Leaf, MapPin, Menu, Plus,
  Scissors, Settings2, Sprout, Users, Wallet, X,
} from 'lucide-react'
import { createOwnerSupabaseClient } from './lib/supabase'

type Section = 'Overview' | 'Customers' | 'Properties' | 'Schedule' | 'Invoices' | 'Reports'

const navigation: { label: Section; icon: typeof Leaf }[] = [
  { label: 'Overview', icon: Sprout },
  { label: 'Customers', icon: Users },
  { label: 'Properties', icon: MapPin },
  { label: 'Schedule', icon: CalendarDays },
  { label: 'Invoices', icon: Wallet },
  { label: 'Reports', icon: ClipboardList },
]

function Dashboard() {
  const [section, setSection] = useState<Section>('Overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const { getToken } = useAuth()
  const { user } = useUser()

  // The client is created only after sign-in. Supabase receives the Clerk session
  // token so the existing owner-only Row Level Security policies remain in force.
  const connectDatabase = async () => {
    const client = createOwnerSupabaseClient(() => getToken())
    return client
  }

  void connectDatabase

  const firstName = user?.firstName || 'there'

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">5H</div>
          <div><strong>5H Lawn Care</strong><span>BUSINESS MANAGER</span></div>
          <button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19} /></button>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="nav-list">
          {navigation.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${section === label ? 'active' : ''}`} onClick={() => { setSection(label); setMenuOpen(false) }}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {label === 'Schedule' && <span className="nav-count">3</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Leaf size={17} /></div>
            <strong>Growing something good.</strong>
            <p>Keep your routes organized and your business moving.</p>
          </div>
          <button className="nav-item settings-item" onClick={() => setSection('Reports')}><Settings2 size={18} /><span>Settings</span></button>
          <div className="sidebar-foot">QUALITY YOU CAN SEE <span>•</span> EST. 5H</div>
        </div>
      </aside>

      {menuOpen && <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-trigger" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
          <div className="breadcrumb">Workspace <span>/</span> <strong>{section}</strong></div>
          <div className="topbar-right">
            <span className="today-label">Owner workspace</span>
            <div className="user-menu"><UserButton afterSignOutUrl="/" /></div>
          </div>
        </header>

        <div className="page-content">
          {section === 'Overview' ? (
            <>
              <div className="welcome-row">
                <div><p className="eyebrow">MONDAY, YOUR BUSINESS IS IN MOTION</p><h1>Good evening, {firstName} <span>✳</span></h1><p className="subheading">Here’s what’s happening with 5H Lawn Care.</p></div>
                <button className="primary-button" onClick={() => setSection('Customers')}><Plus size={17} /> Add a customer</button>
              </div>

              <section className="metric-grid" aria-label="Business overview">
                <Metric title="Active customers" value="—" note="Connect your customer list" icon={<Users size={18} />} tone="green" />
                <Metric title="Jobs coming up" value="3" note="Ready for your schedule" icon={<CalendarDays size={18} />} tone="blue" />
                <Metric title="Cuts completed" value="—" note="This month" icon={<Scissors size={18} />} tone="amber" />
                <Metric title="Outstanding" value="$—" note="Invoices to collect" icon={<CircleDollarSign size={18} />} tone="rose" />
              </section>

              <div className="content-grid">
                <section className="panel schedule-panel">
                  <div className="panel-heading"><div><p className="eyebrow">YOUR ROUTE</p><h2>Upcoming jobs</h2></div><button className="text-button" onClick={() => setSection('Schedule')}>View schedule <ArrowRight size={15} /></button></div>
                  <div className="job-list">
                    <Job day="MON" date="22" name="Sample property" address="Customer address will appear here" time="8:00 AM" tag="Upcoming" />
                    <Job day="TUE" date="23" name="Sample property" address="Customer address will appear here" time="9:30 AM" tag="Upcoming" />
                    <Job day="WED" date="24" name="Sample property" address="Customer address will appear here" time="8:30 AM" tag="Upcoming" />
                  </div>
                  <div className="panel-footer"><Clock3 size={15} /> Your real mowing schedule will show here after setup.</div>
                </section>

                <section className="panel revenue-panel">
                  <div className="panel-heading"><div><p className="eyebrow">KEEPING TRACK</p><h2>Revenue snapshot</h2></div><span className="period-pill">This month <ChevronDown size={13} /></span></div>
                  <div className="revenue-total">$—</div><p className="muted-copy">Revenue will calculate from recorded payments.</p>
                  <div className="revenue-chart" aria-label="Revenue chart placeholder">
                    {[34, 48, 39, 62, 47, 74, 54, 86, 60, 77, 51, 92].map((height, index) => <div key={index} className="chart-column"><span style={{ height: `${height}%` }} /></div>)}
                  </div>
                  <div className="chart-labels"><span>Week 1</span><span>Week 2</span><span>Week 3</span><span>Week 4</span></div>
                  <div className="revenue-note"><ArrowUpRight size={15} /> <span>Once payments are entered, this chart will reflect your actual revenue.</span></div>
                </section>
              </div>

              <section className="quick-actions">
                <div><p className="eyebrow">MAKE IT HAPPEN</p><h2>Quick actions</h2></div>
                <button className="action-card" onClick={() => setSection('Customers')}><span className="action-icon green-bg"><Users size={19} /></span><span><strong>Add customer</strong><small>Save a new customer</small></span><ArrowRight size={17} /></button>
                <button className="action-card" onClick={() => setSection('Properties')}><span className="action-icon blue-bg"><MapPin size={19} /></span><span><strong>Add property</strong><small>Save a lawn address</small></span><ArrowRight size={17} /></button>
                <button className="action-card" onClick={() => setSection('Schedule')}><span className="action-icon amber-bg"><CalendarDays size={19} /></span><span><strong>Schedule a job</strong><small>Plan your next cut</small></span><ArrowRight size={17} /></button>
              </section>
              <div className="notice"><div className="notice-check"><Check size={15} /></div><span><strong>Your workspace is ready for its next step.</strong> This is the starting dashboard. Customer records, scheduling, invoices, and reports will be connected in upcoming milestones.</span></div>
            </>
          ) : (
            <div className="coming-soon panel">
              <div className="coming-icon"><Sprout size={24} /></div>
              <p className="eyebrow">5H LAWN CARE</p>
              <h1>{section}</h1>
              <p>This section is part of the build plan. We’ll connect it to your existing Supabase database in the next milestones.</p>
              <button className="primary-button" onClick={() => setSection('Overview')}>Back to overview <ArrowRight size={16} /></button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function Metric({ title, value, note, icon, tone }: { title: string; value: string; note: string; icon: React.ReactNode; tone: string }) {
  return <article className="metric-card"><div className="metric-top"><span>{title}</span><span className={`metric-icon ${tone}`}>{icon}</span></div><div className="metric-value">{value}</div><p>{note}</p></article>
}

function Job({ day, date, name, address, time, tag }: { day: string; date: string; name: string; address: string; time: string; tag: string }) {
  return <div className="job-row"><div className="date-tile"><span>{day}</span><strong>{date}</strong></div><div className="job-info"><strong>{name}</strong><span><MapPin size={13} /> {address}</span></div><div className="job-meta"><span className="job-time">{time}</span><span className="job-tag">{tag}</span></div></div>
}

function App() {
  return <><SignedIn><Dashboard /></SignedIn><SignedOut><div className="signin-screen"><div className="signin-brand"><div className="brand-mark">5H</div><p className="eyebrow">QUALITY YOU CAN SEE</p><h1>Your business, in good hands.</h1><p>Sign in to manage your customers, properties, mowing schedule, and payments.</p></div><SignIn routing="hash" /></div></SignedOut></>
}

export default App
