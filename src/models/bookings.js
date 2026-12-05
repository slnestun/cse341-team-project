// src/models/bookings.js
import booking from "./schemas/bookings.js";
import mongoose from "mongoose";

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

export async function getBookingByPassengerEmail(email, userId) {
	const normalizedEmail = String(email || "")
		.trim()
		.toLowerCase();
	const conditions = [];

	if (normalizedEmail) {
		conditions.push({ "passengers.email": normalizedEmail });
	}

	if (userId && mongoose.Types.ObjectId.isValid(userId)) {
		conditions.push({ userId: new mongoose.Types.ObjectId(userId) });
	}

	if (conditions.length === 0) {
		return [];
	}

	return booking
		.find({ $or: conditions })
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
