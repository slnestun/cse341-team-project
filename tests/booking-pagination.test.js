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

describe("GET /api/bookings - Pagination", () => {
	test("returns default paginated list with 10 items and metadata", async () => {
		const response = await request(app).get("/api/bookings");

		expect(response.status).toBe(200);
		expect(response.body).toHaveProperty("data");
		expect(Array.isArray(response.body.data)).toBe(true);
		
		expect(response.body.pagination.page).toBe(1);
		expect(response.body.pagination.pageSize).toBe(10);
		expect(response.body).toHaveProperty("pagination.totalItems");
		expect(response.body).toHaveProperty("pagination.hasNextPage");
	});

	test("returns 400 for invalid page number", async () => {
		const response = await request(app).get("/api/bookings?page=0");
		
		expect(response.status).toBe(400);
		expect(response.body).toHaveProperty("error");
	});

	test("returns 400 for invalid pageSize", async () => {
		const response = await request(app).get("/api/bookings?pageSize=999");
		
		expect(response.status).toBe(400);
		expect(response.body).toHaveProperty("error");
	});
});