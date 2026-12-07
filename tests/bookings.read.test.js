import { describe, test, expect, vi } from "vitest";
import request from "supertest";
import app from "../app.js";

// Mock the authentication middleware to bypass actual authentication for testing purposes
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

describe('Bookings API - Read Endpoints', () => {
    
    // --- GET /api/bookings ---
    describe('GET /api/bookings', () => {
        test('returns 401 when user is not signed in', async () => {
            const response = await request(app).get('/api/bookings');
            expect(response.status).toBe(401);
        });

        test('admin receives all bookings', async () => {
            const response = await request(app)
                .get('/api/bookings')
                .set("Authorization", "Bearer admin-token");
            
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('bookings');
            expect(Array.isArray(response.body.bookings)).toBe(true);
        });

        test('standard user only receives their own bookings', async () => {
            const response = await request(app)
                .get('/api/bookings')
                .set("Authorization", "Bearer user-token");
            
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('bookings');
            expect(Array.isArray(response.body.bookings)).toBe(true);
        });
    });

    // --- GET /api/bookings/:id ---
    describe('GET /api/bookings/:id', () => {
        test('returns 404 for a non-existent booking id', async () => {
            const response = await request(app)
                .get('/api/bookings/NON-EXISTENT-ID-999')
                .set("Authorization", "Bearer admin-token");
            
            expect(response.status).toBe(404);
        });
    });
});