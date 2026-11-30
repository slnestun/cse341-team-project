// src/models/bookings.js
import booking from "./schemas/bookings.js";

function escapeRegex(value = "") {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getBookingById(id) {
	return booking.findOne({ id }).lean();
}

export async function getAllBookings(filter = {}) {
	const mongoFilter = {};

	if (filter.passengerEmail) {
		const normalizedEmail = String(filter.passengerEmail).trim();
		mongoFilter["passengers.email"] = {
			$regex: new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i"),
		};
	}

	return booking.find(mongoFilter).lean();
}

export const createBooking = async (bookingData) => {
	const newBooking = await booking.create(bookingData);
	return newBooking;
};