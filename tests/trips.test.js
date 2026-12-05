
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Trip from '../src/models/schemas/trips.js';

describe('GET /api/trips', () => {
    test('returns a successful JSON response', async () => {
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

    test('returns the Trips from the starter data', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(6);
        expect(response.body.trips).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'alpine-panorama',
                    name: expect.any(String)
                })
            ])
        );
    });

    test('returns a Trip added to the test database', async () => {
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

    test('filters trips by region and returns the selected filters', async () => {
        const response = await request(app).get('/api/trips?region=Central');

        expect(response.status).toBe(200);
        expect(response.body.filters).toEqual({
            region: 'central',
            season: null,
            search: null
        });
        expect(response.body.trips).toHaveLength(2);
        expect(response.body.trips).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ region: 'central' })
            ])
        );
        expect(response.body.filterOptions.regions).toEqual(
            expect.arrayContaining(['central', 'hokkaido', 'kansai', 'northern'])
        );
    });

    test('combines region, season, and keyword filters', async () => {
        const response = await request(app).get(
            '/api/trips?region=kansai&season=autumn&search=historic'
        );

        expect(response.status).toBe(200);
        expect(response.body.filters).toEqual({
            region: 'kansai',
            season: 'autumn',
            search: 'historic'
        });
        expect(response.body.trips).toHaveLength(1);
        expect(response.body.trips[0]).toMatchObject({
            id: 'romantic-gorge',
            region: 'kansai',
            bestSeason: 'autumn'
        });
    });

    test('searches trip names and descriptions without case sensitivity', async () => {
        const response = await request(app).get('/api/trips?search=COAST');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(1);
        expect(response.body.trips[0]).toMatchObject({
            id: 'coastal-breeze'
        });
    });

    test('keeps pagination metadata when filtering trips', async () => {
        const extraTrips = Array.from({ length: 9 }, (_, index) => ({
            id: `central-filter-trip-${index + 1}`,
            name: `Central Filter Trip ${index + 1}`,
            description: 'A central trip added to test filtered pagination.',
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

        const response = await request(app).get(
            '/api/trips?region=central&page=2&limit=10'
        );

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
        'limit=1.5',
        'region=unknown',
        'season=rainy',
        'search='
    ])('rejects invalid pagination parameters: %s', async (query) => {
        const response = await request(app).get(`/api/trips?${query}`);

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('message');
    });
});

describe('GET /api/trips/:id', () => {
    test('returns a Trip by its ID', async () => {
        const response = await request(app).get('/api/trips/alpine-panorama');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('id', 'alpine-panorama');
        expect(response.body).toHaveProperty('name');
    });

    test('returns 404 when the Trip does not exist', async () => {
        const response = await request(app).get('/api/trips/nonexistent-trip');

        expect(response.status).toBe(404);
        expect(response.body).toHaveProperty('message', 'Trip not found.');
    });
});
