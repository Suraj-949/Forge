import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../ThemeProvider'

const ThemeToggle = () => {
    const { theme, toggleTheme } = useTheme()
    const nextTheme = theme === 'dark' ? 'light' : 'dark'

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${nextTheme} theme`}
            title={`Switch to ${nextTheme} theme`}
            className="rounded-control p-1.5 text-content-muted transition hover:bg-surface-overlay hover:text-content"
        >
            {theme === 'dark'
                ? <Sun className="h-4 w-4" strokeWidth={1.8} />
                : <Moon className="h-4 w-4" strokeWidth={1.8} />}
        </button>
    )
}

export default ThemeToggle
