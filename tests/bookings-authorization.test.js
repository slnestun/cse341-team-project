import { describe, test, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { createUser } from '../src/models/users.js';
import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';
import Booking from '../src/models/schemas/bookings.js';

const password = 'TestPassword123';

const testAccounts = [
    { displayName: 'Booking Customer A', username: 'bookingcustomera', email: 'booking-a@example.com' },
    { displayName: 'Booking Customer B', username: 'bookingcustomerb', email: 'booking-b@example.com' },
    { displayName: 'Booking Admin', username: 'bookingadmin', email: 'booking-admin@example.com' }
];

const bookingIds = {
    a: 'TEST-BOOKING-A',
    b: 'TEST-BOOKING-B',
    byUserId: 'TEST-BOOKING-BY-USERID'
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

    expect(response.status).toBe(302);

    return agent;
};

const buildBooking = ({ id, userId = null, email }) => ({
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

    customerA = await createUser({ ...testAccounts[0], password });
    customerB = await createUser({ ...testAccounts[1], password });
    admin = await createUser({ ...testAccounts[2], password });

    const adminRole = await Role.findOne({ name: 'admin' });
    expect(adminRole).not.toBeNull();
    await User.findByIdAndUpdate(admin._id, { role: adminRole._id });

    customerAAgent = await login(testAccounts[0].email);
    customerBAgent = await login(testAccounts[1].email);
    adminAgent = await login(testAccounts[2].email);

    await Booking.create([
        // Reserva normal de A: su email está en los pasajeros.
        buildBooking({
            id: bookingIds.a,
            userId: customerA._id,
            email: testAccounts[0].email
        }),
        // Reserva de B.
        buildBooking({
            id: bookingIds.b,
            userId: customerB._id,
            email: testAccounts[1].email
        }),
        // Reserva de A con otro email de contacto: solo se detecta por userId.
        buildBooking({
            id: bookingIds.byUserId,
            userId: customerA._id,
            email: 'someone-else@example.com'
        })
    ]);
});

afterAll(cleanUp);

describe('Bookings API signed-out access', () => {
    test('returns 401 for signed-out GET requests', async () => {
        const response = await request(app).get('/api/bookings');

        expect(response.status).toBe(401);
    });

    test('returns 401 for signed-out PUT requests', async () => {
        const response = await request(app)
            .put(`/api/bookings/${bookingIds.a}`)
            .send({ selectedDay: 'tuesday' });

        expect(response.status).toBe(401);
    });

    test('returns 401 for signed-out DELETE requests', async () => {
        const response = await request(app).delete(`/api/bookings/${bookingIds.a}`);

        expect(response.status).toBe(401);
    });
});

describe('Bookings API customer access', () => {
    test('customer only sees their own bookings', async () => {
        const responseB = await customerBAgent.get('/api/bookings');

        expect(responseB.status).toBe(200);

        const idsSeenByB = responseB.body.bookings.map((b) => b.id);
        expect(idsSeenByB).toContain(bookingIds.b);
        expect(idsSeenByB).not.toContain(bookingIds.a);
        expect(idsSeenByB).not.toContain(bookingIds.byUserId);
    });

    test('customer sees bookings linked by userId even with a different contact email', async () => {
        const response = await customerAAgent.get('/api/bookings');

        expect(response.status).toBe(200);

        const ids = response.body.bookings.map((b) => b.id);
        expect(ids).toContain(bookingIds.a);
        expect(ids).toContain(bookingIds.byUserId);
        expect(ids).not.toContain(bookingIds.b);
    });

    test('customer can update their own booking', async () => {
        const response = await customerAAgent
            .put(`/api/bookings/${bookingIds.a}`)
            .send({ selectedDay: 'tuesday' });

        expect(response.status).toBe(200);
        expect(response.body.booking.selectedDay).toBe('tuesday');
    });

    test('customer can update a booking linked only by userId', async () => {
        const response = await customerAAgent
            .put(`/api/bookings/${bookingIds.byUserId}`)
            .send({ selectedDay: 'tuesday' });

        expect(response.status).toBe(200);
    });

    test("customer gets 403 when updating another customer's booking", async () => {
        const response = await customerBAgent
            .put(`/api/bookings/${bookingIds.a}`)
            .send({ selectedDay: 'tuesday' });

        expect(response.status).toBe(403);

        const unchanged = await Booking.findOne({ id: bookingIds.a });
        expect(unchanged.selectedDay).toBe('monday');
    });

    test("customer gets 403 when deleting another customer's booking", async () => {
        const response = await customerBAgent.delete(`/api/bookings/${bookingIds.a}`);

        expect(response.status).toBe(403);

        const stillThere = await Booking.findOne({ id: bookingIds.a });
        expect(stillThere).not.toBeNull();
    });

    test('returns 404 for a nonexistent booking', async () => {
        const response = await customerAAgent.delete('/api/bookings/DOES-NOT-EXIST');

        expect(response.status).toBe(404);
    });
});

describe('Bookings API admin access', () => {
    test('admin sees all bookings', async () => {
        const response = await adminAgent.get('/api/bookings');

        expect(response.status).toBe(200);

        const ids = response.body.bookings.map((b) => b.id);
        expect(ids).toContain(bookingIds.a);
        expect(ids).toContain(bookingIds.b);
    });

    test("admin can update any customer's booking", async () => {
        const response = await adminAgent
            .put(`/api/bookings/${bookingIds.a}`)
            .send({ selectedDay: 'wednesday' });

        expect(response.status).toBe(200);
        expect(response.body.booking.selectedDay).toBe('wednesday');
    });

    test("admin can delete any customer's booking", async () => {
        const response = await adminAgent.delete(`/api/bookings/${bookingIds.a}`);

        expect(response.status).toBe(200);

        const deleted = await Booking.findOne({ id: bookingIds.a });
        expect(deleted).toBeNull();
    });
});