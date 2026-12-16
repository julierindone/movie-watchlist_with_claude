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
// importOriginal) so filter preference persistence runs for real against the fake
// localStorage below, while getSpaceSaver and confirmRemoveFromWatchlist stay mocked.
vi.mock('./helpers.js', async (importOriginal) => {
	const actualHelpers = await importOriginal();
	return {
		...actualHelpers,
		getSpaceSaver: vi.fn(),
		confirmRemoveFromWatchlist: vi.fn(() => Promise.resolve(true)),
	};
});

import { renderHtml } from './render.js';
import {
	watchlistArray,
	getStoredGenreFilter,
	handleFilterChange,
	getStoredWatchedFilter,
	handleWatchedFilterChange,
	getFilteredWatchlistArray,
	populateGenreFilterOptions,
	getStoredTagFilter,
	handleTagFilterChange,
	populateTagFilterOptions,
	getStoredStreamingFilter,
	handleStreamingFilterChange,
	handleClearAllFiltersClick,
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

describe('getStoredGenreFilter', () => {
	it('returns the previously saved genre for a normal call', () => {
		global.localStorage.store.watchlistGenreFilter = 'Comedy';

		expect(getStoredGenreFilter()).toBe('Comedy');
	});

	it('defaults to "all" when no genre filter has been saved yet (empty/no-match result)', () => {
		expect(getStoredGenreFilter()).toBe('all');
	});

	it('propagates the error when localStorage throws on read', () => {
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => getStoredGenreFilter()).toThrow();
	});

	it('returns an invalid/no-longer-existing genre string as-is without validating it against the watchlist', () => {
		global.localStorage.store.watchlistGenreFilter = 'NotARealGenre';

		expect(getStoredGenreFilter()).toBe('NotARealGenre');
	});
});

describe('handleFilterChange', () => {
	it('persists the chosen genre filter and re-renders for a normal call', () => {
		handleFilterChange('Comedy');

		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistGenreFilter', 'Comedy');
		expect(renderHtml).toHaveBeenCalled();
		expect(getStoredGenreFilter()).toBe('Comedy');
	});

	it('persists "all" the same way when the reset/"All Genres" option is chosen', () => {
		handleFilterChange('all');

		expect(getStoredGenreFilter()).toBe('all');
	});

	it('propagates the error when persisting the genre filter to localStorage fails', () => {
		global.localStorage.setItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => handleFilterChange('Comedy')).toThrow();
	});

	it('stores and returns an invalid genre value without validating it against real genres', () => {
		handleFilterChange(12345);

		expect(getStoredGenreFilter()).toBe(12345);
	});
});

describe('getStoredWatchedFilter', () => {
	it('returns the previously saved watched-status filter for a normal call', () => {
		global.localStorage.store.watchlistWatchedFilter = 'watched';

		expect(getStoredWatchedFilter()).toBe('watched');
	});

	it('defaults to "all" when no watched filter has been saved yet (empty/no-match result)', () => {
		expect(getStoredWatchedFilter()).toBe('all');
	});

	it('propagates the error when localStorage throws on read', () => {
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => getStoredWatchedFilter()).toThrow();
	});

	it('returns an invalid/unrecognized filter value as-is without validating it', () => {
		global.localStorage.store.watchlistWatchedFilter = 'not-a-real-status';

		expect(getStoredWatchedFilter()).toBe('not-a-real-status');
	});
});

describe('handleWatchedFilterChange', () => {
	it('persists the chosen watched-status filter and re-renders for a normal call', () => {
		handleWatchedFilterChange('unwatched');

		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistWatchedFilter', 'unwatched');
		expect(renderHtml).toHaveBeenCalled();
		expect(getStoredWatchedFilter()).toBe('unwatched');
	});

	it('persists "all" the same way when the reset/no-filter option is chosen', () => {
		handleWatchedFilterChange('all');

		expect(getStoredWatchedFilter()).toBe('all');
	});

	it('propagates the error when persisting the watched filter to localStorage fails', () => {
		global.localStorage.setItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => handleWatchedFilterChange('watched')).toThrow();
	});

	it('stores and returns an invalid/unrecognized value without validating it', () => {
		handleWatchedFilterChange('sideways');

		expect(getStoredWatchedFilter()).toBe('sideways');
	});
});

describe('getFilteredWatchlistArray', () => {
	function fakeMovie(imdbID, genre, watched) {
		return { imdbID, genre, watched, title: imdbID };
	}

	it('returns only movies matching both the saved genre and watched filters for a normal call', () => {
		watchlistArray.push(
			fakeMovie('tt1', 'Comedy', true),
			fakeMovie('tt2', 'Drama', true),
			fakeMovie('tt3', 'Comedy', false)
		);
		global.localStorage.store.watchlistGenreFilter = 'Comedy';
		global.localStorage.store.watchlistWatchedFilter = 'watched';

		const filtered = getFilteredWatchlistArray();

		expect(filtered.map(m => m.imdbID)).toEqual(['tt1']);
	});

	it('returns an empty array when nothing in the watchlist matches the combined filters (empty/no-match result)', () => {
		watchlistArray.push(fakeMovie('tt1', 'Comedy', true));
		global.localStorage.store.watchlistGenreFilter = 'Horror';

		const filtered = getFilteredWatchlistArray();

		expect(filtered).toEqual([]);
	});

	it('propagates the error when reading the saved filters from localStorage fails', () => {
		watchlistArray.push(fakeMovie('tt1', 'Comedy', true));
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => getFilteredWatchlistArray()).toThrow();
	});

	it('excludes a watchlist entry with a missing/invalid genre value when a specific genre filter is active (invalid input)', () => {
		watchlistArray.push(fakeMovie('tt1', undefined, true));
		global.localStorage.store.watchlistGenreFilter = 'Comedy';

		const filtered = getFilteredWatchlistArray();

		expect(filtered).toEqual([]);
	});

	it('returns only movies matching the saved tag filter for a normal call', () => {
		watchlistArray.push(
			{ ...fakeMovie('tt1', 'Comedy', true), tags: ['classic'] },
			{ ...fakeMovie('tt2', 'Drama', true), tags: ['weekend'] }
		);
		global.localStorage.store.watchlistTagFilter = 'classic';

		const filtered = getFilteredWatchlistArray();

		expect(filtered.map(m => m.imdbID)).toEqual(['tt1']);
	});

	it('excludes a watchlist entry with no tags array at all when a specific tag filter is active (invalid/missing input)', () => {
		watchlistArray.push(fakeMovie('tt1', 'Comedy', true));
		global.localStorage.store.watchlistTagFilter = 'classic';

		const filtered = getFilteredWatchlistArray();

		expect(filtered).toEqual([]);
	});

	it('returns only movies with at least one streaming provider when the streaming filter is active', () => {
		watchlistArray.push(
			{ ...fakeMovie('tt1', 'Comedy', true), streamingProviders: ['Netflix'] },
			{ ...fakeMovie('tt2', 'Drama', true), streamingProviders: [] }
		);
		global.localStorage.store.watchlistStreamingFilter = 'available';

		const filtered = getFilteredWatchlistArray();

		expect(filtered.map(m => m.imdbID)).toEqual(['tt1']);
	});

	it('excludes a watchlist entry with no streamingProviders array at all when the streaming filter is active (invalid/missing input)', () => {
		watchlistArray.push(fakeMovie('tt1', 'Comedy', true));
		global.localStorage.store.watchlistStreamingFilter = 'available';

		const filtered = getFilteredWatchlistArray();

		expect(filtered).toEqual([]);
	});
});

describe('populateGenreFilterOptions', () => {
	function createFakeSelect() {
		return { innerHTML: '', value: '' };
	}

	it('builds the genre dropdown from genres present in the watchlist and restores a still-valid saved genre for a normal call', () => {
		watchlistArray.push(createFullMovie('tt1'), { imdbID: 'tt2', genre: 'Action, Thriller' });
		const filterSelect = createFakeSelect();
		global.localStorage.store.watchlistGenreFilter = 'Action';
		global.document.getElementById = vi.fn(id => (id === 'genre-filter-select' ? filterSelect : null));

		populateGenreFilterOptions();

		expect(filterSelect.innerHTML).toContain('All Genres');
		expect(filterSelect.innerHTML).toContain('Action');
		expect(filterSelect.innerHTML).toContain('Comedy');
		expect(filterSelect.value).toBe('Action');
	});

	it('does nothing and does not throw when the genre filter dropdown is not present on the page (e.g. search page, not watchlist page)', () => {
		global.document.getElementById = vi.fn(() => null);

		expect(() => populateGenreFilterOptions()).not.toThrow();
	});

	it('propagates the error when reading the saved genre filter from localStorage fails', () => {
		watchlistArray.push(createFullMovie('tt1'));
		const filterSelect = createFakeSelect();
		global.document.getElementById = vi.fn(id => (id === 'genre-filter-select' ? filterSelect : null));
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => populateGenreFilterOptions()).toThrow();
	});

	it('falls back to "all" and persists that fallback when the previously saved genre no longer exists in the watchlist (invalid/stale input)', () => {
		watchlistArray.push(createFullMovie('tt1')); // genres: Comedy, Drama, Romance
		const filterSelect = createFakeSelect();
		global.localStorage.store.watchlistGenreFilter = 'Horror'; // no longer present
		global.document.getElementById = vi.fn(id => (id === 'genre-filter-select' ? filterSelect : null));

		populateGenreFilterOptions();

		expect(filterSelect.value).toBe('all');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistGenreFilter', 'all');
	});
});

describe('getStoredTagFilter', () => {
	it('returns the previously saved tag for a normal call', () => {
		global.localStorage.store.watchlistTagFilter = 'classic';

		expect(getStoredTagFilter()).toBe('classic');
	});

	it('defaults to "all" when no tag filter has been saved yet (empty/no-match result)', () => {
		expect(getStoredTagFilter()).toBe('all');
	});

	it('propagates the error when localStorage throws on read', () => {
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => getStoredTagFilter()).toThrow();
	});

	it('returns an invalid/no-longer-existing tag string as-is without validating it against the watchlist', () => {
		global.localStorage.store.watchlistTagFilter = 'NotARealTag';

		expect(getStoredTagFilter()).toBe('NotARealTag');
	});
});

describe('handleTagFilterChange', () => {
	it('persists the chosen tag filter and re-renders for a normal call', () => {
		handleTagFilterChange('classic');

		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistTagFilter', 'classic');
		expect(renderHtml).toHaveBeenCalled();
		expect(getStoredTagFilter()).toBe('classic');
	});

	it('persists "all" the same way when the reset/"All Tags" option is chosen', () => {
		handleTagFilterChange('all');

		expect(getStoredTagFilter()).toBe('all');
	});

	it('propagates the error when persisting the tag filter to localStorage fails', () => {
		global.localStorage.setItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => handleTagFilterChange('classic')).toThrow();
	});

	it('stores and returns an invalid tag value without validating it against real tags', () => {
		handleTagFilterChange(12345);

		expect(getStoredTagFilter()).toBe(12345);
	});
});

describe('getStoredStreamingFilter', () => {
	it('returns the previously saved streaming filter for a normal call', () => {
		global.localStorage.store.watchlistStreamingFilter = 'available';

		expect(getStoredStreamingFilter()).toBe('available');
	});

	it('defaults to "all" when no streaming filter has been saved yet (empty/no-match result)', () => {
		expect(getStoredStreamingFilter()).toBe('all');
	});

	it('propagates the error when localStorage throws on read', () => {
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => getStoredStreamingFilter()).toThrow();
	});

	it('returns an invalid/unrecognized streaming filter value as-is without validating it', () => {
		global.localStorage.store.watchlistStreamingFilter = 'not-a-real-status';

		expect(getStoredStreamingFilter()).toBe('not-a-real-status');
	});
});

describe('handleStreamingFilterChange', () => {
	it('persists the chosen streaming filter and re-renders for a normal call', () => {
		handleStreamingFilterChange('available');

		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistStreamingFilter', 'available');
		expect(renderHtml).toHaveBeenCalled();
		expect(getStoredStreamingFilter()).toBe('available');
	});

	it('persists "all" the same way when the reset/no-filter option is chosen', () => {
		handleStreamingFilterChange('all');

		expect(getStoredStreamingFilter()).toBe('all');
	});

	it('propagates the error when persisting the streaming filter to localStorage fails', () => {
		global.localStorage.setItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => handleStreamingFilterChange('available')).toThrow();
	});

	it('stores and returns an invalid/unrecognized value without validating it', () => {
		handleStreamingFilterChange('sideways');

		expect(getStoredStreamingFilter()).toBe('sideways');
	});
});

describe('populateTagFilterOptions', () => {
	function createFakeSelect() {
		return { innerHTML: '', value: '' };
	}

	function createFakeDatalist() {
		return { innerHTML: '' };
	}

	it('builds the tag dropdown from tags present in the watchlist and restores a still-valid saved tag for a normal call', () => {
		watchlistArray.push({ ...createFullMovie('tt1'), tags: ['classic', 'weekend'] }, { imdbID: 'tt2', tags: ['weekend'] });
		const filterSelect = createFakeSelect();
		global.localStorage.store.watchlistTagFilter = 'classic';
		global.document.getElementById = vi.fn(id => (id === 'tag-filter-select' ? filterSelect : null));

		populateTagFilterOptions();

		expect(filterSelect.innerHTML).toContain('All Tags');
		expect(filterSelect.innerHTML).toContain('classic');
		expect(filterSelect.innerHTML).toContain('weekend');
		expect(filterSelect.value).toBe('classic');
	});

	it('does nothing and does not throw when the tag filter dropdown is not present on the page (e.g. search page, not watchlist page)', () => {
		global.document.getElementById = vi.fn(() => null);

		expect(() => populateTagFilterOptions()).not.toThrow();
	});

	it('propagates the error when reading the saved tag filter from localStorage fails', () => {
		watchlistArray.push({ ...createFullMovie('tt1'), tags: ['classic'] });
		const filterSelect = createFakeSelect();
		global.document.getElementById = vi.fn(id => (id === 'tag-filter-select' ? filterSelect : null));
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => populateTagFilterOptions()).toThrow();
	});

	it('falls back to "all" and persists that fallback when the previously saved tag no longer exists in the watchlist (invalid/stale input)', () => {
		watchlistArray.push({ ...createFullMovie('tt1'), tags: ['classic'] });
		const filterSelect = createFakeSelect();
		global.localStorage.store.watchlistTagFilter = 'not-a-real-tag';
		global.document.getElementById = vi.fn(id => (id === 'tag-filter-select' ? filterSelect : null));

		populateTagFilterOptions();

		expect(filterSelect.value).toBe('all');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistTagFilter', 'all');
	});

	it('returns an empty tag list (only the "All Tags" option) when no watchlist item has any tags (empty/no-match result)', () => {
		watchlistArray.push(createFullMovie('tt1'));
		const filterSelect = createFakeSelect();
		global.document.getElementById = vi.fn(id => (id === 'tag-filter-select' ? filterSelect : null));

		populateTagFilterOptions();

		expect(filterSelect.innerHTML).toBe('<option value="all">All Tags</option>');
		expect(filterSelect.value).toBe('all');
	});

	it('populates the tag-entry autocomplete datalist with an <option> for each tag present in the watchlist for a normal call', () => {
		watchlistArray.push({ ...createFullMovie('tt1'), tags: ['classic', 'weekend'] });
		const tagDatalist = createFakeDatalist();
		global.document.getElementById = vi.fn(id => (id === 'tag-datalist' ? tagDatalist : null));

		populateTagFilterOptions();

		expect(tagDatalist.innerHTML).toContain('<option value="classic">');
		expect(tagDatalist.innerHTML).toContain('<option value="weekend">');
	});

	it('updates the tag-entry autocomplete datalist after a new tag is added to a movie', () => {
		const movie = createFullMovie('tt1');
		watchlistArray.push(movie);
		const tagDatalist = createFakeDatalist();
		global.document.getElementById = vi.fn(id => (id === 'tag-datalist' ? tagDatalist : null));

		populateTagFilterOptions();
		expect(tagDatalist.innerHTML).toBe('');

		movie.tags = ['new-tag'];
		populateTagFilterOptions();

		expect(tagDatalist.innerHTML).toContain('<option value="new-tag">');
	});

	it('still updates the tag filter dropdown and does not throw when only the tag-entry datalist element is absent from the DOM (e.g. a page without it)', () => {
		watchlistArray.push({ ...createFullMovie('tt1'), tags: ['classic'] });
		const filterSelect = createFakeSelect();
		global.document.getElementById = vi.fn(id => (id === 'tag-filter-select' ? filterSelect : null));

		expect(() => populateTagFilterOptions()).not.toThrow();
		expect(filterSelect.innerHTML).toContain('classic');
	});
});

describe('handleClearAllFiltersClick', () => {
	function createFakeSelect() {
		return { value: '' };
	}

	function mockAllFourSelectsPresent() {
		const genreSelect = createFakeSelect();
		const watchedSelect = createFakeSelect();
		const tagSelect = createFakeSelect();
		const streamingSelect = createFakeSelect();
		global.document.getElementById = vi.fn(id => {
			if (id === 'genre-filter-select') return genreSelect;
			if (id === 'watched-filter-select') return watchedSelect;
			if (id === 'tag-filter-select') return tagSelect;
			if (id === 'streaming-filter-select') return streamingSelect;
			return null;
		});
		return { genreSelect, watchedSelect, tagSelect, streamingSelect };
	}

	it('resets all four filter selects to "all" and persists each one under its own storage key for a normal call', () => {
		const { genreSelect, watchedSelect, tagSelect, streamingSelect } = mockAllFourSelectsPresent();

		handleClearAllFiltersClick();

		expect(genreSelect.value).toBe('all');
		expect(watchedSelect.value).toBe('all');
		expect(tagSelect.value).toBe('all');
		expect(streamingSelect.value).toBe('all');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistGenreFilter', 'all');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistWatchedFilter', 'all');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistTagFilter', 'all');
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistStreamingFilter', 'all');
	});

	it('calls renderHtml() exactly once per click, not once per filter reset', () => {
		mockAllFourSelectsPresent();

		handleClearAllFiltersClick();

		expect(renderHtml).toHaveBeenCalledTimes(1);
	});

	it('does not throw, still clears the selects present, and logs (since at least one filter was actually reset) when some of the four filter selects are missing from the DOM', () => {
		const genreSelect = createFakeSelect();
		global.document.getElementById = vi.fn(id => (id === 'genre-filter-select' ? genreSelect : null));
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		expect(() => handleClearAllFiltersClick()).not.toThrow();
		expect(genreSelect.value).toBe('all');
		expect(renderHtml).toHaveBeenCalledTimes(1);
		expect(consoleSpy).toHaveBeenCalled();
		consoleSpy.mockRestore();
	});

	it('does not throw, still calls renderHtml() once, and does NOT log when none of the four filter selects are present (e.g. a page without them, so nothing was actually persisted)', () => {
		global.document.getElementById = vi.fn(() => null);
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		expect(() => handleClearAllFiltersClick()).not.toThrow();
		expect(renderHtml).toHaveBeenCalledTimes(1);
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		expect(consoleSpy).not.toHaveBeenCalled();
		consoleSpy.mockRestore();
	});

	it('never reads or writes the sort preference when clearing filters', () => {
		mockAllFourSelectsPresent();

		handleClearAllFiltersClick();

		expect(global.localStorage.getItem).not.toHaveBeenCalledWith('watchlistSort');
		expect(global.localStorage.setItem).not.toHaveBeenCalledWith('watchlistSort', expect.anything());
	});

	it('logs that filters were cleared, with a timestamp, for a normal call', () => {
		mockAllFourSelectsPresent();
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		handleClearAllFiltersClick();

		expect(consoleSpy).toHaveBeenCalledWith(expect.stringMatching(/^All filters cleared at .+\.$/));
		consoleSpy.mockRestore();
	});

	it('restores the full watchlist from getFilteredWatchlistArray() after clearing filters that had excluded some movies', () => {
		mockAllFourSelectsPresent();
		watchlistArray.push(
			{ imdbID: 'tt1', genre: 'Comedy', watched: false, tags: ['classic'], streamingProviders: [] },
			{ imdbID: 'tt2', genre: 'Horror', watched: true, tags: ['weekend'], streamingProviders: ['Netflix'] }
		);
		global.localStorage.store.watchlistGenreFilter = 'Horror';
		global.localStorage.store.watchlistWatchedFilter = 'watched';
		global.localStorage.store.watchlistTagFilter = 'weekend';
		global.localStorage.store.watchlistStreamingFilter = 'available';

		// Sanity check: active filters exclude tt1 before clearing.
		expect(getFilteredWatchlistArray().map(m => m.imdbID)).toEqual(['tt2']);

		handleClearAllFiltersClick();

		expect(getFilteredWatchlistArray().map(m => m.imdbID)).toEqual(['tt1', 'tt2']);
	});
});
