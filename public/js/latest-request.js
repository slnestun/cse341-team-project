export const createLatestRequest = () => {
    let currentRequestId = 0;
    let controller;

    const begin = () => {
        controller?.abort();
        controller = new AbortController();

        const requestId = ++currentRequestId;

        return {
            signal: controller.signal,
            isCurrent: () => requestId === currentRequestId
        };
    };

    return { begin };
};
