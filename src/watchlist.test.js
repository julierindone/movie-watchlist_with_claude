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

vi.mock('./helpers.js', () => ({
	getSpaceSaver: vi.fn(),
	confirmRemoveFromWatchlist: vi.fn(() => Promise.resolve(true)),
}));

import { resultsArray } from './search.js';
import { addDetailsToWatchlistItemError, renderHtml } from './render.js';
import { fetchFromImdbId } from './fetch.js';
import { fetchStreamingProviders } from './streamingFetch.js';
import { getSpaceSaver, confirmRemoveFromWatchlist } from './helpers.js';
import { handleWatchlistIconClick, watchlistArray, onWatchlist } from './watchlist.js';

function createFakeIconTarget(imdbId, detailsDiv = {}) {
	return {
		dataset: { imdbId },
		closest: () => ({
			querySelector: () => detailsDiv,
		}),
	};
}

function createFullMovie(imdbID) {
	return {
		imdbID,
		title: 'Say Anything',
		genre: 'Comedy, Drama, Romance',
		watchlist: false,
	};
}

beforeEach(() => {
	resultsArray.length = 0;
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

describe('addToWatchList', () => {
	it('adds a movie (already fully detailed) to the watchlist and marks it as watchlisted', async () => {
		const movie = createFullMovie('tt0098258');
		resultsArray.push(movie);

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(watchlistArray).toHaveLength(1);
		expect(watchlistArray[0].imdbID).toBe('tt0098258');
		expect(watchlistArray[0].watchlist).toBe(true);
	});
});

describe('removeFromWatchlist', () => {
	it('removes a movie already on the watchlist when its icon is clicked again', async () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		global.document.getElementById = vi.fn(id => (id === 'watchlist-page' ? {} : null));

		expect(onWatchlist('tt0098258')).toBe(true);

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(watchlistArray).toHaveLength(0);
		expect(onWatchlist('tt0098258')).toBe(false);
	});
});

describe('handleWatchlistIconClick', () => {
	it('persists the updated watchlist to localStorage and re-renders after adding a movie', async () => {
		const movie = createFullMovie('tt0098258');
		resultsArray.push(movie);

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
	});
});

// Covers the removal-confirmation dialog (decision-016): handleWatchlistIconClick now awaits
// confirmRemoveFromWatchlist() before removing, and a cancel must be a complete no-op.
describe('handleWatchlistIconClick - removal confirmation', () => {
	it('removes the movie, persists it, and re-renders when the user confirms removal', async () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		global.document.getElementById = vi.fn(id => (id === 'watchlist-page' ? {} : null));
		confirmRemoveFromWatchlist.mockResolvedValueOnce(true);

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(confirmRemoveFromWatchlist).toHaveBeenCalledWith('Say Anything');
		expect(watchlistArray).toHaveLength(0);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
	});

	it('leaves the watchlist, localStorage, and render fully untouched when the user cancels removal', async () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		global.document.getElementById = vi.fn(id => (id === 'watchlist-page' ? {} : null));
		confirmRemoveFromWatchlist.mockResolvedValueOnce(false);

		const result = await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(result).toBeNull();
		expect(watchlistArray).toHaveLength(1);
		expect(watchlistArray[0].imdbID).toBe('tt0098258');
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		expect(renderHtml).not.toHaveBeenCalled();
	});

	it('logs the removal only when confirmed, not when cancelled', async () => {
		const movie = createFullMovie('tt0098258');
		watchlistArray.push(movie);
		global.document.getElementById = vi.fn(id => (id === 'watchlist-page' ? {} : null));
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		confirmRemoveFromWatchlist.mockResolvedValueOnce(false);
		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));
		expect(consoleSpy).not.toHaveBeenCalled();

		confirmRemoveFromWatchlist.mockResolvedValueOnce(true);
		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));
		expect(consoleSpy).toHaveBeenCalledWith(expect.stringMatching(/^Removed "Say Anything" \(imdbID "tt0098258"\) from watchlist at .+\.$/));

		consoleSpy.mockRestore();
	});
});

// Tests the real (unmocked) confirmRemoveFromWatchlist from src/helpers.js directly, via
// vi.importActual — the rest of this file mocks './helpers.js', so handleWatchlistIconClick's
// own tests above only ever see the mock, not this function's actual dialog-interaction logic.
describe('confirmRemoveFromWatchlist (real implementation)', () => {
	function createFakeDialog() {
		let closeHandler;
		return {
			returnValue: '',
			showModal: vi.fn(),
			addEventListener: vi.fn((eventName, handler) => {
				if (eventName === 'close') closeHandler = handler;
			}),
			triggerClose() {
				closeHandler();
			},
		};
	}

	it('resolves true when the dialog closes with returnValue "remove"', async () => {
		const { confirmRemoveFromWatchlist: realConfirmRemoveFromWatchlist } = await vi.importActual('./helpers.js');
		const dialog = createFakeDialog();
		const movieTitleSpan = { textContent: '' };
		global.document.getElementById = vi.fn(id => {
			if (id === 'remove-confirm-dialog') return dialog;
			if (id === 'remove-confirm-movie-title') return movieTitleSpan;
			return null;
		});

		const resultPromise = realConfirmRemoveFromWatchlist('Say Anything');
		dialog.returnValue = 'remove';
		dialog.triggerClose();

		await expect(resultPromise).resolves.toBe(true);
		expect(movieTitleSpan.textContent).toBe('Say Anything');
		expect(dialog.showModal).toHaveBeenCalled();
	});

	it('resolves false when the dialog closes with any other returnValue (e.g. "cancel")', async () => {
		const { confirmRemoveFromWatchlist: realConfirmRemoveFromWatchlist } = await vi.importActual('./helpers.js');
		const dialog = createFakeDialog();
		global.document.getElementById = vi.fn(id => (id === 'remove-confirm-dialog' ? dialog : null));

		const resultPromise = realConfirmRemoveFromWatchlist('Say Anything');
		dialog.returnValue = 'cancel';
		dialog.triggerClose();

		await expect(resultPromise).resolves.toBe(false);
	});

	it('resolves false when the dialog closes via Escape (native default returnValue of "")', async () => {
		const { confirmRemoveFromWatchlist: realConfirmRemoveFromWatchlist } = await vi.importActual('./helpers.js');
		const dialog = createFakeDialog();
		global.document.getElementById = vi.fn(id => (id === 'remove-confirm-dialog' ? dialog : null));

		const resultPromise = realConfirmRemoveFromWatchlist('Say Anything');
		dialog.returnValue = '';
		dialog.triggerClose();

		await expect(resultPromise).resolves.toBe(false);
	});

	it('resolves true immediately without calling showModal when the dialog element is not found on the page', async () => {
		const { confirmRemoveFromWatchlist: realConfirmRemoveFromWatchlist } = await vi.importActual('./helpers.js');
		global.document.getElementById = vi.fn(() => null);

		await expect(realConfirmRemoveFromWatchlist('Say Anything')).resolves.toBe(true);
	});

	it('resolves false instead of rejecting, and logs the error, when dialog.showModal() throws (e.g. InvalidStateError on an already-open dialog)', async () => {
		const { confirmRemoveFromWatchlist: realConfirmRemoveFromWatchlist } = await vi.importActual('./helpers.js');
		const dialog = createFakeDialog();
		dialog.showModal = vi.fn(() => { throw new Error('InvalidStateError: The dialog is already open as a modal.'); });
		global.document.getElementById = vi.fn(id => (id === 'remove-confirm-dialog' ? dialog : null));
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		await expect(realConfirmRemoveFromWatchlist('Say Anything')).resolves.toBe(false);
		expect(consoleErrorSpy).toHaveBeenCalled();

		consoleErrorSpy.mockRestore();
	});

	it('sets the movie-title span to an empty string instead of "undefined"/"null" when movieTitle is missing', async () => {
		const { confirmRemoveFromWatchlist: realConfirmRemoveFromWatchlist } = await vi.importActual('./helpers.js');
		const dialog = createFakeDialog();
		const movieTitleSpan = { textContent: 'stale value' };
		global.document.getElementById = vi.fn(id => {
			if (id === 'remove-confirm-dialog') return dialog;
			if (id === 'remove-confirm-movie-title') return movieTitleSpan;
			return null;
		});

		realConfirmRemoveFromWatchlist(undefined);

		expect(movieTitleSpan.textContent).toBe('');
	});
});

describe('streaming provider fetch wiring', () => {
	it('fetches and attaches streaming providers when adding a movie via the exact-search path (genre already present)', async () => {
		// Regression test for the bug where exact-search adds (movie.genre already set)
		// skipped processWatchlistAdd entirely and so never fetched providers at all.
		const movie = createFullMovie('tt0098258');
		resultsArray.push(movie);
		fetchStreamingProviders.mockResolvedValueOnce(['Disney+']);

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(fetchFromImdbId).not.toHaveBeenCalled();
		expect(fetchStreamingProviders).toHaveBeenCalledWith('tt0098258');
		expect(watchlistArray[0].streamingProviders).toEqual(['Disney+']);
	});

	it('fetches and attaches streaming providers when adding a movie via the fuzzy-search path (missing genre, needs full OMDb details)', async () => {
		const movie = createFullMovie('tt0098258');
		delete movie.genre;
		resultsArray.push(movie);
		fetchFromImdbId.mockResolvedValue({
			Response: 'True',
			Title: 'Say Anything',
			imdbID: 'tt0098258',
			Genre: 'Comedy, Drama, Romance',
		});
		fetchStreamingProviders.mockResolvedValueOnce(['Netflix', 'Hulu']);

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(fetchFromImdbId).toHaveBeenCalledWith('tt0098258');
		expect(fetchStreamingProviders).toHaveBeenCalledWith('tt0098258');
		expect(watchlistArray[0].streamingProviders).toEqual(['Netflix', 'Hulu']);
	});
});

import { initLocalStorageWatchlist } from './watchlist.js';

describe('initLocalStorageWatchlist', () => {
	it('loads an existing, valid watchlist from localStorage into watchlistArray for a normal startup', () => {
		const storedMovies = [createFullMovie('tt0098258'), createFullMovie('tt0000002')];
		global.localStorage.store.watchlist = JSON.stringify(storedMovies);

		initLocalStorageWatchlist();

		// Legacy fixture items lack notes/tags/userRating/streamingProviders; initLocalStorageWatchlist
		// backfills those fields (decision-007, decision-009), so the expectation must include them.
		const expectedWatchlist = storedMovies.map(movie => ({ ...movie, notes: '', tags: [], userRating: null, streamingProviders: [] }));
		expect(watchlistArray).toEqual(expectedWatchlist);
	});

	it('initializes an empty watchlist in localStorage when none exists yet (first run / empty result)', () => {
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

		initLocalStorageWatchlist();

		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify([]));
		expect(consoleSpy).toHaveBeenCalled();
		consoleSpy.mockRestore();
	});

	it('throws instead of recovering when localStorage access itself fails (e.g. storage disabled/unavailable)', () => {
		global.localStorage.getItem = vi.fn(() => { throw new Error('SecurityError: storage disabled'); });

		expect(() => initLocalStorageWatchlist()).toThrow();
	});

	it('throws for invalid input: corrupted (non-JSON) data stored under the watchlist key', () => {
		global.localStorage.store.watchlist = '{not valid json';

		// Note: the initial null-check call to getLocalStorageWatchlist() (line 27) sits
		// outside the try/catch, so a JSON.parse failure here throws immediately instead
		// of being caught and recovered by the catch block below it.
		expect(() => initLocalStorageWatchlist()).toThrow();
	});
});

describe('processWatchlistAdd (exercised indirectly via handleWatchlistIconClick)', () => {
	it('does not add the movie and shows the generic failure message when fetching full details throws (e.g. network down)', async () => {
		const movie = createFullMovie('tt0098258');
		delete movie.genre; // missing details triggers the fetch-before-add path
		resultsArray.push(movie);
		fetchFromImdbId.mockRejectedValue(new TypeError('Failed to fetch'));

		const result = await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(fetchFromImdbId).toHaveBeenCalledWith('tt0098258');
		expect(addDetailsToWatchlistItemError).toHaveBeenCalledTimes(1);
		// called with no addedToWatchlist arg (undefined) on the catch path
		expect(addDetailsToWatchlistItemError.mock.calls[0][1]).toBeUndefined();
		expect(watchlistArray).toHaveLength(0);
		expect(result).toBeUndefined();
	});

	it('still adds the movie (without extra details) and flags the missing-details message when OMDb responds Response: "False"', async () => {
		const movie = createFullMovie('tt0098258');
		delete movie.genre;
		resultsArray.push(movie);
		fetchFromImdbId.mockResolvedValue({ Response: 'False', Error: 'Incorrect IMDb ID.' });

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(addDetailsToWatchlistItemError).toHaveBeenCalledWith(expect.anything(), true);
		expect(watchlistArray).toHaveLength(1);
		expect(watchlistArray[0].imdbID).toBe('tt0098258');
		expect(watchlistArray[0].watchlist).toBe(true);
		expect(watchlistArray[0].genre).toBeUndefined();
	});

	it('does not add the movie when OMDb returns malformed/unparseable JSON for the imdbID lookup', async () => {
		const movie = createFullMovie('tt0098258');
		delete movie.genre;
		resultsArray.push(movie);
		fetchFromImdbId.mockRejectedValue(new SyntaxError('Unexpected token < in JSON at position 0'));

		await handleWatchlistIconClick(createFakeIconTarget('tt0098258'));

		expect(addDetailsToWatchlistItemError.mock.calls[0][1]).toBeUndefined();
		expect(watchlistArray).toHaveLength(0);
	});
});

describe('handleWatchlistIconClick - null movie guard', () => {
	it('shows the space-saver error state and exits early (without touching localStorage or rendering) when the clicked movie cannot be found', async () => {
		// resultsArray/watchlistArray are both empty, so no movie will match this imdbID
		const result = await handleWatchlistIconClick(createFakeIconTarget('tt9999999'));

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		expect(renderHtml).not.toHaveBeenCalled();
	});

	it('throws for invalid input when called without an event target at all', async () => {
		await expect(handleWatchlistIconClick(undefined)).rejects.toThrow();
	});
});

// From here down: tests for the persistent sort/filter and watched/unwatched toggle
// feature. These re-mock './helpers.js' (last registration wins in Vitest) so that
// getStoredPreference/setStoredPreference run for real against the fake localStorage
// above, while getSpaceSaver and confirmRemoveFromWatchlist stay mocked like the rest
// of this file.
vi.mock('./helpers.js', async (importOriginal) => {
	const actualHelpers = await importOriginal();
	return {
		...actualHelpers,
		getSpaceSaver: vi.fn(),
		confirmRemoveFromWatchlist: vi.fn(() => Promise.resolve(true)),
	};
});

import {
	handleWatchedIconClick,
	getStoredSortPreference,
	handleSortChange,
	getStoredGenreFilter,
	handleFilterChange,
	getStoredWatchedFilter,
	handleWatchedFilterChange,
	getFilteredWatchlistArray,
	populateGenreFilterOptions,
} from './watchlist.js';

describe('handleWatchedIconClick', () => {
	it('toggles watched status from unwatched to watched, persists it, and re-renders for a normal click', () => {
		const movie = createFullMovie('tt0098258');
		movie.watched = false;
		watchlistArray.push(movie);

		handleWatchedIconClick(createFakeIconTarget('tt0098258'));

		expect(watchlistArray[0].watched).toBe(true);
		expect(global.localStorage.setItem).toHaveBeenCalledWith('watchlist', JSON.stringify(watchlistArray));
		expect(renderHtml).toHaveBeenCalled();
	});

	it('toggles watched status back to false when an already-watched movie is clicked again', () => {
		const movie = createFullMovie('tt0098258');
		movie.watched = true;
		watchlistArray.push(movie);

		handleWatchedIconClick(createFakeIconTarget('tt0098258'));

		expect(watchlistArray[0].watched).toBe(false);
	});

	it('shows the space-saver error state and does not persist/render when the clicked movie is not on the watchlist (no match)', () => {
		const result = handleWatchedIconClick(createFakeIconTarget('tt9999999'));

		expect(getSpaceSaver).toHaveBeenCalledWith('error');
		expect(result).toBeNull();
		expect(global.localStorage.setItem).not.toHaveBeenCalled();
		expect(renderHtml).not.toHaveBeenCalled();
	});

	it('propagates the error instead of finishing the update when persisting the toggled watchlist to localStorage fails', () => {
		const movie = createFullMovie('tt0098258');
		movie.watched = false;
		watchlistArray.push(movie);
		global.localStorage.setItem = vi.fn(() => { throw new Error('QuotaExceededError'); });

		expect(() => handleWatchedIconClick(createFakeIconTarget('tt0098258'))).toThrow();
		// the in-memory toggle already happened before the failed persistence attempt
		expect(watchlistArray[0].watched).toBe(true);
	});

	it('throws for invalid input when called without an event target at all (with a movie present so the lookup callback actually runs)', () => {
		watchlistArray.push(createFullMovie('tt0098258'));

		expect(() => handleWatchedIconClick(undefined)).toThrow();
	});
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

import {
	handleNoteChange,
	handleAddTag,
	handleRemoveTag,
	handleRemoveAllTags,
	getStoredTagFilter,
	handleTagFilterChange,
	populateTagFilterOptions,
	getStoredStreamingFilter,
	handleStreamingFilterChange,
} from './watchlist.js';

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

import { handleUserRatingChange } from './watchlist.js';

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

import { handleClearAllFiltersClick } from './watchlist.js';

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
