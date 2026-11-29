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

The current frontend scope is strictly Phase 1:

- Public landing page at `/`.
- Login at `/login`.
- Registration at `/register`.
- Authentication and session management using the existing FastAPI auth contract.

A temporary authenticated-only placeholder at `/session` exists solely to complete post-login redirect, session-restoration, logout, and protected-route checks. It is not a dashboard or product workspace.

**Not yet in scope:**

- Dashboard.
- Resume management.
- Resume editor.
- ATS analysis.
- PDF export.
- Profile management.

The backend still contains authentication plus existing resume, analysis, and related infrastructure. Those modules are retained, not redesigned, and are not exposed by the Phase 1 frontend. Backend source remains authoritative for the API contract.

Do not describe planned product capabilities as implemented. Later phases will be defined separately.
