const formatLabel = (value) =>
    value ? value.charAt(0).toUpperCase() + value.slice(1) : '';

const hookTripsAdmin = () => {
    const listEl = document.getElementById('admin-trips-list');
    const templateEl = document.getElementById('admin-trip-card-template');
    const loadingEl = document.getElementById('admin-trips-loading');
    const errorEl = document.getElementById('admin-trips-error');
    const emptyEl = document.getElementById('admin-trips-empty');
    const previousButton = document.getElementById('admin-trips-previous');
    const nextButton = document.getElementById('admin-trips-next');
    const pageSummary = document.getElementById('admin-trips-page-summary');
    const filtersForm = document.getElementById('admin-trips-filters');
    const regionSelect = document.getElementById('admin-region-filter');
    const seasonSelect = document.getElementById('admin-season-filter');
    const searchInput = document.getElementById('admin-search-input');
    const resetButton = document.getElementById('admin-filters-reset');

    if (!listEl || !templateEl) {
        return;
    }

    let currentPage = 1;
    let activeFilters = {
        region: 'all',
        season: 'all',
        search: ''
    };
    const knownRegions = new Set();
    const knownSeasons = new Set();

    const getTripSeason = (trip) => trip.bestSeason ?? trip.season ?? '';

    const populateSelectOptions = (selectEl, values, defaultLabel) => {
        if (!selectEl) {
            return;
        }

        const currentValue = selectEl.value;
        const fragment = document.createDocumentFragment();

        const defaultOption = document.createElement('option');
        defaultOption.value = 'all';
        defaultOption.textContent = defaultLabel;
        fragment.appendChild(defaultOption);

        values.forEach((value) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = formatLabel(value);
            fragment.appendChild(option);
        });

        selectEl.replaceChildren(fragment);
        selectEl.value = values.includes(currentValue) ? currentValue : 'all';
    };

    const syncFilterOptions = (trips) => {
        let added = false;

        trips.forEach((trip) => {
            if (typeof trip.region === 'string' && trip.region.trim()) {
                const normalizedRegion = trip.region.trim().toLowerCase();
                if (!knownRegions.has(normalizedRegion)) {
                    knownRegions.add(normalizedRegion);
                    added = true;
                }
            }

            const seasonVal = getTripSeason(trip);
            if (typeof seasonVal === 'string' && seasonVal.trim()) {
                const normalizedSeason = seasonVal.trim().toLowerCase();
                if (!knownSeasons.has(normalizedSeason)) {
                    knownSeasons.add(normalizedSeason);
                    added = true;
                }
            }
        });

        if (added) {
            populateSelectOptions(
                regionSelect,
                Array.from(knownRegions).sort(),
                'All Regions'
            );
            populateSelectOptions(
                seasonSelect,
                Array.from(knownSeasons).sort(),
                'Any Season'
            );
        }
    };

    const matchesActiveFilters = (trip) => {
        const selectedRegion = activeFilters.region?.toLowerCase() || 'all';
        if (selectedRegion !== 'all') {
            const tripRegion = (trip.region ?? '').toString().trim().toLowerCase();
            if (tripRegion !== selectedRegion) {
                return false;
            }
        }

        const selectedSeason = activeFilters.season?.toLowerCase() || 'all';
        if (selectedSeason !== 'all') {
            const tripSeason = getTripSeason(trip).toString().trim().toLowerCase();
            if (tripSeason !== selectedSeason) {
                return false;
            }
        }

        const query = activeFilters.search.trim().toLowerCase();
        if (query) {
            const name = (trip.name ?? '').toString().toLowerCase();
            const description = (trip.description ?? '').toString().toLowerCase();
            if (!name.includes(query) && !description.includes(query)) {
                return false;
            }
        }

        return true;
    };

    const renderTrips = (trips) => {
        const fragment = document.createDocumentFragment();

        trips.forEach((trip) => {
            const card = templateEl.content.cloneNode(true);
            const cardEl = card.querySelector('.route-card');

            if (cardEl && trip.region) {
                cardEl.classList.add(trip.region);
            }

            card.querySelector('[data-field="name"]').textContent = trip.name ?? '';
            card.querySelector('[data-field="region"]').textContent = trip.region ?? '';
            card.querySelector('[data-field="id"]').textContent = trip.id ?? '';
            card.querySelector('[data-field="startStation"]').textContent = trip.startStation ?? '';
            card.querySelector('[data-field="endStation"]').textContent = trip.endStation ?? '';
            card.querySelector('[data-field="duration"]').textContent = trip.duration ?? '';
            card.querySelector('[data-field="distance"]').textContent = trip.distance ?? '';
            card.querySelector('[data-field="description"]').textContent = trip.description ?? '';

            const seasonVal = getTripSeason(trip);
            const seasonEl = card.querySelector('[data-field="season"]');
            if (seasonEl) {
                seasonEl.textContent = seasonVal ? `Best in ${seasonVal}` : '';
                if (seasonVal) {
                    seasonEl.classList.add(`season-${seasonVal}`);
                }
            }

            const detailsLink = card.querySelector('[data-field="details"]');
            if (detailsLink && trip.id) {
                detailsLink.href = `/trips/${encodeURIComponent(trip.id)}`;
            }

            fragment.appendChild(card);
        });

        listEl.replaceChildren(fragment);

        if (emptyEl) {
            emptyEl.hidden = trips.length > 0;
        }
    };

    const buildQueryString = (page) => {
        const params = new URLSearchParams({
            page: String(page),
            limit: '10'
        });

        return params.toString();
    };

    const hasActiveFilters = () => {
        return (
            (activeFilters.region && activeFilters.region !== 'all') ||
            (activeFilters.season && activeFilters.season !== 'all') ||
            Boolean(activeFilters.search.trim())
        );
    };

    const loadTrips = async (page) => {
        if (loadingEl) {
            loadingEl.hidden = false;
            loadingEl.textContent = 'Loading trips...';
        }

        if (errorEl) {
            errorEl.hidden = true;
        }

        try {
            const response = await fetch(`/api/trips?${buildQueryString(page)}`);

            if (!response.ok) {
                throw new Error(`Failed to load trips (${response.status})`);
            }

            const payload = await response.json();
            const allPageTrips = Array.isArray(payload.trips) ? payload.trips : [];
            const pagination = payload.pagination;

            if (!pagination) {
                throw new Error('Pagination information was not provided.');
            }

            syncFilterOptions(allPageTrips);
            const filteredTrips = allPageTrips.filter(matchesActiveFilters);

            currentPage = pagination.page;
            renderTrips(filteredTrips);

            if (previousButton) {
                previousButton.disabled = !pagination.hasPreviousPage;
            }

            if (nextButton) {
                nextButton.disabled = !pagination.hasNextPage;
            }

            if (pageSummary) {
                if (pagination.totalItems === 0) {
                    pageSummary.textContent = 'No matching trips found.';
                } else if (hasActiveFilters()) {
                    pageSummary.textContent = `Page ${pagination.page} of ${pagination.totalPages} (${filteredTrips.length} shown of ${pagination.totalItems} total trips)`;
                } else {
                    pageSummary.textContent = `Page ${pagination.page} of ${pagination.totalPages} (${pagination.totalItems} total trips)`;
                }
            }
        } catch (error) {
            console.error('Error loading trips admin list:', error);

            if (errorEl) {
                errorEl.hidden = false;
            }
        } finally {
            if (loadingEl) {
                loadingEl.hidden = true;
            }
        }
    };

    const applyFilters = () => {
        activeFilters = {
            region: regionSelect?.value || 'all',
            season: seasonSelect?.value || 'all',
            search: searchInput?.value || ''
        };

        loadTrips(1);
    };

    regionSelect?.addEventListener('change', applyFilters);
    seasonSelect?.addEventListener('change', applyFilters);

    filtersForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        applyFilters();
    });

    resetButton?.addEventListener('click', () => {
        if (regionSelect) {
            regionSelect.value = 'all';
        }
        if (seasonSelect) {
            seasonSelect.value = 'all';
        }
        if (searchInput) {
            searchInput.value = '';
        }

        activeFilters = {
            region: 'all',
            season: 'all',
            search: ''
        };

        loadTrips(1);
    });

    previousButton?.addEventListener('click', () => {
        if (currentPage > 1) {
            loadTrips(currentPage - 1);
        }
    });

    nextButton?.addEventListener('click', () => {
        loadTrips(currentPage + 1);
    });

    loadTrips(currentPage);
};

document.addEventListener('DOMContentLoaded', () => {
    hookTripsAdmin();
});