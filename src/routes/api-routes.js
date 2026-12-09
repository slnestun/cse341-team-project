import { Router } from "express";
import {
	getAllBookings,
	updateBooking,
	deleteBooking,
} from "../controllers/bookings.js";
import {
	getSchedulesForTripAndMonth,
	getAllSchedules,
	getScheduleById,
} from "../controllers/schedules.js";
import {
	getAllTrips,
	getTripById,
	createTrip,
	updateTrip,
	deleteTrip,
	getTripScheduleOptions,
} from "../controllers/trips.js";
import { getAllTrains, getTrainById } from "../controllers/trains.js";
import { getAllStations, getStationById } from "../controllers/stations.js";
import {
	getAllTicketClasses,
	getTicketClassesForDay,
} from "../controllers/ticket-classes.js";
import {
	getAllUsers,
	getUserById,
	updateUser,
	deleteUser,
} from "../controllers/users.js";

import { requireApiLogin, requireApiRole } from "../middleware/auth.js";

const router = Router();

// User management routes
router.get("/api/users", requireApiLogin, getAllUsers);
router.get("/api/users/:id", requireApiLogin, getUserById);
router.put("/api/users/:id", requireApiLogin, updateUser);
router.delete("/api/users/:id", requireApiLogin, deleteUser);

// Trip routes
router.get("/api/trips", getAllTrips);
router.get("/api/trips/:id", getTripById);
router.post("/api/trips", requireApiRole("admin"), createTrip);
router.put("/api/trips/:id", requireApiRole("admin"), updateTrip);
router.delete("/api/trips/:id", requireApiRole("admin"), deleteTrip);
router.get(
	"/api/admin/trips/:id/schedules",
	requireApiRole("admin"),
	getTripScheduleOptions,
);

// Train routes
router.get("/api/trains", getAllTrains);
router.get("/api/trains/:id", getTrainById);

// Schedule routes
router.get("/api/trips/:id/schedules", getSchedulesForTripAndMonth);
router.get("/api/schedules", getAllSchedules);
router.get("/api/schedules/:id", getScheduleById);

router.get("/api/bookings", requireApiLogin, getAllBookings);
router.put("/api/bookings/:id", requireApiLogin, updateBooking);
router.delete("/api/bookings/:id", requireApiLogin, deleteBooking);

// Ticket class routes
router.get("/api/ticket-classes", (req, res) => {
	if (Object.hasOwn(req.query, "day")) {
		return getTicketClassesForDay(req, res);
	}

	return getAllTicketClasses(req, res);
});

// Stations API
router.get("/api/stations", getAllStations);
router.get("/api/stations/:id", getStationById);

export default router;
