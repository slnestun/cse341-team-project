//src/controllers/bookins.js
import { getDb } from "../db/connect.js";
import { generateConfirmationCode } from "../includes/helpers.js";
import {
	getAllBookings as findAllBookings,
	createBooking,
	getBookingById,
} from "../models/bookings.js";
import { getAllTicketClasses } from "../models/ticket-classes.js";

export async function getAllBookings(req, res) {
	try {
		const db = getDb();
		const collection = db.collection("bookings");

		// 1. Pagination
		const page = req.query.page ? parseInt(req.query.page, 10) : 1;
		const pageSize = req.query.pageSize ? parseInt(req.query.pageSize, 10) : 10;

		if (isNaN(page) || page < 1 || isNaN(pageSize) || pageSize < 1 || pageSize > 50) {
			return res.status(400).json({
				error: "page must be an integer >= 1 and pageSize an integer between 1 and 50",
			});
		}

		// 2. Sorting
		const sortField = req.query.sort || "createdAt";
		const order = String(req.query.order || "asc").toLowerCase();
		const sortDirection = order === "desc" ? -1 : 1;

		// 3. Filters
		const filter = {};
		const appliedFilters = { ticketClass: null, startDate: null, endDate: null };

		if (req.query.ticketClass) {
			const ticketClass = String(req.query.ticketClass).toLowerCase();
			const validClasses = ["standard", "premium", "first"]; 
			if (!validClasses.includes(ticketClass)) {
				return res.status(400).json({ error: "ticketClass must be standard, premium, or first" });
			}
			filter.ticketClass = ticketClass;
			appliedFilters.ticketClass = ticketClass;
		}

		if (req.query.startDate || req.query.endDate) {
			const range = {};
			if (req.query.startDate) {
				const start = new Date(req.query.startDate);
				if (isNaN(start.getTime())) {
					return res.status(400).json({ error: "startDate must be a valid date" });
				}
				start.setUTCHours(0, 0, 0, 0);
				range.$gte = start.toISOString();
				appliedFilters.startDate = req.query.startDate;
			}
			if (req.query.endDate) {
				const end = new Date(req.query.endDate);
				if (isNaN(end.getTime())) {
					return res.status(400).json({ error: "endDate must be a valid date" });
				}
				end.setUTCHours(23, 59, 59, 999);
				range.$lte = end.toISOString();
				appliedFilters.endDate = req.query.endDate;
			}
			if (range.$gte && range.$lte && range.$gte > range.$lte) {
				return res.status(400).json({ error: "startDate must be before or equal to endDate" });
			}
			filter.createdAt = range; // Filter using createdAt
		}

		// 4. Query to native MongoDB
		const totalItems = await collection.countDocuments(filter);
		const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
		const skip = (page - 1) * pageSize;

		const bookings = await collection
			.find(filter)
			.sort({ [sortField]: sortDirection })
			.skip(skip)
			.limit(pageSize)
			.toArray();

		// 5. Answers
		return res.status(200).json({
			data: bookings,
			pagination: { page, pageSize, totalItems, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 },
			sort: { field: sortField, order },
			filters: appliedFilters,
		});
	} catch (error) {
		console.error("Error fetching bookings:", error);
		return res.status(500).json({ error: "Unable to load bookings." });
	}
}

const bookingPage = async (req, res) => {
	const { scheduleId } = req.params;

	const db = getDb();
	const schedule = await db
		.collection("schedules")
		.findOne({ id: Number(scheduleId) });
	if (!schedule) {
		const error = new Error("Schedule not found");
		error.status = 404;
		throw error;
	}
	const trip = await db.collection("trips").findOne({ id: schedule.tripId });
	if (
		!trip ||
		(Array.isArray(trip.activeScheduleIds) &&
			!trip.activeScheduleIds.includes(schedule.id))
	) {
		return res.status(404).render("errors/404", {
			title: "Trip Departure Unavailable",
		});
	}
	const ticketClasses = await getAllTicketClasses();
	const ticketOptions = ticketClasses.map((ticketClass) => ({
		class: ticketClass.class,
		name: ticketClass.name,
		price: trip.distance * ticketClass.pricePerKm,
		amenities: ticketClass.amenities,
		description: ticketClass.description,
		availableDays: ticketClass.availableDays,
	}));

	return res.render("trips/book", {
		title: "Book Trip",
		schedule,
		ticketOptions,
	});
};

const processBookingRequest = async (req, res) => {
	const scheduleId = Number(req.body?.scheduleId);

	if (!Number.isInteger(scheduleId)) {
		return res.status(400).send("Invalid schedule.");
	}

	const db = getDb();
	const schedule = await db.collection("schedules").findOne({
		id: scheduleId,
	});

	const trip = schedule
		? await db.collection("trips").findOne({ id: schedule.tripId })
		: null;

	if (
		!trip ||
		(Array.isArray(trip.activeScheduleIds) &&
			!trip.activeScheduleIds.includes(schedule.id))
	) {
		return res
			.status(409)
			.send(
				"This departure is no longer available. Please select another schedule.",
			);
	}
	const bookingData = {
		id: generateConfirmationCode(),
		createdAt: new Date().toISOString(),
		tripId: trip.id,
		scheduleId: String(schedule.id),
		ticketClass: req.body.ticketClass,
		selectedDay: req.body.selectedDay,
		passengers: req.body.passengers,
	};

	const booking = await createBooking(bookingData);

	return res.redirect(`/trips/confirmation/${booking.id}`);
};

export const confirmationPage = async (req, res) => {
	const { confirmationId } = req.params;
	const confirmation = await getBookingById(confirmationId);

	if (!confirmation) {
		return res.status(404).render("errors/404", {
			title: "Booking Not Found",
		});
	}

	return res.render("trips/confirm", {
		title: "Trip Confirmation",
		confirmation,
	});
};

export const bookingsAdminPage = (req, res) => {
	return res.render("bookings", {
		title: "Bookings Admin",
	});
};

export { bookingPage, processBookingRequest };
