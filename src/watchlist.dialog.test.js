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

import { renderHtml } from './render.js';
import { confirmRemoveFromWatchlist } from './helpers.js';
import { handleWatchlistIconClick, watchlistArray } from './watchlist.js';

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
