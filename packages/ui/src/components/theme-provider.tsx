import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '../lib/cn';

const THEME_STORAGE_KEY = 'ury_theme_mode';
const LEGACY_THEME_STORAGE_KEY = 'ury_kds_dark_mode';

interface ThemeContextValue {
  darkMode: boolean;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredTheme(): boolean {
  try {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (storedTheme !== null) return storedTheme === '1';
    return localStorage.getItem(LEGACY_THEME_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [darkMode, setDarkMode] = useState(readStoredTheme);
  const toggleDarkMode = useCallback(() => setDarkMode((current) => !current), []);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';

    try {
      const storedValue = darkMode ? '1' : '0';
      localStorage.setItem(THEME_STORAGE_KEY, storedValue);
      localStorage.setItem(LEGACY_THEME_STORAGE_KEY, storedValue);
    } catch {
      // The current page still changes theme when persistent storage is unavailable.
    }
  }, [darkMode]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === LEGACY_THEME_STORAGE_KEY) {
        setDarkMode(readStoredTheme());
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return (
    <ThemeContext.Provider value={{ darkMode, toggleDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export function ThemeToggle({ className }: { className?: string }) {
  const { darkMode, toggleDarkMode } = useTheme();
  const label = darkMode ? 'Ativar modo claro' : 'Ativar modo escuro';

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={darkMode}
      title={label}
      onClick={toggleDarkMode}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-input bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background sm:h-10 sm:w-10',
        className,
      )}
    >
      {darkMode ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
