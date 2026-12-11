import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { ReactElement, ReactNode } from "react"
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, PolarAngleAxis, PolarGrid,
  Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts"
import "./App.css"
import { INTERVIEW_STATUSES, type InterviewStatus } from "./types"

type AnyRow = Record<string, any>
type EvaluationInputMode = "transcript_only" | "transcript_resume" | "transcript_voice" | "transcript_resume_voice"
const evaluationInputModes: { key: EvaluationInputMode, title: string, description: string }[] = [
  { key: "transcript_only", title: "Transcript only", description: "Score the seven sales behaviors from transcript evidence only." },
  { key: "transcript_resume", title: "Transcript + resume", description: "Score transcript behavior; show the uploaded resume separately as recruiter context." },
  { key: "transcript_voice", title: "Transcript + voice recording", description: "Score transcript behavior; let the recruiter listen to the recording separately." },
  { key: "transcript_resume_voice", title: "Transcript + resume + voice", description: "Score transcript behavior and provide both supporting files separately." },
]

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api"

const criteria = [
  ["Cold-Call Opening", "Introduces self and reason for calling, earns permission to continue, and opens discovery.", "communication"],
  ["Managing Sales Targets", "Diagnoses the target gap, prioritizes sales activity, tracks progress, and adjusts the plan.", "confidence"],
  ["Price Objection Response", "Explores the price concern, connects cost to customer value, and checks a fit-based response.", "sales_knowledge"],
  ["Lead Qualification", "Uncovers needs, fit, stakeholders, budget or timing, and a useful next step.", "lead_qualification"],
  ["Handling Objections", "Acknowledges and clarifies concerns, responds relevantly, and checks whether they are resolved.", "objection_handling"],
  ["Competitor Differentiation", "Compares solutions fairly against customer priorities and supports relevant differences.", "persuasion"],
  ["Sales Closing", "Recognizes buying signals, asks for commitment, handles final concerns, and confirms next steps.", "closing_ability"],
] as const

const nav = [
  ["Dashboard", "dashboard"],
  ["Candidates", "candidates"],
  ["Interviews", "interviews"],
  ["Schedule", "schedule"],
  ["Evaluations", "evaluations"],
]

const token = () => localStorage.getItem("access_token") || ""

function authHeaders(extra: Record<string, string> = {}) {
  const t = token()
  return t ? { ...extra, Authorization: `Bearer ${t}` } : extra
}

async function get(path: string) {
  const r = await fetch(`${API}${path}`, { headers: authHeaders() })
  if (r.status === 401) {
    localStorage.removeItem("access_token")
    window.dispatchEvent(new Event("auth-expired"))
  }
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}

async function post(path: string, body: any) {
  const r = await fetch(`${API}${path}`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  })
  if (r.status === 401) {
    localStorage.removeItem("access_token")
    window.dispatchEvent(new Event("auth-expired"))
  }
  if (!r.ok) {
    let detail = `Request failed (${r.status})`
    try {
      const body = await r.json()
      const value = body.detail
      detail = Array.isArray(value)
        ? value.map(item => [item.loc?.slice(-1)[0], item.msg].filter(Boolean).join(": ")).join("; ") || detail
        : typeof value === "string" ? value : detail
    } catch {}
    throw new Error(detail)
  }
  return r.json()
}

async function getText(path: string) {
  const r = await fetch(`${API}${path}`, { headers: authHeaders() })
  if (r.status === 401) {
    localStorage.removeItem("access_token")
    window.dispatchEvent(new Event("auth-expired"))
  }
  if (!r.ok) throw new Error(String(r.status))
  return r.text()
}

async function uploadCandidateResume(candidateId: number, file: File) {
  const form = new FormData()
  form.append("file", file)
  const response = await fetch(`${API}/candidates/${candidateId}/resume`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  })
  if (response.status === 401) {
    localStorage.removeItem("access_token")
    window.dispatchEvent(new Event("auth-expired"))
  }
  if (!response.ok) {
    let message = `Resume upload failed (${response.status})`
    try {
      const body = await response.json()
      const detail = body.detail
      message = Array.isArray(detail)
        ? detail.map(item => [item.loc?.slice(-1)[0], item.msg].filter(Boolean).join(": ")).join("; ") || message
        : typeof detail === "string" ? detail : message
    } catch {}
    throw new Error(message)
  }
  return response.json()
}

async function evaluateTranscriptFile(file: File) {
  const form = new FormData()
  form.append("file", file)
  const response = await fetch(`${API}/evaluations/transcript-file`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  })
  if (response.status === 401) {
    localStorage.removeItem("access_token")
    window.dispatchEvent(new Event("auth-expired"))
  }
  if (!response.ok) {
    let message = `Transcript evaluation failed (${response.status})`
    try {
      const body = await response.json()
      message = typeof body.detail === "string" ? body.detail : message
    } catch {}
    throw new Error(message)
  }
  return response.json()
}

function navigate(page: string, params = "") {
  const target = page === "dashboard" ? "/" : `/?page=${page}${params}`
  window.history.pushState({}, "", target)
  window.dispatchEvent(new PopStateEvent("popstate"))
}

function SplashScreen() {
  return (
    <div className="splash-screen">
      <div className="splash-name">SalesInterviewAI</div>
    </div>
  )
}

function currentPage() {
  return new URLSearchParams(window.location.search).get("page") || "dashboard"
}

type Theme = "light" | "dark"

function ThemeToggle({ theme, onToggle }: { theme: Theme, onToggle: () => void }) {
  const dark = theme === "dark"
  return <button className="theme-toggle" type="button" onClick={onToggle} aria-label={`Switch to ${dark ? "light" : "dark"} theme`} title={`Switch to ${dark ? "light" : "dark"} theme`}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{dark ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></> : <path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.7 8.7 0 1 0 20.2 15.1Z"/>}</svg><span>{dark ? "Light" : "Dark"}</span></button>
}

function GoogleGate({ onConnected, theme, onThemeToggle }: { onConnected: (accessToken: string) => void, theme: Theme, onThemeToggle: () => void }) {
  const [busy, setBusy] = useState(false)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get("oauth_code")
    if (code) {
      window.history.replaceState({}, "", "/")
      fetch(`${API}/google/exchange`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
        .then(async response => { if (!response.ok) throw new Error("Google sign-in code expired. Please connect again."); return response.json() })
        .then(data => onConnected(data.access_token))
        .catch(error => setError(error.message || "Google sign-in failed."))
      return
    }

    get("/google/status")
      .then(data => setConnected(Boolean(data.connected)))
      .catch(() => {})
  }, [onConnected])

  function connectGoogle() {
    setBusy(true)
    setError("")
    window.location.href = `${API}/google/login`
  }

  return (
    <div className="google-gate">
      <div className="google-gate-glow gate-glow-one" />
      <div className="google-gate-glow gate-glow-two" />
      <section className="google-gate-card">
        <div className="gate-theme"><ThemeToggle theme={theme} onToggle={onThemeToggle}/></div>
        <div className="gate-art"><img src="/illustrations/interview-workspace.svg" alt="Illustration of a recruiter reviewing a recorded candidate interview."/></div>
        <div className="google-gate-brand">SalesInterviewAI</div>
        <p className="google-gate-kicker">RECRUITER WORKSPACE</p>
        <h1>Connect Google</h1>
        <p className="google-gate-subtitle">
          Use your Google account to access SalesInterviewAI. This connects Google Calendar for Meet scheduling and Gmail for interview, approval and rejection emails.
        </p>
        <button className="primary-button google-gate-button" onClick={connectGoogle} disabled={busy}>
          {busy ? "Connecting..." : connected ? "Continue with Google" : "Connect Google account"}
        </button>
        {error && <div className="login-error">{error}</div>}
        <div className="google-gate-note">One Google connection replaces the separate email/password login.</div>
      </section>
    </div>
  )
}

function Layout({ page, children, onLogout, theme, onThemeToggle }: { page: string, children: ReactNode, onLogout: () => void, theme: Theme, onThemeToggle: () => void }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
        <button className="brand brand-button" onClick={() => navigate("dashboard")}>
          <span className="brand-mark" aria-hidden="true">SI</span>
          <span className="brand-copy"><b>SalesInterviewAI</b><small>Recruiter workspace</small></span>
        </button>
        <button className="mobile-menu-toggle" onClick={() => setMobileMenuOpen(value => !value)} aria-expanded={mobileMenuOpen} aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}>{mobileMenuOpen ? "Close menu" : "Menu"}</button>

        <div className="workspace-label">WORKSPACE</div>
        <nav>
          {nav.map(([label, id]) => (
            <button key={id} onClick={() => { navigate(id); setMobileMenuOpen(false) }} className={page === id ? "active" : ""} aria-current={page === id ? "page" : undefined}>
              <NavIcon id={id}/>{label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="alena-card">
            <div><span className="online" /> Alena is ready</div>
            <p>AI interviewer connected to the interview workflow.</p>
          </div>
          <button className="logout-button" onClick={onLogout}>Sign out</button>
          <small>SalesInterviewAI · Recruiter workspace</small>
        </div>
      </aside>
      {mobileMenuOpen && <button className="mobile-menu-scrim" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)} />}
      <main className={`main-content page-transition page-${page}`} key={page}>
        <div className="workspace-toolbar"><span>Recruiter workspace</span><span className="workspace-toolbar-note">Structured sales interview operations</span><ThemeToggle theme={theme} onToggle={onThemeToggle}/></div>
        {children}
      </main>
    </div>
  )
}

function NavIcon({ id }: { id: string }) {
  const paths: Record<string, string> = {
    dashboard: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    candidates: "M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20m6-9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7.5a4 4 0 0 1 0 7.5m1 3h.5a4.5 4.5 0 0 1 4.5 4.5V20",
    interviews: "M3 12h3l2-6 4 12 3-8 2 3h4",
    schedule: "M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Zm3 8h3m-3 4h3",
    evaluations: "M8 4h8l4 4v12H4V4h4Zm0 0v5h8V4m-7 11 2 2 4-5",
  }
  return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={paths[id] || paths.dashboard} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
}

function Header({ eyebrow, title, subtitle, action }: { eyebrow: string, title: string, subtitle: string, action?: React.ReactNode }) {
  return <header className="topbar">
    <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div>
    {action && <div className="topbar-actions">{action}</div>}
  </header>
}

function VisualBanner({ image, alt, eyebrow, title, details, children }: { image: string, alt: string, eyebrow: string, title: string, details: string[], children?: ReactNode }) {
  return <section className="page-visual-banner"><div className="page-banner-copy"><span className="page-banner-eyebrow"><i aria-hidden="true"/>{eyebrow}</span><h2>{title}</h2><div className="page-banner-details">{details.map(item => <span key={item}>{item}</span>)}</div>{children && <div className="page-banner-actions">{children}</div>}</div><div className="page-banner-art"><img src={image} alt={alt}/><span className="banner-art-orbit" aria-hidden="true"/></div></section>
}

function Button({ children, secondary = false, onClick, disabled = false }: { children: React.ReactNode, secondary?: boolean, onClick?: () => void, disabled?: boolean }) {
  return <button className={secondary ? "secondary-button" : "primary-button"} onClick={onClick} disabled={disabled}>{children}</button>
}

function Status({ value }: { value: string }) {
  const s = String(value || "pending").toLowerCase()
  return <span className={`status ${s.replaceAll("_", "-")}`}>{s.replaceAll("_", " ")}</span>
}

function PanelTitle({ title, sub }: { title: string, sub: string }) {
  return <div className="panel-header"><div><h2>{title}</h2><p>{sub}</p></div></div>
}

function Chart({ children, h = 250 }: { children: ReactElement, h?: number }) {
  return <div className="chart-wrap"><ResponsiveContainer width="100%" height={h}>{children}</ResponsiveContainer></div>
}

function MetricIcon({ label }: { label: string }) {
  const kind = label === "Candidates" ? "people" : label === "Scheduled" ? "calendar" : label === "Completed" ? "check" : "score"
  return <span className={`metric-icon metric-icon-${kind}`} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d={kind === "people" ? "M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20m6-9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7.5a4 4 0 0 1 0 7.5m1 3h.5a4.5 4.5 0 0 1 4.5 4.5V20" : kind === "calendar" ? "M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Zm3 8h3m-3 4h3" : kind === "check" ? "M20 11.1V12a8 8 0 1 1-4.7-7.3M20 5l-9 9-3-3" : "M4 19V5m0 14h17M7 15l4-4 3 2 6-7"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
}

function CandidateAvatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "?"
  return <span className="candidate-avatar" aria-hidden="true">{initials}</span>
}

function Dashboard() {
  const [stats, setStats] = useState<AnyRow | null>(null)
  const [ints, setInts] = useState<AnyRow[]>([])
  const [evals, setEvals] = useState<AnyRow[]>([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [a, b, c] = await Promise.all([get("/dashboard/stats"), get("/dashboard/interviews"), get("/evaluations/")])
      setStats(a)
      setInts(Array.isArray(b) ? b : [])
      setEvals(Array.isArray(c) ? c : [])
    } catch (e: any) {
      setError(e.message === "401" ? "Your session has expired. Please sign in again." : "Unable to load dashboard data.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadDashboard() }, [loadDashboard])

  const vals = {
    c: stats?.total_candidates || 0,
    s: stats?.scheduled_interviews || 0,
    i: stats?.in_progress_interviews || 0,
    d: stats?.completed_interviews || 0,
    score: stats?.average_score || 0
  }

  const monthly = useMemo(() => {
    const m = new Map<string, AnyRow>()
    ints.forEach(x => {
      const d = new Date(x.scheduled_at)
      if (isNaN(d.getTime())) return
      const k = d.toLocaleDateString("en-US", { month: "short" })
      const r = m.get(k) || { month: k, interviews: 0, completed: 0 }
      r.interviews++
      if (x.status === "completed") r.completed++
      m.set(k, r)
    })
    return [...m.values()].slice(-8)
  }, [ints])

  const radar = criteria.map(([name, , key]) => {
    const scores = evals.map(x => x[key]).filter(v => v !== null && v !== undefined && v !== "").map(Number).filter(Number.isFinite)
    return { subject: name, score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null }
  })

  return <>
    <Header eyebrow="RECRUITER ANALYTICS" title="Dashboard" subtitle="A visual overview of your hiring pipeline and candidate performance."
      action={<><Button secondary onClick={() => navigate("schedule")}>View schedule</Button><Button onClick={() => navigate("candidates")}>+ New candidate</Button></>} />
    <section className="dashboard-hero" aria-label="Interview workspace shortcuts">
      <div className="dashboard-hero-copy"><span className="hero-kicker"><i/> SALES INTERVIEW WORKSPACE</span><h2>Every conversation,<br/><em>clearer decisions.</em></h2><p>Keep candidate details, interview recordings, and transcript evidence together in one recruiter workflow.</p><div className="hero-actions"><button className="hero-primary" onClick={() => navigate("candidates")}>Explore candidates <span aria-hidden="true">→</span></button><button className="hero-secondary" onClick={() => navigate("evaluations")}>Review evaluations</button></div><div className="hero-assurance"><span aria-hidden="true">✓</span> Recruiter-led review · evidence-based rubric</div></div>
      <div className="dashboard-hero-art"><img src="/illustrations/interview-workspace.svg" alt="Illustration of a recruiter and candidate in a video interview, with an audio waveform and checklist."/><button className="hero-float-card" onClick={() => navigate("interviews")} aria-label="Open interview records"><span className="hero-float-icon">◖</span><span><b>Interview records</b><small>Transcript + recording</small></span><span className="hero-float-arrow">↗</span></button></div>
    </section>
    {loading && <div className="loading-state" role="status">Loading dashboard data...</div>}
    {error && <div className="error-state" role="alert">{error}<button className="secondary-button" onClick={() => void loadDashboard()}>Retry</button></div>}
    {!loading && !error && <>
    <section className="stats-grid">
      {[[ "Candidates", vals.c, "In pipeline" ], [ "Scheduled", vals.s, "Upcoming" ], [ "Completed", vals.d, "Interviews" ], [ "Average score", vals.score ? Number(vals.score).toFixed(1) : "—", "Evidence based" ]].map(x =>
        <article className="stat-card" key={x[0]}><div className="stat-card-top"><span className="stat-heading"><MetricIcon label={String(x[0])}/><span className="stat-label">{x[0]}</span></span><span className="trend">{x[2]}</span></div><div className="stat-value">{x[1]}</div><div className="stat-helper">Across your recruiter workspace</div></article>
      )}
    </section>
    <section className="chart-grid">
      <article className="panel chart-panel wide"><PanelTitle title="Interview activity" sub="Scheduled and completed interviews over time."/><Chart h={270}><LineChart data={monthly}><CartesianGrid stroke="#e8ebf1" strokeDasharray="4 4" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false}/><YAxis allowDecimals={false} axisLine={false} tickLine={false}/><Tooltip/><Line dataKey="interviews" stroke="#4f46e5" strokeWidth={3}/><Line dataKey="completed" stroke="#0e9f6e" strokeWidth={3}/></LineChart></Chart></article>
      <article className="panel chart-panel"><PanelTitle title="Interview pipeline" sub="Current status distribution."/><Chart h={270}><BarChart data={[{name:"Scheduled",v:vals.s},{name:"In progress",v:vals.i},{name:"Completed",v:vals.d}]}><CartesianGrid stroke="#e8ebf1" strokeDasharray="4 4" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis allowDecimals={false} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="v" fill="#6258e8" radius={[7,7,2,2]}/></BarChart></Chart></article>
      <article className="panel chart-panel wide"><PanelTitle title="Sales competency profile" sub="Average score by evaluation criterion."/><Chart h={300}><RadarChart data={radar}><PolarGrid/><PolarAngleAxis dataKey="subject" tick={{fontSize:9}}/><Radar dataKey="score" stroke="#4f46e5" fill="#a5a3f5" fillOpacity={.48}/><Tooltip/></RadarChart></Chart></article>
      <article className="panel"><PanelTitle title="Evaluation criteria" sub="Criteria are based on the seven sales interview questions."/><div className="criteria-list">{criteria.map(([n,d])=><div className="criteria-row" key={n}><b>{n}</b><span>{d}</span></div>)}</div></article>
    </section>
    </>}
  </>
}

function Candidates() {
  const [rows, setRows] = useState<AnyRow[]>([])
  const [q, setQ] = useState("")
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState("")
  const [showForm, setShowForm] = useState(() => new URLSearchParams(location.search).get("add") === "1")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [resume, setResume] = useState<File | null>(null)
  const [resumeError, setResumeError] = useState("")
  const [createdCandidateId, setCreatedCandidateId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState("")
  const [success, setSuccess] = useState("")

  const refreshCandidates = useCallback(async () => {
    setListLoading(true)
    setListError("")
    try {
      const result = await get("/candidates/")
      setRows(Array.isArray(result) ? result : result?.items || [])
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Could not load candidates.")
    } finally {
      setListLoading(false)
    }
  }, [])

  useEffect(() => { void refreshCandidates() }, [refreshCandidates])

  function resetForm() {
    setName("")
    setEmail("")
    setResume(null)
    setResumeError("")
    setCreatedCandidateId(null)
    setFormError("")
    setShowForm(false)
  }

  function selectResume(file: File | null): boolean {
    setResumeError("")
    setFormError("")
    if (!file) {
      setResume(null)
      return true
    }
    const filename = file.name.toLowerCase()
    if (!filename.endsWith(".pdf") && !filename.endsWith(".docx")) {
      setResume(null)
      setResumeError("Choose a PDF or DOCX file. DOC files are not supported.")
      return false
    }
    if (!file.size) {
      setResume(null)
      setResumeError("The selected resume file is empty.")
      return false
    }
    if (file.size > 10 * 1024 * 1024) {
      setResume(null)
      setResumeError("The resume must be 10 MB or smaller.")
      return false
    }
    setResume(file)
    return true
  }

  async function submitCandidate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError("")
    setSuccess("")
    if (!name.trim() || !email.trim()) {
      setFormError("Enter the candidate’s name and email address.")
      return
    }
    if (resumeError) {
      setFormError(resumeError)
      return
    }
    if (createdCandidateId && !resume) {
      setFormError("Choose a PDF or DOCX resume to finish this candidate’s upload.")
      return
    }

    setBusy(true)
    try {
      let candidateId = createdCandidateId
      if (!candidateId) {
        const candidate = await post("/candidates/", { name: name.trim(), email: email.trim() })
        candidateId = Number(candidate.id)
        if (!candidateId) throw new Error("Candidate was created, but the API did not return its ID.")
      }

      if (resume) {
        setCreatedCandidateId(candidateId)
        try {
          await uploadCandidateResume(candidateId, resume)
        } catch (error) {
          await refreshCandidates()
          const message = error instanceof Error ? error.message : "Unknown upload error"
          setFormError(`Candidate created, but the resume upload failed: ${message} Select the file again and retry.`)
          return
        }
      }

      await refreshCandidates()
      setSuccess(resume ? "Candidate created and resume uploaded successfully." : "Candidate created successfully.")
      resetForm()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Candidate creation failed. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  const filtered = rows.filter(x => JSON.stringify(x).toLowerCase().includes(q.toLowerCase()))
  return <>
    <Header eyebrow="TALENT PIPELINE" title="Candidates" subtitle="People, profiles, interviews." action={<><button className="secondary-button" onClick={() => navigate("schedule")}>Schedule interview</button><button className="primary-button" onClick={() => { setSuccess(""); setShowForm(true) }}>{createdCandidateId ? "Finish resume upload" : "+ Add Candidate"}</button></>} />
    <VisualBanner image="/illustrations/candidate-pipeline.svg" alt="Candidate profile card with resume and sales experience." eyebrow="CANDIDATE PIPELINE" title={`${rows.length} ${rows.length === 1 ? "profile" : "profiles"} in focus`} details={["Profiles", "Resumes", "Interview readiness"]}><button className="banner-action-primary" onClick={() => { setSuccess(""); setShowForm(true) }}>＋ Add profile</button><button className="banner-action-secondary" onClick={() => navigate("schedule")}>Schedule</button></VisualBanner>
    {success && <div className="candidate-alert candidate-alert-success" role="status" aria-live="polite">{success}</div>}
    {showForm && <article className="panel form-panel candidate-form-panel">
      <div className="panel-header candidate-form-heading"><div><h2>{createdCandidateId ? "Finish resume upload" : "Add candidate"}</h2><p>{createdCandidateId ? "Candidate details are saved. Upload a resume to complete the process." : "Add a candidate to your talent pipeline."}</p></div><button className="secondary-button candidate-cancel" type="button" onClick={() => setShowForm(false)} disabled={busy}>Close</button></div>
      <form onSubmit={submitCandidate}>
        <div className="candidate-form-grid">
          <label>Candidate name<input value={name} onChange={event => setName(event.target.value)} placeholder="Full name" autoComplete="name" required maxLength={150} readOnly={Boolean(createdCandidateId)} /></label>
          <label>Candidate email<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" autoComplete="email" required readOnly={Boolean(createdCandidateId)} /></label>
        </div>
        <label>Resume <span className="candidate-optional">(optional)</span><input className="candidate-file-input" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required={Boolean(createdCandidateId)} onChange={event => { const file = event.target.files?.[0]; if (!file) setResume(null); else if (!selectResume(file)) event.target.value = "" }} /></label>
        <p className="candidate-file-note">PDF or DOCX · maximum 10 MB. DOC files are not supported.</p>
        {resume && <p className="candidate-file-selected">Selected: {resume.name}</p>}
        {resumeError && <div className="candidate-alert candidate-alert-error" role="alert">{resumeError}{!createdCandidateId && <button className="candidate-clear-file" type="button" onClick={() => setResumeError("")}>Continue without a resume</button>}</div>}
        {formError && <div className="candidate-alert candidate-alert-error" role="alert">{formError}</div>}
        <div className="candidate-form-actions"><button className="primary-button" type="submit" disabled={busy}>{busy ? (createdCandidateId ? "Uploading resume…" : "Saving candidate…") : (createdCandidateId ? "Retry resume upload" : "Create candidate")}</button><button className="secondary-button" type="button" onClick={() => setShowForm(false)} disabled={busy}>Close</button></div>
      </form>
    </article>}
    <section className="stats-grid mini">{[["Candidates", rows.length], ["Resume on file", rows.filter(x => x.resume_uploaded).length], ["Sales roles", new Set(rows.map(x => x.latest_role).filter(Boolean)).size], ["Resume missing", rows.filter(x => !x.resume_uploaded).length]].map(x => <article className="stat-card" key={String(x[0])}><div className="stat-label">{x[0]}</div><div className="stat-value small">{x[1]}</div></article>)}</section>
      <article className="panel table-panel"><div className="panel-header"><div><h2>Candidate directory</h2><p>{filtered.length} profiles</p></div><input className="search" placeholder="Search candidates..." value={q} onChange={e => setQ(e.target.value)} /></div>
      {listError && <div className="candidate-alert candidate-alert-error" role="alert">Could not load candidates: {listError}<button className="candidate-retry" onClick={() => void refreshCandidates()} disabled={listLoading}>{listLoading ? "Retrying…" : "Retry"}</button></div>}
      {listLoading && !rows.length ? <div className="candidate-list-loading" role="status">Loading candidates…</div> : <div className="table-scroll"><table><thead><tr><th>Candidate</th><th>Latest role</th><th>Company</th><th>Resume</th><th>Action</th></tr></thead><tbody>{filtered.map(x => { const candidateName = x.name || x.full_name || `Candidate #${x.id}`; return <tr key={x.id}><td><div className="candidate-cell"><CandidateAvatar name={candidateName}/><span><b>{candidateName}</b><small>{x.email || "No email"}</small></span></div></td><td>{x.latest_role || "—"}</td><td>{x.latest_company || "—"}</td><td>{x.resume_uploaded ? <span className="pill good">Available</span> : <span className="pill">Missing</span>}</td><td><Button secondary onClick={() => navigate("schedule", `&candidate=${x.id}`)}>Schedule</Button></td></tr>})}</tbody></table>{!filtered.length && !listError && <Empty visual="candidate" text={rows.length ? "No candidates match your search." : "No candidates yet. Add a candidate to start the pipeline."}/>}</div>}
    </article>
  </>
}

function Interviews() {
  const [rows, setRows] = useState<AnyRow[]>([])
  const [focus, setFocus] = useState<"meet" | "recording" | "transcript" | null>(() => {
    const requested = new URLSearchParams(location.search).get("focus")
    return requested === "meet" || requested === "recording" || requested === "transcript" ? requested : null
  })
  const [filter, setFilter] = useState<InterviewStatus | "all">(() => focus === "meet" ? "scheduled" : "all")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [transcript, setTranscript] = useState<{ interviewId: number, content: string } | null>(null)
  const [transcriptLoading, setTranscriptLoading] = useState<number | null>(null)
  const [transcriptError, setTranscriptError] = useState("")
  const [recording, setRecording] = useState<{ interviewId: number, url: string } | null>(null)
  const [recordingLoading, setRecordingLoading] = useState<number | null>(null)
  const [recordingError, setRecordingError] = useState("")
  const loadInterviews = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const result = await get("/interviews/")
      setRows(Array.isArray(result) ? result : result?.items || [])
    } catch (e: any) {
      setError(e.message === "401" ? "Your session has expired. Please sign in again." : "Could not load interviews. Please retry.")
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { void loadInterviews() }, [loadInterviews])
  async function viewTranscript(interviewId: number) {
    setTranscriptLoading(interviewId)
    setTranscriptError("")
    try {
      const content = await getText(`/interviews/${interviewId}/transcript`)
      setTranscript({ interviewId, content })
    } catch (e: any) {
      setTranscriptError(e.message === "404" ? "The transcript is no longer available." : e.message === "401" ? "Your session has expired. Please sign in again." : "Could not load this transcript.")
    } finally {
      setTranscriptLoading(null)
    }
  }
  async function playRecording(interviewId: number) {
    setRecordingLoading(interviewId)
    setRecordingError("")
    try {
      const response = await fetch(`${API}/interviews/${interviewId}/recording`, { headers: authHeaders() })
      if (!response.ok) throw new Error(response.status === 401 ? "Your session has expired. Please sign in again." : response.status === 404 ? "Audio recording is not available." : "Could not load the audio recording.")
      const url = URL.createObjectURL(await response.blob())
      setRecording(current => { if (current) URL.revokeObjectURL(current.url); return { interviewId, url } })
    } catch (e) {
      setRecordingError(e instanceof Error ? e.message : "Could not load the audio recording.")
    } finally { setRecordingLoading(null) }
  }
  const filteredByStatus = filter === "all" ? rows : rows.filter(x => x.status === filter)
  const data = focus === "meet" ? filteredByStatus.filter(x => x.meet_link) : focus === "recording" ? filteredByStatus.filter(x => x.recording_available) : focus === "transcript" ? filteredByStatus.filter(x => x.transcript_available) : filteredByStatus
  return <>
    <Header eyebrow="INTERVIEW OPERATIONS" title="Interviews" subtitle="Sessions, recordings, transcripts." action={<Button onClick={() => navigate("schedule")}>+ Schedule interview</Button>} />
    <VisualBanner image="/illustrations/interview-recording.svg" alt="Recorded interview audio waveform." eyebrow="SESSION ACTIVITY" title={`${rows.length} interview${rows.length === 1 ? "" : "s"}`} details={[`${rows.filter(x => x.status === "scheduled").length} scheduled`, `${rows.filter(x => x.status === "in_progress").length} live`, `${rows.filter(x => x.recording_available).length} recordings`]}><button className="banner-action-primary" onClick={() => { setFocus(null); setFilter("completed") }}>Review completed</button><button className="banner-action-secondary" onClick={() => navigate("schedule")}>＋ Schedule</button></VisualBanner>
    {focus && <div className="notice interview-focus-note" role="status">{focus === "meet" ? "Meet links for scheduled interviews. Open one from its row." : focus === "recording" ? "Saved audio recordings. Use Play recording to listen." : "Saved transcripts. Use View transcript to review."}</div>}
    <div className="filter-tabs">{["all", ...INTERVIEW_STATUSES].map(x => <button className={filter === x ? "selected" : ""} onClick={() => { setFocus(null); setFilter(x as InterviewStatus | "all") }} key={x}>{x.replace("_"," ")}</button>)}</div>
    <article className="panel table-panel"><PanelTitle title="Interview pipeline" sub={`${data.length} sessions · transcripts and saved audio are available from each record.`} />
    {loading && <div className="loading-state" role="status">Loading interviews...</div>}
    {error && <div className="error-state" role="alert">{error}<button className="secondary-button" onClick={() => void loadInterviews()} disabled={loading}>Retry</button></div>}
    {!loading && !error && <div className="table-scroll"><table><thead><tr><th>Candidate</th><th>Scheduled</th><th>Status</th><th>Meet</th><th>Evaluation</th><th>Transcript</th><th>Audio recording</th></tr></thead><tbody>{data.map(x => <tr key={x.id}><td><b>{x.candidate_name || x.candidate?.name || `Candidate #${x.candidate_id}`}</b><small>Interview #{x.id}</small></td><td>{x.scheduled_at ? new Date(x.scheduled_at).toLocaleString() : "—"}</td><td><Status value={x.status}/></td><td>{x.meet_link ? <a className="link" href={x.meet_link} target="_blank" rel="noreferrer">Open Meet</a> : "—"}</td><td><Button secondary onClick={() => navigate("evaluations", `&interview=${x.id}`)}>Evaluate</Button></td><td>{x.transcript_available ? <button className="text-button" onClick={() => void viewTranscript(Number(x.id))} disabled={transcriptLoading === Number(x.id)}>{transcriptLoading === Number(x.id) ? "Loading..." : "View transcript"}</button> : "—"}</td><td>{x.recording_available ? <button className="text-button" onClick={() => void playRecording(Number(x.id))} disabled={recordingLoading === Number(x.id)}>{recordingLoading === Number(x.id) ? "Loading..." : "Play recording"}</button> : "Pending"}</td></tr>)}</tbody></table>{!data.length && <Empty visual="interview" text={focus === "meet" ? "No Meet links are ready yet. Schedule an interview first." : focus === "recording" ? "No saved recordings yet. Audio is available after an interview ends." : focus === "transcript" ? "No transcripts are ready yet. Transcripts appear after an interview ends." : "No interviews in this status."}/>}</div>}
    {transcriptError && <div className="error-state" role="alert">{transcriptError}<button className="secondary-button" onClick={() => setTranscriptError("")}>Dismiss</button></div>}
    {recordingError && <div className="error-state" role="alert">{recordingError}<button className="secondary-button" onClick={() => setRecordingError("")}>Dismiss</button></div>}
    </article>
    {transcript && <div className="modal-backdrop" onClick={() => setTranscript(null)}><section className="modal transcript-modal" role="dialog" aria-modal="true" aria-labelledby="transcript-title" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">INTERVIEW TRANSCRIPT</span><h2 id="transcript-title">Interview #{transcript.interviewId}</h2></div><button aria-label="Close transcript" onClick={() => setTranscript(null)}>×</button></div><pre className="transcript-body">{transcript.content || "The transcript is empty."}</pre></section></div>}
    {recording && <div className="modal-backdrop" onClick={() => { URL.revokeObjectURL(recording.url); setRecording(null) }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="recording-title" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">RECORDED INTERVIEW AUDIO</span><h2 id="recording-title">Interview #{recording.interviewId}</h2></div><button aria-label="Close recording" onClick={() => { URL.revokeObjectURL(recording.url); setRecording(null) }}>×</button></div><p className="recording-note">New stereo recordings keep the candidate on the left channel and Alena on the right; older recordings may contain candidate audio only.</p><audio controls autoPlay src={recording.url} className="recording-player">Your browser cannot play this WAV file.</audio></section></div>}
  </>
}

function Schedule() {
  const [cands, setCands] = useState<AnyRow[]>([])
  const [candidate, setCandidate] = useState(new URLSearchParams(location.search).get("candidate") || "")
  const [date, setDate] = useState("")
  const [time, setTime] = useState("10:00")
    const [meetLink, setMeetLink] = useState("")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")
  const [recordingConsent, setRecordingConsent] = useState(false)
  const [candidatesLoading, setCandidatesLoading] = useState(true)
  const [candidatesError, setCandidatesError] = useState("")
  const loadCandidates = useCallback(async () => {
    setCandidatesLoading(true)
    setCandidatesError("")
    try {
      const result = await get("/candidates/")
      setCands(Array.isArray(result) ? result : result?.items || [])
    } catch (e: any) {
      setCandidatesError(e.message === "401" ? "Your session has expired. Please sign in again." : "Could not load candidates. Retry before scheduling an interview.")
    } finally {
      setCandidatesLoading(false)
    }
  }, [])
  useEffect(() => { void loadCandidates() }, [loadCandidates])
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg("")
    if (!recordingConsent) { setMsg("Confirm that the candidate has been informed about recording and consented before scheduling."); return }
    setBusy(true)
      try {
        const saved = await post("/interviews/", { candidate_id: Number(candidate), scheduled_at: `${date}T${time}:00`, meet_link: meetLink.trim() || null, recording_consent_confirmed: recordingConsent })
        setMsg(meetLink.trim()
          ? "Interview saved with your Meet link. Share the link with the candidate directly."
          : `Interview scheduled${saved.meet_link ? ` with ${saved.meet_link}` : ""}. Google Calendar sent the invitation.`)
      }
    catch (e: any) { setMsg(e.message || "Could not schedule the interview.") }
    finally { setBusy(false) }
  }
  return <>
    <Header eyebrow="INTERVIEW SCHEDULE" title="Schedule" subtitle="Book the conversation. Consent first."/>
    <VisualBanner image="/illustrations/mode-complete.svg" alt="Candidate profile and interview recording combined in one review workflow." eyebrow="FROM INVITE TO REVIEW" title="A guided interview workflow" details={[]}><button className="banner-action-secondary" onClick={() => navigate("interviews", "&focus=meet")}>Meet links</button><button className="banner-action-secondary" onClick={() => navigate("interviews", "&focus=recording")}>Audio recordings</button><button className="banner-action-secondary" onClick={() => navigate("interviews", "&focus=transcript")}>Transcript review</button></VisualBanner>
    <div className="schedule-layout"><article className="panel form-panel"><PanelTitle title="New interview" sub="Choose a candidate and interview time."/>
      {candidatesLoading && <div className="loading-state" role="status">Loading candidates...</div>}
      {candidatesError && <div className="error-state" role="alert">{candidatesError}<button className="secondary-button" type="button" onClick={() => void loadCandidates()} disabled={candidatesLoading}>Retry</button></div>}
      {!candidatesLoading && !candidatesError && !cands.length && <div className="notice">No candidates are available. Add a candidate before scheduling.</div>}
      <form onSubmit={submit}><label>Candidate<select value={candidate} onChange={e => setCandidate(e.target.value)} required disabled={candidatesLoading || Boolean(candidatesError) || !cands.length}><option value="">Select candidate</option>{cands.map(x => <option value={x.id} key={x.id}>{x.name || x.full_name || `Candidate #${x.id}`}</option>)}</select></label>
      <p className="candidate-file-note">Need to add a new candidate or upload their resume? <button className="text-button" type="button" onClick={() => navigate("candidates", "&add=1")}>Add candidate / upload resume</button></p>
        <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} required/></label><label>Time<input type="time" value={time} onChange={e => setTime(e.target.value)} required/></label>
        <label>Google Meet link <span className="form-optional">Optional if Google Calendar is connected</span><input type="url" value={meetLink} onChange={e => setMeetLink(e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" pattern="https://meet\.google\.com/.+" title="Enter an HTTPS Google Meet URL"/></label>
      <label className="recording-consent"><input type="checkbox" checked={recordingConsent} onChange={e => setRecordingConsent(e.target.checked)} required/><span>I have informed the candidate that the interview will be audio-recorded and confirmed their consent.</span></label>
      <p className="candidate-file-note">The candidate will also receive an email notice. Recording begins when the live interview starts; recruiters can play the saved WAV from the Interviews page.</p>
      <div className="schedule-summary"><b>Workflow</b><span>Google Calendar → Meet link → audio recording + Alena interview → transcript and evaluation</span></div>
      <button className="primary-button full" disabled={busy || candidatesLoading || Boolean(candidatesError) || !cands.length}>{busy ? "Scheduling..." : "Schedule interview"}</button>{msg && <div className="notice">{msg}</div>}</form>
    </article><article className="panel schedule-flow-panel"><PanelTitle title="Interview flow" sub="From invite to review."/><div className="steps">{["Invite sent","Consent confirmed","Interview recorded","Transcript ready","Recruiter review"].map((x,i) => <div className="step" key={x}><span>{i+1}</span><div><b>{x}</b><small>{["Calendar + Meet","Before scheduling","Audio saved","Evidence prepared","Human decision"][i]}</small></div></div>)}</div><img className="schedule-flow-art" src="/illustrations/interview-workspace.svg" alt="Illustration of the candidate and recruiter speaking during a recorded video interview."/><button className="schedule-flow-link" type="button" onClick={() => navigate("interviews")}>Explore interview records <span>↗</span></button></article></div>
  </>
}

function Evaluations() {
  const [evaluations, setEvaluations] = useState<AnyRow[]>([])
  const [interviews, setInterviews] = useState<AnyRow[]>([])
  const [selected, setSelected] = useState<AnyRow | null>(null)
  const [candidateFileInterviewId, setCandidateFileInterviewId] = useState<number | null>(null)
  const [evaluationInputMode, setEvaluationInputMode] = useState<EvaluationInputMode>("transcript_only")
  const [pendingInterview, setPendingInterview] = useState<AnyRow | null>(null)
  const [mode, setMode] = useState<"pending" | "history">("pending")
  const [message, setMessage] = useState("")
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [resumeUploadBusy, setResumeUploadBusy] = useState(false)
  const [resumeUploadMessage, setResumeUploadMessage] = useState("")
  const [transcriptUploadBusy, setTranscriptUploadBusy] = useState(false)
  const transcriptFileRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(true)
  const [evaluationsError, setEvaluationsError] = useState("")
  const [interviewsError, setInterviewsError] = useState("")
  const [generatingId, setGeneratingId] = useState<number | null>(null)
  const [generationError, setGenerationError] = useState("")
  const requestedInterviewId = useMemo(() => {
    const value = Number(new URLSearchParams(location.search).get("interview"))
    return Number.isInteger(value) && value > 0 ? value : null
  }, [])
  const requestedInterviewHandled = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    setEvaluationsError("")
    setInterviewsError("")
    const [evaluationResult, interviewResult] = await Promise.allSettled([get("/evaluations/"), get("/interviews/")])
    if (evaluationResult.status === "fulfilled") {
      const value = evaluationResult.value
      setEvaluations(Array.isArray(value) ? value : [])
    } else {
      setEvaluationsError(evaluationResult.reason?.message === "401" ? "Your session has expired. Please sign in again." : "Could not load evaluations.")
    }
    if (interviewResult.status === "fulfilled") {
      const value = interviewResult.value
      setInterviews(Array.isArray(value) ? value : value?.items || [])
    } else {
      setInterviewsError(interviewResult.reason?.message === "401" ? "Your session has expired. Please sign in again." : "Could not load interviews for evaluation.")
    }
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  const evaluatedIds = new Set(evaluations.map(x => Number(x.interview_id)))
  const pending = interviews.filter(
    x =>
      ["completed", "interrupted"].includes(
        String(x.status || "").toLowerCase()
      ) &&
      !evaluatedIds.has(Number(x.id))
  )
  function startNewEvaluation() {
    setMode("pending")
    setEvaluationInputMode("transcript_only")
    setMessage("")
    setGenerationError("")
    setResumeFile(null)
    setResumeUploadMessage("")
    if (loading) {
      setMessage("Interview list is still loading. Try again in a moment.")
      return
    }
    if (pending.length) {
      setPendingInterview(pending[0])
      return
    }
    setMessage("No completed interviews are waiting for evaluation. Complete an interview with an available transcript first.")
  }
  function startEvaluationWithMode(inputMode: EvaluationInputMode) {
    setEvaluationInputMode(inputMode)
    setMessage("")
    setGenerationError("")
    setMode("pending")
    if (!pending.length) {
      setMessage("No completed interviews are waiting for evaluation. This mode needs an existing interview transcript and any selected supporting files.")
      return
    }
    setMessage("Select a completed interview from the list below for this input mode.")
  }
  async function uploadPendingResume() {
    const candidateId = Number(pendingInterview?.candidate_id)
    if (!Number.isInteger(candidateId) || candidateId <= 0 || !resumeFile) return
    const name = resumeFile.name.toLowerCase()
    if (!name.endsWith(".pdf") && !name.endsWith(".docx")) {
      setResumeUploadMessage("Choose a PDF or DOCX resume.")
      return
    }
    if (!resumeFile.size || resumeFile.size > 10 * 1024 * 1024) {
      setResumeUploadMessage("Choose a non-empty resume no larger than 10 MB.")
      return
    }
    setResumeUploadBusy(true)
    setResumeUploadMessage("")
    try {
      await uploadCandidateResume(candidateId, resumeFile)
      setPendingInterview(current => current ? { ...current, resume_available: true } : current)
      setResumeFile(null)
      setResumeUploadMessage("Resume uploaded to this candidate’s profile.")
    } catch (error) {
      setResumeUploadMessage(error instanceof Error ? error.message : "Resume upload failed.")
    } finally {
      setResumeUploadBusy(false)
    }
  }
  async function analyzeTranscriptFile(file?: File) {
    if (!file) return
    setTranscriptUploadBusy(true)
    setMessage("")
    try {
      if (!file.name.toLowerCase().endsWith(".txt")) throw new Error("Choose a .txt transcript file.")
      if (!file.size || file.size > 5 * 1024 * 1024) throw new Error("Choose a non-empty transcript no larger than 5 MB.")
      const result = await evaluateTranscriptFile(file)
      setSelected(result)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not evaluate this transcript file.")
    } finally {
      setTranscriptUploadBusy(false)
      if (transcriptFileRef.current) transcriptFileRef.current.value = ""
    }
  }
  const avg = (key: string) => {
    const a = evaluations.map(x => x[key]).filter(v => v !== null && v !== undefined && v !== "").map(Number).filter(Number.isFinite)
    return a.length ? Math.round(a.reduce((s,n) => s+n, 0) / a.length) : null
  }

  useEffect(() => {
    if (!requestedInterviewId || requestedInterviewHandled.current || loading || evaluationsError || interviewsError) return
    const evaluation = evaluations.find(x => Number(x.interview_id) === requestedInterviewId)
    if (evaluation) {
      requestedInterviewHandled.current = true
      setMode("history")
      void openDetails(evaluation)
      return
    }
    const interview = interviews.find(x => Number(x.id) === requestedInterviewId)
    if (interview) {
      requestedInterviewHandled.current = true
      setMode("pending")
      setPendingInterview(interview)
      setMessage("No evaluation exists for this interview yet.")
    } else {
      requestedInterviewHandled.current = true
      setMessage("The requested interview could not be found.")
    }
  }, [requestedInterviewId, requestedInterviewHandled, loading, evaluationsError, interviewsError, evaluations, interviews])

  async function generate(interviewId: number, inputMode: EvaluationInputMode = evaluationInputMode) {
    if (!Number.isInteger(interviewId) || interviewId <= 0) return
    setGeneratingId(interviewId)
    setGenerationError("")
    setMessage("")
    try {
      setMessage("Evaluating transcript evidence with the selected source option...")
      const result = await post(`/evaluations/${interviewId}/generate?input_mode=${inputMode}`, {})
      await load()
      setPendingInterview(null)
      setMode("history")
      await openDetails(result)
      setMessage("Evaluation generated successfully.")
    } catch (e: any) {
      const errorMessage = e.message || "Evaluation could not be generated."
      setGenerationError(errorMessage)
      setMessage(errorMessage)
    } finally {
      setGeneratingId(null)
    }
  }

  async function openDetails(evaluation: AnyRow) {
    if (!Number.isInteger(Number(evaluation.id)) || Number(evaluation.id) <= 0) return
    setSelected(evaluation)
    try {
      const detail = await get(`/evaluations/interview/${evaluation.interview_id}/details`)
      if (detail.evaluation && Number(detail.evaluation.id) > 0) {
        setSelected({ ...detail.evaluation, interview: detail.interview, candidate: detail.candidate, interview_id: evaluation.interview_id })
      }
    } catch (e: any) {
      setMessage(e.message === "401" ? "Your session has expired. Please sign in again." : "Could not load the full report. Showing the saved evaluation summary.")
    }
  }

  return <>
    <Header eyebrow="SALES INTERVIEW REVIEW" title="Evaluations" subtitle="Choose your evidence. Review the rubric." action={<><Button onClick={startNewEvaluation}>+ New evaluation</Button></>} />
    <input ref={transcriptFileRef} type="file" accept=".txt,text/plain" hidden onChange={event => void analyzeTranscriptFile(event.target.files?.[0])}/>
    <section className="evaluation-paths" aria-label="Evaluation input options">
      <article className="panel evaluation-path"><div className="evaluation-path-art"><img src="/illustrations/mode-transcript.svg" alt="" aria-hidden="true"/><span>TRANSCRIPT EVIDENCE</span></div><span className="eyebrow">OPTION 1</span><h2>Transcript only</h2><p>Scores transcript answers. Missing files never lower the score.</p><Button secondary onClick={() => transcriptFileRef.current?.click()} disabled={transcriptUploadBusy}>{transcriptUploadBusy ? "Evaluating..." : "Upload transcript"}</Button></article>
      <article className="panel evaluation-path"><div className="evaluation-path-art"><img src="/illustrations/mode-resume.svg" alt="" aria-hidden="true"/><span>PROFILE CONTEXT</span></div><span className="eyebrow">OPTION 2</span><h2>Transcript + resume</h2><p>Resume adds recruiter context; it does not change rubric points.</p><Button secondary onClick={() => startEvaluationWithMode("transcript_resume")}>Choose interview</Button></article>
      <article className="panel evaluation-path"><div className="evaluation-path-art"><img src="/illustrations/mode-recording.svg" alt="" aria-hidden="true"/><span>RECORDING PLAYBACK</span></div><span className="eyebrow">OPTION 3</span><h2>Transcript + voice recording</h2><p>Listen to the saved recording. Vocal traits are not scored.</p><Button secondary onClick={() => startEvaluationWithMode("transcript_voice")}>Choose interview</Button></article>
      <article className="panel evaluation-path"><div className="evaluation-path-art"><img src="/illustrations/mode-complete.svg" alt="" aria-hidden="true"/><span>ALL SOURCES TOGETHER</span></div><span className="eyebrow">OPTION 4</span><h2>Transcript + resume + voice</h2><p>Transcript is scored; resume and recording stay separate.</p><Button secondary onClick={() => startEvaluationWithMode("transcript_resume_voice")}>Choose interview</Button></article>
    </section>
    <div className="evaluation-tabs">
      <button className={mode === "pending" ? "selected" : ""} onClick={() => setMode("pending")}>Pending evaluation <b>{pending.length}</b></button>
      <button className={mode === "history" ? "selected" : ""} onClick={() => setMode("history")}>Evaluation history <b>{evaluations.length}</b></button>
    </div>

    {message && <div className="notice" role="status">{message}</div>}
    {(evaluationsError || interviewsError) && <div className="error-state" role="alert">{[evaluationsError, interviewsError].filter(Boolean).join(" ")}<button className="secondary-button" onClick={() => void load()} disabled={loading}>Retry</button></div>}

    {loading && <div className="loading-state" role="status">Loading evaluations and interviews...</div>}
    {!loading && mode === "pending" && !evaluationsError && !interviewsError ? <article className="panel table-panel">
      <PanelTitle title="Interviews awaiting evaluation" sub="Completed interviews without an evaluation are shown here."/>
      <div className="table-scroll"><table><thead><tr><th>Candidate</th><th>Interview</th><th>Completed</th><th>Action</th></tr></thead><tbody>
        {pending.map(x => <tr key={x.id}><td><b>{x.candidate_name || x.candidate?.name || `Candidate #${x.candidate_id}`}</b><small>Interview #{x.id}</small></td><td>{x.position || "Sales interview"}</td><td>{x.completed_at ? new Date(x.completed_at).toLocaleString() : "Completed"}</td><td><Button onClick={() => setPendingInterview(x)}>Choose evaluation mode</Button></td></tr>)}
      </tbody></table>{!pending.length && <Empty visual="interview" text="No interviews are waiting for evaluation."/>}</div>
    </article> : !loading && mode === "history" && !evaluationsError ? <article className="panel table-panel">
      <PanelTitle title="Evaluation history" sub="Open any completed evaluation for the full report."/>
      <div className="table-scroll"><table><thead><tr><th>Interview</th><th>Candidate</th><th>Score</th><th>Result</th><th>Recruiter review</th><th>Candidate file</th><th>Action</th></tr></thead><tbody>
        {evaluations.map(x => <tr key={x.id}><td>#{x.interview_id}</td><td><b>{x.candidate_name || "Candidate evaluation"}</b></td><td><strong>{x.overall_score ?? "—"}/100</strong></td><td><Status value={x.evaluation_status || x.result || "pending"}/></td><td>{x.recruiter_status || "pending"}</td><td><Button secondary onClick={() => setCandidateFileInterviewId(Number(x.interview_id))}>Open file</Button></td><td><Button secondary onClick={() => openDetails(x)}>View report</Button></td></tr>)}
      </tbody></table>{!evaluations.length && <Empty visual="evaluation" text="No evaluations available yet."/>}</div>
    </article> : null}

    {!loading && !evaluationsError && <section className="evaluation-bottom">
      <article className="panel"><PanelTitle title="Evaluation criteria" sub="Every interview is assessed against criteria from the seven sales questions."/>
        <div className="criteria-list">{criteria.map(([n,d]) => <div className="criteria-row" key={n}><b>{n}</b><span>{d}</span></div>)}</div>
      </article>
      <article className="panel"><PanelTitle title="Competency averages" sub="Average score across evaluation history."/>
        <Chart h={430}><RadarChart data={criteria.map(([name,,key]) => ({subject:name, score:avg(key)}))}><PolarGrid stroke="var(--line)"/><PolarAngleAxis dataKey="subject" tick={{fontSize:11,fill:"var(--muted)"}}/><Radar dataKey="score" stroke="var(--accent)" fill="var(--accent)" fillOpacity={.24}/><Tooltip/></RadarChart></Chart>
      </article>
    </section>}

    {selected && <EvaluationModal data={selected} onClose={() => setSelected(null)} />}
    {candidateFileInterviewId && <CandidateFileModal interviewId={candidateFileInterviewId} onClose={() => setCandidateFileInterviewId(null)} />}
    {pendingInterview && <div className="modal-backdrop" onClick={() => setPendingInterview(null)}><section className="modal pending-evaluation-modal" role="dialog" aria-modal="true" aria-labelledby="pending-evaluation-title" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">CHOOSE EVALUATION INPUTS</span><h2 id="pending-evaluation-title">{pendingInterview.candidate_name || pendingInterview.candidate?.name || `Interview #${pendingInterview.id}`}</h2><p className="modal-subtitle">Interview #{pendingInterview.id} · {pendingInterview.position || "Sales interview"}</p></div><button aria-label="Close evaluation prompt" onClick={() => setPendingInterview(null)}>×</button></div><p>This interview does not have a saved evaluation yet. Transcript answers supply the rubric score; optional sources stay separate.</p>
      <div className="input-mode-picker">{evaluationInputModes.map(option => {
        const needsResume = option.key === "transcript_resume" || option.key === "transcript_resume_voice"
        const needsVoice = option.key === "transcript_voice" || option.key === "transcript_resume_voice"
        const unavailable = (needsResume && !pendingInterview.resume_available) || (needsVoice && !pendingInterview.recording_available)
        return <button type="button" key={option.key} className={evaluationInputMode === option.key ? "selected" : ""} disabled={unavailable} onClick={() => setEvaluationInputMode(option.key)}><b>{option.title}</b><span>{option.description}</span>{unavailable && <small>Required file is not available</small>}</button>
      })}</div>{["completed", "interrupted"].includes(String(pendingInterview.status).toLowerCase()) && pendingInterview.transcript_available ? <p>A transcript is available, so an evaluation can be generated.</p> : <p>An evaluation can be generated after the interview is completed and its transcript is available.</p>}{generationError && <div className="candidate-alert candidate-alert-error" role="alert">Evaluation failed: {generationError}</div>}<div className="pending-resume-upload"><label htmlFor="pending-resume-file">Upload or replace this candidate’s resume</label><input id="pending-resume-file" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={event => { setResumeFile(event.target.files?.[0] || null); setResumeUploadMessage("") }}/><small>PDF or DOCX, up to 10 MB. Resume is a separate recruiter reference; it does not change transcript rubric scores.</small>{resumeUploadMessage && <p role="status">{resumeUploadMessage}</p>}<button className="secondary-button" type="button" onClick={() => void uploadPendingResume()} disabled={!resumeFile || resumeUploadBusy || !pendingInterview.candidate_id}>{resumeUploadBusy ? "Uploading resume..." : "Upload resume"}</button></div><div className="candidate-form-actions">{["completed", "interrupted"].includes(String(pendingInterview.status).toLowerCase()) && pendingInterview.transcript_available && <button className="primary-button" onClick={() => void generate(Number(pendingInterview.id), evaluationInputMode)} disabled={generatingId === Number(pendingInterview.id) || !pendingInterview.transcript_available || (evaluationInputMode.includes("resume") && !pendingInterview.resume_available) || (evaluationInputMode.includes("voice") && !pendingInterview.recording_available)}>{generatingId === Number(pendingInterview.id) ? "Evaluating..." : "Generate evaluation"}</button>}<button className="secondary-button" onClick={() => setPendingInterview(null)}>Close</button></div></section></div>}
  </>
}

function CandidateFileModal({ interviewId, onClose }: { interviewId: number, onClose: () => void }) {
  const [details, setDetails] = useState<AnyRow | null>(null)
  const [transcript, setTranscript] = useState<string | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [resumeUrl, setResumeUrl] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    const urls: string[] = []
    async function loadFile() {
      try {
        const info = await get(`/evaluations/interview/${interviewId}/details`)
        if (!active) return
        setDetails(info)
        const interview = info.interview || {}
        const candidate = info.candidate || {}
        const fetchText = async () => {
          if (!interview.transcript_available) return null
          try { return await getText(`/interviews/${interviewId}/transcript`) } catch { return null }
        }
        const fetchBlob = async (path: string) => {
          const response = await fetch(`${API}${path}`, { headers: authHeaders() })
          if (!response.ok) return null
          const url = URL.createObjectURL(await response.blob())
          urls.push(url)
          return url
        }
        const [text, audio, resume] = await Promise.all([
          fetchText(),
          interview.recording_available ? fetchBlob(`/interviews/${interviewId}/recording`) : Promise.resolve(null),
          candidate.resume_available ? fetchBlob(`/candidates/${candidate.id}/resume/file`) : Promise.resolve(null),
        ])
        if (active) { setTranscript(text); setAudioUrl(audio); setResumeUrl(resume) }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not open this candidate file.")
      } finally { if (active) setLoading(false) }
    }
    void loadFile()
    return () => { active = false; urls.forEach(URL.revokeObjectURL) }
  }, [interviewId])

  const candidate = details?.candidate || {}
  const interview = details?.interview || {}
  return <div className="modal-backdrop" onClick={onClose}><section className="modal candidate-file-modal" role="dialog" aria-modal="true" aria-labelledby="candidate-file-title" onClick={e => e.stopPropagation()}>
    <div className="modal-head"><div><span className="eyebrow">CANDIDATE INTERVIEW FILE</span><h2 id="candidate-file-title">{candidate.name || `Interview #${interviewId}`}</h2><p className="modal-subtitle">Interview #{interviewId} · {interview.position || "Sales interview"}</p></div><button aria-label="Close candidate file" onClick={onClose}>×</button></div>
    {loading && <div className="loading-state" role="status">Loading transcript, recording, and resume...</div>}
    {error && <div className="error-state" role="alert">{error}</div>}
    {!loading && !error && <div className="candidate-file-sections">
      <section><h3>Interview transcript</h3>{transcript ? <pre className="transcript-body">{transcript}</pre> : <p className="file-unavailable">No transcript is saved for this interview.</p>}</section>
      <section><h3>Interview recording</h3>{audioUrl ? <><p className="recording-note">New stereo recordings keep the candidate on the left channel and Alena on the right; older recordings may contain candidate audio only.</p><audio controls src={audioUrl} className="recording-player">Your browser cannot play this WAV file.</audio></> : <p className="file-unavailable">No audio recording is saved for this interview.</p>}</section>
      <section><h3>Candidate resume</h3>{resumeUrl ? <a className="primary-button" href={resumeUrl} download={`candidate_${candidate.id}_resume${candidate.resume_extension || ""}`}>Download resume</a> : <p className="file-unavailable">No resume was uploaded for this candidate.</p>}</section>
    </div>}
  </section></div>
}

function EvaluationModal({ data, onClose }: { data: AnyRow, onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [review, setReview] = useState("")
  const [contactEmail, setContactEmail] = useState(data.candidate?.email || data.candidate_email || "")
  const [contactName, setContactName] = useState(data.candidate?.name || "")
  const [recruiterStatus, setRecruiterStatus] = useState(data.recruiter_status || "pending")
  const hasEvaluationId = Number.isInteger(Number(data.id)) && Number(data.id) > 0
  const structured = data.structured_result
  const coverage = structured?.coverage
  const competencyEntries = Object.values(structured?.competencies || {}) as AnyRow[]
  const questionEntries = structured?.question_evaluations || []
  async function recruiterAction(action: "approve" | "reject") {
    if (!contactEmail.trim()) {
      setReview("Enter the candidate’s email address to send the decision.")
      return
    }
    setBusy(true)
    try {
      const decision = action === "approve" ? "approved" : "rejected"
      const result = hasEvaluationId
        ? await post(`/evaluations/${data.id}/recruiter-decision`, { decision, contact_email: contactEmail.trim(), contact_name: contactName.trim() || undefined })
        : await post("/evaluations/transcript-decision", { decision, contact_email: contactEmail.trim(), contact_name: contactName.trim() || undefined, transcript_name: data.transcript_name, overall_score: data.overall_score })
      setRecruiterStatus(result.recruiter_status || decision)
      setReview(result.message || `Decision email sent to ${contactEmail.trim()}.`)
    } catch (e: any) { setReview(e.message || "Unable to update recruiter review.") }
    finally { setBusy(false) }
  }

  return <div className="modal-backdrop" onClick={onClose}><div className="modal large-modal evaluation-report-modal" role="dialog" aria-modal="true" aria-labelledby="evaluation-report-title" onClick={e => e.stopPropagation()}>
    <div className="modal-head"><div><span className="eyebrow">EVALUATION REPORT</span><h2 id="evaluation-report-title">{data.candidate?.name || data.transcript_name || `Interview #${data.interview_id}`}</h2><p className="modal-subtitle">{data.interview_id ? `${data.position || "Sales interview"} · Interview #${data.interview_id}` : "Standalone transcript evaluation"}{structured?.input_mode ? ` · ${evaluationInputModes.find(mode => mode.key === structured.input_mode)?.title || structured.input_mode}` : ""}</p></div><button aria-label="Close evaluation report" onClick={onClose}>×</button></div>
    {structured?.input_mode_note && <div className="input-mode-note" role="note">{structured.input_mode_note}</div>}
    {structured?.resume_reference && <section className="report-section source-reference"><div className="report-section-heading"><div><span className="report-label">RESUME REFERENCE · NOT SCORED</span><h3>Extracted profile context</h3></div><small>Use to understand the candidate’s background. It adds no rubric points.</small></div><p><b>Latest role:</b> {structured.resume_reference.latest_role || "Not identified"} · <b>Company:</b> {structured.resume_reference.latest_company || "Not identified"}</p><p><b>Detected skills:</b> {(structured.resume_reference.skills || []).join(", ") || "None identified"}</p><p><b>Sales experience:</b> {(structured.resume_reference.sales_experience || []).join(" · ") || "No sales experience lines extracted"}</p></section>}
    {structured?.voice_recording_review && <div className="input-mode-note"><b>VOICE RECORDING · RECRUITER REVIEW</b><p>{structured.voice_recording_review.note} {structured.voice_recording_review.review_path}</p></div>}
    <section className="report-overview">
      <div className="report-score-card"><span className="report-label">OVERALL SCORE</span><div><strong>{data.overall_score ?? "—"}</strong><span>/ 100</span></div><Status value={data.evaluation_status || data.result || "manual"}/><small>Evidence summary for recruiter review</small></div>
      <div className="report-coverage-card"><div className="report-section-title"><div><span className="report-label">EVIDENCE COVERAGE</span><h3>{coverage?.description || "Coverage details unavailable"}</h3></div></div><div className="report-metrics"><div><strong>{coverage?.observed_count ?? "—"}<small>/{coverage?.total_competencies ?? 7}</small></strong><span>competencies observed</span></div><div><strong>{Math.round((coverage?.overall_confidence || 0) * 100)}%</strong><span>evaluation confidence</span></div><div><strong>{questionEntries.length || "—"}</strong><span>questions reviewed</span></div></div><div className="report-version">Rubric {data.rubric_version || structured?.rubric_version || "—"} · {data.evaluation_method || structured?.evaluation_method || "—"}</div></div>
    </section>
    <section className="report-summary-grid" aria-label="Evaluation summary">
      <article className="report-summary-card"><span>STRENGTHS</span><h3>What went well</h3><p>{data.strengths || "No strengths summary provided."}</p></article>
      <article className="report-summary-card report-growth-card"><span>DEVELOPMENT AREAS</span><h3>What to explore</h3><p>{data.weaknesses || "No development areas identified."}</p></article>
      <article className="report-summary-card report-recommendation-card"><span>REVIEW GUIDANCE</span><h3>Recruiter context</h3><p>{data.recommendation || "Use the cited evidence and your own interview notes to guide review."}</p></article>
    </section>
    {structured ? <>
      <section className="report-section"><div className="report-section-heading"><div><span className="report-label">RUBRIC BREAKDOWN</span><h3>Competency profile</h3></div><small>Scores use a 1–5 behavior scale. “Not observed” means the transcript did not provide enough evidence.</small></div>
        <div className="competency-report-grid">{competencyEntries.map((item: any) => <article className="competency-report-card" key={item.competency}><div className="competency-report-top"><div><h4>{item.label}</h4><span>{item.weight}% of overall score</span></div><strong>{item.score == null ? "—" : `${item.score}`}<small>{item.score == null ? "not observed" : "/ 5"}</small></strong></div><div className="competency-meter"><i style={{width:`${item.score == null ? 0 : item.score * 20}%`}}/></div><p>{item.rationale}</p><div className="competency-meta"><span>{item.sufficiently_observed ? "Enough evidence" : item.observed ? "Limited evidence" : "Not observed"}</span><span>{Math.round((item.confidence || 0) * 100)}% confidence</span></div>{!!item.missing_behaviors?.length && <div className="missing-evidence"><b>Not evidenced</b><span>{item.missing_behaviors.join(" · ")}</span></div>}</article>)}</div>
      </section>
      <section className="report-section question-report-section"><div className="report-section-heading"><div><span className="report-label">SOURCE EVIDENCE</span><h3>Alena and candidate speech</h3></div><small>Each entry shows Alena’s recorded prompt and the candidate’s matched speech.</small></div>
        <div className="question-report-list">{questionEntries.map((q: any) => {
          const supported = (q.evidence || []).filter((e: any) => e.assessment === "demonstrated" || e.assessment === "partially_demonstrated")
          return <details className="question-report-item" key={q.question_id ?? q.question_order}>
            <summary><span className="question-number">ALENA · Q{q.question_order}</span><span className="question-summary-text">{q.interviewer_speech || q.question || "Alena's speech unavailable."}</span><span className="question-score">{q.score == null ? "Not scored" : `${q.score}/5`}</span></summary>
            <div className="question-report-body">
              <span className="report-label">ALENA’S SPEECH</span><p>{q.interviewer_speech || q.question || "Alena's speech unavailable."}</p>
              <span className="report-label">CANDIDATE’S SPEECH</span><p>{q.candidate_answer || "No candidate speech was matched to this question."}</p>
              <div className="question-tags">{(q.relevant_competencies || []).map((name: string) => <span key={name}>{criteria.find(([, , key]) => key === name)?.[0] || name.replaceAll("_", " ")}</span>)}<small>{q.quality_indicator || "Evidence quality unavailable"}</small></div>
              <div className="question-score-reason"><b>Why this score</b><p>{q.score_rationale || (q.score == null ? "This question was not scored against the sales rubric." : "Score rationale unavailable for this saved evaluation.")}</p></div>
              {!!supported.length && <div className="question-evidence-list"><b>Criteria evidenced in the answer</b>{supported.map((e: any, i: number) => <blockquote key={`${e.criterion}-${i}`}><q>{e.answer_excerpt}</q><span>{e.criterion_label} · {e.assessment.replaceAll("_", " ")}</span></blockquote>)}</div>}
              {!!q.missing_behaviors?.length && <div className="missing-evidence"><b>Criteria not evidenced</b><span>{q.missing_behaviors.join(" · ")}</span></div>}
            </div>
          </details>
        })}</div>
      </section>
      <p className="report-independence-note"><b>Recruiter decision remains independent.</b> This report summarizes transcript evidence and does not make a hiring recommendation.</p>
    </> : <div className="notice">This is a legacy/manual evaluation without structured evidence or reproducible rubric provenance.</div>}
    <section className="recruiter-decision-panel"><div><span className="report-label">RECRUITER DECISION</span><h3>Send the final decision</h3><p>Choose a decision and provide the recipient’s contact details. An email will be sent when you confirm.</p></div><div className="decision-contact-grid"><label>Candidate name<input value={contactName} onChange={event => setContactName(event.target.value)} placeholder="Candidate name" maxLength={150}/></label><label>Candidate email<input type="email" value={contactEmail} onChange={event => setContactEmail(event.target.value)} placeholder="candidate@example.com" required maxLength={254}/></label></div><div className="review-actions"><span>Current status: <b>{recruiterStatus}</b></span><div><button className="secondary-button" disabled={busy || recruiterStatus !== "pending"} onClick={() => void recruiterAction("reject")}>{busy ? "Sending..." : "Reject & email"}</button><button className="primary-button" disabled={busy || recruiterStatus !== "pending"} onClick={() => void recruiterAction("approve")}>{busy ? "Sending..." : "Approve & email"}</button></div></div>{review && <div className={recruiterStatus === "pending" ? "candidate-alert candidate-alert-error" : "candidate-alert candidate-alert-success"} role="status">{review}</div>}</section>
  </div></div>
}

function Empty({ text, visual = "evaluation" }: { text: string, visual?: "candidate" | "interview" | "evaluation" }) {
  const image = visual === "candidate" ? "candidate-pipeline.svg" : visual === "interview" ? "interview-recording.svg" : "evaluation-review.svg"
  const alt = visual === "candidate" ? "Candidate profile card illustration" : visual === "interview" ? "Interview audio recording waveform illustration" : "Transcript evidence checklist illustration"
  return <div className={`empty empty-${visual}`}><img src={`/illustrations/${image}`} alt={alt}/><b>{text}</b><span>Data will appear here when the workflow has records.</span></div>
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(Boolean(localStorage.getItem("access_token")))
  const [page, setPage] = useState(currentPage())
  const [showSplash, setShowSplash] = useState(true)
  const [theme, setTheme] = useState<Theme>(() => localStorage.getItem("salesinterview_theme") === "dark" ? "dark" : "light")

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem("salesinterview_theme", theme)
  }, [theme])

  const toggleTheme = () => setTheme(current => current === "light" ? "dark" : "light")

  useEffect(() => {
    const sync = () => setPage(currentPage())
    const expired = () => {
      localStorage.removeItem("access_token")
      setLoggedIn(false)
      setPage("dashboard")
      window.history.replaceState({}, "", "/")
    }
    window.addEventListener("popstate", sync)
    window.addEventListener("auth-expired", expired)
    return () => {
      window.removeEventListener("popstate", sync)
      window.removeEventListener("auth-expired", expired)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 1100)
    return () => window.clearTimeout(timer)
  }, [])

  function loginWithGoogle(accessToken?: string) {
    if (accessToken) localStorage.setItem("access_token", accessToken)
    setLoggedIn(true)
    setPage(currentPage())
  }

  function logout() {
    localStorage.removeItem("access_token")
    setLoggedIn(false)
    setPage("dashboard")
    window.history.replaceState({}, "", "/")
  }

  if (showSplash) return <SplashScreen />

  if (!loggedIn) return <GoogleGate onConnected={loginWithGoogle} theme={theme} onThemeToggle={toggleTheme} />

  const body =
    page === "candidates" ? <Candidates/> :
    page === "interviews" ? <Interviews/> :
    page === "schedule" ? <Schedule/> :
    page === "evaluations" ? <Evaluations/> :
    <Dashboard/>

  return <Layout page={page} onLogout={logout} theme={theme} onThemeToggle={toggleTheme}>{body}</Layout>
}
