import { useCallback, useEffect, useRef, useState } from 'react';
import AuthContext from './context/AuthContext';
import axiosInstance, { ACCESS_TOKEN_KEY, AUTH_EXPIRED_EVENT } from './axiosInstance';
import { isTokenExpired } from './utils/jwt';

/*
 * A stored token only counts as a session if it is still inside its validity window.
 * Checking presence alone left an expired token routing the user into authenticated
 * pages, where every request 401'd and the UI rendered empty.
 */
const hasStoredSession = () => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);

    if (!token) return false;

    return !isTokenExpired(token);
};

/*
 * The session flag is the single source of truth for routing. It was previously set to
 * true/false by hand at each call site, so a page could disagree with the token that was
 * actually stored.
 */
const AuthProvider = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(hasStoredSession);
    const [isInitializing, setIsInitializing] = useState(() => !hasStoredSession());
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [profile, setProfile] = useState(null);
    const sessionRevision = useRef(0);

    const refreshProfile = useCallback(async () => {
        const response = await axiosInstance.get('/auth/me');
        const nextProfile = response.data?.user ?? null;
        setProfile(nextProfile);
        return nextProfile;
    }, []);

    useEffect(() => {
        if (!isAuthenticated) {
            return undefined;
        }

        const timer = window.setTimeout(() => {
            refreshProfile().catch(() => setProfile(null));
        }, 0);
        return () => window.clearTimeout(timer);
    }, [isAuthenticated, refreshProfile]);

    useEffect(() => {
        const revision = sessionRevision.current;
        const storedToken = localStorage.getItem(ACCESS_TOKEN_KEY);

        if (storedToken && !isTokenExpired(storedToken)) {
            return undefined;
        }

        // Access tokens expire quickly. Ask the server to restore the session from its
        // HTTP-only refresh cookie before protected routes decide whether to redirect.
        axiosInstance.post('/auth/refresh-token')
            .then((response) => {
                if (revision !== sessionRevision.current) return;

                const { accessToken } = response.data ?? {};
                if (!accessToken || isTokenExpired(accessToken)) {
                    throw new Error('Session refresh returned an invalid access token');
                }

                localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
                setIsAuthenticated(true);
            })
            .catch((error) => {
                if (revision !== sessionRevision.current) return;

                if (error.response?.status === 401) {
                    localStorage.removeItem(ACCESS_TOKEN_KEY);
                    setIsAuthenticated(false);
                } else {
                    // Preserve the session while the API is unreachable. Protected page
                    // requests can retry refresh once the connection is back.
                    setIsAuthenticated(true);
                }
            })
            .finally(() => {
                if (revision === sessionRevision.current) setIsInitializing(false);
            });

        return () => {
            sessionRevision.current += 1;
        };
    }, []);

    useEffect(() => {
        const expireSession = () => {
            sessionRevision.current += 1;
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            setIsAuthenticated(false);
            setProfile(null);
            setIsInitializing(false);
        };

        window.addEventListener(AUTH_EXPIRED_EVENT, expireSession);
        return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expireSession);
    }, []);

    const login = useCallback((accessToken) => {
        if (!accessToken) return;

        sessionRevision.current += 1;

        if (isTokenExpired(accessToken)) {
            // A token that is already dead on arrival is not a session.
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            setIsAuthenticated(false);
            setProfile(null);
            setIsInitializing(false);
            return;
        }

        localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
        setIsAuthenticated(true);
        setIsInitializing(false);
    }, []);

    /*
     * Clearing the refresh cookie is a server call; the local token is dropped either
     * way, so a failed request can never leave the user stuck in a half-signed-in state.
     */
    const logout = useCallback(async () => {
        sessionRevision.current += 1;
        setIsLoggingOut(true);

        try {
            await axiosInstance.post('/auth/logout');
        } catch {
            // Ignore — the local session is cleared regardless.
        } finally {
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            setIsAuthenticated(false);
            setProfile(null);
            setIsInitializing(false);
            setIsLoggingOut(false);
        }
    }, []);

    return (
        <AuthContext.Provider
            value={{ isAuthenticated, isInitializing, setIsAuthenticated, login, logout, isLoggingOut, profile, setProfile, refreshProfile }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export default AuthProvider;
