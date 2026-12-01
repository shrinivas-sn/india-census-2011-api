import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container page-stack not-found">
      <h1>Page not found</h1>
      <p className="hero-lead">
        This portal route does not exist. Use the Atlas Explorer, API Playground, or Documentation to query India
        Census 2011 demographics.
      </p>
      <div className="hero-actions">
        <Link to="/" className="btn btn-primary">
          Go to Atlas Explorer
        </Link>
        <Link to="/docs" className="btn btn-secondary">
          View API Docs
        </Link>
      </div>
    </div>
  );
}
