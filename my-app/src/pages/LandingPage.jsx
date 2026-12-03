import { Link } from 'react-router-dom'
import {
    ArrowDown,
    ArrowRight,
    ArrowUpRight,
    BarChart3,
    CalendarDays,
    CalendarRange,
    Check,
    CheckCheck,
    Circle,
    Clock3,
    FolderKanban,
    Goal,
    ListTodo,
    Repeat2,
    Sparkles,
    Target,
    Timer,
    WandSparkles,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const AVAILABLE = [
    { title: 'Task management', description: 'Capture work, set priorities and deadlines, and keep every next step visible.', Icon: ListTodo },
    { title: 'Goals & milestones', description: 'Turn longer-term outcomes into milestones you can move forward one at a time.', Icon: Goal },
    { title: 'Project management', description: 'Group related tasks and keep the work for each project in one place.', Icon: FolderKanban },
    { title: 'Habit tracking', description: 'Build consistency with daily and recurring habits, streaks, and a completion history.', Icon: Repeat2 },
    { title: 'Weekly planner', description: 'See the week’s deadline-based work in a clear Monday-to-Sunday view.', Icon: CalendarRange },
    { title: 'Calendar', description: 'Scan task deadlines across the month and open the work for any day.', Icon: CalendarDays },
    { title: 'Pomodoro focus timer', description: 'Choose a task, start a focus session, and keep a record of focused time.', Icon: Timer },
    { title: 'Progress tracking', description: 'Review completed work, goal progress, habits, focus time, and your weekly rhythm.', Icon: BarChart3 },
]

const PLANNED = [
    'AI task breakdown',
    'Brain dump to tasks',
    'AI-assisted prioritisation',
    'Smart daily planning',
    'Automatic scheduling',
    'Deadline conflict detection',
    'Advanced productivity analytics',
    'Weekly productivity reports',
    'Smart notifications and reminders',
    'Google Calendar integrations',
    'Team workspaces and collaboration',
]

const ROADMAP = [
    { number: '01', title: 'Productivity Foundation', description: 'Tasks, projects, goals, habits, and a dependable weekly plan.', state: 'Available now' },
    { number: '02', title: 'Focus and Analytics', description: 'Build stronger focus routines and understand your progress over time.', state: 'Expanding' },
    { number: '03', title: 'AI-powered Productivity', description: 'Move from a rough idea to clear, actionable work with AI assistance.', state: 'Planned' },
    { number: '04', title: 'Intelligent Automation', description: 'Let schedules, priorities, and deadlines work together for you.', state: 'Planned' },
    { number: '05', title: 'Collaboration and SaaS', description: 'Bring teams together around shared plans and meaningful outcomes.', state: 'Planned' },
]

const PreviewTask = ({ title, meta, done = false }) => (
    <div className="flex items-center gap-3 border-b border-border/70 py-3 last:border-b-0">
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${done ? 'border-secondary bg-secondary text-secondary-contrast' : 'border-border-strong bg-surface-input'}`}>
            {done && <Check className="h-3 w-3" strokeWidth={2.5} />}
        </span>
        <span className="min-w-0 flex-1">
            <span className={`block truncate text-xs font-medium ${done ? 'text-content-subtle line-through' : 'text-content'}`}>{title}</span>
            <span className="mt-0.5 block text-[10px] text-content-subtle">{meta}</span>
        </span>
        <span className="rounded-full bg-surface-overlay px-2 py-1 text-[9px] font-semibold text-content-muted">Today</span>
    </div>
)

const LandingPage = () => {
    const { isAuthenticated, profile } = useAuth()
    const primaryHref = isAuthenticated ? '/dashboard' : '/signup'

    return (
        <main className="min-h-screen overflow-hidden bg-background text-content">
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
                <div className="absolute -top-64 left-1/2 h-[34rem] w-[55rem] -translate-x-1/2 rounded-full bg-secondary/5 blur-3xl" />
                <div className="absolute right-[-14rem] top-[42rem] h-[28rem] w-[28rem] rounded-full bg-primary/5 blur-3xl" />
            </div>

            <div className="relative z-10">
                <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10" aria-label="Main navigation">
                    <Link to="/" className="flex items-center gap-3" aria-label="Forge home">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-lg font-black text-primary-contrast shadow-lg shadow-black/20">
                            F
                        </span>
                        <span className="text-lg font-semibold tracking-tight">Forge</span>
                    </Link>
                    <div className="hidden items-center gap-8 text-sm text-content-muted md:flex">
                        <a href="#features" className="transition hover:text-content">Features</a>
                        <a href="#roadmap" className="transition hover:text-content">Roadmap</a>
                        <a href="#coming-soon" className="transition hover:text-content">What&rsquo;s next</a>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3">
                        {!isAuthenticated && <Link to="/login" className="hidden rounded-control px-3 py-2 text-sm font-medium text-content-muted transition hover:text-content sm:inline-flex">Sign in</Link>}
                        <Link to={primaryHref} className="inline-flex h-9 items-center gap-2 rounded-control bg-primary px-3.5 text-xs font-semibold text-primary-contrast transition hover:bg-primary-hover sm:px-4 sm:text-sm">
                            {isAuthenticated ? 'Open Forge' : 'Try Forge'}
                            <ArrowUpRight className="h-4 w-4" />
                        </Link>
                    </div>
                </nav>

                <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 sm:pb-28 sm:pt-16 lg:grid-cols-[0.96fr_1.04fr] lg:gap-14 lg:px-10 lg:pb-32 lg:pt-20">
                    <div className="max-w-2xl">
                        <div className="inline-flex items-center gap-2 rounded-full border border-secondary/20 bg-secondary/10 px-3 py-1.5 text-[11px] font-semibold text-secondary sm:text-xs">
                            <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
                            A calmer way to make progress
                        </div>
                        <h1 className="mt-7 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-content sm:text-5xl lg:text-[4.25rem]">
                            From scattered tasks to <span className="text-secondary">meaningful progress.</span>
                        </h1>
                        <p className="mt-6 max-w-xl text-base leading-7 text-content-muted sm:text-lg sm:leading-8">
                            Bring your tasks, goals, projects, and habits together. See what matters this week, focus on one thing, and notice the progress you&rsquo;re making.
                        </p>
                        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                            <Link to={primaryHref} className="inline-flex h-12 items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover">
                                {isAuthenticated ? 'Open your workspace' : 'Try Forge'}
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                            <a href="#features" className="inline-flex h-12 items-center justify-center gap-2 rounded-control border border-border bg-surface/70 px-5 text-sm font-semibold text-content-muted transition hover:border-border-strong hover:text-content">
                                Explore features <ArrowDown className="h-4 w-4" />
                            </a>
                        </div>
                        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-content-subtle">
                            <span className="inline-flex items-center gap-1.5"><CheckCheck className="h-3.5 w-3.5 text-secondary" /> Everything you need to start</span>
                            <span className="inline-flex items-center gap-1.5"><Circle className="h-1.5 w-1.5 fill-secondary text-secondary" /> More thoughtful tools are planned</span>
                        </div>
                    </div>

                    <div className="relative mx-auto w-full max-w-[610px] lg:ml-auto">
                        <div aria-hidden="true" className="absolute -inset-5 rounded-[2rem] bg-secondary/5 blur-2xl" />
                        <div className="relative overflow-hidden rounded-2xl border border-border-strong/70 bg-surface shadow-2xl shadow-black/30">
                            <div className="flex items-center gap-2 border-b border-border px-4 py-3.5 sm:px-5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-black text-primary-contrast">F</span>
                                <span className="text-xs font-semibold text-content">Your week, with a little more clarity</span>
                                <span className="ml-auto rounded-full border border-border px-2.5 py-1 text-[9px] font-medium text-content-subtle">WEEKLY PLAN</span>
                            </div>
                            <div className="grid gap-4 p-4 sm:grid-cols-[1.2fr_0.8fr] sm:p-5">
                                <div className="rounded-xl border border-border bg-surface-raised p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-content-subtle">Today&rsquo;s focus</p>
                                            <h2 className="mt-1.5 text-sm font-semibold text-content">Make room for the important work.</h2>
                                        </div>
                                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary/10 text-secondary"><Target className="h-4 w-4" /></span>
                                    </div>
                                    <div className="mt-4 rounded-xl border border-border bg-surface px-3">
                                        <PreviewTask title="Outline the project plan" meta="Project · 45 min" />
                                        <PreviewTask title="Review weekly priorities" meta="Personal · 20 min" done />
                                        <PreviewTask title="Practice a new concept" meta="Goal · 30 min" />
                                    </div>
                                    <div className="mt-4 flex items-center justify-between text-[10px] text-content-subtle">
                                        <span>Weekly progress</span><span className="font-semibold text-secondary">4 of 7 tasks</span>
                                    </div>
                                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-overlay"><div className="h-full w-[57%] rounded-full bg-secondary" /></div>
                                </div>

                                <div className="flex flex-col gap-4">
                                    <div className="rounded-xl border border-border bg-surface-raised p-4">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-content-subtle">Focus session</span>
                                            <Timer className="h-4 w-4 text-secondary" />
                                        </div>
                                        <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums text-content">25<span className="ml-1 text-sm font-medium text-content-subtle">min</span></p>
                                        <div className="mt-3 flex items-center gap-1.5">
                                            {Array.from({ length: 12 }, (_, index) => <span key={index} className={`h-1 flex-1 rounded-full ${index < 7 ? 'bg-secondary' : 'bg-surface-overlay'}`} />)}
                                        </div>
                                        <p className="mt-2 text-[10px] text-content-subtle">One thing at a time.</p>
                                    </div>
                                    <div className="flex-1 rounded-xl border border-secondary/20 bg-secondary/5 p-4">
                                        <div className="flex items-center gap-2 text-secondary"><Sparkles className="h-4 w-4" /><span className="text-[10px] font-semibold uppercase tracking-[0.12em]">A steady rhythm</span></div>
                                        <div className="mt-4 flex h-12 items-end gap-1.5">
                                            {[32, 51, 39, 70, 48, 85, 62].map((height, index) => <span key={index} className="flex-1 rounded-t-sm bg-secondary/70" style={{ height: `${height}%`, opacity: index === 5 ? 1 : 0.55 }} />)}
                                        </div>
                                        <p className="mt-3 text-[10px] leading-4 text-content-muted">Small steps add up. Your progress stays visible.</p>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 border-t border-border bg-surface-raised/60 px-4 py-3 text-[10px] text-content-subtle sm:px-5">
                                <Clock3 className="h-3.5 w-3.5" /> Plan the week. Focus on today. Keep moving forward.
                            </div>
                        </div>
                        <div className="absolute -bottom-5 -left-3 hidden items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 shadow-xl shadow-black/20 sm:flex lg:-left-8">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary/10 text-secondary"><Check className="h-4 w-4" /></span>
                            <span><span className="block text-[10px] font-semibold text-content">Progress, not pressure</span><span className="mt-0.5 block text-[9px] text-content-subtle">Keep your next step in view</span></span>
                        </div>
                    </div>
                </section>

                <section id="features" className="scroll-mt-8 border-y border-border bg-surface/50">
                    <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
                        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                            <div className="max-w-2xl">
                                <span className="label-xs text-secondary">Available now</span>
                                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-content sm:text-4xl">Your essentials, working together.</h2>
                                <p className="mt-3 max-w-xl text-sm leading-6 text-content-muted sm:text-base">A practical foundation for planning work, making time to focus, and seeing what you&rsquo;ve accomplished.</p>
                            </div>
                            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-secondary/20 bg-secondary/10 px-3 py-1.5 text-xs font-semibold text-secondary"><Check className="h-3.5 w-3.5" /> 8 features ready to use</span>
                        </div>
                        <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {AVAILABLE.map(({ title, description, Icon }, index) => (
                                <article key={title} className="group rounded-xl border border-border bg-surface p-4 transition duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:bg-surface-raised sm:p-5">
                                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${index % 2 === 0 ? 'bg-secondary/10 text-secondary' : 'bg-surface-overlay text-content-muted'}`}><Icon className="h-5 w-5" strokeWidth={1.8} /></span>
                                    <h3 className="mt-4 text-sm font-semibold text-content">{title}</h3>
                                    <p className="mt-2 text-xs leading-5 text-content-muted">{description}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <section id="coming-soon" className="scroll-mt-8">
                    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20 lg:px-10">
                        <div className="max-w-lg">
                            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold text-content-muted"><WandSparkles className="h-3.5 w-3.5 text-secondary" /> Planned for the future</span>
                            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-content sm:text-4xl">More intelligence. Still your plan.</h2>
                            <p className="mt-4 text-sm leading-6 text-content-muted sm:text-base">We&rsquo;re shaping the next version of Forge around less busywork and better decisions. These ideas are on the roadmap; they are not available yet.</p>
                            <div className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-raised text-secondary"><Sparkles className="h-4 w-4" /></span>
                                <p className="text-xs leading-5 text-content-subtle">Every future feature will build on the planning tools available today.</p>
                            </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {PLANNED.map((feature) => (
                                <div key={feature} className="flex min-h-12 items-center gap-3 rounded-lg border border-border/80 bg-surface/60 px-3.5 py-3">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-overlay text-content-subtle"><Sparkles className="h-3.5 w-3.5" /></span>
                                    <span className="min-w-0 flex-1 text-xs font-medium text-content-muted">{feature}</span>
                                    <span className="rounded-full border border-border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-content-subtle">Planned</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section id="roadmap" className="scroll-mt-8 border-y border-border bg-surface/50">
                    <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
                        <div className="max-w-2xl">
                            <span className="label-xs text-secondary">The roadmap</span>
                            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-content sm:text-4xl">A thoughtful path forward.</h2>
                            <p className="mt-3 text-sm leading-6 text-content-muted sm:text-base">From a dependable personal workflow to a more intelligent way to plan together.</p>
                        </div>
                        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            {ROADMAP.map((stage) => (
                                <li key={stage.number} className="relative flex min-h-48 flex-col rounded-xl border border-border bg-surface p-4 sm:p-5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold tabular-nums text-secondary">{stage.number}</span>
                                        <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${stage.state === 'Available now' ? 'bg-secondary/10 text-secondary' : 'bg-surface-overlay text-content-subtle'}`}>{stage.state}</span>
                                    </div>
                                    <h3 className="mt-6 text-sm font-semibold leading-5 text-content">{stage.title}</h3>
                                    <p className="mt-2 text-xs leading-5 text-content-muted">{stage.description}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
                    <div className="relative overflow-hidden rounded-2xl border border-border-strong bg-surface p-7 sm:p-10 lg:p-12">
                        <div aria-hidden="true" className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
                        <div className="relative flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
                            <div className="max-w-2xl">
                                <span className="label-xs text-secondary">Make space for progress</span>
                                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-content sm:text-4xl">Start with the week in front of you.</h2>
                                <p className="mt-3 text-sm leading-6 text-content-muted">Bring your work into one calm place and take the next step when you&rsquo;re ready.</p>
                            </div>
                            <Link to={primaryHref} className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover">
                                {isAuthenticated ? `Continue${profile?.fullName ? `, ${profile.fullName.split(' ')[0]}` : ''}` : 'Try Forge'}
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </div>
                    </div>
                </section>

                <footer className="border-t border-border">
                    <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-content-subtle sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
                        <span className="font-semibold text-content-muted">Forge</span>
                        <span>Plan with intention. Make progress that matters.</span>
                        <div className="flex items-center gap-4">
                            v1
                        </div>
                    </div>
                </footer>
            </div>
        </main>
    )
}

export default LandingPage
