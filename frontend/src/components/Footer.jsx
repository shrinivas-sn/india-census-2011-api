import React from 'react';
import { Link } from 'react-router-dom';
import identity from '../content/identity.json';
import {
  AUTHORITY_LABEL,
  CATALOG_90296_URL,
  GODL_GAZETTE_URL,
  GODL_LICENSE_URL,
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
          </div>

          <nav className="footer-nav" aria-label="Footer navigation">
            <Link to="/about">About &amp; contact</Link>
            <a href={project.repo} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
