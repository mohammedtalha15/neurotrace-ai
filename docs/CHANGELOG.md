# Changelog

## Workspace recovery and interactive demo

- Added a public interactive demo with synthetic CT cases, fixture scores, an illustrative overlay and a report preview.
- Added direct dashboard actions for uploads, the case library and reports. A shared connection notice offers a retry and a link to the public demo when the API is offline.
- Hosted builds without an API URL return an explicit workspace-unavailable response for research API requests. Local builds retain the loopback API default.

## Interaction polish

- The header and workspace wordmarks load the homepage document. Activating the wordmark on the homepage resets the controls, scroll position and fragment.
- Refined desktop and mobile navigation, reduced-motion behavior, and cursor feedback. Added responsive launch arrows, methodology disclosures and CT toolbar tooltips.
- Made the overlay comparison track mouse and touch positions directly while keeping keyboard controls. Gave the demonstration panels a stable height when switching views.

## 2026-12-04

- Opened the landing hero around the existing brain art and added an editorial research introduction, original CT illustration, and interactive subtype schematic.
- Refined public navigation, reduced-motion interactions, the workspace dashboard palette, intake, score layout, and case report presentation.
- Made the saved report printable, corrected the direct demo link, and kept successfully validated cases separate when users choose another file.
- Scoped viewer and report state by case ID, repaired mobile navigation keyboard order, and added loading placeholders.
- Expanded browser coverage to six viewport sizes and recorded the repository, deployment and model findings. [Project audit](PROJECT_AUDIT.md) · [Testing](TESTING.md)
