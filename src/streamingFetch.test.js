import { describe, it, expect, vi, beforeEach } from 'vitest';

import { fetchStreamingProviders } from './streamingFetch.js';

beforeEach(() => {
	vi.clearAllMocks();
	global.fetch = vi.fn();
});

describe('fetchStreamingProviders', () => {
	it('resolves with flatrate provider names for a normal movie match, excluding rent/buy listings', async () => {
		const findResult = { movie_results: [{ id: 603 }] };
		const providersResult = {
			results: {
				US: {
					flatrate: [{ provider_name: 'Netflix' }, { provider_name: 'Hulu' }],
					rent: [{ provider_name: 'Amazon Video' }]
				}
			}
		};
		global.fetch
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(findResult) })
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(providersResult) });

		const result = await fetchStreamingProviders('tt0133093');

		expect(result).toEqual(['Netflix', 'Hulu']);
		expect(global.fetch).toHaveBeenNthCalledWith(1, expect.stringContaining('https://api.themoviedb.org/3/find/tt0133093?external_source=imdb_id&api_key='));
		expect(global.fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('https://api.themoviedb.org/3/movie/603/watch/providers?api_key='));
	});

	it('resolves with flatrate provider names for a TV match when movie_results is empty', async () => {
		const findResult = { movie_results: [], tv_results: [{ id: 2316 }] };
		const providersResult = {
			results: {
				US: {
					flatrate: [{ provider_name: 'Netflix' }]
				}
			}
		};
		global.fetch
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(findResult) })
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(providersResult) });

		const result = await fetchStreamingProviders('tt15567174');

		expect(result).toEqual(['Netflix']);
		expect(global.fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('https://api.themoviedb.org/3/tv/2316/watch/providers?api_key='));
	});

	it('resolves to [] when the IMDb ID has no TMDb match in either movie_results or tv_results', async () => {
		const noMatch = { movie_results: [], tv_results: [] };
		global.fetch.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(noMatch) });

		const result = await fetchStreamingProviders('tt0000000');

		expect(result).toEqual([]);
		expect(global.fetch).toHaveBeenCalledTimes(1);
	});

	it('resolves to [] when the matched title has no provider data for the default region', async () => {
		const findResult = { movie_results: [{ id: 603 }] };
		const providersResult = { results: {} };
		global.fetch
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(findResult) })
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(providersResult) });

		const result = await fetchStreamingProviders('tt0133093');

		expect(result).toEqual([]);
	});

	it('resolves to [] when the default region has rent listings but no flatrate key at all', async () => {
		const findResult = { movie_results: [{ id: 603 }] };
		const providersResult = { results: { US: { rent: [{ provider_name: 'Amazon Video' }] } } };
		global.fetch
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(findResult) })
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(providersResult) });

		const result = await fetchStreamingProviders('tt0133093');

		expect(result).toEqual([]);
	});

	it('resolves to [] when the network request fails, rather than rejecting', async () => {
		global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

		await expect(fetchStreamingProviders('tt0133093')).resolves.toEqual([]);
	});

	it('resolves to [] when the /find lookup responds not-ok (e.g. bad key or rate limit)', async () => {
		global.fetch.mockResolvedValue({ ok: false, status: 429 });

		const result = await fetchStreamingProviders('tt0133093');

		expect(result).toEqual([]);
	});

	it('resolves to [] when the watch-providers lookup responds not-ok', async () => {
		const findResult = { movie_results: [{ id: 603 }] };
		global.fetch
			.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(findResult) })
			.mockResolvedValueOnce({ ok: false, status: 500 });

		const result = await fetchStreamingProviders('tt0133093');

		expect(result).toEqual([]);
	});
});
