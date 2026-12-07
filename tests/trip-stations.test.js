import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Station from '../src/models/schemas/stations.js';

describe('Trip and Station relationships', () => {
    test('verifies a seeded trip startStation and endStation match real station records', async () => {
        const tripResponse = await request(app).get('/api/trips/alpine-panorama');

        expect(tripResponse.status).toBe(200);
        expect(tripResponse.headers['content-type']).toContain('application/json');
        expect(tripResponse.body).toMatchObject({
            id: 'alpine-panorama',
            startStation: 'nagoya',
            endStation: 'toyama'
        });

        const [originStationDb, destinationStationDb] = await Promise.all([
            Station.findOne({ id: tripResponse.body.startStation }).lean(),
            Station.findOne({ id: tripResponse.body.endStation }).lean()
        ]);

        expect(originStationDb).not.toBeNull();
        expect(originStationDb).toMatchObject({
            id: 'nagoya',
            name: 'Nagoya Station',
            prefecture: 'Aichi',
            region: 'central'
        });

        expect(destinationStationDb).not.toBeNull();
        expect(destinationStationDb).toMatchObject({
            id: 'toyama',
            name: 'Toyama Station',
            prefecture: 'Toyama',
            region: 'central'
        });
    });

    test('retrieves station records connected to a selected trip and excludes unrelated stations', async () => {
        const tripResponse = await request(app).get('/api/trips/coastal-breeze');

        expect(tripResponse.status).toBe(200);
        expect(tripResponse.headers['content-type']).toContain('application/json');

        const { startStation, endStation } = tripResponse.body;
        expect(startStation).toBe('aomori');
        expect(endStation).toBe('akita');

        const [startStationRes, endStationRes] = await Promise.all([
            request(app).get(`/api/stations/${startStation}`),
            request(app).get(`/api/stations/${endStation}`)
        ]);

        expect(startStationRes.status).toBe(200);
        expect(startStationRes.body).toMatchObject({
            id: 'aomori',
            name: 'Aomori Station',
            prefecture: 'Aomori',
            region: 'northern'
        });

        expect(endStationRes.status).toBe(200);
        expect(endStationRes.body).toMatchObject({
            id: 'akita',
            name: 'Akita Station',
            prefecture: 'Akita',
            region: 'northern'
        });

        const connectedStationIds = [startStationRes.body.id, endStationRes.body.id];
        expect(connectedStationIds).not.toContain('nagoya');
        expect(connectedStationIds).not.toContain('osaka');
    });
});