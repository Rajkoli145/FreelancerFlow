import { BarChart3, BriefcaseBusiness, Clock3, FileText, LayoutDashboard, Users, Wallet, Zap } from 'lucide-react'

const nav = [
  { icon: LayoutDashboard, label: 'Overview' },
  { icon: Users, label: 'Clients' },
  { icon: BriefcaseBusiness, label: 'Projects' },
  { icon: Clock3, label: 'Time tracking' },
  { icon: FileText, label: 'Invoices' },
  { icon: BarChart3, label: 'Reports' },
]

const stats = [
  { icon: Wallet, label: 'Total earnings', value: '₹84,500', sub: 'Payments received' },
  { icon: BriefcaseBusiness, label: 'Active projects', value: '04', sub: 'Across 3 clients' },
  { icon: Clock3, label: 'Hours logged', value: '126h', sub: '32h this month' },
  { icon: FileText, label: 'Pending invoices', value: '02', sub: '₹18,000 outstanding' },
]

export function AppMock(_props: { storageKey?: string } = {}) {
  return (
    <div className="flex h-[720px] w-[1200px] overflow-hidden rounded-[18px] bg-[#f7f9fc] text-left font-sans text-body" role="img" aria-label="FreelancerFlow workspace preview with sample data">
      <aside className="flex w-[190px] shrink-0 flex-col border-r border-[#e0e5eb] bg-[#eef1f6] px-3 py-5" aria-hidden>
        <div className="mb-10 flex items-center gap-2 px-2 font-display text-[15px] font-bold tracking-[-0.05em] text-ink"><span className="grid size-7 place-items-center rounded-[8px] bg-lime text-ink"><Zap className="size-4" fill="currentColor" /></span>FreelancerFlow</div>
        <p className="px-3 pb-2 text-[11px] text-faint">Workspace</p>
        {nav.map(({ icon: Icon, label }, i) => <div key={label} className={`mb-1 flex h-10 items-center gap-3 rounded-[10px] px-3 text-[12px] ${i === 0 ? 'bg-white font-semibold text-leaf-deep shadow-sm' : 'text-muted'}`}><Icon className="size-4" />{label}</div>)}
        <div className="mt-auto flex items-center gap-3 border-t border-[#dbe1e9] px-2 pt-5"><span className="grid size-8 place-items-center rounded-full bg-lime-soft text-[10px] font-bold text-leaf-deep">RK</span><span className="text-[11px] font-semibold text-ink">My workspace</span></div>
      </aside>
      <div className="min-w-0 flex-1 px-9 py-6" aria-hidden>
        <div className="flex items-center justify-between text-[11px] text-faint"><span>Workspace / Overview</span><span className="grid size-8 place-items-center rounded-full bg-lime-soft font-semibold text-leaf-deep">RK</span></div>
        <div className="mt-8 flex items-end justify-between"><div><p className="text-[11px] font-bold tracking-[0.06em] text-leaf-deep">YOUR WORK AT A GLANCE</p><h3 className="mt-2 font-display text-[31px] font-bold tracking-[-0.04em] text-ink">Good morning, Raj.</h3><p className="mt-1 text-[13px] text-muted">Here is what is happening with your freelance work.</p></div><span className="rounded-[10px] border border-line bg-white px-4 py-2.5 text-[12px] text-muted">This month</span></div>
        <div className="mt-7 grid grid-cols-4 gap-3">{stats.map(({ icon: Icon, label, value, sub }) => <div key={label} className="rounded-[14px] border border-line bg-white p-4 shadow-card"><div className="flex items-center gap-2 text-[11px] text-muted"><Icon className="size-4 text-leaf" />{label}</div><div className="mt-4 font-display text-[25px] font-bold tracking-[-0.04em] text-ink">{value}</div><div className="mt-1 text-[10px] text-faint">{sub}</div></div>)}</div>
        <div className="mt-4 grid grid-cols-[1.5fr_1fr] gap-4"><div className="rounded-[14px] border border-line bg-white p-5"><div className="flex items-center justify-between"><strong className="font-display text-[14px] text-ink">Earnings over time</strong><span className="text-[11px] text-faint">Last 6 months</span></div><div className="mt-7 flex h-[175px] items-end justify-around border-b border-line px-5">{[48, 59, 53, 74, 67, 90].map((height, i) => <div key={i} className="w-9 rounded-t-[8px] bg-[linear-gradient(#80c954,#dff4cf)]" style={{ height: `${height}%` }} />)}</div><div className="mt-3 flex justify-around text-[10px] text-faint">{['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(m => <span key={m}>{m}</span>)}</div></div><div className="rounded-[14px] border border-line bg-white p-5"><strong className="font-display text-[14px] text-ink">Recent activity</strong><div className="mt-7 space-y-6 text-[11px] text-body"><p className="flex items-center gap-3"><span className="size-2 rounded-full bg-leaf" /> Invoice paid <small className="ml-auto text-faint">Today</small></p><p className="flex items-center gap-3"><span className="size-2 rounded-full bg-[#70abd7]" /> Time log added <small className="ml-auto text-faint">Yesterday</small></p><p className="flex items-center gap-3"><span className="size-2 rounded-full bg-lime" /> Project started <small className="ml-auto text-faint">Dec 6</small></p></div></div></div>
        <p className="mt-4 text-right text-[10px] text-faint">Sample workspace preview</p>
      </div>
    </div>
  )
}
