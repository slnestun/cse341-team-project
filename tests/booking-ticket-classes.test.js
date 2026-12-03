import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

const PASSWORD = 'password123';
const runId = Date.now();

const createTestUser = async (label, roleName = 'customer') => {
    const email = `${label}-${runId}@test.com`;
    const user = await createUser({
        displayName: label,
        username: `${label}-${runId}`,
        email,
        password: PASSWORD
    });

    if (roleName !== 'customer') {
        const role = await Role.findOne({ name: roleName });
        await User.findByIdAndUpdate(user._id, { role: role._id });
    }

    return { id: user._id.toString(), email };
};

const loginAs = async (email) => {
    const agent = request.agent(app);
    const response = await agent
        .post('/login')
        .type('form')
        .send({ email, password: PASSWORD });

    expect(response.status).toBe(302);
    return agent;
};



describe('GET /trips/booking/:scheduleId', () => {
    test('renders ticket classes and the availability endpoint', async () => {
        const response = await request(app).get('/trips/booking/2');

        expect(response.status).toBe(200);
        expect(response.text).toContain('data-ticket-class="standard"');
        expect(response.text).toContain('data-ticket-class="premium"');
        expect(response.text).toContain('data-ticket-class="first"');
        expect(response.text).toContain('/api/ticket-classes?day=');
    });
});

describe('Bookings API authorization', () => {
    let customerA;
    let customerB;
    let admin;
    let bookingOfA;

    beforeAll(async () => {
        // 1. Crear 3 usuarios (dos clientes y un admin) con createUser
        //    y esperar a tener su password en claro para el login.
        // 2. customerA = await loginAs('a@test.com', 'password123');
        //    customerB = await loginAs('b@test.com', 'password123');
        //    admin     = await loginAs('admin@test.com', 'password123');
        // 3. Crear una reserva cuyo pasajero tenga el email de A
        //    y guardar su id en bookingOfA.
    });

    test('returns 401 for signed-out requests', async () => {
        const response = await request(app).get('/api/bookings');
        expect(response.status).toBe(401);
    });

    test('customer only sees their own bookings', async () => {
        const response = await customerB.get('/api/bookings');
        expect(response.status).toBe(200);
        const ids = response.body.map((b) => b._id);
        expect(ids).not.toContain(bookingOfA);
    });

    test("customer gets 403 when updating another customer's booking", async () => {
        const response = await customerB
            .put(`/api/bookings/${bookingOfA}`)
            .send({ /* un campo de tu lista blanca */ });
        expect(response.status).toBe(403);
    });

    test("customer gets 403 when deleting another customer's booking", async () => {
        const response = await customerB.delete(`/api/bookings/${bookingOfA}`);
        expect(response.status).toBe(403);
    });

    test('admin can manage any booking', async () => {
        const response = await admin
            .put(`/api/bookings/${bookingOfA}`)
            .send({ /* un campo de tu lista blanca */ });
        expect(response.status).toBe(200);
    });
});
