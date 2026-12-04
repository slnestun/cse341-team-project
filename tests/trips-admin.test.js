import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /trips-admin', () => {
    test('redirects unauthenticated users to /login', async () => {
        const response = await request(app).get('/trips-admin');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });

    test('returns 200 and renders page content for an authenticated admin', async () => {
        const agent = request.agent(app);
        const adminEmail = process.env.TEST_ADMIN_EMAIL;
        const adminPassword = process.env.TEST_ADMIN_PASSWORD;

        if (!adminEmail || !adminPassword) {
            return;
        }

        const loginResponse = await agent
            .post('/login')
            .send({ email: adminEmail, password: adminPassword });

        expect([200, 302]).toContain(loginResponse.status);

        const response = await agent.get('/trips-admin');

        expect(response.status).toBe(200);
        expect(response.text).toContain('Trips Admin');
    });
});