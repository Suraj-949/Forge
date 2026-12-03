import { NavLink } from 'react-router-dom'
import { PRIMARY_NAV, SECONDARY_NAV, WORKSPACE } from '../../constants/navigation'
import Badge from '../ui/Badge'
import {
    LayoutDashboard,
    ListTodo,
    FolderKanban,
    Target,
    CalendarDays,
    Timer,
    Repeat,
    Settings,
    LifeBuoy,
    Search,
    ChevronDown,
    ClipboardList,
} from 'lucide-react'

const NAV_ICONS = {
    dashboard: LayoutDashboard,
    tasks: ListTodo,
    projects: FolderKanban,
    goals: Target,
    planner: ClipboardList,
    calendar: CalendarDays,
    focus: Timer,
    habits: Repeat,
    settings: Settings,
    help: LifeBuoy,
}

const ICON_SIZE = 'h-4 w-4'

/*
 * Navigation is a list of links, not a list of buttons that set state.
 *
 * The previous version called `onSelect(item.id)`, so the highlight was a piece of parent
 * state that had to be kept in step with the route by hand — and a browser back button or
 * a deep link left the sidebar pointing at the wrong page. `NavLink` derives the active
 * state from the URL, which cannot disagree with what is on screen.
 *
 * `badge` is live data (an open-task count, a streak), replacing the hardcoded
 * `count: 14` and `meta: '12d'` that made the nav look wired up when it was not.
 */
const NavItem = ({ item, badge }) => {
    const Icon = NAV_ICONS[item.id] ?? LayoutDashboard

    return (
        <NavLink
            to={item.to}
            className={({ isActive }) =>
                `group flex w-full items-center gap-2.5 rounded-control px-2.5 py-1.5 text-left text-sm transition-colors duration-100 ${
                    isActive
                        ? 'bg-primary font-semibold text-primary-contrast'
                        : 'text-content-muted hover:bg-surface-overlay hover:text-content'
                }`
            }
        >
            {({ isActive }) => (
                <>
                    <Icon className={ICON_SIZE} strokeWidth={isActive ? 2.2 : 1.8} />

                    <span className="flex-1 truncate">{item.label}</span>

                    {item.id === 'focus' && (
                        <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-primary-contrast' : 'bg-primary'}`}
                        />
                    )}

                    {badge !== undefined && badge !== null && (
                        <span
                            className={`text-[11px] font-semibold tabular-nums ${
                                isActive ? 'text-primary-contrast' : 'text-content-subtle'
                            }`}
                        >
                            {badge}
                        </span>
                    )}
                </>
            )}
        </NavLink>
    )
}

const Sidebar = ({ badges = {}, onSearch, onClose }) => {
    return (
        <aside className="flex h-full w-[190px] shrink-0 flex-col border-r border-border bg-sidebar">
            {/* Brand */}
            <div className="flex items-center gap-2 px-3 py-3">
                <span
                    aria-hidden="true"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-black text-primary-contrast"
                >
                    F
                </span>
                <span className="text-[15px] font-semibold tracking-tight text-content">Forge</span>
                <Badge variant="primary" className="px-1.5 py-0 text-[9px]">
                    v2.4 PRO
                </Badge>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close navigation"
                    className="ml-auto rounded-control p-1 text-content-subtle hover:bg-surface-overlay hover:text-content lg:hidden"
                >
                    <svg viewBox="0 0 16 16" className="h-4 w-4 fill-none stroke-current stroke-[1.8]">
                        <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
                    </svg>
                </button>
            </div>

            {/* Quick jump */}
            {onSearch && (
                <div className="px-3 pb-2">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-content-subtle"
                            strokeWidth={1.8}
                        />
                        <input
                            type="search"
                            value={onSearch.value}
                            onChange={(event) => onSearch.onChange(event.target.value)}
                            placeholder="Search tasks"
                            aria-label="Search tasks"
                            className="h-8 w-full rounded-control border border-border bg-surface-input pl-7 pr-2 text-xs text-content outline-none transition placeholder:text-content-subtle focus:border-primary focus:ring-2 focus:ring-primary-soft"
                        />
                    </div>
                </div>
            )}

            {/* Workspace */}
            <div className="px-3 pb-2">
                <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-control border border-border bg-surface px-2 py-1.5 text-left transition hover:border-border-strong"
                >
                    <span
                        aria-hidden="true"
                        className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-surface-overlay text-[10px] font-bold text-content-muted"
                    >
                        S
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-content">
                            {WORKSPACE.name}
                        </span>
                        <span className="block truncate text-[10px] text-content-subtle">
                            {WORKSPACE.plan}
                        </span>
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-content-subtle" strokeWidth={1.8} />
                </button>
            </div>

            {/* Primary nav */}
            <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-1">
                {PRIMARY_NAV.map((item) => (
                    <NavItem key={item.id} item={item} badge={badges[item.id]} />
                ))}
            </nav>

            {/* Footer nav + user */}
            <div className="space-y-0.5 border-t border-border px-3 py-2">
                {SECONDARY_NAV.map((item) => (
                    <NavItem key={item.id} item={item} />
                ))}

                <div className="mt-2 flex items-center gap-2 rounded-control px-1.5 py-1.5">
                    <span
                        aria-hidden="true"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-overlay text-[11px] font-bold text-content"
                    >
                        S
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-content">Suraj</span>
                        {badges.user && (
                            <span className="block truncate text-[10px] text-content-subtle">
                                {badges.user}
                            </span>
                        )}
                    </span>
                </div>
            </div>
        </aside>
    )
}

export default Sidebar
