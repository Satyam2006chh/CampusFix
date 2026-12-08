import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      const scrollY = window.pageYOffset;
      const sections = document.querySelectorAll('section[id]');
      sections.forEach((sec) => {
        const offset = sec.offsetTop - 100;
        const height = sec.offsetHeight;
        const id = sec.getAttribute('id');
        if (scrollY >= offset && scrollY < offset + height) {
          setActiveSection(id);
        }
      });
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { href: '#home', id: 'home', label: 'Home' },
    { href: '#how', id: 'how', label: 'How it Works' },
    { href: '#features', id: 'features', label: 'Features' },
    { href: '#roles', id: 'roles', label: 'Roles' },
    { href: '#contact', id: 'contact', label: 'Contact' }
  ];

  return (
    <nav className={`navbar${scrolled ? ' scrolled' : ''}`} id="navbar">
      <div className="nav-container">
        <a href="#home" className="logo-wrap">
          <div className="logo-icon-svg">
            <svg width="32" height="32" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="40" height="40" rx="10" fill="#4f46e5" />
              <path
                d="M20 9L11 13V19C11 24.2 15 29.1 20 30.3C25 29.1 29 24.2 29 19V13L20 9Z"
                fill="white"
                fillOpacity="0.12"
                stroke="white"
                strokeWidth="1"
                strokeOpacity="0.3"
              />
              <path
                d="M23.5 14.5C22.1 13.1 20.1 12.7 18.3 13.5L20.8 16L19.5 17.3L17 14.8C16.2 16.6 16.6 18.6 18 20C19.2 21.2 20.9 21.6 22.5 21.1L25.5 24.1C25.9 24.5 26.5 24.5 26.9 24.1C27.3 23.7 27.3 23.1 26.9 22.7L23.9 19.7C24.4 18.1 24 16.4 23.5 14.5Z"
                fill="white"
              />
            </svg>
          </div>
          <span className="logo-text">
            Campus<span>Fix</span>
          </span>
        </a>

        <ul className={`nav-links${menuOpen ? ' open' : ''}`} id="navLinks">
          {navItems.map((item) => (
            <li key={item.id}>
              <a
                href={item.href}
                className="nav-link"
                style={activeSection === item.id ? { color: '#6c63ff' } : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="nav-actions">
          <ThemeToggle id="themeBtn" />
          <Link to="/login" className="btn-login">
            Login →
          </Link>
          <button
            className="hamburger"
            id="hamburger"
            aria-label="Toggle menu"
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>
    </nav>
  );
}
