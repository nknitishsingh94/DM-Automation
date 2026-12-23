import React from 'react';
import { ArrowLeft, Menu as MenuIcon, Moon, Sun, Zap, ShieldAlert, Loader2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Compact, fixed-position workspace navbar shared across all automation editors.
 * Fits cleanly alongside the main app sidebar without spanning full-screen or scrolling away.
 */
export default function EditorNavbar({
  onBack,
  title,
  onTitleChange,
  titlePlaceholder = 'Untitled Automation',
  badge = null,
  showModerationLogs = false,
  onOpenModerationLogs,
  primaryLabel = 'Save',
  onPrimaryClick,
  primaryDisabled = false,
  primaryLoading = false,
  extraRight = null,
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="editor-navbar">
      <div className="editor-navbar-left">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('open-mobile-sidebar'))}
          className="mobile-show editor-nav-icon-btn"
          aria-label="Open navigation menu"
          title="Menu"
        >
          <MenuIcon size={18} />
        </button>

        <button
          type="button"
          onClick={onBack}
          className="editor-nav-back-btn"
          title="Go Back"
          aria-label="Go Back"
        >
          <ArrowLeft size={16} />
          <span className="mobile-hide">Back</span>
        </button>

        <div className="editor-nav-divider" />

        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange?.(e.target.value)}
          placeholder={titlePlaceholder}
          className="editor-nav-title-input"
          aria-label="Automation name"
        />

        {badge}
      </div>

      <div className="editor-navbar-right">
        {extraRight}

        {showModerationLogs && (
          <button
            type="button"
            onClick={onOpenModerationLogs}
            className="editor-nav-shield-btn"
            title="View hidden comments & shield logs"
          >
            <ShieldAlert size={14} />
            <span className="mobile-hide">Shield Logs</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="editor-nav-icon-btn"
          title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          aria-label="Toggle color theme"
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>

        <button
          type="button"
          onClick={onPrimaryClick}
          disabled={primaryDisabled || primaryLoading}
          className="editor-nav-primary-btn"
        >
          {primaryLoading ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Zap size={14} fill="currentColor" />
          )}
          <span>{primaryLabel}</span>
        </button>
      </div>
    </header>
  );
}
