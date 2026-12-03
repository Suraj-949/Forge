import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import LoadingRow from './components/ui/LoadingRow'

/*
 * Redirects unauthenticated visitors to the login screen. The attempted path is carried
 * in location state so the user lands back where they were headed after signing in,
 * instead of always landing on the default page.
 *
 * Expiry is checked here as well as in AuthProvider: a token can expire while the tab is
 * open, and without this the user would sit on a page whose every request 401s.
 */
const PrivateRoute = ({ children }) => {
    const { isAuthenticated, isInitializing } = useAuth()
    const location = useLocation()

    if (isInitializing) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-background px-4">
                <LoadingRow label="Restoring your session…" />
            </main>
        )
    }

    if (!isAuthenticated) {
        return <Navigate to="/" replace state={{ from: location.pathname }} />
    }

    return children
}

export default PrivateRoute
