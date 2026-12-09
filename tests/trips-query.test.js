import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips query behavior', () => {
    test('returns the final partial page with accurate pagination metadata', async () => {
        const response = await request(app).get('/api/trips?page=2&limit=4');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(2);
        expect(response.body.trips.map((trip) => trip.id)).toEqual([
            'sakura-valley',
            'winter-wetlands'
        ]);
        expect(response.body.pagination).toEqual({
            page: 2,
            limit: 4,
            totalItems: 6,
            totalPages: 2,
            hasPreviousPage: true,
            hasNextPage: false
        });
    });

    test('filters trips by season and reports applied filters', async () => {
        const response = await request(app).get('/api/trips?season=SUMMER');

        expect(response.status).toBe(200);
        expect(response.body.filters).toEqual({
            region: null,
            season: 'summer',
            search: null
        });
        expect(response.body.filterOptions.seasons).toContain('summer');
        expect(response.body.trips).toHaveLength(1);
        expect(response.body.trips[0]).toMatchObject({
            id: 'coastal-breeze',
            bestSeason: 'summer'
        });
    });

    test('searches trip descriptions without case sensitivity', async () => {
        const response = await request(app).get('/api/trips?search=COASTLINE');

        expect(response.status).toBe(200);
        expect(response.body.filters).toEqual({
            region: null,
            season: null,
            search: 'coastline'
        });
        expect(response.body.trips).toEqual([
            expect.objectContaining({ id: 'coastal-breeze' })
        ]);
    });

    test('returns an empty successful result with correct metadata when no trips match', async () => {
        const response = await request(app).get('/api/trips?search=unmatched-keyword');

        expect(response.status).toBe(200);
        expect(response.body.trips).toEqual([]);
        expect(response.body.pagination).toEqual({
            page: 1,
            limit: 10,
            totalItems: 0,
            totalPages: 0,
            hasPreviousPage: false,
            hasNextPage: false
        });
        expect(response.body.filters).toEqual({
            region: null,
            season: null,
            search: 'unmatched-keyword'
        });
    });
});
