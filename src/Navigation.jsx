import { Link as ScrollLink } from 'react-scroll';
import { Link, useLocation } from 'react-router-dom';
import './Navigation.css';
import { useState, useEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMenu, FiX, FiFileText, FiSun, FiMoon, FiSearch } from 'react-icons/fi';
import { RESUME_URL, BAR_HEIGHT, navLinks, isMac } from './site';
import { hasWriting } from './blog/posts';
import CommandPalette from './components/CommandPalette.jsx';
import useActiveSection from './useActiveSection';

// Browser chrome colours (meta theme-color), matching --bg-darker in each theme.
const THEME_COLORS = { light: '#f3f3f0', dark: '#000000' };

// Pages listed in the mobile menu away from the home page.
const pageLinks = [
    { name: 'Home', to: '/' },
    ...(hasWriting ? [{ name: 'Writing', to: '/blog' }] : []),
];

function Navigation() {
    const { pathname } = useLocation();
    const onHome = pathname === '/';
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'light');
    const [paletteOpen, setPaletteOpen] = useState(false);
    // On desktop the home page's intro panel has its own section nav; this tracks it for the mobile menu.
    const activeSection = useActiveSection(onHome && isMobileOpen);

    // `origin` is the element the reveal circle grows from; defaults to the viewport centre.
    const toggleTheme = useCallback((origin) => {
        const next = theme === 'dark' ? 'light' : 'dark';
        const apply = () => {
            flushSync(() => setTheme(next));
            document.documentElement.setAttribute('data-theme', next);
            document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', THEME_COLORS[next]));
            localStorage.setItem('theme', next);
        };

        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!document.startViewTransition || reduceMotion) {
            apply();
            return;
        }

        // Reveal the new theme as a circle growing out of the origin.
        const rect = origin?.getBoundingClientRect();
        const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
        const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
        const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

        document.startViewTransition(apply).ready.then(() => {
            document.documentElement.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
            );
        });
    }, [theme]);

    useEffect(() => setIsMobileOpen(false), [pathname]);

    const sectionLink = (link, onClick) => (
        <ScrollLink
            key={link.name}
            to={link.to}
            href={`#${link.to}`}
            smooth={true}
            duration={500}
            offset={-BAR_HEIGHT}
            onClick={onClick}
            className={`nav-item ${activeSection === link.to ? 'active' : ''}`}
        >
            <span className="nav-label">{link.name}</span>
        </ScrollLink>
    );

    const pageLink = (link) => (
        <Link
            key={link.name}
            to={link.to}
            className={`nav-item ${pathname === link.to ? 'active' : ''}`}
        >
            <span className="nav-label">{link.name}</span>
        </Link>
    );

    // The name in the bar leads home; on the home page it scrolls back to the top.
    const brand = (
        <>
            <span className="bar-pixel" aria-hidden="true" />
            Tushar Jindal
        </>
    );
    const brandLink = onHome ? (
        <ScrollLink to="about" href="#about" smooth={true} duration={500} offset={-BAR_HEIGHT} className="bar-brand">{brand}</ScrollLink>
    ) : (
        <Link to="/" className="bar-brand">{brand}</Link>
    );

    return (
        <>
            {/* One bar across the top of the frame, like a window's title bar */}
            <header className="site-bar desktop-only">
                <div className="site-bar-inner">
                    {brandLink}
                    {hasWriting && (
                        <nav className="bar-links" aria-label="Pages">
                            <Link to="/blog" className={`bar-link ${pathname.startsWith('/blog') ? 'active' : ''}`}>
                                Writing
                            </Link>
                        </nav>
                    )}
                    <button
                        type="button"
                        className="palette-trigger"
                        onClick={() => setPaletteOpen(true)}
                        aria-label="Open command palette"
                    >
                        <FiSearch aria-hidden="true" />
                        <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
                    </button>
                    <button className="theme-toggle" onClick={(e) => toggleTheme(e.currentTarget)} aria-label="Toggle theme">
                        {theme === 'dark' ? <FiSun /> : <FiMoon />}
                    </button>
                    <a href={RESUME_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary bar-resume">
                        <FiFileText aria-hidden="true" />
                        Resume
                    </a>
                </div>
            </header>

            {/* Mobile nav */}
            <div className="mobile-nav-bar">
                {brandLink}
                <button className="theme-toggle" onClick={() => setPaletteOpen(true)} aria-label="Open command palette">
                    <FiSearch />
                </button>
                <button className="theme-toggle" onClick={(e) => toggleTheme(e.currentTarget)} aria-label="Toggle theme">
                    {theme === 'dark' ? <FiSun /> : <FiMoon />}
                </button>
                <button
                    className="mobile-toggle"
                    onClick={() => setIsMobileOpen(!isMobileOpen)}
                    aria-label="Toggle menu"
                >
                    {isMobileOpen ? <FiX /> : <FiMenu />}
                </button>
            </div>

            <AnimatePresence>
                {isMobileOpen && (
                    <motion.div
                        className="mobile-menu"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        <div className="nav-items mobile">
                            {onHome
                                ? navLinks.map((link) => sectionLink(link, () => setIsMobileOpen(false)))
                                : pageLinks.map(pageLink)}
                            <a
                                href={RESUME_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="nav-item"
                                onClick={() => setIsMobileOpen(false)}
                            >
                                <FiFileText style={{ marginRight: 6 }} />
                                <span className="nav-label">Resume</span>
                            </a>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <CommandPalette
                open={paletteOpen}
                setOpen={setPaletteOpen}
                theme={theme}
                onToggleTheme={toggleTheme}
            />
        </>
    );
}

export default Navigation;
