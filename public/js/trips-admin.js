const formatLabel = (value) =>
    value ? value.charAt(0).toUpperCase() + value.slice(1) : "";

const hookTripsAdmin = () => {
    const list = document.querySelector("#trips-list");
    const status = document.querySelector("#trips-status");
    const prevBtn = document.querySelector("#trips-prev-page");
    const nextBtn = document.querySelector("#trips-next-page");
    const pageInfo = document.querySelector("#trips-page-info");

    const filtersForm = document.querySelector("#admin-trips-filters");
    const regionSelect = document.querySelector("#admin-region-filter");
    const seasonSelect = document.querySelector("#admin-season-filter");
    const searchInput = document.querySelector("#admin-search-input");
    const resetButton = document.querySelector("#admin-filters-reset");

    if (!list || !status || !prevBtn || !nextBtn || !pageInfo) {
        return;
    }

    let currentPage = 1;
    const limit = 10;
    let activeFilters = {
        region: "all",
        season: "all",
        search: "",
    };
    let optionsInitialized = false;

    const populateSelectOptions = (selectEl, values, defaultLabel) => {
        if (!selectEl || !Array.isArray(values)) {
            return;
        }

        const currentValue = selectEl.value;
        const fragment = document.createDocumentFragment();

        const defaultOption = document.createElement("option");
        defaultOption.value = "all";
        defaultOption.textContent = defaultLabel;
        fragment.append(defaultOption);

        values.forEach((value) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = formatLabel(value);
            fragment.append(option);
        });

        selectEl.replaceChildren(fragment);
        selectEl.value = values.includes(currentValue) ? currentValue : "all";
    };

    const buildTripsQueryString = (page) => {
        const params = new URLSearchParams({
            page: String(page),
            limit: String(limit),
        });

        if (activeFilters.region && activeFilters.region !== "all") {
            params.set("region", activeFilters.region);
        }

        if (activeFilters.season && activeFilters.season !== "all") {
            params.set("season", activeFilters.season);
        }

        const trimmedSearch = activeFilters.search.trim();
        if (trimmedSearch) {
            params.set("search", trimmedSearch);
        }

        return params.toString();
    };

    const loadTrips = async (page = currentPage) => {
        currentPage = page;

        try {
            const [tripsResponse, stationsResponse] = await Promise.all([
                fetch(`/api/trips?${buildTripsQueryString(currentPage)}`),
                fetch("/api/stations"),
            ]);

            if (!tripsResponse.ok || !stationsResponse.ok) {
                throw new Error("Unable to load trips or stations.");
            }

            const payload = await tripsResponse.json();
            const trips = Array.isArray(payload.trips) ? payload.trips : [];
            const pagination = payload.pagination;

            if (!optionsInitialized && payload.filterOptions) {
                populateSelectOptions(
                    regionSelect,
                    payload.filterOptions.regions,
                    "All Regions",
                );
                populateSelectOptions(
                    seasonSelect,
                    payload.filterOptions.seasons,
                    "Any Season",
                );
                optionsInitialized = true;
            }

            const stationsData = await stationsResponse.json();
            const stations = Array.isArray(stationsData)
                ? stationsData
                : stationsData.stations || [];

            const scheduleEntries = await Promise.all(
                trips.map(async (trip) => {
                    const response = await fetch(
                        `/api/admin/trips/${encodeURIComponent(trip.id)}/schedules`,
                    );

                    if (!response.ok) {
                        throw new Error("Unable to load schedule options.");
                    }

                    const { schedules } = await response.json();
                    return [trip.id, schedules];
                }),
            );

            const schedulesByTrip = new Map(scheduleEntries);
            const fragment = document.createDocumentFragment();

            trips.forEach((trip) => {
                const article = document.createElement("article");
                const heading = document.createElement("h2");
                const route = document.createElement("p");

                heading.textContent = trip.name;
                route.textContent = `${trip.startStation} → ${trip.endStation}`;

                const form = document.createElement("form");

                const nameLabel = document.createElement("label");
                nameLabel.className = "trip-admin-wide";
                nameLabel.textContent = "Name ";

                const nameInput = document.createElement("input");
                nameInput.type = "text";
                nameInput.value = trip.name;
                nameInput.required = true;
                nameLabel.append(nameInput);

                const descriptionLabel = document.createElement("label");
                descriptionLabel.className = "trip-admin-wide";
                descriptionLabel.textContent = "Description ";

                const descriptionInput = document.createElement("textarea");
                descriptionInput.value = trip.description;
                descriptionInput.required = true;
                descriptionLabel.append(descriptionInput);

                const saveButton = document.createElement("button");
                saveButton.type = "submit";
                saveButton.textContent = "Save changes";

                const actions = document.createElement("div");
                actions.className = "trip-admin-actions";
                actions.append(saveButton);

                const message = document.createElement("p");
                message.setAttribute("role", "status");

                const startLabel = document.createElement("label");
                startLabel.textContent = "Start station ";

                const endLabel = document.createElement("label");
                endLabel.textContent = "End station ";

                const startSelect = document.createElement("select");
                const endSelect = document.createElement("select");

                startSelect.required = true;
                endSelect.required = true;

                stations.forEach((station) => {
                    const startOption = document.createElement("option");
                    startOption.value = station.id;
                    startOption.textContent = station.name;
                    startOption.selected = station.id === trip.startStation;

                    const endOption = document.createElement("option");
                    endOption.value = station.id;
                    endOption.textContent = station.name;
                    endOption.selected = station.id === trip.endStation;

                    startSelect.append(startOption);
                    endSelect.append(endOption);
                });

                startLabel.append(startSelect);
                endLabel.append(endSelect);

                const scheduleFieldset = document.createElement("fieldset");
                const scheduleLegend = document.createElement("legend");
                scheduleLegend.textContent = "Enabled schedules";
                scheduleFieldset.append(scheduleLegend);

                const scheduleInputs = [];

                (schedulesByTrip.get(trip.id) || []).forEach((schedule) => {
                    const label = document.createElement("label");
                    const checkbox = document.createElement("input");

                    checkbox.type = "checkbox";
                    checkbox.value = schedule.id;
                    checkbox.checked = Array.isArray(trip.activeScheduleIds)
                        ? trip.activeScheduleIds.includes(schedule.id)
                        : true;

                    label.append(
                        checkbox,
                        document.createTextNode(
                            ` ${schedule.departureTime} → ${schedule.arrivalTime}` +
                            ` (${(schedule.daysOfWeek || []).join(", ")})`,
                        ),
                    );

                    scheduleInputs.push(checkbox);
                    scheduleFieldset.append(label);
                });

                if (scheduleInputs.length === 0) {
                    const notice = document.createElement("p");
                    notice.textContent = "This trip has no existing schedules.";
                    scheduleFieldset.append(notice);
                }

                form.append(
                    nameLabel,
                    descriptionLabel,
                    startLabel,
                    endLabel,
                    scheduleFieldset,
                    actions,
                    message,
                );

                form.addEventListener("submit", async (event) => {
                    event.preventDefault();
                    saveButton.disabled = true;
                    message.textContent = "Saving…";

                    try {
                        const response = await fetch(
                            `/api/trips/${encodeURIComponent(trip.id)}`,
                            {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    name: nameInput.value,
                                    description: descriptionInput.value,
                                    startStation: startSelect.value,
                                    endStation: endSelect.value,
                                    activeScheduleIds: scheduleInputs
                                        .filter((checkbox) => checkbox.checked)
                                        .map((checkbox) => Number(checkbox.value)),
                                }),
                            },
                        );

                        const result = await response.json();

                        if (!response.ok) {
                            throw new Error(result.message || "Unable to update trip.");
                        }

                        await loadTrips(currentPage);
                        status.textContent = "Trip updated successfully.";
                    } catch (error) {
                        message.textContent = error.message;
                    } finally {
                        saveButton.disabled = false;
                    }
                });

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.textContent = "Delete trip";

                deleteButton.addEventListener("click", async () => {
                    if (
                        !window.confirm(`Delete "${trip.name}"? This cannot be undone.`)
                    ) {
                        return;
                    }

                    deleteButton.disabled = true;
                    saveButton.disabled = true;
                    message.textContent = "Deleting…";

                    try {
                        const response = await fetch(
                            `/api/trips/${encodeURIComponent(trip.id)}`,
                            { method: "DELETE" },
                        );

                        if (!response.ok) {
                            const result = await response.json();
                            throw new Error(result.message || "Unable to delete trip.");
                        }

                        await loadTrips(currentPage);
                        status.textContent = "Trip deleted successfully.";
                    } catch (error) {
                        message.textContent = error.message;
                    } finally {
                        deleteButton.disabled = false;
                        saveButton.disabled = false;
                    }
                });

                actions.append(deleteButton);

                article.append(heading, route, form);
                fragment.append(article);
            });

            list.replaceChildren(fragment);

            if (pagination) {
                prevBtn.disabled = !pagination.hasPreviousPage;
                nextBtn.disabled = !pagination.hasNextPage;
                pageInfo.textContent = `Page ${pagination.page} of ${Math.max(pagination.totalPages || 1, 1)}`;
            }

            status.textContent = trips.length
                ? `${trips.length} trips loaded.`
                : "No trips found.";
        } catch (error) {
            status.textContent = error.message;
        }
    };

    const applyFilters = () => {
        activeFilters = {
            region: regionSelect?.value || "all",
            season: seasonSelect?.value || "all",
            search: searchInput?.value || "",
        };

        loadTrips(1);
    };

    regionSelect?.addEventListener("change", applyFilters);
    seasonSelect?.addEventListener("change", applyFilters);

    filtersForm?.addEventListener("submit", (event) => {
        event.preventDefault();
        applyFilters();
    });

    resetButton?.addEventListener("click", () => {
        if (regionSelect) {
            regionSelect.value = "all";
        }
        if (seasonSelect) {
            seasonSelect.value = "all";
        }
        if (searchInput) {
            searchInput.value = "";
        }

        activeFilters = {
            region: "all",
            season: "all",
            search: "",
        };

        loadTrips(1);
    });

    prevBtn.addEventListener("click", () => {
        if (currentPage > 1) {
            loadTrips(currentPage - 1);
        }
    });

    nextBtn.addEventListener("click", () => {
        loadTrips(currentPage + 1);
    });

    loadTrips(1);
};

document.addEventListener("DOMContentLoaded", () => {
    hookTripsAdmin();
});