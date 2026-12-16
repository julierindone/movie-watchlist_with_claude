import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./search.js', () => ({
	resultsArray: [],
}));

vi.mock('./render.js', () => ({
	addDetailsToWatchlistItemError: vi.fn(),
	renderHtml: vi.fn(),
}));

vi.mock('./fetch.js', () => ({
	fetchFromImdbId: vi.fn(),
}));

vi.mock('./streamingFetch.js', () => ({
	fetchStreamingProviders: vi.fn(() => Promise.resolve([])),
}));

// Re-mocks './helpers.js' with the real getStoredPreference/setStoredPreference (via
// importOriginal), since handleAddTag/handleRemoveTag/handleRemoveAllTags call
// populateTagFilterOptions() internally, while getSpaceSaver and confirmRemoveFromWatchlist
// stay mocked.
vi.mock('./helpers.js', async (importOriginal) => {
	const actualHelpers = await importOriginal();
	return {
		...actualHelpers,
		getSpaceSaver: vi.fn(),
		confirmRemoveFromWatchlist: vi.fn(() => Promise.resolve(true)),
	};
});

import { renderHtml } from './render.js';
import { getSpaceSaver } from './helpers.js';
import {
	watchlistArray,
	handleNoteChange,
	handleAddTag,
	handleRemoveTag,
	handleRemoveAllTags,
	handleUserRatingChange,
} from './watchlist.js';

function createFullMovie(imdbID) {
	return {
		imdbID,
		title: 'Say Anything',
		genre: 'Comedy, Drama, Romance',
		watchlist: false,
	};
}

beforeEach(() => {
	watchlistArray.length = 0;
	vi.clearAllMocks();

	global.localStorage = {
		store: {},
		getItem: vi.fn(key => global.localStorage.store[key] ?? null),
		setItem: vi.fn((key, value) => { global.localStorage.store[key] = value; }),
	};
	global.document = {
		getElementById: vi.fn(() => null),
	};
});

describe('handleNoteChange', () => {
	it('trims and saves a new note onto the matching movie, then persists it for a normal call', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		const result = handleNoteChange('tt0098258', '  A cozy rewatch.  ');

		expect(watchlistArray[0].notes).toBe('A cozy rewatch.');
		expect(result).toBe('A cozy rewatch.');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(consoleSpy).toHaveBeenCalled();
		consoleSpy.mockRestore();
	});

	it('shows the space-saver error state and does not persist when no watchlist item matches the imdbID (empty/no-match result)', () => {
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		const result = handleNoteChange('tt9999999', 'Some note');

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(consoleErrorSpy).toHaveBeenCalled();
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		consoleErrorSpy.mockRestore();
	});

	it('propagates the error instead of finishing the update when persisting the note to localStorage fails', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		global.localStorage.setItem = vi.fn(() => { throw new Error('QuotaExceededError'); });

		expect(() => handleNoteChange('tt0098258', 'Some note')).toThrow();
	});

	it('throws for invalid input when called without note text at all', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);

		expect(() => handleNoteChange('tt0098258', undefined)).toThrow();
	});

	it('skips the write silently when the trimmed note is unchanged from the stored note', () => {
		const movie = createFullMovie('tt0098258');
		movie.notes = 'Already saved.';
		watchlistArray.push(movie);

		const result = handleNoteChange('tt0098258', 'Already saved.');

		expect(result).toBe('Already saved.');
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
	});

	it('returns the trimmed stored note (not null) when a whitespace-padded edit resolves to the same already-stored note', () => {
		const movie = createFullMovie('tt0098258');
		movie.notes = 'Already saved.';
		watchlistArray.push(movie);

		const result = handleNoteChange('tt0098258', '  Already saved.  ');

		expect(result).toBe('Already saved.');
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
	});

	it('writes and returns an empty string (not null) when an existing note is cleared to blank', () => {
		const movie = createFullMovie('tt0098258');
		movie.notes = 'Some old note.';
		watchlistArray.push(movie);

		const result = handleNoteChange('tt0098258', '   ');

		expect(result).toBe('');
		expect(watchlistArray[0].notes).toBe('');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
	});
});

describe('handleAddTag', () => {
	it('appends a new trimmed tag to the matching movie, persists, and re-renders for a normal call', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);

		handleAddTag('tt0098258', '  classic  ');

		expect(watchlistArray[0].tags).toEqual(['classic']);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
	});

	it('does not add a duplicate tag and does not persist when the tag already exists (empty/no-match result)', () => {
		const movie = createFullMovie('tt0098258');
		movie.tags = ['classic'];
		watchlistArray.push(movie);

		const result = handleAddTag('tt0098258', 'classic');

		expect(watchlistArray[0].tags).toEqual(['classic']);
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
	});

	it('shows the space-saver error state and does not persist when no watchlist item matches the imdbID', () => {
		const result = handleAddTag('tt9999999', 'classic');

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
	});

	it('propagates the error instead of finishing the update when persisting the new tag to localStorage fails', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		global.localStorage.setItem = vi.fn(() => { throw new Error('QuotaExceededError'); });

		expect(() => handleAddTag('tt0098258', 'classic')).toThrow();
	});

	it('throws for invalid input when called without tag text at all', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);

		expect(() => handleAddTag('tt0098258', undefined)).toThrow();
	});

	it('does not add a blank/whitespace-only tag (invalid input)', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);

		const result = handleAddTag('tt0098258', '   ');

		expect(watchlistArray[0].tags ?? []).toEqual([]);
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
	});
});

describe('handleRemoveTag', () => {
	it('removes the matching tag from the movie, persists, and re-renders for a normal call', () => {
		const movie = createFullMovie('tt0098258');
		movie.tags = ['classic', 'weekend'];
		watchlistArray.push(movie);

		handleRemoveTag('tt0098258', 'classic');

		expect(watchlistArray[0].tags).toEqual(['weekend']);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
	});

	it('leaves the tag list unchanged (but still persists) when the given tag is not present on the movie (empty/no-match result)', () => {
		const movie = createFullMovie('tt0098258');
		movie.tags = ['classic'];
		watchlistArray.push(movie);

		handleRemoveTag('tt0098258', 'not-a-real-tag');

		expect(watchlistArray[0].tags).toEqual(['classic']);
		expect(global.localStorage.setItem).toHaveBeenCalled();
	});

	it('shows the space-saver error state and does not persist when no watchlist item matches the imdbID', () => {
		const result = handleRemoveTag('tt9999999', 'classic');

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
	});

	it('propagates the error instead of finishing the update when persisting the tag removal to localStorage fails', () => {
		const movie = createFullMovie('tt0098258');
		movie.tags = ['classic'];
		watchlistArray.push(movie);
		global.localStorage.setItem = vi.fn(() => { throw new Error('QuotaExceededError'); });

		expect(() => handleRemoveTag('tt0098258', 'classic')).toThrow();
	});

	it('shows the space-saver error state without throwing for invalid input (missing imdbID and tag entirely)', () => {
		watchlistArray.push(createFullMovie('tt0098258'));

		const result = handleRemoveTag(undefined, undefined);

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(result).toBeNull();
	});
});

describe('handleRemoveAllTags', () => {
	it('clears all tags from the matching movie, persists, refreshes tag filter options, and re-renders for a normal call', () => {
		const movie = createFullMovie('tt0098258');
		movie.tags = ['classic', 'weekend'];
		watchlistArray.push(movie);
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		handleRemoveAllTags('tt0098258');

		expect(watchlistArray[0].tags).toEqual([]);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
		consoleSpy.mockRestore();
	});

	it('is a no-op (no persist/render) when the movie already has no tags (empty/missing result)', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);

		const result = handleRemoveAllTags('tt0098258');

		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		expect(renderHtml).not.toHaveBeenCalled();
	});

	it('shows the space-saver error state and does not persist when no watchlist item matches the imdbID', () => {
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		const result = handleRemoveAllTags('tt9999999');

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(consoleErrorSpy).toHaveBeenCalled();
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		consoleErrorSpy.mockRestore();
	});
});

describe('handleUserRatingChange', () => {
	it('sets a new rating on the matching movie, persists it, and re-renders for a normal call', () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		handleUserRatingChange('tt0098258', '7');

		expect(watchlistArray[0].userRating).toBe(7);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
		expect(consoleSpy).toHaveBeenCalled();
		consoleSpy.mockRestore();
	});

	it('clears the rating to null when the "remove" sentinel value is submitted', () => {
		const movie = createFullMovie('tt0098258');
		movie.userRating = 7;
		watchlistArray.push(movie);

		handleUserRatingChange('tt0098258', 'remove');

		expect(watchlistArray[0].userRating).toBeNull();
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
	});

	it('clears the rating to null when the blank ("") sentinel value is submitted', () => {
		const movie = createFullMovie('tt0098258');
		movie.userRating = 7;
		watchlistArray.push(movie);

		handleUserRatingChange('tt0098258', '');

		expect(watchlistArray[0].userRating).toBeNull();
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
	});

	it('shows the space-saver error state and does not persist when no watchlist item matches the imdbID (empty/no-match result)', () => {
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		const result = handleUserRatingChange('tt9999999', '7');

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(consoleErrorSpy).toHaveBeenCalled();
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		consoleErrorSpy.mockRestore();
	});

	it('skips the write silently when the submitted rating equals the already-stored rating', () => {
		const movie = createFullMovie('tt0098258');
		movie.userRating = 7;
		watchlistArray.push(movie);

		const result = handleUserRatingChange('tt0098258', '7');

		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		expect(renderHtml).not.toHaveBeenCalled();
	});
});
