import { expect, test } from '@playwright/test';

const images = ['logoSmall', 'icons/light/discord', 'icons/light/facebook', 'icons/light/instagram', 'icons/light/teamspeak', 'icons/light/youtube'];

for (const image of images) {
    test(`emails can load ${image}.png from the site`, async ({ request }) => {
        const response = await request.get(`/assets/dist/images/${image}.png`);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toBe('image/png');
    });
}
