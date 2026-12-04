
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Trip from '../src/models/schemas/trips.js';

describe('GET /api/trips pagination validation', () => {
    test('returns the requested page and pagination metadata', async () => {
        const extraTrips = Array.from({ length: 5 }, (_, index) => ({
            id: `pagination-trip-${index + 1}`,
            name: `Pagination Trip ${index + 1}`,
            description: 'A trip added to test pagination.',
            region: 'central',
            startStation: 'Station A',
            endStation: 'Station B',
            duration: '2 hours',
            distance: 100,
            highlights: [],
            bestSeason: 'spring',
            operatingMonths: [3, 4, 5]
        }));

        await Trip.insertMany(extraTrips);

        const response = await request(app).get('/api/trips?page=2&limit=10');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(1);
        expect(response.body.pagination).toEqual({
            page: 2,
            limit: 10,
            totalItems: 11,
            totalPages: 2,
            hasPreviousPage: true,
            hasNextPage: false
        });
    });

    test.each([
        'page=0',
        'page=two',
        'limit=0',
        'limit=101',
        'limit=1.5'
    ])('rejects invalid pagination parameters: %s', async (query) => {
        const response = await request(app).get(`/api/trips?${query}`);

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('message');
    });
});
