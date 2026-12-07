import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/stations', () => {
    test('returns all seeded stations with expected fields', async () => {
        const response = await request(app).get('/api/stations');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(Array.isArray(response.body)).toBe(true);
        expect(response.body).toHaveLength(12);
        expect(response.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'nagoya',
                    name: 'Nagoya Station',
                    prefecture: 'Aichi',
                    region: 'central',
                    facilities: expect.any(Array),
                    description: expect.any(String)
                }),
                expect.objectContaining({
                    id: 'aomori',
                    name: 'Aomori Station',
                    prefecture: 'Aomori',
                    region: 'northern'
                })
            ])
        );
    });
});

describe('GET /api/stations/:id', () => {
    test('returns a single station when given a valid seeded station id', async () => {
        const response = await request(app).get('/api/stations/nagoya');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toMatchObject({
            id: 'nagoya',
            name: 'Nagoya Station',
            prefecture: 'Aichi',
            region: 'central',
            description: 'Major transportation hub in central Japan.'
        });
        expect(response.body.facilities).toEqual(
            expect.arrayContaining(['restaurant', 'shop', 'restroom'])
        );
    });

    test('returns 404 when the requested station id does not exist', async () => {
        const response = await request(app).get('/api/stations/nonexistent-station');

        expect(response.status).toBe(404);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toEqual({
            error: 'Station not found'
        });
    });
});