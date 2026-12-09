import {
    getPaginatedTrips,
    getTripFilterOptions,
    getTripById as findTripById,
    createTrip as saveNewTrip,
    updateTrip as saveTripChanges,
    deleteTrip as removeTrip
} from '../models/trips.js';
import { getDb } from '../db/connect.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePositiveInteger = (value, defaultValue) => {
    if (value === undefined) {
        return defaultValue;
    }

    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
        return null;
    }

    const parsedValue = Number(value);

    return Number.isSafeInteger(parsedValue) && parsedValue > 0
        ? parsedValue
        : null;
};

const parseOptionalFilter = (value, fieldName) => {
    if (value === undefined) {
        return { value: null };
    }

    if (typeof value !== 'string' || !value.trim()) {
        return { error: `${fieldName} must be a non-empty string.` };
    }

    return { value: value.trim().toLowerCase() };
};

// GET /api/trips
const getAllTrips = async (req, res) => {
    const page = parsePositiveInteger(req.query.page, DEFAULT_PAGE);
    const limit = parsePositiveInteger(req.query.limit, DEFAULT_LIMIT);
    const regionResult = parseOptionalFilter(req.query.region, 'region');
    const seasonResult = parseOptionalFilter(req.query.season, 'season');
    const searchResult = parseOptionalFilter(req.query.search, 'search');

    if (
        page === null ||
        limit === null ||
        limit > MAX_LIMIT ||
        regionResult.error ||
        seasonResult.error ||
        searchResult.error
    ) {
        return res.status(400).json({
            message:
                regionResult.error ||
                seasonResult.error ||
                searchResult.error ||
                `page must be a positive integer and limit must be a positive integer no greater than ${MAX_LIMIT}.`
        });
    }

    try {
        const filterOptions = await getTripFilterOptions();
        const filters = {
            region: regionResult.value,
            season: seasonResult.value,
            search: searchResult.value
        };

        if (
            (filters.region && !filterOptions.regions.includes(filters.region)) ||
            (filters.season && !filterOptions.seasons.includes(filters.season))
        ) {
            return res.status(400).json({
                message: 'region and season must match available trip values.'
            });
        }

        const { trips, totalItems } = await getPaginatedTrips({
            page,
            limit,
            filters
        });
        const totalPages = Math.ceil(totalItems / limit);

        return res.status(200).json({
            trips,
            pagination: {
                page,
                limit,
                totalItems,
                totalPages,
                hasPreviousPage: page > 1,
                hasNextPage: page < totalPages
            },
            filters,
            filterOptions
        });
    } catch (error) {
        console.error('Error retrieving trips:', error);
        return res.status(500).json({
            message: 'Unable to retrieve trips.'
        });
    }
};

// POST /api/trips
export async function createTrip(req, res) {
	try {
		const tripId = req.body?.id;

		if (typeof tripId === "string" && tripId.trim()) {
			const existingTrip = await findTripById(tripId.trim());

			if (existingTrip) {
				return res.status(409).json({
					message: "A trip with this ID already exists.",
				});
			}
		}

		const createdTrip = await saveNewTrip(req.body ?? {});
		return res.status(201).json(createdTrip);
	} catch (error) {
		if (error.name === "ValidationError" || error.name === "CastError") {
			return res.status(400).json({
				message: "Invalid trip details.",
			});
		}

		if (error.code === 11000) {
			return res.status(409).json({
				message: "A trip with this ID already exists.",
			});
		}

		console.error("Error creating trip:", error);
		return res.status(500).json({
			message: "Unable to create trip.",
		});
	}
}

// GET /api/trips/:id
const getTripById = async (req, res) => {
	try {
		const trip = await findTripById(req.params.id);

		if (!trip) {
			return res.status(404).json({
				message: "Trip not found.",
			});
		}

		return res.status(200).json(trip);
	} catch (error) {
		console.error("Error retrieving trip:", error);
		return res.status(500).json({
			message: "Unable to retrieve trip.",
		});
	}
};

// Render the Trips list page
const listTripsPage = (req, res) => {
	return res.render("trips/list", {
		title: "Scenic Train Trips",
	});
};

// Render the Trips Admin page
const tripsAdminPage = (req, res) => {
    return res.render('trips/admin', {
        title: 'Trips Admin'
    });
};

// Render an individual Trip details page
const tripDetailsPage = async (req, res) => {
	try {
		const { tripId } = req.params;
		const details = await findTripById(tripId);

		if (!details) {
			return res.status(404).render("errors/404", {
				title: "Trip Not Found",
			});
		}

		details.schedules = await getDb()
			.collection("schedules")
			.find({ tripId })
			.toArray();

		return res.render("trips/details", {
			title: "Trip Details",
			details,
		});
	} catch (error) {
		console.error("Error rendering trip details:", error);
		return res.status(500).send("Unable to load trip details.");
	}
};

export async function updateTrip(req, res) {
	const { name, description, startStation, endStation, activeScheduleIds } =
		req.body ?? {};

	const fields = [name, description, startStation, endStation];

	if (fields.some((value) => typeof value !== "string" || !value.trim())) {
		return res.status(400).json({
			message: "Name, description, and both stations are required.",
		});
	}

	const start = startStation.trim();
	const end = endStation.trim();

	if (start === end) {
		return res.status(400).json({
			message: "Start and end stations must be different.",
		});
	}
	if (
		!Array.isArray(activeScheduleIds) ||
		activeScheduleIds.some((id) => !Number.isInteger(id))
	) {
		return res.status(400).json({
			message: "Schedule IDs must be an array of integers.",
		});
	}

	const selectedIds = [...new Set(activeScheduleIds)];
	try {
		const stationCount = await getDb()
			.collection("stations")
			.countDocuments({ id: { $in: [start, end] } });

		if (stationCount !== 2) {
			return res.status(400).json({
				message: "Select existing stations.",
			});
		}
		const scheduleCount = await getDb()
			.collection("schedules")
			.countDocuments({
				tripId: req.params.id,
				id: { $in: selectedIds },
			});

		if (scheduleCount !== selectedIds.length) {
			return res.status(400).json({
				message: "Select existing schedules belonging to this trip.",
			});
		}
		const updatedTrip = await saveTripChanges(req.params.id, {
			name: name.trim(),
			description: description.trim(),
			startStation: start,
			endStation: end,
			activeScheduleIds: selectedIds,
		});

		if (!updatedTrip) {
			return res.status(404).json({
				message: "Trip not found.",
			});
		}

		return res.status(200).json(updatedTrip);
	} catch (error) {
		if (error.name === "ValidationError") {
			return res.status(400).json({
				message: "Invalid trip details.",
			});
		}

		console.error("Error updating trip:", error);

		return res.status(500).json({
			message: "Unable to update trip.",
		});
	}
}

export async function deleteTrip(req, res) {
	try {
		const deletedTrip = await removeTrip(req.params.id);

		if (!deletedTrip) {
			return res.status(404).json({
				message: "Trip not found.",
			});
		}

		return res.status(204).end();
	} catch (error) {
		console.error("Error deleting trip:", error);

		return res.status(500).json({
			message: "Unable to delete trip.",
		});
	}
}

export async function getTripScheduleOptions(req, res) {
	try {
		const trip = await findTripById(req.params.id);

		if (!trip) {
			return res.status(404).json({
				message: "Trip not found.",
			});
		}

		const schedules = await getDb()
			.collection("schedules")
			.find({ tripId: req.params.id })
			.sort({ departureTime: 1 })
			.toArray();

		return res.status(200).json({ schedules });
	} catch (error) {
		console.error("Error loading schedule options:", error);

		return res.status(500).json({
			message: "Unable to load schedule options.",
		});
	}
}

export { getAllTrips, getTripById, listTripsPage, tripsAdminPage, tripDetailsPage };