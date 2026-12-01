import { useEffect, useState } from 'react'
import { ThemeContext } from './themeContext'

export function ThemeProvider({ children }) {
    const [theme, setTheme] = useState(() => {
        try {
            return localStorage.getItem('forge-theme') === 'light' ? 'light' : 'dark'
        } catch {
            return 'dark'
        }
    })

    useEffect(() => {
        document.documentElement.dataset.theme = theme
        try {
            localStorage.setItem('forge-theme', theme)
        } catch {
            // The selected theme still applies for this session when storage is unavailable.
        }
    }, [theme])

    const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark')

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    )
}
