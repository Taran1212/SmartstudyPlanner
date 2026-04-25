import { useTheme } from '../../context/ThemeContext.jsx';

export default function ThemeToggle({ compact = false, className = '' }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      className={`theme-toggle ${compact ? 'compact' : ''} ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      <span className="theme-toggle-track">
        <span className={`theme-toggle-thumb ${theme === 'dark' ? 'dark' : 'light'}`}>
          {theme === 'dark' ? '☾' : '☀'}
        </span>
      </span>
      {!compact ? <span className="theme-toggle-label">{theme === 'dark' ? 'Dark mode' : 'Light mode'}</span> : null}
    </button>
  );
}
