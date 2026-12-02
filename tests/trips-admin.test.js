import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /trips-admin', () => {
    test('redirects unauthenticated users to /login', async () => {
        const response = await request(app).get('/trips-admin');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });
});