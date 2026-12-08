import { describe, expect, test } from "vitest";
import request from "supertest";
import app from "../app.js";
import { getDb } from "../src/db/connect.js";

describe("GET /api/schedules", () => {
	test("returns schedules as a successful JSON array", async () => {
		const response = await request(app).get("/api/schedules");

		expect(response.status).toBe(200);
		expect(response.headers["content-type"]).toContain("application/json");
		expect(response.body).toBeInstanceOf(Array);
	});
	test("includes the known Alpine Panorama morning schedule", async () => {
		const response = await request(app).get("/api/schedules");

		expect(response.status).toBe(200);
		expect(response.body).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: expect.any(Number),
					tripId: "alpine-panorama",
					departureTime: "08:30",
					arrivalTime: "13:00",
					daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
					status: true,
				}),
			]),
		);
	});
});

describe("GET /api/schedules/:id", () => {
	test("returns the requested seeded schedule", async () => {
		const schedule = await getDb().collection("schedules").findOne({
			tripId: "alpine-panorama",
			departureTime: "08:30",
		});

		expect(schedule).not.toBeNull();

		const response = await request(app).get(`/api/schedules/${schedule.id}`);

		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({
			id: schedule.id,
			tripId: "alpine-panorama",
			departureTime: "08:30",
			arrivalTime: "13:00",
			daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
			status: true,
		});
	});
	test("returns 404 when the schedule does not exist", async () => {
		const missingId = 999999;

		const schedule = await getDb().collection("schedules").findOne({
			id: missingId,
		});

		expect(schedule).toBeNull();

		const response = await request(app).get(`/api/schedules/${missingId}`);

		expect(response.status).toBe(404);
		expect(response.body).toEqual({
			error: "Schedule not found",
		});
	});
});
