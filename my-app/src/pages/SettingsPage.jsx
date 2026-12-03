import { useNavigate } from 'react-router-dom'
import { Moon, Sun, LogOut, Check } from 'lucide-react'
import AppShell from '../components/layout/AppShell'
import Button from '../components/ui/Button'
import { useTheme } from '../useTheme'
import { useAuth } from '../hooks/useAuth'

const SettingsPage = () => {
    const { theme, toggleTheme } = useTheme()
    const { logout, isLoggingOut } = useAuth()
    const navigate = useNavigate()

    const selectTheme = (nextTheme) => {
        if (theme !== nextTheme) toggleTheme()
    }

    const signOut = async () => {
        await logout()
        navigate('/', { replace: true })
    }

    return (
        <AppShell>
            <div className="mx-auto max-w-3xl space-y-4 pt-3">
                <section className="rounded-card border border-border bg-surface p-4 sm:p-5">
                    <div>
                        <h1 className="text-base font-semibold text-content">Appearance</h1>
                        <p className="mt-1 text-sm text-content-muted">Choose how Forge looks on this device.</p>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {[
                            { id: 'light', label: 'Light', Icon: Sun, description: 'Bright surfaces and dark text.' },
                            { id: 'dark', label: 'Dark', Icon: Moon, description: 'Dark surfaces and light text.' },
                        ].map(({ id, label, Icon, description }) => {
                            const selected = theme === id

                            return (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => selectTheme(id)}
                                    aria-pressed={selected}
                                    className={`flex items-center gap-3 rounded-control border p-3 text-left transition ${selected ? 'border-primary bg-primary-soft' : 'border-border bg-surface-raised hover:border-border-strong'}`}
                                >
                                    <span className="flex h-9 w-9 items-center justify-center rounded-control bg-surface-overlay text-content">
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-semibold text-content">{label}</span>
                                        <span className="mt-0.5 block text-xs text-content-subtle">{description}</span>
                                    </span>
                                    {selected && <Check aria-label="Selected" className="h-4 w-4 text-secondary" />}
                                </button>
                            )
                        })}
                    </div>
                </section>

                <section className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                        <h2 className="text-base font-semibold text-content">Account session</h2>
                        <p className="mt-1 text-sm text-content-muted">Sign out of Forge on this device.</p>
                    </div>
                    <Button variant="danger" onClick={signOut} disabled={isLoggingOut}>
                        <LogOut className="h-3.5 w-3.5" />
                        {isLoggingOut ? 'Signing out…' : 'Sign out'}
                    </Button>
                </section>
            </div>
        </AppShell>
    )
}

export default SettingsPage
