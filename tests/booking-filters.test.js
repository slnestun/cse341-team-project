import { describe, expect, test, vi } from "vitest";
import request from "supertest";
import app from "../app.js";


vi.mock("../src/middleware/auth.js", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        requireApiLogin: (req, res, next) => {
            req.user = { id: "123", role: "admin", email: "admin@test.com" };
            next();
        }
    };
});

describe("GET /api/bookings - Filters", () => {
	test("filters by valid ticketClass and returns metadata", async () => {
		const response = await request(app).get("/api/bookings?ticketClass=standard");
		
		expect(response.status).toBe(200);
		expect(response.body.filters.ticketClass).toBe("standard");
	});

	test("returns 400 for invalid ticketClass", async () => {
		const response = await request(app).get("/api/bookings?ticketClass=gold");
		
		expect(response.status).toBe(400);
		expect(response.body).toHaveProperty("error");
	});

	test("filters by a valid date range", async () => {
		const response = await request(app).get("/api/bookings?startDate=2024-01-01&endDate=2026-12-31");
		
		expect(response.status).toBe(200);
		expect(response.body.filters.startDate).toBe("2024-01-01");
		expect(response.body.filters.endDate).toBe("2026-12-31");
	});

	test("returns 400 for invalid date format", async () => {
		const response = await request(app).get("/api/bookings?startDate=not-a-date");
		
		expect(response.status).toBe(400);
		expect(response.body).toHaveProperty("error");
	});

	test("returns 400 if startDate is after endDate", async () => {
		const response = await request(app).get("/api/bookings?startDate=2026-12-31&endDate=2024-01-01");
		
		expect(response.status).toBe(400);
		expect(response.body).toHaveProperty("error");
	});
});