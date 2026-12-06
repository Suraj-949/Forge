import { Navigate, Outlet, Route, Routes } from 'react-router-dom'

import Register from './components/Register'
import LandingPage from './pages/LandingPage'
import AuthProvider from './AuthProvider'
import PrivateRoute from './PrivateRoute'
import AppShell from './components/layout/AppShell'
import { ThemeProvider } from './ThemeProvider'

import DashboardPage from './pages/DashboardPage'
import TasksPage from './pages/TasksPage'
import TaskDetailPage from './pages/TaskDetailPage'
import ProjectsPage from './pages/ProjectsPage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import GoalsPage from './pages/GoalsPage'
import GoalDetailPage from './pages/GoalDetailPage'
import HabitsPage from './pages/HabitsPage'
import PlannerPage from './pages/PlannerPage'
import CalendarPage from './pages/CalendarPage'
import FocusPage from './pages/FocusPage'
import SettingsPage from './pages/SettingsPage'
import HelpPage from './pages/HelpPage'
import NotFound from './pages/NotFound'
import PagesPage from './pages/PagesPage'
import PageEditorPage from './pages/PageEditorPage'
import JournalPage from './pages/JournalPage'

// One guard, applied per route, so a new page cannot be added without one by forgetting
// to wrap it.
const guarded = (element) => <PrivateRoute>{element}</PrivateRoute>

/*
 * The authenticated frame, rendered once for every guarded page; each page arrives
 * through its Outlet.
 *
 * Every page used to wrap its own copy of AppShell, so navigating tore the shell down
 * and rebuilt it — remounting the sidebar, the notification poll and the task-mutation
 * listener, and reissuing their stats/streak/task queries on every route change. One
 * layout instance means the shell (and its requests) survive navigation.
 */
const AppShellLayout = () => (
    <AppShell>
        <Outlet />
    </AppShell>
)

function App() {
    return (
        <ThemeProvider>
          <AuthProvider>
            <Routes>
                {/* Public marketing page and existing sign-up/login flow. */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/signup" element={<Register />} />
                <Route path="/login" element={<Register />} />

                {/* Authenticated pages share one AppShell instance. */}
                <Route element={guarded(<AppShellLayout />)}>
                    <Route path="/dashboard" element={<DashboardPage />} />

                    <Route path="/tasks" element={<TasksPage />} />
                    {/* The detail route sits before nothing else could shadow it; `:id` is the
                        only segment pattern in this tree. */}
                    <Route path="/tasks/:id" element={<TaskDetailPage />} />

                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/projects/:id" element={<ProjectDetailPage />} />

                    <Route path="/goals" element={<GoalsPage />} />
                    <Route path="/goals/:id" element={<GoalDetailPage />} />

                    <Route path="/habits" element={<HabitsPage />} />
                    <Route path="/pages" element={<PagesPage />} />
                    <Route path="/pages/:id" element={<PageEditorPage />} />
                    <Route path="/journal" element={<JournalPage />} />
                    <Route path="/journal/:date" element={<JournalPage />} />
                    <Route path="/planner" element={<PlannerPage />} />
                    <Route path="/calendar" element={<CalendarPage />} />
                    <Route path="/focus" element={<FocusPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/help" element={<HelpPage />} />
                </Route>

                <Route path="/analytics" element={<Navigate to="/dashboard" replace />} />
                {/*
                 * Legacy URLs from the pre-shell build. The create flow now lives in the
                 * tasks page's panel and the timer is a page of its own, so these redirect
                 * rather than 404 — a bookmark made last week should still land somewhere
                 * useful.
                 */}
                <Route path="/create-task" element={<Navigate to="/tasks" replace />} />
                <Route path="/timer" element={<Navigate to="/focus" replace />} />

                <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </ThemeProvider>
    )
}

export default App
