//src/controllers/bookings.js
import { getDb } from "../db/connect.js";
import { generateConfirmationCode } from "../includes/helpers.js";
import {
	getAllBookings as findAllBookings,
	getBookingByPassengerEmail,
	createBooking,
	getBookingById,
	updateBookingById,
	deleteBookingById,
} from "../models/bookings.js";

import { getAllTicketClasses } from "../models/ticket-classes.js";

//validator
const isAdmin = (user) => user?.role === "admin";

const canAccessBooking = (user, booking) => {
	if (!user || !booking) return false;
	if (isAdmin(user)) return true;

	const userId = String(user.id || "").trim();
	const ownerId = String(booking.userId ?? booking.createdBy ?? "").trim();
	if (userId && ownerId && ownerId === userId) {
		return true;
	}

	const userEmail = String(user.email || "")
		.trim()
		.toLowerCase();
	if (!userEmail) return false;

	return (booking.passengers || []).some(
		(passenger) =>
			String(passenger.email || "")
				.trim()
				.toLowerCase() === userEmail,
	);
};

export async function getAllBookings(req, res) {
	try {
		// 1. Autenticación (De la versión vieja de main)
		const currentUser = req.user || req.session?.user;
		if (!currentUser) {
			return res.status(401).json({
				error: "Authentication required.",
			});
		}

		const db = getDb();
		const collection = db.collection("bookings");

		// 2. Paginación (De tu versión nueva)
		const page = req.query.page ? parseInt(req.query.page, 10) : 1;
		const pageSize = req.query.pageSize ? parseInt(req.query.pageSize, 10) : 10;

		if (isNaN(page) || page < 1 || isNaN(pageSize) || pageSize < 1 || pageSize > 50) {
			return res.status(400).json({
				error: "page must be an integer >= 1 and pageSize an integer between 1 and 50",
			});
		}

		// 3. Sorting
		const sortField = req.query.sort || "createdAt";
		const order = String(req.query.order || "asc").toLowerCase();
		const sortDirection = order === "desc" ? -1 : 1;

		// 4. Filtros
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
			filter.createdAt = range; 
		}

		// 5. Regla de negocio (Admin ve todo, pasajero solo ve lo suyo)
		if (!isAdmin(currentUser)) {

			filter.passengerEmail = currentUser.email; 
		}

		// 6. Query a MongoDB (Ahora solo hay UNA declaración de 'bookings')
		const totalItems = await collection.countDocuments(filter);
		const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
		const skip = (page - 1) * pageSize;

		const bookings = await collection
			.find(filter)
			.sort({ [sortField]: sortDirection })
			.skip(skip)
			.limit(pageSize)
			.toArray();

		// 7. Respuesta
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
export async function updateBooking(req, res) {
	try {
		const { id } = req.params;
		const existingBooking = await getBookingById(id);

		if (!existingBooking) {
			return res.status(404).json({ error: "Booking not found." });
		}

		if (!canAccessBooking(req.user, existingBooking)) {
			return res
				.status(403)
				.json({ error: "You do not have permission to update this booking." });
		}

		const { ticketClass, selectedDay, passengers } = req.body;
		const updateData = {};

		if (ticketClass !== undefined) {
			if (typeof ticketClass !== "string" || !ticketClass.trim()) {
				return res.status(400).json({ error: "Invalid ticketClass." });
			}
			updateData.ticketClass = ticketClass.trim();
		}

		if (selectedDay !== undefined) {
			if (typeof selectedDay !== "string" || !selectedDay.trim()) {
				return res.status(400).json({ error: "Invalid selectedDay." });
			}
			updateData.selectedDay = selectedDay.trim();
		}

		if (passengers !== undefined) {
			if (!Array.isArray(passengers) || passengers.length === 0) {
				return res
					.status(400)
					.json({ error: "Passengers must be a non-empty array." });
			}

			const hasInvalidPassenger = passengers.some(
				(p) =>
					!p ||
					typeof p.firstName !== "string" ||
					!p.firstName.trim() ||
					typeof p.lastName !== "string" ||
					!p.lastName.trim() ||
					typeof p.email !== "string" ||
					!p.email.trim() ||
					typeof p.phone !== "string" ||
					!p.phone.trim(),
			);

			if (hasInvalidPassenger) {
				return res.status(400).json({
					error:
						"Each passenger requires firstName, lastName, email, and phone.",
				});
			}

			updateData.passengers = passengers.map((p) => ({
				firstName: p.firstName.trim(),
				lastName: p.lastName.trim(),
				email: p.email.trim().toLowerCase(),
				phone: p.phone.trim(),
			}));
		}

		if (Object.keys(updateData).length === 0) {
			return res.status(400).json({
				error:
					"Provide at least one field to update (ticketClass, selectedDay, or passengers).",
			});
		}

		const updatedBooking = await updateBookingById(id, updateData);
		return res.status(200).json({ booking: updatedBooking });
	} catch (error) {
		console.error("Error updating booking:", error);
		return res.status(500).json({ error: "Unable to update booking." });
	}
}

export async function deleteBooking(req, res) {
	try {
		const { id } = req.params;
		const existingBooking = await getBookingById(id);

		if (!existingBooking) {
			return res.status(404).json({ error: "Booking not found." });
		}

		if (!canAccessBooking(req.user, existingBooking)) {
			return res
				.status(403)
				.json({ error: "You do not have permission to delete this booking." });
		}

		await deleteBookingById(id);
		return res.status(200).json({
			message: "Booking deleted successfully.",
			id,
		});
	} catch (error) {
		console.error("Error deleting booking:", error);
		return res.status(500).json({ error: "Unable to delete booking." });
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
		...req.body,
		userId: req.user?.id || null,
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
