import { describe, test, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { createUser } from '../src/models/users.js';
import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';
import Booking from '../src/models/schemas/bookings.js';

const password = 'TestPassword123';

// 1. Define stable test accounts
const testAccounts = [
    { displayName: 'Read Customer A', username: 'readcustomera', email: 'read-a@example.com' },
    { displayName: 'Read Customer B', username: 'readcustomerb', email: 'read-b@example.com' },
    { displayName: 'Read Admin', username: 'readadmin', email: 'read-admin@example.com' }
];

// 2. Define stable IDs for our test bookings
const bookingIds = {
    a: 'READ-BOOKING-A',
    b: 'READ-BOOKING-B'
};

let customerA;
let customerB;
let admin;
let customerAAgent;
let customerBAgent;
let adminAgent;

const login = async (email) => {
    const agent = request.agent(app);
    const response = await agent.post('/login').send({ email, password });
    expect(response.status).toBe(302); // Assuming 302 redirect on success
    return agent;
};

const buildBooking = ({ id, userId, email }) => ({
    id,
    userId,
    createdAt: new Date().toISOString(),
    scheduleId: '1',
    tripId: '1',
    ticketClass: 'standard',
    selectedDay: 'monday',
    passengers: [
        {
            firstName: 'Test',
            lastName: 'Passenger',
            email,
            phone: '555-0100'
        }
    ]
});

const cleanUp = async () => {
    await Booking.deleteMany({ id: { $in: Object.values(bookingIds) } });
    await User.deleteMany({
        email: { $in: testAccounts.map((account) => account.email) }
    });
};

beforeEach(async () => {
    await cleanUp();

    // Create users
    customerA = await createUser({ ...testAccounts[0], password });
    customerB = await createUser({ ...testAccounts[1], password });
    admin = await createUser({ ...testAccounts[2], password });

    // Assign admin role
    const adminRole = await Role.findOne({ name: 'admin' });
    await User.findByIdAndUpdate(admin._id, { role: adminRole._id });

    // Login to get session agents
    customerAAgent = await login(testAccounts[0].email);
    customerBAgent = await login(testAccounts[1].email);
    adminAgent = await login(testAccounts[2].email);

    // Create test bookings
    await Booking.create([
        buildBooking({ id: bookingIds.a, userId: customerA._id, email: testAccounts[0].email }),
        buildBooking({ id: bookingIds.b, userId: customerB._id, email: testAccounts[1].email })
    ]);
});

afterAll(cleanUp);

describe('Bookings API - Read Endpoints', () => {
    
    // --- GET /api/bookings ---
    describe('GET /api/bookings', () => {
        test('returns 401 when user is not signed in', async () => {
            const response = await request(app).get('/api/bookings');
            expect(response.status).toBe(401);
        });

        test('admin receives all bookings and important fields', async () => {
            const response = await adminAgent.get('/api/bookings');
            
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('bookings');
            expect(Array.isArray(response.body.bookings)).toBe(true);
            
            const ids = response.body.bookings.map(b => b.id);
            expect(ids).toContain(bookingIds.a);
            expect(ids).toContain(bookingIds.b);

            // Verify important response fields
            const firstBooking = response.body.bookings.find(b => b.id === bookingIds.a);
            expect(firstBooking).toHaveProperty('userId');
            expect(firstBooking).toHaveProperty('tripId', '1');
            expect(firstBooking).toHaveProperty('ticketClass', 'standard');
        });

        test('standard user only receives their own bookings', async () => {
            const response = await customerAAgent.get('/api/bookings');
            
            expect(response.status).toBe(200);
            const ids = response.body.bookings.map(b => b.id);
            
            // Should see their own booking
            expect(ids).toContain(bookingIds.a);
            // Should NOT see the other user's booking
            expect(ids).not.toContain(bookingIds.b);
        });
    });

    // --- GET /api/bookings/:id ---
    describe('GET /api/bookings/:id', () => {
        test('returns 200 and booking details for admin', async () => {
            const response = await adminAgent.get(`/api/bookings/${bookingIds.a}`);
            
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('id', bookingIds.a);
        });

        test('returns 200 for a standard user viewing their own booking', async () => {
            const response = await customerAAgent.get(`/api/bookings/${bookingIds.a}`);
            
            expect(response.status).toBe(200);
            expect(response.body).toHaveProperty('id', bookingIds.a);
        });

        test('returns 404 for a non-existent booking id', async () => {
            const response = await adminAgent.get('/api/bookings/NON-EXISTENT-ID-999');
            
            expect(response.status).toBe(404);
        });
        
        test('returns 403 or 404 when standard user tries to view another user\'s booking', async () => {
            // Customer A tries to access Customer B's booking
            const response = await customerAAgent.get(`/api/bookings/${bookingIds.b}`);
            
            // Depending on your controller, it's usually a 403 (Forbidden) or 404 (Not Found)
            expect([403, 404]).toContain(response.status);
        });
    });
});