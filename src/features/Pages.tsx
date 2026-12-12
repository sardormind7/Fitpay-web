import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Bell, Check, Clock3, Download, FileSpreadsheet, FileText, TrendingUp, UsersRound, UserCheck, UserRound, UserRoundPlus, WalletCards, Trash2 } from 'lucide-react'
import { applicationRepository } from '../services/repository'
import type { ExportFormat, ReportCategory } from '../services/reportDownloads'
import { formatUZS } from '../lib/currency'
import { addDaysToDate, dateInTashkent, todayInTashkent } from '../lib/date'
import type { ApplicationData, Expense, Member, MemberInput, Payment } from '../types/entities'

const today = todayInTashkent
const monthStart = () => `${today().slice(0, 7)}-01`
const inputDate = (offset = 0) => addDaysToDate(today(), offset)

function useApplicationData() {
  return useSyncExternalStore(applicationRepository.subscribe, applicationRepository.getSnapshot, applicationRepository.getSnapshot)
}

export function DashboardPage() {
  const state = useApplicationData()
  const todayRevenue = state.payments.filter((item) => dateInTashkent(item.date) === today()).reduce((sum, item) => sum + netPayment(item), 0)
  const monthRevenue = state.payments.filter((item) => dateInTashkent(item.date).slice(0, 7) === today().slice(0, 7)).reduce((sum, item) => sum + netPayment(item), 0)
  const members = state.members.filter((member) => !member.isArchived)
  const active = members.filter((member) => member.subscriptionStatus === 'active').length
  const recentMembers = [...members].sort((a, b) => b.registrationDate.localeCompare(a.registrationDate)).slice(0, 5)
  const expiring = members.filter((member) => member.subscriptionStatus === 'expiring')
    .sort((a, b) => a.expirationDate.localeCompare(b.expirationDate)).slice(0, 5)
  const [now] = useState(() => new Date())
  const hour = now.getHours()
  const greeting = hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech'
  const currentDate = now.toLocaleDateString('uz-UZ', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const metrics = [
    { label: 'Bugungi tushum', value: formatUZS(todayRevenue), icon: WalletCards, tone: 'emerald' },
    { label: 'Oylik tushum', value: formatUZS(monthRevenue), icon: TrendingUp, tone: 'blue' },
    { label: 'Jami a’zolar', value: String(members.length), icon: UsersRound, tone: 'violet' },
    { label: 'Faol a’zolar', value: String(active), icon: UserCheck, tone: 'amber' },
    { label: 'Sof foyda', value: formatUZS(applicationRepository.getNetProfit()), icon: WalletCards, tone: 'emerald' },
  ]
  const recent = state.payments.slice(0, 5)
  const bars = lastSevenDays(state)
  const maxAmount = Math.max(1, ...bars.map((item) => item.amount))
  return (
    <section className="page-content dashboard-page">
      <header className="dashboard-welcome">
        <div><p>{currentDate}</p><h1>{greeting}</h1><span>{state.gymName || 'FITPAY boshqaruv paneli'}</span></div>
        <Link className="glass-button primary" to="/members"><UserRoundPlus size={16} /> A’zo qo‘shish</Link>
      </header>
      <div className="stats-grid dashboard-stats">
        {metrics.map(({ label, value, icon: Icon, tone }, index) => (
          <motion.article
            className="glass-card stat-card kpi-card"
            key={label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: index * 0.045 }}
          >
            <div className={`stat-icon ${tone}`}><Icon size={18} /></div>
            <div><p>{label}</p><strong>{value}</strong></div>
          </motion.article>
        ))}
      </div>
      <div className="dashboard-grid">
        <article className="glass-card chart-card">
          <div className="section-title"><div><span className="eyebrow">DAROMAD</span><h2>So‘nggi 7 kun</h2></div></div>
          {bars.some((bar) => bar.amount > 0) ? <div className="mini-bars">{bars.map((bar) => <div className="mini-bar-column" key={bar.day} title={`${bar.day}: ${formatUZS(bar.amount)}`}><div className="mini-bar-track"><div className="mini-bar" style={{ height: `${Math.max(5, (bar.amount / maxAmount) * 100)}%` }} /></div><small>{new Date(`${bar.day}T00:00:00`).toLocaleDateString('uz-UZ', { weekday: 'short' })}</small></div>)}</div> : <div className="chart-empty"><div className="chart-empty-mark"><TrendingUp size={19} /></div><strong>Hozircha tushum yo‘q</strong><span>To‘lovlar kiritilgach, dinamika shu yerda ko‘rinadi.</span></div>}
        </article>
        <article className="glass-card activity-card">
          <div className="section-title"><div><span className="eyebrow">FAOLIYAT</span><h2>So‘nggi to‘lovlar</h2></div><Link to="/payments">Barchasi</Link></div>
          <div className="recent-list">{recent.length ? recent.map((payment) => <div className="recent-row" key={payment.id}><div><strong>{memberName(state, payment.memberId)}</strong><small>{new Date(payment.date).toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' })}</small></div><b>{formatUZS(netPayment(payment))}</b></div>) : <EmptySmall text="To‘lovlar hali qayd etilmagan" />}</div>
        </article>
      </div>
      <div className="dashboard-lower-grid">
        <article className="glass-card dashboard-list-card">
          <div className="section-title"><div><span className="eyebrow">MIJOZLAR</span><h2>Yangi a’zolar</h2></div><Link to="/members">Barchasi</Link></div>
          {recentMembers.length ? <div className="member-activity-list">{recentMembers.map((member) => <Link className="member-activity-row" to={`/members/${member.id}`} key={member.id}><span className="avatar">{initials(member.fullName)}</span><span className="member-activity-name"><strong>{member.fullName}</strong><small>{member.registrationDate}</small></span><UserRound size={16} /></Link>)}</div> : <EmptySmall text="A’zolar hali qo‘shilmagan" />}
        </article>
        <article className="glass-card dashboard-list-card">
          <div className="section-title"><div><span className="eyebrow">OBUNALAR</span><h2>Muddati yaqin</h2></div><Link to="/subscriptions">Barchasi</Link></div>
          {expiring.length ? <div className="member-activity-list">{expiring.map((member) => <Link className="member-activity-row" to={`/members/${member.id}`} key={member.id}><span className="expiry-mark"><Clock3 size={15} /></span><span className="member-activity-name"><strong>{member.fullName}</strong><small>{member.expirationDate} · {branchName(state, member.branchId)}</small></span><StatusBadge status={member.subscriptionStatus} /></Link>)}</div> : <EmptySmall text="Yaqinlashayotgan obunalar yo‘q" />}
        </article>
      </div>
    </section>
  )
}

export function MembersPage() {
  const state = useApplicationData()
  const location = useLocation()
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('search') ?? '')
  const [branch, setBranch] = useState('all')
  const [status, setStatus] = useState('all')
  const [paymentStatus, setPaymentStatus] = useState('all')
  const [sort, setSort] = useState('name')
  const [page, setPage] = useState(0)
  const [modal, setModal] = useState<'new' | Member | null>(null)
  const [toast, setToast] = useState('')
  const navigate = useNavigate()
  const filtered = useMemo(() => state.members.filter((member) => !member.isArchived)
    .filter((member) => `${member.fullName} ${member.phone} ${member.email}`.toLowerCase().includes(query.toLowerCase()))
    .filter((member) => branch === 'all' || member.branchId === branch)
    .filter((member) => status === 'all' || member.subscriptionStatus === status)
    .filter((member) => paymentStatus === 'all' || applicationRepository.getPaymentStatus(member) === paymentStatus)
    .sort((a, b) => sort === 'registered' ? b.registrationDate.localeCompare(a.registrationDate) : sort === 'expiration' ? a.expirationDate.localeCompare(b.expirationDate) : a.fullName.localeCompare(b.fullName)), [state, query, branch, status, paymentStatus, sort])
  const pageSize = 8
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize)
  function showToast(message: string) { setToast(message); window.setTimeout(() => setToast(''), 2800) }
  return (
    <section className="page-content">
      <header className="page-heading"><div><h1>A’zolar</h1><p>{filtered.length} a’zo</p></div><button className="glass-button primary" onClick={() => setModal('new')}><UserRoundPlus size={16} /> A’zo qo‘shish</button></header>
      {toast && <Toast message={toast} />}
      <article className="glass-card data-card">
        <div className="member-filters">
          <input className="filter-input search-field" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0) }} placeholder="Ism, telefon yoki e-pochta..." />
          <select className="filter-input" value={branch} onChange={(event) => setBranch(event.target.value)}><option value="all">Barcha filiallar</option>{state.branches.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select>
          <select className="filter-input" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">Barcha obunalar</option><option value="active">Faol</option><option value="expiring">Muddati yaqin</option><option value="expired">Muddati tugagan</option></select>
          <select className="filter-input" value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)}><option value="all">Barcha to‘lovlar</option><option value="paid">To‘langan</option><option value="partial">Qisman</option><option value="unpaid">To‘lanmagan</option></select>
          <select className="filter-input sort-select" value={sort} onChange={(event) => setSort(event.target.value)}><option value="name">Ism bo‘yicha</option><option value="registered">Yangi ro‘yxat</option><option value="expiration">Tugash sanasi</option></select>
        </div>
        <div className="responsive-table-wrap">
          <table className="data-table"><thead><tr><th>A’ZO</th><th>FILIAL</th><th>OBUNA</th><th>MUDDATI</th><th>TO‘LOV</th><th>HOLAT</th><th /></tr></thead>
            <tbody>{visible.map((member) => <tr key={member.id}>
              <td><button className="table-link member-name" onClick={() => navigate(`/members/${member.id}`)}>{member.fullName}<small>{member.phone}</small></button></td>
              <td>{branchName(state, member.branchId)}</td><td>{state.plans.find((item) => item.id === member.planId)?.name ?? '—'}</td>
              <td>{member.expirationDate}</td><td><strong>{formatUZS(member.remainingBalance)}</strong><small>qoldiq</small></td>
              <td><StatusBadge status={member.subscriptionStatus} /></td>
              <td><button className="table-link" onClick={() => setModal(member)}>Tahrirlash</button></td>
            </tr>)}</tbody>
          </table>
          {visible.length === 0 && <div className="empty-state"><h3>{state.members.length ? 'Natija topilmadi' : 'Hozircha a’zolar mavjud emas'}</h3><p>{state.members.length ? 'Qidiruv yoki filtrlarni o‘zgartirib ko‘ring.' : 'Boshlash uchun yangi a’zo qo‘shing.'}</p>{!state.members.length && <button className="glass-button primary" onClick={() => setModal('new')}><UserRoundPlus size={16} /> A’zo qo‘shish</button>}</div>}
        </div>
        <div className="pagination"><span>{filtered.length ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, filtered.length)} / {filtered.length}</span><div><button disabled={page === 0} onClick={() => setPage(page - 1)}>Oldingi</button><button disabled={(page + 1) * pageSize >= filtered.length} onClick={() => setPage(page + 1)}>Keyingi</button></div></div>
      </article>
      {modal && <MemberForm state={state} member={modal === 'new' ? null : modal} close={() => setModal(null)} done={(message) => { setModal(null); showToast(message) }} />}
    </section>
  )
}

export function MemberProfilePage() {
  const { memberId = '' } = useParams()
  const state = useApplicationData()
  const navigate = useNavigate()
  const member = state.members.find((item) => item.id === memberId && !item.isArchived)
  const [dialog, setDialog] = useState<'payment' | 'renew' | 'edit' | null>(null)
  const [toast, setToast] = useState('')
  if (!member) return <section className="page-content"><h1>A’zo topilmadi</h1><Link to="/members">A’zolar ro‘yxatiga qaytish</Link></section>
  const selectedMember = member
  const history = state.attendance.filter((item) => item.memberId === member.id)
  const payments = state.payments.filter((item) => item.memberId === member.id)
  const refunds = state.refunds.filter((item) => item.memberId === member.id)
  const subscriptions = state.subscriptions.filter((item) => item.memberId === member.id)
  const flash = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600) }
  function archive() {
    if (window.confirm(`${selectedMember.fullName} arxivlansinmi? To‘lov va davomat tarixi saqlanadi.`)) {
      applicationRepository.archiveMember(selectedMember.id)
      navigate('/members')
      flash('A’zo arxivlandi; tarix saqlab qolindi.')
    }
  }
  return (
    <section className="page-content">
      <header className="page-heading"><div><button className="back-link" onClick={() => navigate('/members')}><ArrowLeft size={16} /> A’zolar</button><h1>{member.fullName}</h1><p>{member.phone} · {member.email}</p></div><div className="heading-actions"><button className="glass-button" onClick={() => setDialog('edit')}>Tahrirlash</button><button className="glass-button" onClick={() => setDialog('renew')}>Obunani yangilash</button><button className="glass-button primary" onClick={() => setDialog('payment')}>To‘lov kiritish</button></div></header>
      {toast && <Toast message={toast} />}
      <div className="profile-grid">
        <article className="glass-card profile-summary"><h2>Joriy obuna</h2><div className="profile-big">{state.plans.find((item) => item.id === member.planId)?.name ?? 'Obuna'}</div><StatusBadge status={member.subscriptionStatus} /><dl><dt>Filial</dt><dd>{branchName(state, member.branchId)}</dd><dt>Ro‘yxatdan o‘tgan</dt><dd>{member.registrationDate}</dd><dt>Boshlanish</dt><dd>{member.subscriptionStartDate}</dd><dt>Tugash sanasi</dt><dd>{member.expirationDate}</dd><dt>Umumiy narx</dt><dd>{formatUZS(member.totalPrice)}</dd><dt>To‘langan</dt><dd>{formatUZS(member.amountPaid)}</dd><dt>Qoldiq</dt><dd className="balance-text">{formatUZS(member.remainingBalance)}</dd></dl></article>
        <article className="glass-card profile-history"><h2>To‘lov tarixi</h2>{payments.length ? <div className="history-list">{payments.map((payment) => <div className="history-row" key={payment.id}><div><strong>{formatUZS(payment.amount - payment.refundedAmount)} sof</strong><small>{new Date(payment.date).toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' })} · {payment.method}{payment.refundedAmount > 0 ? ` · ${formatUZS(payment.refundedAmount)} qaytarilgan` : ''}</small></div><StatusBadge status={payment.status} /></div>)}</div> : <EmptySmall text="To‘lovlar mavjud emas" />}</article>
        <article className="glass-card profile-history"><h2>Obuna tarixi</h2>{subscriptions.map((sub) => <div className="history-row" key={sub.id}><div><strong>{sub.planName}</strong><small>{sub.startDate} — {sub.expirationDate}</small></div><StatusBadge status={sub.status} /></div>)}</article>
        <article className="glass-card profile-history"><h2>Qaytarish tarixi</h2>{refunds.length ? refunds.map((refund) => <div className="history-row" key={refund.id}><div><strong>{formatUZS(refund.amount)}</strong><small>{new Date(refund.date).toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' })} · {refund.reason}</small></div><StatusBadge status="refunded" /></div>) : <EmptySmall text="Qaytarilgan to‘lovlar yo‘q" />}</article>
        <article className="glass-card profile-history"><h2>Davomat tarixi</h2>{history.length ? <div className="history-list">{history.slice(0, 10).map((visit) => <div className="history-row" key={visit.id}><div><strong>{dateInTashkent(visit.checkInAt)}</strong><small>Kirish: {new Date(visit.checkInAt).toLocaleTimeString('uz-UZ', { timeZone: 'Asia/Tashkent' })} · Chiqish: {visit.checkOutAt ? new Date(visit.checkOutAt).toLocaleTimeString('uz-UZ', { timeZone: 'Asia/Tashkent' }) : 'Hali zalda'}</small></div></div>)}</div> : <EmptySmall text="Davomat qaydlari mavjud emas" />}</article>
      </div>
      <button className="danger-link" onClick={archive}>A’zoni arxivlash (tarix saqlanadi)</button>
      {dialog === 'edit' && <MemberForm state={state} member={member} close={() => setDialog(null)} done={(message) => { setDialog(null); flash(message) }} />}
      {dialog === 'payment' && <PaymentForm member={member} close={() => setDialog(null)} done={() => setDialog(null)} />}
      {dialog === 'renew' && <RenewForm member={member} state={state} close={() => setDialog(null)} done={() => setDialog(null)} />}
    </section>
  )
}

function MemberForm({ state, member, close, done }: { state: ApplicationData; member: Member | null; close: () => void; done: (message: string) => void }) {
  const [error, setError] = useState('')
  const [planId, setPlanId] = useState(member?.planId ?? state.plans[0]?.id ?? '')
  const plan = state.plans.find((item) => item.id === planId)
  const [price, setPrice] = useState(member?.totalPrice ?? plan?.price ?? 0)
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input: MemberInput = {
      fullName: String(form.get('fullName') ?? ''),
      phone: String(form.get('phone') ?? ''),
      email: String(form.get('email') ?? ''),
      branchId: String(form.get('branchId') ?? ''),
      planId,
      registrationDate: String(form.get('registrationDate') ?? today()),
      subscriptionStartDate: String(form.get('subscriptionStartDate') ?? today()),
      expirationDate: String(form.get('expirationDate') ?? inputDate(plan?.durationDays ?? 30)),
      totalPrice: price,
      amountPaid: Number(form.get('amountPaid')),
    }
    if (!input.fullName.trim() || !input.email.includes('@') || !Number.isFinite(input.totalPrice) || input.totalPrice <= 0 || input.amountPaid < 0 || input.amountPaid > input.totalPrice) {
      setError('Maydonlarni tekshiring. Narx va to‘lov musbat, to‘lov esa narxdan oshmagan bo‘lishi kerak.')
      return
    }
    try {
      if (member) {
        applicationRepository.updateMember(member.id, input)
        done('A’zo ma’lumotlari saqlandi.')
      } else {
        applicationRepository.addMember(input)
        done('Yangi a’zo muvaffaqiyatli qo‘shildi.')
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Saqlashda xatolik.') }
  }
  const selectedPlan = state.plans.find((item) => item.id === planId)
  if (!member && !state.gymId) {
    return <Modal title="Yangi a’zo" close={close}><div className="empty-state"><h3>Avval zal yarating</h3><p>A’zo qo‘shishdan oldin zal, filial va a’zolik rejasini sozlang.</p><Link className="glass-button primary" to="/gyms">Zal yaratish</Link></div></Modal>
  }
  if (!member && !state.branches.length) {
    return <Modal title="Yangi a’zo" close={close}><div className="empty-state"><h3>Filial mavjud emas</h3><p>A’zoni ro‘yxatdan o‘tkazish uchun avval filial qo‘shing.</p><Link className="glass-button primary" to="/gyms">Filial qo‘shish</Link></div></Modal>
  }
  if (!member && !state.plans.length) {
    return <Modal title="Yangi a’zo" close={close}><div className="empty-state"><h3>A’zolik rejasi mavjud emas</h3><p>A’zoni ro‘yxatdan o‘tkazish uchun avval a’zolik rejasi qo‘shing.</p><Link className="glass-button primary" to="/plans">Reja qo‘shish</Link></div></Modal>
  }
  return <Modal title={member ? 'A’zoni tahrirlash' : 'Yangi a’zo'} close={close}><form className="form-grid" onSubmit={submit}>
    <label>To‘liq ism<input name="fullName" required defaultValue={member?.fullName} /></label>
    <label>Telefon<input name="phone" required placeholder="+998 90 123 45 67" defaultValue={member?.phone} /></label>
    <label>E-pochta<input name="email" type="email" required defaultValue={member?.email} /></label>
    <label>Filial<select name="branchId" defaultValue={member?.branchId ?? state.branches[0]?.id ?? ''}>{state.branches.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    <label>Reja<select value={planId} onChange={(event) => { setPlanId(event.target.value); setPrice(state.plans.find((item) => item.id === event.target.value)?.price ?? price) }}>{state.plans.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    <label>Ro‘yxatdan o‘tgan sana<input name="registrationDate" type="date" required defaultValue={member?.registrationDate ?? today()} /></label>
    <label>Obuna boshlanishi<input name="subscriptionStartDate" type="date" required defaultValue={member?.subscriptionStartDate ?? today()} /></label>
    <label>Obuna tugashi<input name="expirationDate" type="date" required defaultValue={member?.expirationDate ?? inputDate(selectedPlan?.durationDays ?? 30)} /></label>
    <label>Obuna narxi (UZS)<input name="totalPrice" type="number" min="1" required value={price} onChange={(event) => setPrice(Number(event.target.value))} /></label>
    {!member && <label>Boshlang‘ich to‘lov<input name="amountPaid" type="number" min="0" required defaultValue="0" /></label>}
    {member && <input type="hidden" name="amountPaid" value={member.amountPaid} />}
    {error && <div className="form-error form-wide">{error}</div>}
    <div className="modal-actions form-wide"><button type="button" className="glass-button" onClick={close}>Bekor qilish</button><button className="glass-button primary">Saqlash</button></div>
  </form></Modal>
}

function PaymentForm({ member, close, done }: { member: Member; close: () => void; done: (message: string) => void }) {
  return <Modal title="To‘lov kiritish" close={close}><PaymentFields member={member} close={close} done={done} /></Modal>
}

function PaymentFields({ member, close, done }: { member: Member; close: () => void; done: (message: string) => void }) {
  const [error, setError] = useState('')
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      applicationRepository.recordPayment(member.id, Number(form.get('amount')), form.get('method') as Payment['method'])
      done('To‘lov qayd etildi.')
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'To‘lovda xatolik.') }
  }
  return <><p className="modal-context">{member.fullName} · Qoldiq: <strong>{formatUZS(member.remainingBalance)}</strong></p><form className="stack-form" onSubmit={submit}>
    <label>Summa (UZS)<input name="amount" type="number" min="1" max={member.remainingBalance} required /></label>
    <label>To‘lov turi<select name="method"><option value="cash">Naqd</option><option value="card">Karta</option><option value="bank_transfer">Bank o‘tkazmasi</option><option value="other">Boshqa</option></select></label>
    {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="glass-button" onClick={close}>Bekor qilish</button><button className="glass-button primary">To‘lovni saqlash</button></div>
  </form></>
}

function RenewForm({ member, state, close, done }: { member: Member; state: ApplicationData; close: () => void; done: (message: string) => void }) {
  const [planId, setPlanId] = useState(member.planId)
  const [error, setError] = useState('')
  return <Modal title="Obunani yangilash" close={close}><p className="modal-context">Yangi obuna oldingi tugash sanasidan keyingi kundan boshlanadi. Muddati o‘tgan obuna bugundan boshlanadi.</p>{state.plans.length ? <form className="stack-form" onSubmit={(event) => { event.preventDefault(); try { applicationRepository.renewMembership(member.id, planId); done('Obuna yangilandi; yangi balans hisoblandi.') } catch (caught) { setError(caught instanceof Error ? caught.message : 'Yangilashda xatolik.') } }}>
    <label>Obuna rejasi<select value={planId} onChange={(event) => setPlanId(event.target.value)}>{state.plans.map((item) => <option value={item.id} key={item.id}>{item.name} — {formatUZS(item.price)}</option>)}</select></label>
    {error && <div className="form-error">{error}</div>}
    <div className="modal-actions"><button type="button" className="glass-button" onClick={close}>Bekor qilish</button><button className="glass-button primary">Yangilash</button></div>
  </form> : <div className="empty-small">Avval a’zolik rejasi yarating.</div>}</Modal>
}

export function ReportsPage() {
  const state = useApplicationData()
  const [category, setCategory] = useState<ReportCategory>('monthly')
  const [start, setStart] = useState(monthStart())
  const [end, setEnd] = useState(today())
  const [branch, setBranch] = useState('')
  const [error, setError] = useState('')
  const [downloadReport, setDownloadReport] = useState<((...args: Parameters<typeof import('../services/reportDownloads').downloadReport>) => void) | null>(null)
  useEffect(() => {
    let active = true
    import('../services/reportDownloads')
      .then((module) => { if (active) setDownloadReport(() => module.downloadReport) })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Hisobot moduli yuklanmadi.'))
    return () => { active = false }
  }, [])
  function exportFile(format: ExportFormat) {
    if (!downloadReport) return
    try {
      downloadReport(state, category, start, end, branch, format)
      setError('')
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Hisobot yaratilmadi.') }
  }
  return <section className="page-content"><header className="page-heading"><div><h1>Hisobotlar</h1><p>Filtrlarni tanlang va hisobotni yuklab oling</p></div></header>
    <article className="glass-card report-card"><div className="report-filters">
      <label>Hisobot turi<select value={category} onChange={(event) => setCategory(event.target.value as ReportCategory)}>{reportOptions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
      <label>Boshlanish<input type="date" value={start} onChange={(event) => setStart(event.target.value)} /></label>
      <label>Tugash<input type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
      <label>Filial<select value={branch} onChange={(event) => setBranch(event.target.value)}><option value="">Barcha filiallar</option>{state.branches.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    </div><div className="report-downloads">
      <button className="glass-button primary" disabled={!downloadReport} onClick={() => exportFile('pdf')}><FileText size={17} /> {downloadReport ? 'PDF yuklab olish' : 'Hisobotlar tayyorlanmoqda...'}</button>
      <button className="glass-button" disabled={!downloadReport} onClick={() => exportFile('xlsx')}><FileSpreadsheet size={17} /> Excel yuklab olish</button>
      <button className="glass-button" disabled={!downloadReport} onClick={() => exportFile('csv')}><Download size={17} /> CSV yuklab olish</button>
    </div>{error && <div className="form-error">{error}</div>}
    <p className="report-note">Hisobotlar UZS’da hisoblanadi. Daromadga faqat muvaffaqiyatli to‘lovlarning qaytarilmagan qismi kiradi; kutilayotgan to‘lovlar tushum hisoblanmaydi. Sof foyda = tushum − xarajatlar.</p></article>
  </section>
}

export function NotificationsPage() {
  const state = useApplicationData()
  const navigate = useNavigate()
  return <section className="page-content"><header className="page-heading"><div><h1>Bildirishnomalar</h1><p>{state.notifications.filter((item) => !item.isRead).length} ta o‘qilmagan</p></div><button className="glass-button" onClick={() => applicationRepository.markAllNotificationsRead()}><Check size={16} /> Barchasini o‘qildi deb belgilash</button></header>
    <div className="notification-list">{state.notifications.map((item) => <article className={`glass-card notification-row ${item.isRead ? 'read' : ''}`} key={item.id}><div className={`notice-icon ${item.type}`}><Bell size={17} /></div><button className="notification-copy" onClick={() => { applicationRepository.markNotificationRead(item.id); navigate(item.href) }}><strong>{item.title}</strong><p>{item.message}</p><small><Clock3 size={12} /> {new Date(item.createdAt).toLocaleString('uz-UZ')}</small></button><div className="notice-actions">{!item.isRead && <button aria-label="O‘qildi deb belgilash" onClick={() => applicationRepository.markNotificationRead(item.id)}><Check size={16} /></button>}<button aria-label="Bildirishnomani o‘chirish" onClick={() => applicationRepository.deleteNotification(item.id)}><Trash2 size={16} /></button></div></article>)}{state.notifications.length === 0 && <div className="glass-card empty-state"><h3>Bildirishnomalar mavjud emas</h3><p>Yangi voqealar shu yerda ko‘rinadi.</p></div>}</div>
  </section>
}

export function PaymentsPage() {
  const state = useApplicationData()
  const [memberId, setMemberId] = useState(state.members[0]?.id ?? '')
  const [modal, setModal] = useState(false)
  const [refundPayment, setRefundPayment] = useState<Payment | null>(null)
  const payments = state.payments
  return <section className="page-content"><header className="page-heading"><div><h1>To‘lovlar</h1><p>Jami sof tushum: {formatUZS(applicationRepository.getRevenue())}</p></div><button className="glass-button primary" onClick={() => setModal(true)}>+ To‘lov kiritish</button></header>
    <PaymentTable state={state} payments={payments} onRefund={setRefundPayment} />
    {modal && <PaymentEntryModal members={state.members.filter((item) => !item.isArchived && item.remainingBalance > 0)} initialMemberId={memberId} setMemberId={setMemberId} close={() => setModal(false)} />}
    {refundPayment && <RefundForm payment={refundPayment} close={() => setRefundPayment(null)} />}
  </section>
}

function RefundForm({ payment, close }: { payment: Payment; close: () => void }) {
  const [error, setError] = useState('')
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      applicationRepository.recordRefund(payment.id, Number(form.get('amount')), String(form.get('reason') ?? ''))
      close()
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Qaytarish qayd etilmadi.') }
  }
  return <Modal title="To‘lovni qaytarish" close={close}><p className="modal-context">Qolgan qaytariladigan summa: {formatUZS(payment.amount - payment.refundedAmount)}</p><form className="stack-form" onSubmit={submit}><label>Summa (UZS)<input name="amount" type="number" min="1" max={payment.amount - payment.refundedAmount} required /></label><label>Sabab<input name="reason" /></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="glass-button" onClick={close}>Bekor qilish</button><button className="glass-button primary">Qaytarishni qayd etish</button></div></form></Modal>
}

function PaymentEntryModal({ members, initialMemberId, setMemberId, close }: {
  members: Member[]
  initialMemberId: string
  setMemberId: (id: string) => void
  close: () => void
}) {
  const [selectedId, setSelectedId] = useState(members.some((item) => item.id === initialMemberId) ? initialMemberId : members[0]?.id ?? '')
  const member = members.find((item) => item.id === selectedId)
  return <Modal title="To‘lov kiritish" close={close}>{member ? <>
    <label className="standalone-label">A’zo<select value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setMemberId(event.target.value) }}>{members.map((item) => <option key={item.id} value={item.id}>{item.fullName} · {formatUZS(item.remainingBalance)}</option>)}</select></label>
    <PaymentFields member={member} close={close} done={close} />
  </> : <div className="empty-state"><h3>To‘lov kutilayotgan a’zolar yo‘q</h3><p>To‘lov kiritishdan oldin a’zo yarating.</p><Link className="glass-button primary" to="/members">A’zo qo‘shish</Link></div>}</Modal>
}

export function AttendancePage() {
  const state = useApplicationData()
  const [query, setQuery] = useState('')
  const todays = state.attendance.filter((item) => dateInTashkent(item.checkInAt) === today())
  const members = state.members.filter((member) => !member.isArchived && member.fullName.toLowerCase().includes(query.toLowerCase()))
  return <section className="page-content"><header className="page-heading"><div><h1>Davomat</h1><p>Bugun {todays.length} marta tashrif qayd etildi</p></div><input className="filter-input" placeholder="A’zoni qidirish" value={query} onChange={(event) => setQuery(event.target.value)} /></header>
    <div className="attendance-grid">{members.map((member) => {
      const open = state.attendance.some((item) => item.memberId === member.id && !item.checkOutAt && dateInTashkent(item.checkInAt) === today())
      return <article className="glass-card attendance-card" key={member.id}><div className="avatar">{initials(member.fullName)}</div><div><strong>{member.fullName}</strong><small>{branchName(state, member.branchId)} · {todays.filter((item) => item.memberId === member.id).length} tashrif</small></div><button className={`glass-button ${open ? '' : 'primary'}`} onClick={() => applicationRepository.toggleAttendance(member.id)}>{open ? 'Chiqishni qayd etish' : 'Kirishni qayd etish'}</button></article>
    })}{members.length === 0 && <div className="glass-card empty-state"><h3>A’zolar mavjud emas</h3><p>Davomatni qayd etish uchun avval a’zo qo‘shing.</p><Link className="glass-button primary" to="/members">A’zo qo‘shish</Link></div>}</div>
  </section>
}

export function ExpensesPage() {
  const state = useApplicationData()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      applicationRepository.addExpense({
        branchId: String(data.get('branchId')), category: data.get('category') as Expense['category'],
        description: String(data.get('description')), amount: Number(data.get('amount')), date: String(data.get('date')),
      })
      setOpen(false)
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Xarajat saqlanmadi.') }
  }
  return <section className="page-content"><header className="page-heading"><div><h1>Xarajatlar</h1><p>Jami xarajat: {formatUZS(state.expenses.reduce((sum, item) => sum + item.amount, 0))}</p></div><button className="glass-button primary" onClick={() => setOpen(true)}>+ Xarajat qo‘shish</button></header>
    <article className="glass-card data-card"><div className="responsive-table-wrap"><table className="data-table"><thead><tr><th>SANA</th><th>KATEGORIYA</th><th>IZOH</th><th>FILIAL</th><th>SUMMA</th></tr></thead><tbody>{state.expenses.map((item) => <tr key={item.id}><td>{item.date}</td><td>{expenseLabel[item.category]}</td><td>{item.description}</td><td>{branchName(state, item.branchId)}</td><td>{formatUZS(item.amount)}</td></tr>)}</tbody></table></div>{state.expenses.length === 0 && <div className="empty-state"><h3>Xarajatlar mavjud emas</h3><p>Yangi xarajatlar qo‘shilgach shu yerda ko‘rinadi.</p></div>}</article>
    {open && <Modal title="Xarajat qo‘shish" close={() => setOpen(false)}>{state.branches.length ? <form className="stack-form" onSubmit={save}><label>Filial<select name="branchId">{state.branches.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Kategoriya<select name="category">{Object.entries(expenseLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Izoh<input name="description" required /></label><label>Summa (UZS)<input name="amount" type="number" min="1" required /></label><label>Sana<input name="date" type="date" defaultValue={today()} required /></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="glass-button" onClick={() => setOpen(false)}>Bekor qilish</button><button className="glass-button primary">Saqlash</button></div></form> : <div className="empty-state"><h3>Filial tanlanmagan</h3><p>Xarajat qo‘shishdan oldin zal va filial yarating.</p><Link className="glass-button primary" to="/gyms">Zallar va filiallar</Link></div>}</Modal>}
  </section>
}

export function GenericPage({ label, path }: { label: string; path: string }) {
  const state = useApplicationData()
  const [dialog, setDialog] = useState<'gym' | 'branch' | 'plan' | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      if (dialog === 'gym') {
        applicationRepository.createGym({ name: String(form.get('name')), address: String(form.get('address')), phone: String(form.get('phone')) })
      } else if (dialog === 'branch') {
        applicationRepository.addBranch({ name: String(form.get('name')), address: String(form.get('address')) })
      } else if (dialog === 'plan') {
        applicationRepository.addPlan({ name: String(form.get('name')), durationDays: Number(form.get('durationDays')), price: Number(form.get('price')) })
      }
      setDialog(null)
      setError('')
      setMessage('Ma’lumot muvaffaqiyatli qo‘shildi.')
      window.setTimeout(() => setMessage(''), 2800)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Ma’lumot saqlanmadi.')
    }
  }
  if (path === '/plans') return <section className="page-content"><header className="page-heading"><div><h1>{label}</h1><p>{state.plans.length} ta a’zolik rejasi</p></div><button className="glass-button primary" disabled={!state.gymId} onClick={() => { setError(''); setDialog('plan') }}>+ Reja qo‘shish</button></header>{message && <Toast message={message} />}<div className="plan-grid">{state.plans.map((plan) => <article className="glass-card plan-card" key={plan.id}><div className="stat-icon emerald"><FileText size={20} /></div><h2>{plan.name}</h2><p>{plan.durationDays} kunlik a’zolik</p><strong>{formatUZS(plan.price)}</strong></article>)}  {state.plans.length === 0 && <div className="glass-card empty-state"><h3>Hozircha a’zolik rejalari mavjud emas</h3><p>Reja qo‘shishdan oldin zal yarating.</p>{!state.gymId && <Link className="glass-button primary" to="/gyms">Zal yaratish</Link>}</div>}</div>{dialog === 'plan' && <Modal title="A’zolik rejasi" close={() => setDialog(null)}><form className="stack-form" onSubmit={save}><label>Reja nomi<input name="name" required /></label><label>Davomiyligi (kun)<input name="durationDays" type="number" min="1" required /></label><label>Narxi (UZS)<input name="price" type="number" min="1" required /></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="glass-button" onClick={() => setDialog(null)}>Bekor qilish</button><button className="glass-button primary">Saqlash</button></div></form></Modal>}</section>
  if (path === '/subscriptions') return <section className="page-content"><header className="page-heading"><div><h1>{label}</h1><p>{state.subscriptions.length} ta obuna tarixi</p></div></header><article className="glass-card data-card"><div className="responsive-table-wrap"><table className="data-table"><thead><tr><th>A’ZO</th><th>REJA</th><th>BOSHLANISH</th><th>TUGASHI</th><th>NARX</th><th>HOLAT</th></tr></thead><tbody>{state.subscriptions.map((sub) => <tr key={sub.id}><td><Link to={`/members/${sub.memberId}`}>{memberName(state, sub.memberId)}</Link></td><td>{sub.planName}</td><td>{sub.startDate}</td><td>{sub.expirationDate}</td><td>{formatUZS(sub.price)}</td><td><StatusBadge status={sub.status} /></td></tr>)}</tbody></table></div>{state.subscriptions.length === 0 && <div className="empty-state"><h3>Obunalar mavjud emas</h3><p>A’zo ro‘yxatdan o‘tkazilgach obunalar shu yerda ko‘rinadi.</p><Link className="glass-button primary" to="/members">A’zo qo‘shish</Link></div>}</article></section>
  return <section className="page-content"><header className="page-heading"><div><h1>{label}</h1><p>Zallar va filiallarni boshqarish</p></div><div className="heading-actions"><button className="glass-button primary" onClick={() => { setError(''); setDialog('gym') }}>+ Zal qo‘shish</button><button className="glass-button" disabled={!state.gymId} onClick={() => { setError(''); setDialog('branch') }}>+ Filial qo‘shish</button></div></header>{message && <Toast message={message} />}<div className="plan-grid">{state.gyms.map((gym) => <article className="glass-card plan-card" key={gym.id}><h2>{gym.name}</h2><p>{gym.address || 'Manzil kiritilmagan'} · {gym.phone || 'Telefon kiritilmagan'}</p><strong>{state.branches.length} filial</strong></article>)}</div><div className="plan-grid">{state.branches.map((item) => <article className="glass-card plan-card" key={item.id}><h2>{item.name}</h2><p>{item.address || 'Manzil kiritilmagan'}</p><strong>{state.members.filter((member) => member.branchId === item.id && !member.isArchived).length} a’zo</strong></article>)}</div>{!state.gyms.length && <div className="glass-card empty-state"><h3>Zallar mavjud emas</h3><p>Ishni boshlash uchun zal yarating.</p><button className="glass-button primary" onClick={() => { setError(''); setDialog('gym') }}>+ Zal qo‘shish</button></div>}{state.gymId && !state.branches.length && <div className="glass-card empty-state"><h3>Filiallar mavjud emas</h3><p>A’zolarni ro‘yxatdan o‘tkazish uchun filial qo‘shing.</p><button className="glass-button primary" onClick={() => { setError(''); setDialog('branch') }}>+ Filial qo‘shish</button></div>}{dialog && <Modal title={dialog === 'gym' ? 'Zal qo‘shish' : dialog === 'branch' ? 'Filial qo‘shish' : 'Reja qo‘shish'} close={() => setDialog(null)}><form className="stack-form" onSubmit={save}><label>Nomi<input name="name" required /></label>{dialog === 'gym' && <><label>Manzil<input name="address" /></label><label>Telefon<input name="phone" /></label></>}{dialog === 'branch' && <label>Manzil<input name="address" /></label>}{dialog === 'plan' && <><label>Davomiyligi (kun)<input name="durationDays" type="number" min="1" required /></label><label>Narxi (UZS)<input name="price" type="number" min="1" required /></label></>}{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="glass-button" onClick={() => setDialog(null)}>Bekor qilish</button><button className="glass-button primary">Saqlash</button></div></form></Modal>}</section>
}

export function SettingsPage() {
  const state = useApplicationData()
  return <section className="page-content"><header className="page-heading"><div><h1>Sozlamalar</h1><p>Ilova va hisob sozlamalari</p></div></header>
    <article className="glass-card settings-card"><div><h2>Ma’lumotlarni saqlash</h2><p>Hozircha biznes ma’lumotlari Supabase’ga ulanmagan va brauzer xotirasida saqlanmaydi. Ular sahifa yangilanganda tozalanadi; doimiy saqlash uchun Supabase ma’lumotlar qatlamini ulash kerak.</p></div></article>
    <article className="glass-card settings-card"><div><h2>Joriy ma’lumotlar</h2><p>Zallar: {state.gyms.length} · A’zolar: {state.members.filter((item) => !item.isArchived).length} · To‘lovlar: {state.payments.length} · Davomat: {state.attendance.length} · Xarajatlar: {state.expenses.length}</p></div></article>
  </section>
}

function PaymentTable({ state, payments, onRefund }: { state: ApplicationData; payments: Payment[]; onRefund: (payment: Payment) => void }) {
  return <article className="glass-card data-card"><div className="responsive-table-wrap"><table className="data-table"><thead><tr><th>SANA</th><th>A’ZO</th><th>USUL</th><th>SUMMA</th><th>QAYTARILGAN</th><th>HOLAT</th><th /></tr></thead><tbody>{payments.map((item) => <tr key={item.id}><td>{new Date(item.date).toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent' })}</td><td><Link to={`/members/${item.memberId}`}>{memberName(state, item.memberId)}</Link></td><td>{paymentMethod[item.method]}</td><td>{formatUZS(item.amount)}</td><td>{formatUZS(item.refundedAmount)}</td><td><StatusBadge status={item.status} /></td><td>{item.status === 'successful' && item.amount > item.refundedAmount && <button className="table-link" onClick={() => onRefund(item)}>Qaytarish</button>}</td></tr>)}</tbody></table></div>{payments.length === 0 && <div className="empty-state"><h3>To‘lovlar mavjud emas</h3><p>To‘lovlar a’zoga yozilgandan so‘ng shu yerda ko‘rinadi.</p></div>}</article>
}

function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && close()}><motion.div className="glass-modal" initial={{ opacity: 0, scale: .96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={close}>×</button></div>{children}</motion.div></div>
}

function StatusBadge({ status }: { status: string }) {
  const label: Record<string, string> = { active: 'Faol', expiring: 'Muddati yaqin', expired: 'Tugagan', pending: 'Kutilmoqda', cancelled: 'Bekor', successful: 'Muvaffaqiyatli', refunded: 'Qaytarilgan', paid: 'To‘langan', partial: 'Qisman', unpaid: 'To‘lanmagan' }
  return <span className={`status-badge ${status}`}>{label[status] ?? status}</span>
}
function Toast({ message }: { message: string }) { return <div className="toast-message">{message}</div> }
function EmptySmall({ text }: { text: string }) { return <div className="empty-small">{text}</div> }
function memberName(state: ApplicationData, id: string) { return state.members.find((item) => item.id === id)?.fullName ?? 'Arxivlangan a’zo' }
function branchName(state: ApplicationData, id: string) { return state.branches.find((item) => item.id === id)?.name ?? '—' }
function netPayment(payment: Payment) { return payment.status === 'successful' || payment.status === 'refunded' ? payment.amount - payment.refundedAmount : 0 }
function initials(name: string) { return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() }
function lastSevenDays(state: ApplicationData) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - 6 + index)
    const day = dateInTashkent(date)
    return { day, amount: state.payments.filter((item) => dateInTashkent(item.date) === day).reduce((sum, item) => sum + netPayment(item), 0) }
  })
}

const reportOptions: [ReportCategory, string][] = [
  ['daily', 'Kunlik daromad'], ['weekly', 'Haftalik daromad'], ['monthly', 'Oylik daromad'], ['annual', 'Yillik daromad'],
  ['payments', 'To‘lovlar'], ['balances', 'Qoldiq balanslar'], ['expenses', 'Xarajatlar'], ['members', 'A’zolar'],
  ['attendance', 'Davomat'], ['subscriptions', 'Obunalar'],
]
const expenseLabel: Record<Expense['category'], string> = { rent: 'Ijara', electricity: 'Elektr', water: 'Suv', equipment: 'Jihozlar', maintenance: 'Ta’mirlash', salaries: 'Maoshlar', cleaning: 'Tozalash', marketing: 'Marketing', other: 'Boshqa' }
const paymentMethod: Record<Payment['method'], string> = { cash: 'Naqd', card: 'Karta', bank_transfer: 'Bank', other: 'Boshqa' }
