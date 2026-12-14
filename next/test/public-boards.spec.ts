import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { publicBoards } from '../src/public-boards';

test('public board previews match the original dimensions', () => {
    expect(publicBoards).toHaveLength(32);
    expect(new Set(publicBoards.map(board => board.id)).size).toBe(32);
    for (const board of publicBoards) {
        const original = readFileSync(`design/originals/screens/${board.id}.dc.html`, 'utf8');
        const preview = original.match(/"\$preview"\s*:\s*\{\s*"width"\s*:\s*(\d+)\s*,\s*"height"\s*:\s*(\d+)/);
        expect(preview, board.id).not.toBeNull();
        expect([Number(preview?.[1]), Number(preview?.[2])], board.id).toEqual([board.width, board.height]);
    }
});

test('responsive boards retain their desktop routes', () => {
    const route = (id: string) => publicBoards.find(board => board.id === id)?.route;
    expect(route('Public-2-Sign-in')).toBe('/public/sign-in');
    expect(route('Apply-7-Submitted')).toBe('/apply/submitted');
    expect(route('Apply-1-Information')).toBe('/apply/information');
    expect(route('Public-8-About')).toBe('/public/about');
    expect(route('Public-5-Request-reset')).toBe('/public/reset');
    expect(route('Public-6-Reset-requested')).toBe('/public/reset/requested');
    expect(route('Public-7-Reset-password')).toBe('/public/reset/password');
    expect(route('W-Public-2-Sign-in-fix')).toBe(route('Public-2-Sign-in'));
    expect(route('Mobile-117-Tablet-Sign-in')).toBe(route('Public-2-Sign-in'));
    expect(route('Mobile-13-Phone-Sign-in')).toBe(route('Public-2-Sign-in'));
    expect(route('W-Apply-7-Submitted-fix')).toBe(route('Apply-7-Submitted'));
    expect(route('Mobile-118-Tablet-Apply')).toBe(route('Apply-1-Information'));
    expect(route('Mobile-14-Phone-Apply')).toBe(route('Apply-1-Information'));
    expect(route('Mobile-23-Phone-About')).toBe(route('Public-8-About'));
    expect(route('Mobile-69-Phone-Reset-password')).toBe(route('Public-5-Request-reset'));
    expect(route('Mobile-70-Phone-Check-email')).toBe(route('Public-6-Reset-requested'));
    expect(route('Mobile-71-Phone-New-password')).toBe(route('Public-7-Reset-password'));
});
