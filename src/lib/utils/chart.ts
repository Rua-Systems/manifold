// Arithmetic shared by the charts. Drawing stays in the components.

/** A round number at or above `value`: 1, 2 or 5 times a power of ten, and never below 1. */
export function niceCeiling(value: number): number {
	if (value <= 0) {
		return 1;
	}
	const power = 10 ** Math.floor(Math.log10(value));
	for (const step of [1, 2, 5, 10]) {
		if (step * power >= value) {
			return step * power;
		}
	}
	return 10 * power;
}

/** `value` as a position between `from` and `to`, 0 to 1; the middle when the range is empty. */
export function fraction(value: number, from: number, to: number): number {
	if (to === from) {
		return 0.5;
	}
	return (value - from) / (to - from);
}

/** An SVG path through the points, as straight segments. */
export function linePath(points: [number, number][]): string {
	return points
		.map(([x, y], index) => {
			let command = 'L';
			if (index === 0) {
				command = 'M';
			}
			return `${command}${x.toFixed(1)},${y.toFixed(1)}`;
		})
		.join(' ');
}

/** The time of a `YYYY-MM-DD` day at its start in UTC. */
export function dayTime(day: string): number {
	return new Date(`${day}T00:00:00Z`).getTime();
}

/** A share of a whole as a rounded percentage; a part too small to round up still shows as "<1%". */
export function shareLabel(value: number, total: number, locale: string): string {
	if (total <= 0) {
		return new Intl.NumberFormat(locale, { style: 'percent' }).format(0);
	}
	const share = value / total;
	if (value > 0 && share < 0.01) {
		return `<${new Intl.NumberFormat(locale, { style: 'percent' }).format(0.01)}`;
	}
	return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
		share
	);
}
