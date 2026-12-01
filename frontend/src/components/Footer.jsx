import React from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_LABEL,
  CATALOG_90296_URL,
  GODL_GAZETTE_URL,
  GODL_LICENSE_URL,
  SCOPE_NOTE,
} from '../content/site.js';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-copy">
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
        <div className="footer-links">
          <Link to="/playground">Playground</Link>
          <Link to="/docs">API Docs</Link>
          <Link to="/guides">Guides</Link>
          <Link to="/status">Provenance</Link>
        </div>
      </div>
    </footer>
  );
}
