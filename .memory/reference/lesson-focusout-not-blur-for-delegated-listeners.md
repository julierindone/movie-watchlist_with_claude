---
classification: internal
project: proj-lessons
doc_type: debugging
---

# Lesson: Delegated Focus Listeners Need `focusout`, Not `blur`

Why focusout instead of blur? The note-persistence listener (decision-004) uses focusout, not blur, because blur does not bubble to a delegated listener on document.

**What happened:** Note-persistence (decision-004) needed to follow this app's existing pattern of a single delegated listener on `document`, rather than one listener per card. The natural first choice, `blur`, would have silently never fired for that pattern — `blur` does not bubble, so a listener attached higher up the DOM than the element losing focus never sees the event.

**What was learned:** Event-delegation only works for events that bubble. `blur` and `focus` do not; their bubbling counterparts, `focusout` and `focusin`, do. This is easy to get wrong because the non-delegated, element-level case (`el.addEventListener('blur', ...)`) works fine with either naming assumption in isolation, so the bug only shows up once delegation is introduced.

**How to apply:** Before wiring any new delegated listener in this app for a focus-related interaction, confirm the event bubbles. `focusout`/`focusin` are required wherever the listener lives above the element (this app's standard pattern); `blur`/`focus` only work attached directly to the element itself, which would break the one-listener-on-`document` convention this project otherwise follows throughout `index.js`.
