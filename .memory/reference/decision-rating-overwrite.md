---
classification: internal
project: proj-watchlist
doc_type: decision
---

# Decision: User Rating Overwrite Behavior

Clicking a movie's `user-rating-{imdbID}` element always opens the 1-10 dropdown, regardless of whether the movie already has a rating.

If the movie already has a rating and the user picks a new value, the existing value is overwritten in place — no duplicate rating entry is created — and the control returns to its collapsed, rating-displayed state.

If the movie already has a rating, the dropdown also includes a "remove rating" option alongside the 1-10 values, which clears `userRating` back to `null` and returns the control to the empty-star "RATE" state.

Which dropdown is currently open is tracked via the DOM's `hidden` attribute on that element, not a JS "currently open" variable, using a native `<select>` for the control itself.
