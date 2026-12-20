import { describe, it, expect } from 'vitest';
import { InstantErrorStateMatcher } from './form-helper.service';
import { FormControl, Validators } from '@angular/forms';

describe('InstantErrorStateMatcher', () => {
    const matcher = new InstantErrorStateMatcher();

    it('should return false for null control', () => {
        expect(matcher.isErrorState(null, null)).toBe(false);
    });

    it('should return false for valid untouched control', () => {
        const control = new FormControl('value');
        expect(matcher.isErrorState(control, null)).toBe(false);
    });

    it('should return false for invalid but untouched and pristine control', () => {
        const control = new FormControl('', Validators.required);
        expect(matcher.isErrorState(control, null)).toBe(false);
    });

    it('should return true for invalid and dirty control', () => {
        const control = new FormControl('', Validators.required);
        control.markAsDirty();
        expect(matcher.isErrorState(control, null)).toBe(true);
    });

    it('should return true for invalid and touched control', () => {
        const control = new FormControl('', Validators.required);
        control.markAsTouched();
        expect(matcher.isErrorState(control, null)).toBe(true);
    });

    it('should return false for valid and dirty control', () => {
        const control = new FormControl('value', Validators.required);
        control.markAsDirty();
        expect(matcher.isErrorState(control, null)).toBe(false);
    });
});
