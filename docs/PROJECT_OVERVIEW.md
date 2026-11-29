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

## Current implementation baseline (re-verify before relying on it)

The repository has previously been inspected and showed:

- FastAPI backend with SQLAlchemy and PostgreSQL.
- Redis configured for supporting background/cache workloads.
- Authentication routes for registration, login, refresh-token, and logout.
- A current-user profile route.
- Health endpoints.
- JWT access and refresh-cookie flow, Argon2id password hashing, refresh-token rotation, and same-origin checks on authentication mutations.
- A SQLAlchemy Resume model.
- No resume CRUD API routes in the inspected version.
- React 19 + TypeScript + Vite frontend, initially based on the Vite starter and subsequently being rebuilt.

This is a historical baseline, not a guarantee of the current branch. Inspect the repository before implementation and update this document when material functionality changes.

## Initial product delivery sequence

1. Frontend foundation and design system.
2. Registration, login, session restoration, and logout integrated with the existing backend.
3. Protected application shell and user dashboard.
4. Resume API contract and CRUD implementation.
5. Resume list, create/edit workflow, and preview.
6. ATS analysis pipeline tied to a job description.
7. PDF generation/export.
8. Browser E2E, integration tests, and CI enforcement.

Do not implement later-stage screens with fake persistence while earlier contracts remain incomplete.
