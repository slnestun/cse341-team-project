import trip from "./schemas/trips.js";

export async function getTripById(id) {
	return trip.findOne({ id }).lean();
}

export async function getAllTrips() {
	return trip.find({}).lean();
}

export async function createTrip(tripData) {
	const createdTrip = await trip.create(tripData);
	return createdTrip.toObject();
}

export async function updateTrip(id, changes) {
	return trip
		.findOneAndUpdate(
			{ id },
			{ $set: changes },
			{
				returnDocument: "after",
				runValidators: true,
			},
		)
		.lean();
}

export async function deleteTrip(id) {
	return trip.findOneAndDelete({ id }).lean();
}

export async function getPaginatedTrips({ page, limit }) {
  const skip = (page - 1) * limit;

  const [trips, totalItems] = await Promise.all([
    trip.find({}).sort({ id: 1 }).skip(skip).limit(limit).lean(),
    trip.countDocuments()
  ]);

  return { trips, totalItems };
}
