import {
	getTrainById as findTrainById,
	getPaginatedTrains,
} from "../models/trains.js";

// GET /api/trains/:id
export async function getTrainById(req, res) {
	try {
		const { id } = req.params;
		const train = await findTrainById(id);

		if (!train) {
			return res.status(404).json({
				error: "Train not found",
			});
		}

		return res.status(200).json(train);
	} catch (error) {
		console.error("Error fetching train:", error);

		return res.status(500).json({
			error: "Failed to fetch train",
		});
	}
}

// GET /api/trains
export async function getAllTrains(req, res) {
	const pageValue = req.query.page ?? "1";
	const limitValue = req.query.limit ?? "10";

	const isPositiveInteger = (value) =>
		typeof value === "string" && /^[1-9]\d*$/.test(value);

	if (!isPositiveInteger(pageValue) || !isPositiveInteger(limitValue)) {
		return res.status(400).json({
			error: "Page and limit must be positive whole numbers.",
		});
	}

	const page = Number(pageValue);
	const limit = Number(limitValue);

	if (
		!Number.isSafeInteger(page) ||
		!Number.isSafeInteger(limit) ||
		limit > 100 ||
		!Number.isSafeInteger((page - 1) * limit)
	) {
		return res.status(400).json({
			error: "Pagination values are too large. Limit cannot exceed 100.",
		});
	}

	const searchValue = req.query.search ?? "";

	const hasBracketedSearch = Object.keys(req.query).some((key) =>
		key.startsWith("search["),
	);

	if (typeof searchValue !== "string" || hasBracketedSearch) {
		return res.status(400).json({
			error: "Search must be a string.",
		});
	}

	const search = searchValue.trim();

	if (search.length > 100) {
		return res.status(400).json({
			error: "Search cannot exceed 100 characters.",
		});
	}

	try {
		const { trains, totalItems } = await getPaginatedTrains(
			page,
			limit,
			search,
		);
		const totalPages = Math.ceil(totalItems / limit);

		return res.status(200).json({
			trains,
			filters: {
				search,
			},
			pagination: {
				page,
				limit,
				totalItems,
				totalPages,
				hasPreviousPage: page > 1 && totalPages > 0,
				hasNextPage: page < totalPages,
			},
		});
	} catch (error) {
		console.error("Error fetching trains:", error);

		return res.status(500).json({
			error: "Failed to fetch trains",
		});
	}
}
