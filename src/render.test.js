import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('vanilla-tilt', () => ({
	default: { init: vi.fn() },
}));

vi.mock('./helpers.js', () => ({
	getSpaceSaver: vi.fn(),
	toggleMainSection: vi.fn(),
	resetAll: vi.fn(),
	escapeHtml: vi.fn((text) => text),
}));

vi.mock('./watchlist.js', () => {
	const watchlistArray = [];
	return {
		watchlistArray,
		// Mirrors the real function's pass-through behavior when no genre/watched
		// filter is active (the default in these tests): returns whatever is
		// currently in watchlistArray, read dynamically so pushes in tests apply.
		getFilteredWatchlistArray: vi.fn(() => watchlistArray),
	};
});

vi.mock('./search.js', () => ({
	resultsArray: [],
	searchType: null,
}));

import { getSpaceSaver, toggleMainSection, resetAll, escapeHtml } from './helpers.js';
import { watchlistArray } from './watchlist.js';
import * as searchModule from './search.js';
import {
	generateExactResultHtml,
	generateWatchlistHtml,
	generateMoreDetails,
	generateMoreDetailsError,
} from './render.js';

function createFakeElement() {
	return {
		innerHTML: '',
		style: {},
		classList: { add: vi.fn(), remove: vi.fn() },
	};
}

function createFakeMovie(overrides = {}) {
	return {
		title: 'Say Anything',
		imdbID: 'tt0098258',
		watchlist: false,
		rating: '98%',
		year: '1989',
		runtime: '100 min',
		genre: 'Comedy, Drama, Romance',
		plot: 'A great movie.',
		thumbnail: 'poster.jpg',
		alt: 'poster for Say Anything',
		...overrides,
	};
}

let mainWrapper;

beforeEach(() => {
	vi.clearAllMocks();
	escapeHtml.mockImplementation((text) => text);
	watchlistArray.length = 0;
	searchModule.resultsArray.length = 0;
	searchModule.searchType = null;

	mainWrapper = createFakeElement();
	global.document = {
		getElementById: vi.fn(id => (id === 'main-wrapper' ? mainWrapper : null)),
		querySelectorAll: vi.fn(() => []),
	};
});

describe('generateExactResultHtml', () => {
	it('renders a single movie card with its title and rating for a normal result', () => {
		generateExactResultHtml([createFakeMovie()]);

		expect(mainWrapper.innerHTML).toContain('Say Anything');
		expect(mainWrapper.innerHTML).toContain('98%');
		expect(mainWrapper.innerHTML).toContain('fa-circle-plus');
		expect(toggleMainSection).toHaveBeenCalled();
	});

	it('shows a check icon instead of a plus icon when the movie is already on the watchlist', () => {
		generateExactResultHtml([createFakeMovie({ watchlist: true })]);

		expect(mainWrapper.innerHTML).toContain('fa-circle-check');
	});

	it('omits the rating markup when there is no rating for that title (no match found for that source)', () => {
		generateExactResultHtml([createFakeMovie({ rating: null })]);

		expect(mainWrapper.innerHTML).not.toContain('id="rating"');
	});

	it('throws for invalid input: an empty results array with no movie to read', () => {
		expect(() => generateExactResultHtml([])).toThrow();
	});
});

describe('generateWatchlistHtml', () => {
	it('renders a card for each movie currently on the watchlist', () => {
		watchlistArray.push(createFakeMovie());

		generateWatchlistHtml();

		expect(mainWrapper.innerHTML).toContain('Say Anything');
		expect(mainWrapper.innerHTML).toContain('fa-circle-check');
		expect(toggleMainSection).toHaveBeenCalled();
	});

	it('falls back to the empty-watchlist space-saver view when the watchlist is empty', () => {
		generateWatchlistHtml();

		expect(resetAll).toHaveBeenCalled();
		expect(getSpaceSaver).toHaveBeenCalledWith('watchlist');
	});

	it('renders defensively (does not throw) for a watchlist entry with missing/invalid fields', () => {
		watchlistArray.push({ imdbID: 'tt000' });

		expect(() => generateWatchlistHtml()).not.toThrow();
		expect(mainWrapper.innerHTML).toContain('movie-card');
	});

	it('renders a removable tag chip for each tag on a watchlist entry with a non-empty tags array', () => {
		watchlistArray.push(createFakeMovie({ tags: ['classic', 'weekend'] }));

		generateWatchlistHtml();

		expect(mainWrapper.innerHTML).toContain('tag-chip');
		expect(mainWrapper.innerHTML).toContain('classic');
		expect(mainWrapper.innerHTML).toContain('weekend');
		expect(mainWrapper.innerHTML).toContain('data-tag="classic"');
		expect(mainWrapper.innerHTML).toContain('data-tag="weekend"');
	});

	it('renders the tag entry input (wired to the shared tag-datalist for autocomplete) but no tag chips for a watchlist entry with an empty tags array (empty/no-match result)', () => {
		watchlistArray.push(createFakeMovie({ tags: [] }));

		generateWatchlistHtml();

		expect(mainWrapper.innerHTML).not.toContain('tag-chip"');
		expect(mainWrapper.innerHTML).toContain('tag-input');
		expect(mainWrapper.innerHTML).toContain('add a tag');
		expect(mainWrapper.innerHTML).toContain('list="tag-datalist"');
	});

	it('escapes each tag\'s raw text through escapeHtml before rendering its chip', () => {
		watchlistArray.push(createFakeMovie({ tags: ['classic', 'weekend'] }));

		generateWatchlistHtml();

		expect(escapeHtml).toHaveBeenCalledWith('classic');
		expect(escapeHtml).toHaveBeenCalledWith('weekend');
	});

	it('renders the escaped form (not the raw unsafe text) in both the chip content and the data-tag attribute when a tag contains characters that would break markup or the attribute', () => {
		// Use a realistic escapeHtml implementation (matching src/helpers.js), instead
		// of the identity pass-through mocked above, so this test can tell real
		// escaping from a mock that merely echoes its input. generateNoteHtml also
		// calls escapeHtml (for the empty notes field) before generateTagsHtml does,
		// so the realistic implementation has to stay installed for the whole call,
		// not just a single invocation.
		escapeHtml.mockImplementation(text =>
			text
				.replace(/&/g, '&amp;')
				.replace(/</g, '&lt;')
				.replace(/>/g, '&gt;')
				.replace(/"/g, '&quot;')
		);
		const unsafeTag = `90's "best" <ever>`;
		watchlistArray.push(createFakeMovie({ tags: [unsafeTag] }));

		generateWatchlistHtml();

		expect(mainWrapper.innerHTML).not.toContain(unsafeTag);
		expect(mainWrapper.innerHTML).toContain('&quot;best&quot;');
		expect(mainWrapper.innerHTML).toContain('&lt;ever&gt;');
		// The escaped quote keeps the attribute value from being broken out of early.
		expect(mainWrapper.innerHTML).toContain('data-tag="90\'s &quot;best&quot; &lt;ever&gt;"');
	});
});


describe('generateMoreDetails', () => {
	function createFakeSummary() {
		return { style: {}, nextElementSibling: { innerHTML: '' } };
	}

	it('renders expanded details html and hides the summary control for a normal movie', () => {
		const summary = createFakeSummary();
		const movieDetails = { runtime: '100 min', genre: 'Comedy, Drama, Romance', rating: '98%', plot: 'A great movie.' };

		generateMoreDetails(summary, movieDetails);

		expect(summary.style.display).toBe('none');
		expect(summary.nextElementSibling.innerHTML).toContain('A great movie.');
		expect(summary.nextElementSibling.innerHTML).toContain('98%');
	});

	it('omits the rating block when there is no rating available for that title', () => {
		const summary = createFakeSummary();
		const movieDetails = { runtime: '100 min', genre: 'Drama', rating: null, plot: 'A great movie.' };

		generateMoreDetails(summary, movieDetails);

		expect(summary.nextElementSibling.innerHTML).not.toContain('id="rating"');
	});

	it('throws for invalid input when movieDetails is missing entirely', () => {
		const summary = createFakeSummary();

		expect(() => generateMoreDetails(summary, undefined)).toThrow();
	});
});

describe('generateMoreDetailsError', () => {
	it('renders a no-details message and hides the summary control for a normal (failed-lookup) call', () => {
		const nextElementSibling = { innerHTML: '' };
		const detailsSummary = { style: {}, nextElementSibling };

		generateMoreDetailsError(detailsSummary);

		expect(nextElementSibling.innerHTML).toContain('No further details were found');
		expect(detailsSummary.style.display).toBe('none');
	});

	it('throws for invalid input when the details summary is missing entirely', () => {
		expect(() => generateMoreDetailsError(undefined)).toThrow();
	});
});

import { generateFuzzyResultsHtml, renderHtml } from './render.js';

describe('generateFuzzyResultsHtml', () => {
	it('renders a card for each movie in the results for a normal fuzzy search', () => {
		generateFuzzyResultsHtml([createFakeMovie(), createFakeMovie({ imdbID: 'tt0000002', title: 'Say Anything 2' })]);

		expect(mainWrapper.innerHTML).toContain('fuzzy-results');
		expect(mainWrapper.innerHTML).toContain('Say Anything');
		expect(mainWrapper.innerHTML).toContain('Say Anything 2');
		expect(toggleMainSection).toHaveBeenCalled();
	});

	it('shows a check icon instead of a plus icon for a movie already on the watchlist', () => {
		generateFuzzyResultsHtml([createFakeMovie({ watchlist: true })]);

		expect(mainWrapper.innerHTML).toContain('fa-circle-check');
	});

	it('renders an empty card list (no markup) for an empty results array (no matches found)', () => {
		generateFuzzyResultsHtml([]);

		expect(mainWrapper.innerHTML).toBe('');
		expect(toggleMainSection).toHaveBeenCalled();
	});

	it('throws for invalid input where the results array is missing entirely', () => {
		expect(() => generateFuzzyResultsHtml(undefined)).toThrow();
	});
});

describe('renderHtml', () => {
	it('renders the exact-result card when searchType is "exact"', () => {
		searchModule.searchType = 'exact';
		searchModule.resultsArray.push(createFakeMovie());

		renderHtml();

		expect(mainWrapper.innerHTML).toContain('Say Anything');
		expect(mainWrapper.innerHTML).not.toContain('fuzzy-results');
	});

	it('renders the fuzzy-results cards when searchType is "fuzzy"', () => {
		searchModule.searchType = 'fuzzy';
		searchModule.resultsArray.push(createFakeMovie(), createFakeMovie({ imdbID: 'tt0000002', title: 'Say Anything 2' }));

		renderHtml();

		expect(mainWrapper.innerHTML).toContain('fuzzy-results');
		expect(mainWrapper.innerHTML).toContain('Say Anything 2');
	});

	it('falls back to the (empty) watchlist space-saver view when searchType is neither "exact" nor "fuzzy" and the watchlist is empty', () => {
		searchModule.searchType = null;

		renderHtml();

		expect(resetAll).toHaveBeenCalled();
		expect(getSpaceSaver).toHaveBeenCalledWith('watchlist');
	});

	it('throws for invalid state: searchType is "exact" but there are no results to read', () => {
		searchModule.searchType = 'exact';

		expect(() => renderHtml()).toThrow();
	});
});

import { addDetailsToWatchlistItemError } from './render.js';

describe('addDetailsToWatchlistItemError', () => {
	function createFakeDetailsDiv() {
		return {
			innerHTML: '',
			previousElementSibling: { style: {} },
			parentElement: { setAttribute: vi.fn() },
		};
	}

	it('shows the "missing details" message, hides the summary, and opens the details for a normal call with addedToWatchlist=true', () => {
		const detailsDiv = createFakeDetailsDiv();

		addDetailsToWatchlistItemError(detailsDiv, true);

		expect(detailsDiv.innerHTML).toContain('has been added to your watchlist');
		expect(detailsDiv.innerHTML).toContain('missing some details');
		expect(detailsDiv.previousElementSibling.style.display).toBe('none');
		expect(detailsDiv.parentElement.setAttribute).toHaveBeenCalledWith('open', '');
	});

	it('shows the generic failure message (movie not added) when addedToWatchlist is false', () => {
		const detailsDiv = createFakeDetailsDiv();

		addDetailsToWatchlistItemError(detailsDiv, false);

		expect(detailsDiv.innerHTML).toContain('Something has gone wrong');
		expect(detailsDiv.innerHTML).toContain('has not been added to your watchlist');
		expect(detailsDiv.innerHTML).not.toContain('missing some details');
	});

	it('shows the generic failure message when addedToWatchlist is omitted entirely (undefined)', () => {
		const detailsDiv = createFakeDetailsDiv();

		addDetailsToWatchlistItemError(detailsDiv);

		expect(detailsDiv.innerHTML).toContain('Something has gone wrong');
	});

	it('throws for invalid input when detailsDiv is missing entirely', () => {
		expect(() => addDetailsToWatchlistItemError(undefined, true)).toThrow();
	});
});

describe('generateWatchlistHtml - user rating markup', () => {
	it('renders the regular-star toggle button with a "RATE" label and a 1-10 select with no remove-rating option for an unrated movie', () => {
		watchlistArray.push(createFakeMovie({ userRating: null }));

		generateWatchlistHtml();

		expect(mainWrapper.innerHTML).toContain('user-rating-toggle');
		expect(mainWrapper.innerHTML).toMatch(/<i class="fa-regular fa-star"><\/i>\s*RATE\s*<\/button>/);
		expect(mainWrapper.innerHTML).toContain('rating-select');
		expect(mainWrapper.innerHTML).toContain('<option value="1">1</option>');
		expect(mainWrapper.innerHTML).toContain('<option value="10">10</option>');
		expect(mainWrapper.innerHTML).not.toContain('remove');
	});

	it('renders a solid star with the rating number as the label, the matching selected option, and the remove-rating option for a rated movie', () => {
		watchlistArray.push(createFakeMovie({ userRating: 7 }));

		generateWatchlistHtml();

		expect(mainWrapper.innerHTML).toMatch(/<i class="fa-solid fa-star"><\/i>\s*7\s*<\/button>/);
		expect(mainWrapper.innerHTML).toContain('<option value="7" selected>7</option>');
		expect(mainWrapper.innerHTML).toContain('remove');
	});
});
