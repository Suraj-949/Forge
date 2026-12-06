import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BellOff, AlertTriangle, Clock } from 'lucide-react'

const TONES = {
    danger: 'bg-danger',
    primary: 'bg-primary',
}

const MAX_STORED_DISMISSED_IDS = 500

const loadDismissedIds = (storageKey, legacyStorageKey) => {
    if (!storageKey) return new Set()

    try {
        let stored = localStorage.getItem(storageKey)
        if (stored === null && legacyStorageKey) {
            stored = localStorage.getItem(legacyStorageKey)
            if (stored !== null) {
                localStorage.setItem(storageKey, stored)
                localStorage.removeItem(legacyStorageKey)
            }
        }
        const ids = stored ? JSON.parse(stored) : []
        if (!Array.isArray(ids)) throw new Error('Stored notification state must be an array')
        return new Set(ids.filter((id) => typeof id === 'string').slice(-MAX_STORED_DISMISSED_IDS))
    } catch (error) {
        console.error('Could not load dismissed notification state.', error)
        return new Set()
    }
}

const saveDismissedIds = (storageKey, ids) => {
    if (!storageKey) return

    try {
        localStorage.setItem(storageKey, JSON.stringify([...ids].slice(-MAX_STORED_DISMISSED_IDS)))
    } catch (error) {
        console.error('Could not save dismissed notification state.', error)
    }
}

/*
 * Notification dropdown built from live task state, not a mock feed.
 *
 * The page passes overdue and due-today items derived from the same list the dashboard
 * already renders, so the bell's count can never disagree with what the tasks card
 * shows. Clicking an item deep-links to the task.
 */
const NotificationPanel = ({ items = [], userId }) => {
    const navigate = useNavigate()
    const [open, setOpen] = useState(false)
    const storageKey = userId ? `forge:notifications:dismissed:${userId}` : null
    const legacyStorageKey = userId ? `forge:notifications:seen:${userId}` : null
    const [dismissedIds, setDismissedIds] = useState(() => loadDismissedIds(storageKey, legacyStorageKey))
    const [removingIds, setRemovingIds] = useState(() => new Set())
    const rootRef = useRef(null)
    const removalTimersRef = useRef(new Map())
    const touchStartRef = useRef(null)
    const suppressClickRef = useRef(null)
    const suppressClickTimerRef = useRef(null)
    const visibleItems = items.filter((item) => !dismissedIds.has(item.id))
    const displayItems = items.filter((item) => !dismissedIds.has(item.id) || removingIds.has(item.id))
    const activeCount = visibleItems.length

    const dismissNotification = (id) => {
        if (dismissedIds.has(id)) return

        const nextDismissedIds = new Set([...dismissedIds, id].slice(-MAX_STORED_DISMISSED_IDS))
        setDismissedIds(nextDismissedIds)
        saveDismissedIds(storageKey, nextDismissedIds)
        setRemovingIds((current) => new Set([...current, id]))

        const existingTimer = removalTimersRef.current.get(id)
        if (existingTimer) window.clearTimeout(existingTimer)
        const timer = window.setTimeout(() => {
            setRemovingIds((current) => {
                const next = new Set(current)
                next.delete(id)
                return next
            })
            removalTimersRef.current.delete(id)
        }, 200)
        removalTimersRef.current.set(id, timer)
    }

    useEffect(() => () => {
        for (const timer of removalTimersRef.current.values()) window.clearTimeout(timer)
        window.clearTimeout(suppressClickTimerRef.current)
    }, [])

    useEffect(() => {
        if (!open) return

        const onPointerDown = (event) => {
            // Closes when the click lands outside the panel — a click on the bell itself
            // is handled by the button's own toggle.
            if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
        }

        const onKeyDown = (event) => {
            if (event.key === 'Escape') setOpen(false)
        }

        document.addEventListener('mousedown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)

        return () => {
            document.removeEventListener('mousedown', onPointerDown)
            document.removeEventListener('keydown', onKeyDown)
        }
    }, [open])

    return (
        <div ref={rootRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((current) => !current)}
                aria-label={`Notifications, ${activeCount} active`}
                aria-expanded={open}
                className="relative rounded-control border border-border bg-surface p-1.5 text-content-muted transition hover:border-border-strong hover:text-content"
            >
                <Bell
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? '-rotate-6' : 'rotate-0'}`}
                    strokeWidth={1.8}
                />

                <span
                    aria-hidden="true"
                    className={`absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold tabular-nums text-primary-contrast transition-all duration-150 ease-out ${
                        activeCount > 0 ? 'scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0'
                    }`}
                >
                    {activeCount}
                </span>
            </button>

            {open && (
                <div
                    role="menu"
                    aria-label="Notifications"
                    className="notification-panel-enter absolute right-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-card border border-border bg-surface shadow-2xl shadow-black/50"
                >
                    <div className="flex items-center justify-between border-b border-border px-3 py-2">
                        <span className="text-xs font-semibold text-content">Notifications</span>
                        <span className="text-[10px] tabular-nums text-content-subtle">
                            {activeCount} active
                        </span>
                    </div>

                    {displayItems.length === 0 ? (
                        <div className="px-3 py-6 text-center">
                            <BellOff
                                className="mx-auto h-4 w-4 text-content-subtle"
                                strokeWidth={1.8}
                            />
                            <p className="mt-2 text-xs text-content-subtle">
                                No active notifications.
                            </p>
                        </div>
                    ) : (
                        <ul className="max-h-72 overflow-y-auto">
                            {displayItems.map((item) => {
                                const isRemoving = removingIds.has(item.id)

                                return (
                                    <li
                                        key={item.id}
                                        className={`overflow-hidden transition-[max-height,opacity] duration-200 ease-out ${
                                            isRemoving ? 'max-h-0 opacity-0' : 'max-h-24 opacity-100'
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            role="menuitem"
                                            onTouchStart={(event) => {
                                                const touch = event.changedTouches[0]
                                                if (touch) {
                                                    touchStartRef.current = {
                                                        id: item.id,
                                                        x: touch.clientX,
                                                        y: touch.clientY,
                                                    }
                                                }
                                            }}
                                            onTouchEnd={(event) => {
                                                const start = touchStartRef.current
                                                const touch = event.changedTouches[0]
                                                touchStartRef.current = null
                                                if (!start || start.id !== item.id || !touch) return

                                                const deltaX = touch.clientX - start.x
                                                const deltaY = touch.clientY - start.y
                                                if (Math.abs(deltaX) < 60 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return

                                                suppressClickRef.current = item.id
                                                window.clearTimeout(suppressClickTimerRef.current)
                                                suppressClickTimerRef.current = window.setTimeout(() => {
                                                    suppressClickRef.current = null
                                                }, 500)
                                                dismissNotification(item.id)
                                            }}
                                            onClick={(event) => {
                                                if (suppressClickRef.current === item.id) {
                                                    event.preventDefault()
                                                    event.stopPropagation()
                                                    suppressClickRef.current = null
                                                    window.clearTimeout(suppressClickTimerRef.current)
                                                    return
                                                }
                                                dismissNotification(item.id)
                                                setOpen(false)
                                                navigate(item.to)
                                            }}
                                            className={`flex w-full touch-pan-y items-start gap-2.5 border-b border-border px-3 py-2.5 text-left transition-[transform,background-color] duration-150 ease-out last:border-b-0 hover:bg-surface-raised ${
                                                isRemoving ? '-translate-x-6' : ''
                                            }`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${TONES[item.tone] ?? TONES.primary}`}
                                            />
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-xs font-medium text-content">
                                                    {item.title}
                                                </span>
                                                <span className="mt-0.5 flex items-center gap-1 text-[10px] text-content-subtle">
                                                    {item.tone === 'danger' ? (
                                                        <AlertTriangle className="h-2.5 w-2.5" strokeWidth={2} />
                                                    ) : (
                                                        <Clock className="h-2.5 w-2.5" strokeWidth={2} />
                                                    )}
                                                    {item.body}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </div>
            )}
        </div>
    )
}

export default NotificationPanel
