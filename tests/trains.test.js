import { describe, expect, test } from "vitest";
import request from "supertest";
import app from "../app.js";
import { getDb } from "../src/db/connect.js";

describe("GET /api/trains", () => {
	test("returns a successful JSON response", async () => {
		const response = await request(app).get("/api/trains");

		expect(response.status).toBe(200);
		expect(response.headers["content-type"]).toContain("application/json");
		expect(response.body).toHaveProperty("trains");
		expect(response.body.trains).toBeInstanceOf(Array);
	});

	test("returns the trains from the starter data", async () => {
		const response = await request(app).get("/api/trains");

		expect(response.status).toBe(200);
		expect(response.body.trains).toHaveLength(4);
		expect(response.body.trains).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: "series-e353",
					name: "Series E353 Limited Express",
					powerSource: "Electric",
				}),
			]),
		);
	});

	test("returns a train added to the test database", async () => {
		await getDb().collection("trains").insertOne({
			id: "test-express",
			name: "Test Express",
			operator: "Test Railway",
		});

		const response = await request(app).get("/api/trains");

		expect(response.status).toBe(200);
		expect(response.body.trains).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: "test-express",
					name: "Test Express",
				}),
			]),
		);
	});
	test("returns separate pages with accurate metadata", async () => {
		const firstPage = await request(app).get("/api/trains?page=1&limit=2");

		const secondPage = await request(app).get("/api/trains?page=2&limit=2");

		expect(firstPage.status).toBe(200);
		expect(secondPage.status).toBe(200);

		expect(firstPage.body.trains.map((train) => train.id)).toEqual([
			"steam-c11",
			"kiha-261",
		]);

		expect(secondPage.body.trains).toHaveLength(2);

		expect(firstPage.body.pagination).toEqual({
			page: 1,
			limit: 2,
			totalItems: 4,
			totalPages: 2,
			hasPreviousPage: false,
			hasNextPage: true,
		});

		expect(secondPage.body.pagination).toEqual({
			page: 2,
			limit: 2,
			totalItems: 4,
			totalPages: 2,
			hasPreviousPage: true,
			hasNextPage: false,
		});

		const allIds = [...firstPage.body.trains, ...secondPage.body.trains].map(
			(train) => train.id,
		);

		expect(new Set(allIds).size).toBe(4);
	});
	test.each([
		"page=0",
		"page=-1",
		"page=1.5",
		"page=abc",
		"page=",
		"page=1&page=2",
		"page=9007199254740992",
		"limit=0",
		"limit=-1",
		"limit=1.5",
		"limit=abc",
		"limit=101",
	])("rejects invalid pagination: %s", async (query) => {
		const response = await request(app).get(`/api/trains?${query}`);

		expect(response.status).toBe(400);
		expect(response.body.error).toEqual(expect.any(String));
	});
	test.each([
		[2, 1],
		[3, 0],
	])("returns page %i with %i trains", async (page, expectedCount) => {
		const response = await request(app).get(`/api/trains?page=${page}&limit=3`);

		expect(response.status).toBe(200);
		expect(response.body.trains).toHaveLength(expectedCount);

		expect(response.body.pagination).toEqual({
			page,
			limit: 3,
			totalItems: 4,
			totalPages: 2,
			hasPreviousPage: true,
			hasNextPage: false,
		});
	});
	test("returns an empty list with zero pagination totals", async () => {
		await getDb().collection("trains").deleteMany({});

		const response = await request(app).get("/api/trains");

		expect(response.status).toBe(200);
		expect(response.body.trains).toEqual([]);
		expect(response.body.pagination).toEqual({
			page: 1,
			limit: 10,
			totalItems: 0,
			totalPages: 0,
			hasPreviousPage: false,
			hasNextPage: false,
		});
	});
	test("splits 23 trains into pages of 10, 10, and 3", async () => {
		const extraTrains = Array.from({ length: 19 }, (_, index) => ({
			id: `test-train-${index}`,
			name: `Test Train ${String(index).padStart(2, "0")}`,
			operator: "Test Railway",
			type: "Limited Express",
			maxSpeedKmh: 120,
			capacity: 200,
			powerSource: "Electric",
		}));

		await getDb().collection("trains").insertMany(extraTrains);

		const allIds = [];

		for (const [page, expectedCount] of [
			[1, 10],
			[2, 10],
			[3, 3],
		]) {
			const response = await request(app).get(
				`/api/trains?page=${page}&limit=10`,
			);

			expect(response.status).toBe(200);
			expect(response.body.trains).toHaveLength(expectedCount);
			expect(response.body.pagination.totalItems).toBe(23);
			expect(response.body.pagination.totalPages).toBe(3);
			expect(response.body.pagination.page).toBe(page);

			allIds.push(...response.body.trains.map((train) => train.id));
		}

		expect(new Set(allIds).size).toBe(23);
	});
	test.each([
		["e353", ["series-e353"]],
		["jr west", ["series-287"]],
		["PANORAMIC", ["series-e353"]],
	])("searches trains for %s", async (search, expectedIds) => {
		const response = await request(app).get("/api/trains").query({ search });

		expect(response.status).toBe(200);
		expect(response.body.trains.map((train) => train.id)).toEqual(expectedIds);
		expect(response.body.filters).toEqual({ search });
		expect(response.body.pagination.totalItems).toBe(expectedIds.length);
	});
	test("paginates search results using matching totals", async () => {
		const response = await request(app)
			.get("/api/trains")
			.query({ search: "JR", page: 2, limit: 2 });

		expect(response.status).toBe(200);
		expect(response.body.trains.map((train) => train.id)).toEqual([
			"series-e353",
		]);
		expect(response.body.filters).toEqual({ search: "JR" });

		expect(response.body.pagination).toEqual({
			page: 2,
			limit: 2,
			totalItems: 3,
			totalPages: 2,
			hasPreviousPage: true,
			hasNextPage: false,
		});
	});

	test("returns an empty page when no trains match", async () => {
		const response = await request(app)
			.get("/api/trains")
			.query({ search: "zzzzzz" });

		expect(response.status).toBe(200);
		expect(response.body.trains).toEqual([]);
		expect(response.body.filters).toEqual({ search: "zzzzzz" });

		expect(response.body.pagination).toEqual({
			page: 1,
			limit: 10,
			totalItems: 0,
			totalPages: 0,
			hasPreviousPage: false,
			hasNextPage: false,
		});
	});
	test.each(["search=JR&search=West", "search[name]=JR"])(
		"rejects non-string search: %s",
		async (query) => {
			const response = await request(app).get(`/api/trains?${query}`);

			expect(response.status).toBe(400);
			expect(response.body.error).toBe("Search must be a string.");
		},
	);

	test("rejects search longer than 100 characters", async () => {
		const response = await request(app)
			.get("/api/trains")
			.query({ search: "a".repeat(101) });

		expect(response.status).toBe(400);
		expect(response.body.error).toBe("Search cannot exceed 100 characters.");
	});
	test.each([
		["  JR  ", "JR", 3],
		["   ", "", 4],
		["", "", 4],
	])("normalizes search %j", async (input, normalized, expectedCount) => {
		const response = await request(app)
			.get("/api/trains")
			.query({ search: input });

		expect(response.status).toBe(200);
		expect(response.body.filters).toEqual({ search: normalized });
		expect(response.body.trains).toHaveLength(expectedCount);
		expect(response.body.pagination.totalItems).toBe(expectedCount);
	});
	test("searches special characters literally", async () => {
		await getDb().collection("trains").insertOne({
			id: "special-express",
			name: "Test [Express]+",
			operator: "Test Railway",
			type: "Limited Express",
			maxSpeedKmh: 120,
			capacity: 200,
			powerSource: "Electric",
		});

		const response = await request(app)
			.get("/api/trains")
			.query({ search: "[Express]+" });

		expect(response.status).toBe(200);
		expect(response.body.trains.map((train) => train.id)).toEqual([
			"special-express",
		]);
		expect(response.body.pagination.totalItems).toBe(1);
	});
});
