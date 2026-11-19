---
classification: internal
project: proj-watchlist
doc_type: feature
---

# Feature: Genre, Tag, and Watched-Status Filters

The watchlist page narrows its list through three filter controls: a genre dropdown, a watched/unwatched toggle, and a tag filter.

Tags are entered as removable chips and filtered through a single-select dropdown. The tag filter AND-chains into the existing genre and watched-status filters rather than replacing them, so a user can combine "unwatched," a genre, and a tag in one pass.

All three filters operate purely on fields already present on the movie object at render time — no additional network fetch is triggered when a filter is applied, since the values being filtered on were set when the movie was added or last edited.
