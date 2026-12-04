import { describe, expect, test } from "vitest";
import request from "supertest";
import app from "../app.js";
import { getDb } from "../src/db/connect.js";

describe("GET /trips/booking/:scheduleId", () => {
	test("renders ticket classes and the availability endpoint", async () => {
		const response = await request(app).get("/trips/booking/2");

		expect(response.status).toBe(200);
		expect(response.text).toContain('data-ticket-class="standard"');
		expect(response.text).toContain('data-ticket-class="premium"');
		expect(response.text).toContain('data-ticket-class="first"');
		expect(response.text).toContain("/api/ticket-classes?day=");
	});
});

describe("POST /trips/book", () => {
	test("creates a booking using only permitted fields", async () => {
		const passengers = [
			{
				firstName: "Test",
				lastName: "Passenger",
				email: "passenger@example.com",
				phone: "5551234567",
			},
		];

		const response = await request(app).post("/trips/book").send({
			scheduleId: "2",
			ticketClass: "standard",
			selectedDay: "monday",
			passengers,
			id: "client-supplied-id",
			createdAt: "client-supplied-date",
			tripId: "client-supplied-trip",
			unexpectedField: "must not be saved",
			__v: 99,
		});

		expect(response.status).toBe(302);
		expect(response.headers.location).toMatch(/^\/trips\/confirmation\/[^/]+$/);

		const bookingId = response.headers.location.split("/").pop();
		const booking = await getDb()
			.collection("bookings")
			.findOne({ id: bookingId });

		expect(booking).not.toBeNull();
		expect(booking).toMatchObject({
			scheduleId: "2",
			tripId: "alpine-panorama",
			ticketClass: "standard",
			selectedDay: "monday",
		});
		expect(booking.passengers[0]).toMatchObject(passengers[0]);
		expect(booking.id).not.toBe("client-supplied-id");
		expect(Number.isNaN(Date.parse(booking.createdAt))).toBe(false);
		expect(booking).not.toHaveProperty("unexpectedField");
		expect(booking.__v).toBe(0);
	});
});

