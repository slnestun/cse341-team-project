import { describe, test, expect, vi, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../app.js";
import { getDb, connectToDb, closeDb } from "../src/db/connect.js"; 

// mock the auth middleware to simulate different user roles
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

describe('Bookings API - Write Operations', () => {
    let db;
    const testBookingId = "WRITE-TEST-BOOKING-123";

    beforeAll(async () => {
        // Ensurance the DB connection is established before running tests
        await connectToDb();
        db = getDb();
    });

    afterAll(async () => {
        await closeDb();
    });

        // --- PUT /api/bookings/:id ---
    describe('PUT /api/bookings/:id', () => {
        beforeEach(async () => {
            await db.collection("bookings").deleteMany({ id: testBookingId });
            // creating a diferent user booking to test permission checks
            await db.collection("bookings").insertOne({
                id: testBookingId,
                userId: "999", // it's not the same as the user-token user
                createdAt: new Date().toISOString(),
                scheduleId: "1",
                tripId: "1",
                ticketClass: "standard",
                selectedDay: "monday",
                passengers: [{ firstName: "Other", lastName: "User", email: "other@test.com", phone: "123456" }]
            });
        });

        test('customer can update their own booking', async () => {
            //first make sure the booking belongs to the user-token user
            await db.collection("bookings").updateOne(
                { id: testBookingId },
                { $set: { userId: "456", "passengers.0.email": "user@test.com" } }
            );

            const response = await request(app)
                .put(`/api/bookings/${testBookingId}`)
                .set("Authorization", "Bearer user-token")
                .send({ selectedDay: "tuesday" });

            expect(response.status).toBe(200);
            
            const updated = await db.collection("bookings").findOne({ id: testBookingId });
            expect(updated.selectedDay).toBe("tuesday");
        });

        test('standard user gets 403 when trying to update another user\'s booking', async () => {
            // Here the booking is owned by userId "999", not "456" (user-token) and email is different
            const response = await request(app)
                .put(`/api/bookings/${testBookingId}`)
                .set("Authorization", "Bearer user-token")
                .send({ selectedDay: "wednesday" });

            expect(response.status).toBe(403);
        });
    });

    // --- DELETE /api/bookings/:id ---
    describe('DELETE /api/bookings/:id', () => {
        beforeEach(async () => {
            // mock a booking for deletion tests
            await db.collection("bookings").deleteMany({ id: testBookingId });
            await db.collection("bookings").insertOne({
                id: testBookingId,
                userId: "456",
                createdAt: new Date().toISOString(),
                scheduleId: "1",
                tripId: "1",
                ticketClass: "standard",
                selectedDay: "monday",
                passengers: [{ firstName: "Test", lastName: "User", email: "user@test.com", phone: "123456" }]
            });
        });

        test('admin can delete a booking', async () => {
            const response = await request(app)
                .delete(`/api/bookings/${testBookingId}`)
                .set("Authorization", "Bearer admin-token");

            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty("message", "Booking deleted successfully.");

            // Ensure the booking is actually deleted from the database
            const deleted = await db.collection("bookings").findOne({ id: testBookingId });
            expect(deleted).toBeNull();
        });
    });
});
