import { describe, expect, it } from 'vitest';
import { jwtAllowedDomains } from './jwt-allowed-domains';

const allows = (host: string) => jwtAllowedDomains.some((domain) => (typeof domain === 'string' ? domain === host : domain.test(host)));

describe('jwtAllowedDomains', () => {
    it.each(['api.uk-sf.co.uk', 'api-dev.uk-sf.co.uk', 'api-new.uk-sf.co.uk', 'api-dev-new.uk-sf.co.uk', 'uk-sf.co.uk', 'localhost:5500'])('sends the token to %s', (host) => {
        expect(allows(host)).toBe(true);
    });

    it.each(['uk-sf.co.uk.example.com', 'evil-uk-sf.co.uk', 'example.com', 'api.uk-sf.co.uk:8443', 'localhost:4200'])('withholds the token from %s', (host) => {
        expect(allows(host)).toBe(false);
    });
});
