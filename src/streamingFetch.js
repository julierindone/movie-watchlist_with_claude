const apiKey = import.meta.env.VITE_TMDB_API_KEY;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const DEFAULT_REGION = 'US';

// Subscription/ad-supported offerings only; rent/buy-only listings are excluded per the PRD.
const FLATRATE_KEY = 'flatrate';

// Resolves an IMDb ID to flatrate streaming-provider names via TMDb.
// Normalizes every failure (network/non-ok/no-match/no-data) to [] — never throws.
export async function fetchStreamingProviders(imdbID) {
	try {
		let tmdbMatch = await findTmdbId(imdbID);
		if (tmdbMatch == null) {
			return [];
		}

		return await fetchWatchProviders(tmdbMatch.id, tmdbMatch.mediaType);
	}
	catch (error) {
		console.error(`fetchStreamingProviders failed for imdbID "${imdbID}": ${error}`);
		return [];
	}
}

// Resolves an IMDb ID to a TMDb id and media type (movie or tv), or null if there's no match or the lookup fails.
async function findTmdbId(imdbID) {
	let url = `${TMDB_BASE_URL}/find/${imdbID}?external_source=imdb_id&api_key=${apiKey}`;
	const response = await fetch(url);
	if (!response.ok) {
		console.warn(`findTmdbId: TMDb /find lookup failed for imdbID "${imdbID}" with status ${response.status}.`);
		return null;
	}

	const data = await response.json();
	const movieMatch = data.movie_results?.[0];
	if (movieMatch) {
		return { id: movieMatch.id, mediaType: 'movie' };
	}

	const tvMatch = data.tv_results?.[0];
	if (tvMatch) {
		return { id: tvMatch.id, mediaType: 'tv' };
	}

	return null;
}

// Fetches current flatrate watch-provider names for a TMDb id in the default region.
async function fetchWatchProviders(tmdbId, mediaType) {
	let url = `${TMDB_BASE_URL}/${mediaType}/${tmdbId}/watch/providers?api_key=${apiKey}`;
	const response = await fetch(url);
	if (!response.ok) {
		console.warn(`fetchWatchProviders: TMDb watch-providers lookup failed for ${mediaType} tmdbId "${tmdbId}" with status ${response.status}.`);
		return [];
	}

	const data = await response.json();
	const regionData = data.results?.[DEFAULT_REGION];
	const flatrateProviders = regionData?.[FLATRATE_KEY] ?? [];
	return flatrateProviders.map(provider => provider.provider_name);
}
