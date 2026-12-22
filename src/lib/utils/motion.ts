import { prefersReducedMotion } from 'svelte/motion';

/**
 * The duration of a Svelte transition, or none for someone who asked the system for reduced
 * motion. The stylesheet's reduced motion rule reaches CSS transitions only, not these.
 */
export function motionDuration(milliseconds: number): number {
	if (prefersReducedMotion.current) {
		return 0;
	}
	return milliseconds;
}
