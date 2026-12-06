//src/models/trains.js.
import train from "./schemas/trains.js";

export async function getTrainById(id) {
	return train.findOne({ id }).lean();
}

export async function getAllTrains() {
	return train.find({}).lean();
}

export async function getPaginatedTrains(page, limit, search = "") {
	const skip = (page - 1) * limit;
	let filter = {};

	if (search) {
		const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		const keyword = new RegExp(escapedSearch, "i");

		filter = {
			$or: [{ name: keyword }, { operator: keyword }, { description: keyword }],
		};
	}

	const trains = await train
		.find(filter)
		.sort({ name: 1, id: 1 })
		.skip(skip)
		.limit(limit)
		.lean();

	const totalItems = await train.countDocuments(filter);

	return { trains, totalItems };
}
