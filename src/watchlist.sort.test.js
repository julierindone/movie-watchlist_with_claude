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
// importOriginal) so sort preference persistence runs for real against the fake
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
import { watchlistArray, getStoredSortPreference, handleSortChange } from './watchlist.js';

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

describe('getStoredSortPreference', () => {
	it('returns the previously saved sort choice for a normal call', () => {
		global.localStorage.store.watchlistSort = 'rating';

		expect(getStoredSortPreference()).toBe('rating');
	});

	it('defaults to "title" when no sort preference has been saved yet (empty/no-match result)', () => {
		expect(getStoredSortPreference()).toBe('title');
	});

	it('propagates the error when localStorage itself throws on read (e.g. storage disabled)', () => {
		global.localStorage.getItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => getStoredSortPreference()).toThrow();
	});

	it('returns whatever invalid/unrecognized string was stored under the sort key, unvalidated', () => {
		global.localStorage.store.watchlistSort = 'not-a-real-sort-type';

		expect(getStoredSortPreference()).toBe('not-a-real-sort-type');
	});
});

describe('handleSortChange', () => {
	function fakeMovie(imdbID, title, year, rating) {
		return { imdbID, title, year, rating, genre: '' };
	}

	it('sorts the watchlist alphabetically by title, persists the choice, and re-renders for a normal "title" sort', () => {
		watchlistArray.push(fakeMovie('tt1', 'Zoolander', '2001', '65%'), fakeMovie('tt2', 'Anchorman', '2004', '66%'));

		handleSortChange('title');

		expect(watchlistArray.map(m => m.imdbID)).toEqual(['tt2', 'tt1']);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistSort', 'title');
		expect(renderHtml).toHaveBeenCalled();
	});

	it('sorts the watchlist by year, newest first, for a "year" sort', () => {
		watchlistArray.push(fakeMovie('tt1', 'A', '1990', '50%'), fakeMovie('tt2', 'B', '2020', '60%'));

		handleSortChange('year');

		expect(watchlistArray.map(m => m.imdbID)).toEqual(['tt2', 'tt1']);
	});

	it('sorts the watchlist by rating, highest first, for a "rating" sort', () => {
		watchlistArray.push(fakeMovie('tt1', 'A', '1990', '40%'), fakeMovie('tt2', 'B', '2020', '90%'));

		handleSortChange('rating');

		expect(watchlistArray.map(m => m.imdbID)).toEqual(['tt2', 'tt1']);
	});

	it('tie-breaks two movies with equal parsed ratings alphabetically by title for a "rating" sort', () => {
		watchlistArray.push(fakeMovie('tt1', 'Zoolander', '2001', '65%'), fakeMovie('tt2', 'Anchorman', '2004', '65%'));

		handleSortChange('rating');

		expect(watchlistArray.map(m => m.imdbID)).toEqual(['tt2', 'tt1']);
	});

	it('sorts unrated/unparseable-rating movies alphabetically by title among themselves, still after all rated movies, for a "rating" sort', () => {
		watchlistArray.push(
			fakeMovie('tt1', 'Zoolander', '2001', 'N/A'),
			fakeMovie('tt2', 'Anchorman', '2004', undefined),
			fakeMovie('tt3', 'Rated Movie', '2010', '90%')
		);

		handleSortChange('rating');

		expect(watchlistArray.map(m => m.imdbID)).toEqual(['tt3', 'tt2', 'tt1']);
	});

	it('leaves an empty watchlist empty instead of erroring (empty/no-match case)', () => {
		expect(watchlistArray).toHaveLength(0);

		expect(() => handleSortChange('title')).not.toThrow();
		expect(watchlistArray).toHaveLength(0);
	});

	it('propagates the error when persisting the chosen sort type to localStorage fails', () => {
		watchlistArray.push(fakeMovie('tt1', 'A', '1990', '40%'));
		global.localStorage.setItem = vi.fn(() => { throw new Error('storage disabled'); });

		expect(() => handleSortChange('title')).toThrow();
	});

	it('leaves the watchlist order unchanged for an invalid/unrecognized sort type', () => {
		watchlistArray.push(fakeMovie('tt1', 'Zoolander', '2001', '65%'), fakeMovie('tt2', 'Anchorman', '2004', '66%'));

		handleSortChange('not-a-real-sort-type');

		expect(watchlistArray.map(m => m.imdbID)).toEqual(['tt1', 'tt2']);
	});
});

describe('handleSortChange (userRating)', () => {
	function fakeMovie(imdbID, userRating) {
		return { imdbID, title: imdbID, year: '2000', rating: '50%', genre: '', userRating };
	}

	it('sorts the watchlist by user rating, highest first, with unrated movies sorting last, for a "userRating" sort', () => {
		watchlistArray.push(
			fakeMovie('tt1', 5),
			fakeMovie('tt2', null),
			fakeMovie('tt3', 9)
		);

		handleSortChange('userRating');

		expect(watchlistArray.map(m => m.imdbID)).toEqual(['tt3', 'tt1', 'tt2']);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlistSort', 'userRating');
		expect(renderHtml).toHaveBeenCalled();
	});
});
