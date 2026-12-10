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
- Login and registration at `/login` and `/register`; authenticated users are
  redirected to the dashboard.
- A protected resume dashboard at `/dashboard` with resume creation,
  JSON import/export, search, sorting, view selection, rename, duplicate, and
  delete actions.
- A protected editor at `/resume/:id` with autosave, three templates
  (Minimal ATS, Professional, Technical), resume section editing, rich-text
  fields, synchronized Form/JSON editing, and PDF export.
- A protected resume import review page at `/resumes/imports/:importId/review`
  with PDF/DOCX import parsing, grouped extraction review, per-section editing,
  skill badges, experience/education entries, metadata classification,
  autosave, confirmation, and PATCH persistence.
- A protected account page at `/profile` for editing the full name, choosing a
  persisted appearance preference (light/dark/system), changing the password,
  and signing out.
- A protected session-management page at `/session` for inspecting the current
  user, refreshing the session, and signing out.

The backend exposes authentication, profile updates, direct password change,
appearance preferences, the database-backed template registry, authenticated
resume CRUD with canonical schema validation, and authenticated PDF export.
Resume reads and writes are scoped to the current user.

**Not yet in scope:**

- ATS analysis (the analysis router is not mounted).
- Version history and sharing/review links.
- Email-based password reset.

Do not describe planned product capabilities as implemented. Later phases will be defined separately.
