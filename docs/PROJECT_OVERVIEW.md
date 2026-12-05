# Resumate — Project Overview

## Product

Resumate is an AI-powered resume and career platform. Its intended direction includes job-description-aware ATS analysis, resume improvement suggestions, multiple resume templates, resume editing, and PDF export.

The product must evaluate resumes against a supplied job description rather than presenting a generic score as meaningful ATS analysis.

## Product principles

- Help users create and improve resumes for specific roles.
- Make suggestions explainable and actionable.
- Preserve user control over resume content.
- Keep personal documents private and access-controlled.
- Distinguish implemented functionality from planned functionality.
- Prefer a reliable modular monolith over premature microservices.

## Current implementation status

The current frontend includes:

- A public landing page at `/`.
- Login and registration at `/login` and `/register`.
- A protected resume dashboard at `/dashboard` with resume creation,
  JSON import/export, search, sorting, view selection, rename, duplicate, and
  delete actions.
- A protected editor at `/resume/:id` with autosave, two templates, resume
  section editing, rich-text fields, and PDF export.
- A temporary authenticated session check at `/session`.

The backend exposes authentication, the current-user read endpoint,
authenticated resume CRUD, and authenticated PDF export. Resume reads and writes
are scoped to the current user.

**Not yet in scope:**

- ATS analysis (the analysis router is not mounted).
- Version history and sharing/review links.
- Profile editing (only `GET /users/me` is exposed).

Do not describe planned product capabilities as implemented. Later phases will be defined separately.
