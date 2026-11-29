# Resumate — Frontend and Design Guidelines

## Current scope

The frontend currently implements only the public landing page, login, registration, and authentication/session management. Dashboard, resume management, resume editor, ATS analysis, PDF export, and profile management are not yet in scope. Do not add navigation, routes, or UI that imply those features are available.

## Visual direction

Create a premium, focused productivity application. It should feel intentional and trustworthy rather than like a generic AI dashboard.

- Strong typography and clear hierarchy.
- Consistent spacing, radii, borders, and elevation.
- Restrained color palette with accessible contrast.
- Responsive desktop, tablet, and mobile layouts.
- Subtle motion only when it communicates state or improves usability.
- Support dark mode or a coherent dark-first theme.
- Avoid excessive gradients, glassmorphism, giant empty hero areas, and decorative charts without real data.
- Use Lucide icons consistently where icons are needed.

## UX states

Every data-driven screen should account for:

- Initial loading.
- Empty state.
- Success state.
- Validation errors.
- Unauthorized/expired session.
- Network failure.
- Server failure.
- Disabled/submitting controls.

Do not use fake data in production-facing screens unless it is clearly identified as sample/demo content.

## Accessibility

- Use semantic HTML.
- Associate labels with form controls.
- Ensure keyboard navigation and visible focus states.
- Provide accessible names for icon-only controls.
- Do not communicate status using color alone.
- Respect reduced-motion preferences.

## Component and code practices

- Prefer reusable components when patterns repeat.
- Keep page-level orchestration separate from low-level UI.
- Use TypeScript types for API request/response data.
- Keep API calls out of presentational components where practical.
- Avoid giant single-file components.
- Avoid unnecessary state libraries and dependencies.
- Do not add a design system dependency without a clear benefit.

## Forms

- Validate required fields and basic formats client-side for usability.
- Treat backend validation as authoritative.
- Show field-level errors when the API contract provides enough information.
- Prevent accidental duplicate submissions.
- Keep password handling transient; never persist plaintext passwords.

## Responsive behavior

Test at narrow mobile width, tablet width, and desktop width. Landing navigation, authentication forms, and the temporary session page must remain usable without horizontal overflow.
