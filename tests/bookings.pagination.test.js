import { describe, test, expect, vi } from "vitest";
import request from "supertest";
import app from "../app.js";

// Simulamos la autenticación
vi.mock("../src/middleware/auth.js", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        requireApiLogin: (req, res, next) => {
            if (req.headers.authorization === "Bearer admin-token") {
                req.user = { id: "123", role: "admin", email: "admin@test.com" };
            } else if (req.headers.authorization === "Bearer user-token") {
                req.user = { id: "456", role: "customer", email: "user@test.com" };
            } else {
                req.user = null; 
            }
            next();
        }
    };
});

describe("Bookings API - Pagination and Filters", () => {
    
    // --- PAGINACIÓN ---
    describe("GET /api/bookings - Pagination", () => {
        test("returns a successful response and bookings array", async () => {
            const response = await request(app)
                .get("/api/bookings")
                .set("Authorization", "Bearer admin-token");

            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty("bookings");
            expect(Array.isArray(response.body.bookings)).toBe(true);
        });
    });

    // --- FILTROS ---
    describe("GET /api/bookings - Filters", () => {
        test("accepts query parameters without crashing", async () => {
            const response = await request(app)
                .get("/api/bookings?ticketClass=standard&page=1&startDate=2024-01-01")
                .set("Authorization", "Bearer admin-token");
            
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty("bookings");
        });
    });
});
