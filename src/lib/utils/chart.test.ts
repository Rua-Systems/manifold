import { describe, expect, it } from 'vitest';
import { dayTime, fraction, linePath, niceCeiling, shareLabel } from './chart';

describe('chart', () => {
	it('rounds an axis up to 1, 2 or 5 times a power of ten', () => {
		expect(niceCeiling(0)).toBe(1);
		expect(niceCeiling(1)).toBe(1);
		expect(niceCeiling(3)).toBe(5);
		expect(niceCeiling(14)).toBe(20);
		expect(niceCeiling(51)).toBe(100);
		expect(niceCeiling(200)).toBe(200);
	});

	it('places a value in its range, and in the middle of an empty one', () => {
		expect(fraction(5, 0, 10)).toBe(0.5);
		expect(fraction(10, 10, 20)).toBe(0);
		expect(fraction(7, 7, 7)).toBe(0.5);
	});

	it('draws a path through the points', () => {
		expect(
			linePath([
				[0, 10],
				[5.26, 2],
				[10, 0]
			])
		).toBe('M0.0,10.0 L5.3,2.0 L10.0,0.0');
		expect(linePath([])).toBe('');
	});

	it('reads a day as its start in UTC', () => {
		expect(dayTime('2026-12-22')).toBe(Date.UTC(2026, 11, 22));
	});

	it('shows a share as a whole percentage, and a sliver as less than one', () => {
		expect(shareLabel(1, 4, 'en')).toBe('25%');
		expect(shareLabel(1, 1000, 'en')).toBe('<1%');
		expect(shareLabel(0, 10, 'en')).toBe('0%');
		expect(shareLabel(3, 0, 'en')).toBe('0%');
	});
});
