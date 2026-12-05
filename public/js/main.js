import { createLatestRequest } from "./latest-request.js";

const hookTripsCatalog = async () => {
	const listEl = document.getElementById("trips-list");
	const templateEl = document.getElementById("trip-card-template");
	const loadingEl = document.getElementById("trips-loading");
	const errorEl = document.getElementById("trips-error");
	const emptyEl = document.getElementById("trips-empty");
	const previousButton = document.getElementById("trips-previous");
	const nextButton = document.getElementById("trips-next");
	const pageSummary = document.getElementById("trips-page-summary");
	const filtersForm = document.getElementById("trip-filters");
	const searchInput = document.getElementById("trip-search");
	const regionFilter = document.getElementById("region-filter");
	const seasonFilter = document.getElementById("season-filter");

	if (!listEl || !templateEl) {
		return;
	}

	let currentPage = 1;
	let searchTimer;
	const latestRequest = createLatestRequest();

	const populateFilter = (select, options, allLabel) => {
		if (!select || !Array.isArray(options)) {
			return;
		}

		const selectedValue = select.value;
		const fragment = document.createDocumentFragment();
		const allOption = document.createElement("option");

		allOption.value = "";
		allOption.textContent = allLabel;
		fragment.appendChild(allOption);

		options.forEach((option) => {
			const optionEl = document.createElement("option");
			optionEl.value = option;
			optionEl.textContent = option;
			fragment.appendChild(optionEl);
		});

		select.replaceChildren(fragment);
		select.value = options.includes(selectedValue) ? selectedValue : "";
	};

	const getFilters = () => ({
		region: regionFilter?.value || "",
		season: seasonFilter?.value || "",
		search: searchInput?.value.trim() || "",
	});

	const renderTrips = (trips) => {
		const fragment = document.createDocumentFragment();

		trips.forEach((trip) => {
			const card = templateEl.content.cloneNode(true);
			const cardEl = card.querySelector(".route-card");

			cardEl.classList.add(trip.region);

			card.querySelector('[data-field="name"]').textContent = trip.name;
			card.querySelector('[data-field="region"]').textContent = trip.region;
			card.querySelector('[data-field="startStation"]').textContent =
				trip.startStation;
			card.querySelector('[data-field="endStation"]').textContent =
				trip.endStation;
			card.querySelector('[data-field="duration"]').textContent = trip.duration;
			card.querySelector('[data-field="distance"]').textContent = trip.distance;
			card.querySelector('[data-field="description"]').textContent =
				trip.description;

			const seasonEl = card.querySelector('[data-field="season"]');
			seasonEl.textContent = `Best in ${trip.bestSeason}`;
			seasonEl.classList.add(`season-${trip.bestSeason}`);

			const highlightsEl = card.querySelector('[data-field="highlights"]');

			(trip.highlights || []).forEach((highlight) => {
				const tag = document.createElement("span");
				tag.className = "highlight-tag";
				tag.textContent = highlight;
				highlightsEl.appendChild(tag);
			});

			const detailsLink = card.querySelector('[data-field="details"]');
			detailsLink.href = `/trips/${encodeURIComponent(trip.id)}`;

			fragment.appendChild(card);
		});

		listEl.replaceChildren(fragment);

		if (emptyEl) {
			emptyEl.hidden = trips.length > 0;
		}
	};

	const loadTrips = async (page) => {
		const request = latestRequest.begin();

		if (loadingEl) {
			loadingEl.hidden = false;
			loadingEl.textContent = "Loading trips...";
		}

		if (errorEl) {
			errorEl.hidden = true;
		}

		try {
			const parameters = new URLSearchParams({
				page: String(page),
				limit: "10",
			});
			const filters = getFilters();

			Object.entries(filters).forEach(([key, value]) => {
				if (value) {
					parameters.set(key, value);
				}
			});

			const response = await fetch(`/api/trips?${parameters}`, {
				signal: request.signal,
			});

			if (!response.ok) {
				throw new Error(`Failed to load trips (${response.status})`);
			}

			const payload = await response.json();
			const trips = Array.isArray(payload.trips) ? payload.trips : [];
			const pagination = payload.pagination;

			if (!pagination) {
				throw new Error("Pagination information was not provided.");
			}

			if (!request.isCurrent()) {
				return;
			}

			currentPage = pagination.page;
			renderTrips(trips);
			populateFilter(
				regionFilter,
				payload.filterOptions?.regions,
				"All Regions",
			);
			populateFilter(
				seasonFilter,
				payload.filterOptions?.seasons,
				"Any Season",
			);

			if (previousButton) {
				previousButton.disabled = !pagination.hasPreviousPage;
			}

			if (nextButton) {
				nextButton.disabled = !pagination.hasNextPage;
			}

			if (pageSummary) {
				pageSummary.textContent =
					pagination.totalItems === 0
						? "No matching trips found."
						: `Page ${pagination.page} of ${pagination.totalPages}`;
			}
		} catch (error) {
			if (error.name === "AbortError" || !request.isCurrent()) {
				return;
			}

			console.error("Error loading trips:", error);

			if (errorEl) {
				errorEl.hidden = false;
			}
		} finally {
			if (loadingEl && request.isCurrent()) {
				loadingEl.hidden = true;
			}
		}
	};

	previousButton?.addEventListener("click", () => {
		loadTrips(currentPage - 1);
	});

	nextButton?.addEventListener("click", () => {
		loadTrips(currentPage + 1);
	});

	filtersForm?.addEventListener("submit", (event) => {
		event.preventDefault();
		loadTrips(1);
	});

	regionFilter?.addEventListener("change", () => {
		loadTrips(1);
	});

	seasonFilter?.addEventListener("change", () => {
		loadTrips(1);
	});

	searchInput?.addEventListener("input", () => {
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => loadTrips(1), 300);
	});

	loadTrips(currentPage);
};

const hookTrainsCatalog = async () => {
	const listEl = document.getElementById("trains-list");
	const templateEl = document.getElementById("train-card-template");
	const loadingEl = document.getElementById("trains-loading");
	const errorEl = document.getElementById("trains-error");

	const previousButton = document.getElementById("trains-previous");
	const nextButton = document.getElementById("trains-next");
	const pageInfo = document.getElementById("trains-page-info");

	const searchForm = document.getElementById("train-search-form");
	const searchInput = document.getElementById("train-search");
	const clearButton = document.getElementById("train-search-clear");

	if (!listEl || !templateEl) {
		return;
	}
	const renderTrains = (trains) => {
		const fragment = document.createDocumentFragment();

		trains.forEach((train) => {
			const card = templateEl.content.cloneNode(true);
			const imageEl = card.querySelector('[data-field="image"]');

			imageEl.src = train.imageUrl;
			imageEl.alt = train.imageAlt || `${train.name} train`;

			card.querySelector('[data-field="name"]').textContent = train.name;
			card.querySelector('[data-field="operator"]').textContent =
				train.operator;
			card.querySelector('[data-field="type"]').textContent = train.type;
			card.querySelector('[data-field="speed"]').textContent =
				`${train.maxSpeedKmh} km/h`;
			card.querySelector('[data-field="seats"]').textContent =
				`${train.capacity} seats`;
			card.querySelector('[data-field="power"]').textContent =
				train.powerSource;
			card.querySelector('[data-field="description"]').textContent =
				train.description;
			card.querySelector('[data-field="best-for"]').textContent = train.bestFor;

			fragment.appendChild(card);
		});

		listEl.replaceChildren(fragment);
	};

	let currentPage = 1;
	let pagination = null;

	let activeSearch = "";
	const latestRequest = createLatestRequest();

	const loadTrains = async (page) => {
		const request = latestRequest.begin();
		previousButton.disabled = true;
		nextButton.disabled = true;

		if (loadingEl) {
			loadingEl.hidden = false;
		}

		if (errorEl) {
			errorEl.hidden = true;
		}

		try {
			const parameters = new URLSearchParams({
				page: String(page),
				limit: "10",
			});

			if (activeSearch) {
				parameters.set("search", activeSearch);
			}

			const response = await fetch(`/api/trains?${parameters}`, {
				signal: request.signal,
			});

			if (!response.ok) {
				throw new Error(`Failed to load trains (${response.status})`);
			}

			const payload = await response.json();

			if (!Array.isArray(payload.trains) || !payload.pagination) {
				throw new Error("Invalid train response.");
			}

			if (!request.isCurrent()) {
				return;
			}

			renderTrains(payload.trains);

			pagination = payload.pagination;
			currentPage = pagination.page;

			pageInfo.textContent =
				pagination.totalItems === 0
					? "No matching trains found."
					: `Page ${currentPage} of ${pagination.totalPages}`;
		} catch (error) {
			if (error.name === "AbortError" || !request.isCurrent()) {
				return;
			}

			console.error("Error loading trains:", error);

			if (errorEl) {
				errorEl.hidden = false;
				errorEl.textContent =
					"Unable to load trains. Please refresh or try the page again.";
			}
		} finally {
			if (request.isCurrent()) {
				if (loadingEl) {
					loadingEl.hidden = true;
				}

				previousButton.disabled = !pagination?.hasPreviousPage;
				nextButton.disabled = !pagination?.hasNextPage;
			}
		}
	};

	previousButton.addEventListener("click", () => {
		loadTrains(currentPage - 1);
	});

	nextButton.addEventListener("click", () => {
		loadTrains(currentPage + 1);
	});

	loadTrains(currentPage);
	searchForm.addEventListener("submit", (event) => {
		event.preventDefault();
		activeSearch = searchInput.value.trim();
		loadTrains(1);
	});

	clearButton.addEventListener("click", () => {
		searchInput.value = "";
		activeSearch = "";
		loadTrains(1);
	});
};

document.addEventListener("DOMContentLoaded", () => {
	hookTripsCatalog();
	hookTrainsCatalog();
});
