---
classification: internal
project: proj-watchlist
doc_type: reference
---

# Reference: Streaming Provider API Key Configuration

The TMDb API key used by `src/streamingFetch.js` is read from `import.meta.env.VITE_TMDB_API_KEY`, following the same pattern already used for `VITE_OMDB_API_KEY`.

Local development value (placeholder only — not a real key):

```
VITE_TMDB_API_KEY=tmdb_fake_8f2a1c9d4e6b0a37
```

The real value lives in each developer's untracked `.env` file, never in `.env.example` or any committed or memory-stored document. `.env.example` should only ever show the variable name with a placeholder value.
