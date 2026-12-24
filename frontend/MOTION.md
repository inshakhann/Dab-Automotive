# Shared UI changes

Run `npm.cmd run dev -- --webpack -H 127.0.0.1 -p 3100` in `frontend` and open [the showcase](http://127.0.0.1:3100/design). It uses labeled samples. The role menu affects only the demonstration.

| Files | Changes |
| --- | --- |
| `components/motion.tsx`, `components/record-table.tsx` | Reusable entrances, counters, metric cards, semantic tables and shared in-place detail transitions. |
| `components/shells.tsx`, `components/controls.tsx`, `components/feedback.tsx` | Collapsing rail, animated native dialogs, slide confirmation, loading states and shimmer. |
| `app/showcase.tsx`, `app/motion-sample.tsx` | Sample trends, service queue, detail and control demonstrations. |
| `app/ui.tsx`, `app/overview.tsx`, `app/workshop.tsx` | Shared list entrances, tables for flat record collections, numeric KPIs and repair connection status. |
| `app/layout.tsx`, `app/motion.css`, `app/application.css`, `app/theme.css`, `app/layout.css` | Global motion styles, responsive sizing, interaction states, focus and reduced motion. The newer brief sets the glow to 16px, superseding the 24px value in DESIGN.md. |
| `tests/browser.mjs` | Chrome checks for keyboard and drag controls, focus return, reduced motion, size and animated layout at 360, 768 and 1280px. |

Use Enter or Space on the slide control, click it, or drag the thumb at least 90% of the track. All paths require explicit confirmation. Escape cancels. Tab and Shift+Tab stay inside the dialog. In the queue, open a job and press Escape to return focus to the same row.

For production validation, run `npm.cmd run typecheck`, `npm.cmd test` and `npm.cmd run build`. Start the build with `npm.cmd run start -- -H 127.0.0.1 -p 3100` and run `npm.cmd run test:browser` in another frontend terminal with Chrome installed.
