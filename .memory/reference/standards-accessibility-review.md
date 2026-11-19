---
classification: internal
project: proj-watchlist
doc_type: standard
---

# Standard: Keyboard Accessibility Review Checklist

Applies to every new interactive control added to the watchlist page (rating dropdown, filter controls, provider badges if they become clickable).

- Every interactive element must be reachable via Tab in a sensible order and operable with Enter/Space, not only mouse click.
- A dropdown that opens on click must also open on Enter/Space when the trigger element has focus.
- A dropdown must be closeable via Escape, in addition to clicking outside it or re-toggling.
- Visual state changes (rating selected, filter applied) must not rely on color alone to convey meaning.
- Use semantic HTML elements (`<select>`, `<button>`) over ARIA-widget reimplementations wherever the native element covers the needed behavior — "no ARIA is better than bad ARIA."

This checklist is the standard the Reviewer applies before approving any PRD's "keyboard-accessible" acceptance criterion as met.
