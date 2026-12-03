import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Moon, Sun, LogOut, Check } from 'lucide-react'
import AppShell from '../components/layout/AppShell'
import Button from '../components/ui/Button'
import { useTheme } from '../useTheme'
import { useAuth } from '../hooks/useAuth'
import axiosInstance from '../axiosInstance'
import Input from '../components/ui/Input'
import Label from '../components/ui/Label'
import Notice from '../components/ui/Notice'

const SettingsPage = () => {
    const { theme, toggleTheme } = useTheme()
    const { logout, isLoggingOut, profile, setProfile } = useAuth()
    const navigate = useNavigate()
    const [draft, setDraft] = useState({ userId: null, values: {} })
    const [saving, setSaving] = useState(false)
    const [notice, setNotice] = useState(null)

    const form = useMemo(() => profile ? ({
            fullName: profile.fullName ?? '',
            username: profile.username ?? '',
            email: profile.email ?? '',
            bio: profile.bio ?? '',
            timezone: profile.timezone ?? 'UTC',
            avatarUrl: profile.avatarUrl ?? '',
            ...(draft.userId === profile.id ? draft.values : {}),
        }) : null, [profile, draft])

    const initials = useMemo(() => {
        const name = profile?.fullName || profile?.username || '?'
        return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
    }, [profile])

    const updateField = (key, value) => setDraft((current) => ({
        userId: profile.id,
        values: { ...(current.userId === profile.id ? current.values : {}), [key]: value },
    }))

    const saveProfile = async (event) => {
        event.preventDefault()
        setSaving(true)
        setNotice(null)
        try {
            const response = await axiosInstance.patch('/auth/profile', form)
            const saved = response.data?.user
            if (saved) {
                setProfile(saved)
                setDraft({ userId: saved.id, values: {} })
            }
            setNotice({ tone: 'success', title: 'Profile saved', body: 'Your account details are up to date.' })
        } catch (error) {
            setNotice({ tone: 'danger', title: 'Could not save profile', body: error.response?.data?.message ?? error.message ?? 'Please try again.' })
        } finally {
            setSaving(false)
        }
    }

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
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-base font-semibold text-content">Profile</h1>
                            <p className="mt-1 text-sm text-content-muted">Manage the details shown across Forge.</p>
                        </div>
                        {profile?.createdAt && <p className="text-xs text-content-subtle">Account created {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(profile.createdAt))}</p>}
                    </div>
                    {notice && <div className="mt-4"><Notice tone={notice.tone} title={notice.title} onDismiss={() => setNotice(null)}>{notice.body}</Notice></div>}
                    {form ? (
                        <form className="mt-5 space-y-4" onSubmit={saveProfile}>
                            <div className="flex items-center gap-4">
                                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-overlay text-lg font-semibold text-content">
                                    {initials}
                                    {form.avatarUrl && <img src={form.avatarUrl} alt="Profile avatar" className="absolute h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
                                </div>
                                <div className="min-w-0 flex-1 space-y-1.5">
                                    <Label htmlFor="profile-avatar">Profile picture URL</Label>
                                    <Input id="profile-avatar" type="url" value={form.avatarUrl} onChange={(event) => updateField('avatarUrl', event.target.value)} placeholder="https://example.com/photo.jpg" size="sm" />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5"><Label htmlFor="profile-full-name">Full name</Label><Input id="profile-full-name" value={form.fullName} onChange={(event) => updateField('fullName', event.target.value)} maxLength={100} size="sm" placeholder="Your name" /></div>
                                <div className="space-y-1.5"><Label htmlFor="profile-username">Username</Label><Input id="profile-username" value={form.username} onChange={(event) => updateField('username', event.target.value)} maxLength={40} required size="sm" /></div>
                                <div className="space-y-1.5"><Label htmlFor="profile-email">Email address</Label><Input id="profile-email" type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} required size="sm" /></div>
                                <div className="space-y-1.5"><Label htmlFor="profile-timezone">Timezone</Label><Input id="profile-timezone" value={form.timezone} onChange={(event) => updateField('timezone', event.target.value)} required size="sm" placeholder="Asia/Kolkata" /></div>
                            </div>
                            <div className="space-y-1.5"><Label htmlFor="profile-bio">Bio / Personal description</Label><textarea id="profile-bio" value={form.bio} onChange={(event) => updateField('bio', event.target.value)} maxLength={500} rows={3} placeholder="A little about you..." className="w-full rounded-control border border-border bg-surface-input px-3 py-2 text-sm text-content outline-none focus:border-primary focus:ring-2 focus:ring-primary-soft" /><p className="text-right text-[11px] text-content-subtle">{form.bio.length}/500</p></div>
                            <div className="flex justify-end"><Button variant="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</Button></div>
                        </form>
                    ) : <p className="mt-5 text-sm text-content-muted">Loading profile…</p>}
                </section>
                <section className="rounded-card border border-border bg-surface p-4 sm:p-5">
                    <div>
                        <h2 className="text-base font-semibold text-content">Appearance</h2>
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
