import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { createUser } from '../src/models/users.js';
import Trip from '../src/models/schemas/trips.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

const validTrip = {
    id: 'test-sakura-route',
    name: 'Test Sakura Route',
    description: 'A temporary trip used to verify the write API.',
    region: 'central',
    startStation: 'nagoya',
    endStation: 'toyama',
    duration: '3 hours',
    distance: 120,
    highlights: ['Test views'],
    bestSeason: 'spring',
    operatingMonths: [3, 4, 5]
};

const createAuthenticatedAgent = async ({ role = 'admin' } = {}) => {
    const email = `${role}-trip-writer@example.com`;
    const password = 'TestPassword123';
    const user = await createUser({
        displayName: `${role} Trip Writer`,
        username: `${role}tripwriter`,
        email,
        password
    });

    if (role === 'admin') {
        const adminRole = await Role.findOne({ name: 'admin' });
        expect(adminRole).not.toBeNull();
        await User.findByIdAndUpdate(user._id, { role: adminRole._id });
    }

    const agent = request.agent(app);
    const loginResponse = await agent.post('/login').send({ email, password });
    expect(loginResponse.status).toBe(302);

    return agent;
};

describe('Trips API write endpoints', () => {
    test('returns 401 when a signed-out user creates a trip', async () => {
        const response = await request(app).post('/api/trips').send(validTrip);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({ message: 'Authentication required' });
    });

    test('returns 403 when a non-admin user creates a trip', async () => {
        const agent = await createAuthenticatedAgent({ role: 'customer' });
        const response = await agent.post('/api/trips').send(validTrip);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({ message: 'Forbidden' });
    });

    test('creates a trip for an authenticated administrator and saves it', async () => {
        const agent = await createAuthenticatedAgent();
        const response = await agent.post('/api/trips').send(validTrip);

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({
            id: validTrip.id,
            name: validTrip.name,
            region: validTrip.region
        });

        const savedTrip = await Trip.findOne({ id: validTrip.id }).lean();
        expect(savedTrip).toMatchObject(validTrip);
    });

    test('returns 400 when an administrator sends invalid trip data', async () => {
        const agent = await createAuthenticatedAgent();
        const response = await agent.post('/api/trips').send({ name: 'Missing ID' });

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ message: 'Invalid trip details.' });
    });

    test('returns 409 when an administrator reuses an existing trip ID', async () => {
        const agent = await createAuthenticatedAgent();
        const response = await agent
            .post('/api/trips')
            .send({ ...validTrip, id: 'alpine-panorama' });

        expect(response.status).toBe(409);
        expect(response.body).toEqual({
            message: 'A trip with this ID already exists.'
        });
    });

    test('updates a seeded trip for an authenticated administrator and saves the changes', async () => {
        const agent = await createAuthenticatedAgent();
        const changes = {
            name: 'Updated Alpine Panorama Express',
            description: 'Updated by the Trips API write test.',
            startStation: 'nagoya',
            endStation: 'toyama',
            activeScheduleIds: []
        };
        const response = await agent
            .put('/api/trips/alpine-panorama')
            .send(changes);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject(changes);

        const savedTrip = await Trip.findOne({ id: 'alpine-panorama' }).lean();
        expect(savedTrip).toMatchObject(changes);
    });

    test('returns 403 and preserves the trip when a non-admin updates it', async () => {
        const agent = await createAuthenticatedAgent({ role: 'customer' });
        const originalTrip = await Trip.findOne({
            id: 'alpine-panorama'
        }).lean();
        const changes = {
            name: 'Unauthorized update attempt',
            description: 'This update must not be saved.',
            startStation: 'nagoya',
            endStation: 'toyama',
            activeScheduleIds: []
        };

        const response = await agent
            .put('/api/trips/alpine-panorama')
            .send(changes);

        expect(response.status).toBe(403);
        expect(response.body).toEqual({ message: 'Forbidden' });

        const savedTrip = await Trip.findOne({ id: 'alpine-panorama' }).lean();
        expect(savedTrip).toMatchObject({
            name: originalTrip.name,
            description: originalTrip.description,
            startStation: originalTrip.startStation,
            endStation: originalTrip.endStation
        });
    });

    test('deletes a seeded trip for an authenticated administrator', async () => {
        const agent = await createAuthenticatedAgent();
        const response = await agent.delete('/api/trips/coastal-breeze');

        expect(response.status).toBe(204);

        const deletedTrip = await Trip.findOne({ id: 'coastal-breeze' }).lean();
        expect(deletedTrip).toBeNull();
    });

    test('returns 403 and preserves the trip when a non-admin deletes it', async () => {
        const agent = await createAuthenticatedAgent({ role: 'customer' });
        const originalTrip = await Trip.findOne({
            id: 'coastal-breeze'
        }).lean();

        const response = await agent.delete('/api/trips/coastal-breeze');

        expect(response.status).toBe(403);
        expect(response.body).toEqual({ message: 'Forbidden' });

        const savedTrip = await Trip.findOne({ id: 'coastal-breeze' }).lean();
        expect(savedTrip).toMatchObject({
            id: originalTrip.id,
            name: originalTrip.name,
            description: originalTrip.description
        });
    });
});
