import type { Response } from '@playwright/test';

const endpointsMainApiLacks = ['/funding'];

export function awaitingApi(response: Response): boolean {
    return endpointsMainApiLacks.includes(new URL(response.url()).pathname);
}
