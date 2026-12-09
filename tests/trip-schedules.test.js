import { describe, expect, test } from "vitest";
import request from "supertest";
import app from "../app.js";
import { getDb } from "../src/db/connect.js";

describe("GET /api/trips/:id/schedules", () => {
	test("returns a known schedule connected to the selected trip", async () => {
		const db = getDb();

		const trip = await db.collection("trips").findOne({
			name: "Alpine Panorama Express",
		});

		const schedule = await db.collection("schedules").findOne({
			tripId: "alpine-panorama",
			departureTime: "08:30",
		});

		expect(trip).not.toBeNull();
		expect(schedule).not.toBeNull();
		expect(schedule.tripId).toBe(trip.id);

		const response = await request(app).get(`/api/trips/${trip.id}/schedules`);

		expect(response.status).toBe(200);
		expect(response.headers["content-type"]).toContain("application/json");
		expect(response.body).toBeInstanceOf(Array);
		expect(response.body).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: schedule.id,
					tripId: trip.id,
					departureTime: "08:30",
					arrivalTime: "13:00",
				}),
			]),
		);
	});
	test("excludes schedules belonging to another trip", async () => {
		const db = getDb();

		const otherSchedule = await db.collection("schedules").findOne({
			tripId: "coastal-breeze",
			departureTime: "09:00",
		});

		expect(otherSchedule).not.toBeNull();

		const response = await request(app).get(
			"/api/trips/alpine-panorama/schedules",
		);

		expect(response.status).toBe(200);
		expect(response.body.length).toBeGreaterThan(0);

		for (const schedule of response.body) {
			expect(schedule.tripId).toBe("alpine-panorama");
		}

		expect(response.body.map((schedule) => schedule.id)).not.toContain(
			otherSchedule.id,
		);
	});
	test("returns only the schedules selected for the trip", async () => {
		const db = getDb();

		const selected = await db.collection("schedules").findOne({
			tripId: "alpine-panorama",
			departureTime: "13:15",
		});

		expect(selected).not.toBeNull();

		await db
			.collection("trips")
			.updateOne(
				{ id: "alpine-panorama" },
				{ $set: { activeScheduleIds: [selected.id] } },
			);

		const response = await request(app).get(
			"/api/trips/alpine-panorama/schedules",
		);

		expect(response.status).toBe(200);
		expect(response.body).toHaveLength(1);
		expect(response.body[0]).toMatchObject({
			id: selected.id,
			tripId: "alpine-panorama",
			departureTime: "13:15",
		});
	});
});
