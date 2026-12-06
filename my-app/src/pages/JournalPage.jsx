import { useNavigate, useParams } from 'react-router-dom'
import { addLocalDaysKey, formatDateKey } from '../utils/dates'
import PageEditor from '../components/pages/PageEditor'
import Button from '../components/ui/Button'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const JournalPage = () => {
    const { date: routeDate } = useParams()
    const navigate = useNavigate()
    const today = formatDateKey(new Date())
    const date = routeDate && /^\d{4}-\d{2}-\d{2}$/.test(routeDate) ? routeDate : today
    const label = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    })

    return (
        <div className="mx-auto max-w-5xl">
            <header className="mb-4 flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                    <h1 className="text-xl font-semibold tracking-tight text-content">Journal</h1>
                    <p className="mt-1 text-sm text-content-subtle">{label}</p>
                </div>
                <Button aria-label="Previous day" onClick={() => navigate(`/journal/${addLocalDaysKey(date, -1)}`)}>
                    <ChevronLeft className="h-4 w-4" />
                </Button>
                <input
                    type="date"
                    aria-label="Choose journal date"
                    value={date}
                    max={today}
                    onChange={(event) => {
                        if (event.target.value) navigate(`/journal/${event.target.value}`)
                    }}
                    className="h-8 rounded-control border border-border bg-surface-input px-2 text-xs text-content"
                />
                <Button aria-label="Next day" disabled={date >= today} onClick={() => navigate(`/journal/${addLocalDaysKey(date, 1)}`)}>
                    <ChevronRight className="h-4 w-4" />
                </Button>
                {date !== today && (
                    <Button onClick={() => navigate(`/journal/${today}`)}>Today</Button>
                )}
            </header>
            <PageEditor journalDate={date} />
        </div>
    )
}

export default JournalPage
