const hookTripsAdmin = () => {
    const listEl = document.getElementById('admin-trips-list');
    const templateEl = document.getElementById('admin-trip-card-template');
    const loadingEl = document.getElementById('admin-trips-loading');
    const errorEl = document.getElementById('admin-trips-error');
    const emptyEl = document.getElementById('admin-trips-empty');
    const previousButton = document.getElementById('admin-trips-previous');
    const nextButton = document.getElementById('admin-trips-next');
    const pageSummary = document.getElementById('admin-trips-page-summary');

    if (!listEl || !templateEl) {
        return;
    }

    let currentPage = 1;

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

            const seasonEl = card.querySelector('[data-field="season"]');
            if (seasonEl) {
                seasonEl.textContent = trip.bestSeason ? `Best in ${trip.bestSeason}` : '';
                if (trip.bestSeason) {
                    seasonEl.classList.add(`season-${trip.bestSeason}`);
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

    const loadTrips = async (page) => {
        if (loadingEl) {
            loadingEl.hidden = false;
            loadingEl.textContent = 'Loading trips...';
        }

        if (errorEl) {
            errorEl.hidden = true;
        }

        try {
            const response = await fetch(`/api/trips?page=${encodeURIComponent(page)}&limit=10`);

            if (!response.ok) {
                throw new Error(`Failed to load trips (${response.status})`);
            }

            const payload = await response.json();
            const trips = Array.isArray(payload.trips) ? payload.trips : [];
            const pagination = payload.pagination;

            if (!pagination) {
                throw new Error('Pagination information was not provided.');
            }

            currentPage = pagination.page;
            renderTrips(trips);

            if (previousButton) {
                previousButton.disabled = !pagination.hasPreviousPage;
            }

            if (nextButton) {
                nextButton.disabled = !pagination.hasNextPage;
            }

            if (pageSummary) {
                pageSummary.textContent = pagination.totalItems === 0
                    ? 'No trips available.'
                    : `Page ${pagination.page} of ${pagination.totalPages} (${pagination.totalItems} total trips)`;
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