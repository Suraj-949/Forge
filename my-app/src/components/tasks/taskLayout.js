// Shared task row and heading layout values live outside React component modules so
// Fast Refresh can safely update each component without reloading the page.
export const GRID =
    'grid grid-cols-[28px_minmax(0,1fr)_84px_112px_128px_84px] items-center gap-3'

export const COLUMNS = [
    { key: 'check', label: '', className: 'justify-self-center' },
    { key: 'task', label: 'Task & Context', className: '' },
    { key: 'priority', label: 'Priority', className: '' },
    { key: 'status', label: 'Status', className: '' },
    { key: 'due', label: 'Due Date', className: '' },
]
