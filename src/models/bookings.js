//src/models/bookings.js.
import booking from "./schemas/bookings.js";

export async function getBookingById(id) {
	return booking.findOne({ id }).lean();
}

export async function getAllBookings() {
	return booking.find({}).lean();
}

export async function getBookingByPassengerEmail(email){
	const normalizedEmail = String(email || "").trim().toLowerCase();
	const conditions = [];

	if (normalizedEmail) {
		conditions.push({ "passengers.email": normalizedEmail });
	}

	if (userId && mongoose.Types.ObjectId.isValid(userId)) {
		const objectId = new mongoose.Types.ObjectId(userId);
		conditions.push({ userId: objectId }, { createdBy: objectId });
	}

	if (conditions.length === 0) {
		return [];
	}


	return booking
		.find({ "passengers.email": normalizedEmail })
		.lean()
		.collation({ locale: "en", strength: 2 });
}

export const createBooking = async (bookingData) => {
	const newBooking = await booking.create(bookingData);
	return newBooking;
};

export async function updateBookingById(id, updateData) {
	return booking
		.findOneAndUpdate(
			{ id },
			{ $set: updateData },
			{ new: true, runValidators: true },
		)
		.lean();
}

export async function deleteBookingById(id) {
	return booking.findOneAndDelete({ id }).lean();
}