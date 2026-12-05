import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Trip from '../src/models/schemas/trips.js';

describe('GET /api/trips', () => {
    test('returns a successful JSON response with pagination metadata', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toHaveProperty('trips');
        expect(response.body.trips).toBeInstanceOf(Array);
        expect(response.body.pagination).toEqual({
            page: 1,
            limit: 10,
            totalItems: 6,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
        });
    });

    test('returns the expected Alpine Panorama seed data', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.body.trips).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'alpine-panorama',
                    name: 'Alpine Panorama Express',
                    description:
                        'Journey through the Japanese Alps with stunning mountain views and traditional villages.',
                    region: 'central',
                    bestSeason: 'autumn',
                    startStation: 'nagoya',
                    endStation: 'toyama'
                })
            ])
        );
    });

    test('returns a trip added to the temporary test database', async () => {
        await Trip.create({
            id: 'test-trip',
            name: 'Test Scenic Trip',
            description: 'A test trip for API verification.',
            region: 'central',
            startStation: 'Station A',
            endStation: 'Station B',
            duration: '2 hours',
            distance: 100,
            highlights: ['Mountain views'],
            bestSeason: 'spring',
            operatingMonths: [3, 4, 5]
        });

        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.body.trips).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'test-trip',
                    name: 'Test Scenic Trip'
                })
            ])
        );
    });
});

describe('GET /api/trips/:id', () => {
    test('returns the expected Alpine Panorama seed data by ID', async () => {
        const response = await request(app).get('/api/trips/alpine-panorama');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toMatchObject({
            id: 'alpine-panorama',
            name: 'Alpine Panorama Express',
            description:
                'Journey through the Japanese Alps with stunning mountain views and traditional villages.',
            region: 'central',
            bestSeason: 'autumn',
            startStation: 'nagoya',
            endStation: 'toyama'
        });
    });

    test('returns a safe 404 JSON response when the trip does not exist', async () => {
        const response = await request(app).get('/api/trips/nonexistent-trip');

        expect(response.status).toBe(404);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toHaveProperty('message', 'Trip not found.');
    });
});
