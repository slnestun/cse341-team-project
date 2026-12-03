import { describe, expect, test } from 'vitest';
import { createLatestRequest } from '../public/js/latest-request.js';

const createDeferred = () => {
    let resolve;

    const promise = new Promise((resolvePromise) => {
        resolve = resolvePromise;
    });

    return { promise, resolve };
};

describe('latest request coordination', () => {
    test('keeps the latest result when overlapping requests finish in reverse order', async () => {
        const latestRequest = createLatestRequest();
        const firstResponse = createDeferred();
        const secondResponse = createDeferred();
        let displayedResult = '';

        const firstRequest = latestRequest.begin();
        const applyFirstResult = firstResponse.promise.then((result) => {
            if (firstRequest.isCurrent()) {
                displayedResult = result;
            }
        });

        const secondRequest = latestRequest.begin();
        const applySecondResult = secondResponse.promise.then((result) => {
            if (secondRequest.isCurrent()) {
                displayedResult = result;
            }
        });

        expect(firstRequest.signal.aborted).toBe(true);

        secondResponse.resolve('filtered trips');
        await applySecondResult;
        firstResponse.resolve('unfiltered trips');
        await applyFirstResult;

        expect(displayedResult).toBe('filtered trips');
    });
});
