import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, CheckSquare, Focus, FolderKanban, LayoutDashboard, ListChecks } from 'lucide-react'
import AppShell from '../components/layout/AppShell'

const GUIDES = [
    {
        title: 'Dashboard',
        description: 'Review today’s due tasks, progress, focus time, streak, goals, and weekly productivity.',
        to: '/dashboard',
        Icon: LayoutDashboard,
    },
    {
        title: 'Tasks',
        description: 'Create and update tasks, set deadlines and priorities, and filter or search your list.',
        to: '/tasks',
        Icon: CheckSquare,
    },
    {
        title: 'Projects and goals',
        description: 'Group related work into projects and track longer outcomes through goals and milestones.',
        to: '/projects',
        Icon: FolderKanban,
    },
    {
        title: 'Weekly Plan and Calendar',
        description: 'See tasks by week or scan deadlines across a month. Use the arrows to move between dates.',
        to: '/planner',
        Icon: CalendarDays,
    },
    {
        title: 'Focus',
        description: 'Choose a task and use a focus session to work without switching context.',
        to: '/focus',
        Icon: Focus,
    },
    {
        title: 'Habits',
        description: 'Create repeatable habits and mark each occurrence as you complete it.',
        to: '/habits',
        Icon: ListChecks,
    },
]

const HelpPage = () => (
    <AppShell>
        <div className="mx-auto max-w-4xl space-y-5 pt-3">
            <header>
                <h1 className="text-xl font-semibold tracking-tight text-content">Help &amp; Docs</h1>
                <p className="mt-1 text-sm text-content-muted">A quick guide to planning and tracking your work in Forge.</p>
            </header>

            <section className="rounded-card border border-border bg-surface p-4 sm:p-5">
                <h2 className="text-base font-semibold text-content">Getting started</h2>
                <ol className="mt-3 space-y-2 text-sm leading-relaxed text-content-muted">
                    <li><span className="font-semibold text-content">1.</span> Add tasks with a title and deadline, then set their priority and status.</li>
                    <li><span className="font-semibold text-content">2.</span> Use projects to organize related tasks and goals to track outcomes across milestones.</li>
                    <li><span className="font-semibold text-content">3.</span> Review the Dashboard each day and use Weekly Plan to see all tasks due in a selected week.</li>
                    <li><span className="font-semibold text-content">4.</span> Mark tasks complete as you finish them; progress and dashboard summaries update from your tasks.</li>
                </ol>
            </section>

            <section>
                <h2 className="mb-3 text-base font-semibold text-content">Forge pages</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                    {GUIDES.map(({ title, description, to, Icon }) => (
                        <Link key={title} to={to} className="group flex gap-3 rounded-card border border-border bg-surface p-4 transition hover:border-border-strong hover:bg-surface-raised">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-surface-overlay text-content-muted">
                                <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1 text-sm font-semibold text-content">
                                    {title}<ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                                </span>
                                <span className="mt-1 block text-xs leading-relaxed text-content-subtle">{description}</span>
                            </span>
                        </Link>
                    ))}
                </div>
            </section>
        </div>
    </AppShell>
)

export default HelpPage
