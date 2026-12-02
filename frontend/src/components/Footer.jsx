import React from 'react';
import { Link } from 'react-router-dom';
import identity from '../content/identity.json';
import {
  AUTHORITY_LABEL,
  CATALOG_90296_URL,
  GODL_GAZETTE_URL,
  GODL_LICENSE_URL,
  SCOPE_NOTE,
} from '../content/site.js';

export default function Footer() {
  const { person, project } = identity;
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-grid">
          <div className="footer-meta">
            <p className="footer-builder">
              Built and maintained by <a href={person.url}>{person.name}</a>
            </p>
            <p className="footer-attribution">
              Source:{' '}
              <a href={CATALOG_90296_URL} target="_blank" rel="noopener noreferrer">
                {AUTHORITY_LABEL}
              </a>{' '}
              —{' '}
              <a href={GODL_LICENSE_URL} target="_blank" rel="noopener noreferrer">
                Government Open Data License - India (GODL)
              </a>{' '}
              (
              <a href={GODL_GAZETTE_URL} target="_blank" rel="noopener noreferrer">
                Gazette PDF
              </a>
              ).
            </p>
            <p className="footer-disclaimer">{SCOPE_NOTE}</p>
          </div>

          <nav className="footer-nav" aria-label="Footer navigation">
            <p className="footer-nav-heading">Resources</p>
            <ul className="footer-nav-list">
              <li>
                <Link to="/about">About &amp; contact</Link>
              </li>
              <li>
                <Link to="/playground">Playground</Link>
              </li>
              <li>
                <Link to="/docs">API Docs</Link>
              </li>
              <li>
                <Link to="/guides">Guides</Link>
              </li>
              <li>
                <Link to="/status">Provenance</Link>
              </li>
              <li>
                <a href={project.repo} target="_blank" rel="noopener noreferrer">
                  Source on GitHub
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
