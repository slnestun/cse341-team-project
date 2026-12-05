import { afterEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { createUser } from '../src/models/users.js';
import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';

const adminEmail = 'trips-admin-test@example.com';
const adminPassword = 'TestPassword123';

afterEach(async () => {
    await User.deleteOne({ email: adminEmail });
});

describe('GET /trips-admin', () => {
    test('redirects unauthenticated users to /login', async () => {
        const response = await request(app).get('/trips-admin');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });

    test('returns 200 and renders page content for an authenticated admin', async () => {
        const admin = await createUser({
            displayName: 'Trips Admin Tester',
            username: 'tripsadmintester',
            email: adminEmail,
            password: adminPassword
        });

        const adminRole = await Role.findOne({ name: 'admin' });
        expect(adminRole).not.toBeNull();

        await User.findByIdAndUpdate(admin._id, {
            role: adminRole._id
        });

        const agent = request.agent(app);
        const loginResponse = await agent
            .post('/login')
            .send({ email: adminEmail, password: adminPassword });

        expect(loginResponse.status).toBe(302);

        const response = await agent.get('/trips-admin');

        expect(response.status).toBe(200);
        expect(response.text).toContain('Trips Admin');
    });
});