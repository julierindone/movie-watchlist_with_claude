---
classification: internal
project: proj-watchlist
doc_type: feature
---

# Feature: 10-Star User Rating

Users rate a watched movie on a 1-10 scale via a dropdown anchored to a star icon on its watchlist card. An unrated movie shows an empty star and the word "RATE"; a rated movie shows a filled star with the chosen value to its right.

The control lives inside a new `div.ratings`, the first child of the card's `div.watchlist-rating` element, alongside the existing `<p id="rating-{imdbID}">` OMDb rating text.

`userRating` is stored on the movie object with an initial value of `null`, following the same colocated-field convention as `watched` and `notes`.

Watchlist sort options include "user rating," ordering highest to lowest with unrated movies placed last.
