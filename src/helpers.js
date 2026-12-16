import { resultsArray } from './search.js';

export function resetAll() {
	resultsArray.length = 0;
	document.getElementById('main-wrapper').innerHTML = '';
}

export function getSpaceSaver(status) {
	let message;

	toggleMainSection('space-saver');

	// Empty watchlist
	if (status === 'watchlist') {
		message = `your watchlist is empty.</p>
		<p>visit the <a href="index.html">search page</a> to find your favorites.`;
	}
	// Title not found in API
	else if (status === "no_matches") {
		message = `I couldn't find that title.<br>Check your spelling and try again.`;
	}
	// No watchlist items match the chosen genre and/or watched-status filter
	else if (status === "no_filter_matches") {
		message = `No titles in your watchlist match that filter.<br>Try a different filter.`;
	}
	// what'a this for, and is it needed? i think maybe when connection broken...
	else {
		message = `Something went wrong!<br>Please try again.`;
	}
	document.getElementById('main').innerHTML =
		`<div id="main-wrapper">
			<p>${message}</p>
			<i class="fa-solid fa-film"></i>
		</div>`;
}

// Escapes characters that would break markup when inserted via innerHTML.
export function escapeHtml(text) {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

// Reads a stored preference by key, falling back when absent.
export function getStoredPreference(key, fallback) {
	return localStorage.getItem(key) ?? fallback;
}

// Writes a preference to localStorage under the given key.
export function setStoredPreference(key, value) {
	localStorage.setItem(key, value);
}

export function toggleMainSection(goal = 'list') {
	let mainWrapper = document.getElementById('main-wrapper');
	if (goal === 'space-saver') {
		main.classList.add('space-saver');
		mainWrapper.classList.remove('card-wrapper');
	}
	else {
		main.classList.remove('space-saver');
		mainWrapper.classList.add('card-wrapper');
	}
}

// Shows the remove-confirmation dialog for movieTitle, resolving true if the
// user confirms removal (or the dialog is missing), false if cancelled/failed.
export function confirmRemoveFromWatchlist(movieTitle) {
	let dialog = document.getElementById('remove-confirm-dialog');
	if (dialog == null) {
		return Promise.resolve(true);
	}

	let movieTitleSpan = document.getElementById('remove-confirm-movie-title');
	if (movieTitleSpan != null) {
		movieTitleSpan.textContent = movieTitle ?? '';
	}

	return new Promise(resolve => {
		dialog.addEventListener('close', () => resolve(dialog.returnValue === 'remove'), { once: true });
		dialog.showModal();
	}).catch(error => {
		// Fail closed: if the dialog itself couldn't be shown (e.g. showModal()'s
		// InvalidStateError on an already-open dialog), don't remove the movie.
		console.error(`confirmRemoveFromWatchlist failed to open the dialog: ${error}`);
		return false;
	});
}
