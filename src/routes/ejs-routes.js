import { Router } from "express";
import { usersAdminPage } from "../controllers/users.js";
import { requirePageLogin, requirePageRole } from "../middleware/auth.js";
import { homePage, aboutPage, testErrorPage } from "./index.js";
import { trainsPage } from "./trains.js";
import {
	listTripsPage,
	tripDetailsPage,
	tripsAdminPage,
} from "../controllers/trips.js";
import {
	bookingsAdminPage,
	bookingPage,
	processBookingRequest,
	confirmationPage,
} from "../controllers/bookings.js";
import {
	adminDashboardPage,
	login,
	loginPage,
	logout,
	register,
	registerPage,
	userDashboardPage,
} from "../controllers/auth.js";

const router = Router();

// EJS routes
router.get("/", homePage);
router.get("/about", aboutPage);
router.get("/trains", trainsPage);

// Trip-related routes
router.get("/trips", listTripsPage);
router.get("/trips/:tripId", tripDetailsPage);

router.get("/register", registerPage);
router.post("/register", register);
router.get("/login", loginPage);
router.post("/login", login);
router.post("/logout", logout);

router.get("/admin", requirePageRole("admin"), adminDashboardPage);

router.get("/dashboard", requirePageLogin, userDashboardPage);

router.get("/users-admin", requirePageLogin, usersAdminPage);

router.get("/bookings-admin", requirePageRole("admin"), bookingsAdminPage);
router.get("/trips/booking/:scheduleId", bookingPage);
router.post("/trips/book", processBookingRequest);
router.get("/trips/confirmation/:confirmationId", confirmationPage);

// Error testing route
router.get("/500", testErrorPage);

router.get("/trips-admin", requirePageRole("admin"), (req, res) => {
	return res.render("trips/admin", {
		title: "Trips Admin",
	});
});

export default router;
