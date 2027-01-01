export const MOTION_DURATION = Object.freeze({
  instant: 0.12,
  fast: 0.16,
  standard: 0.22,
  enter: 0.24,
  exit: 0.18,
  ambient: 0.7,
})

export const MOTION_EASING = Object.freeze({
  standard: [0.2, 0, 0, 1],
  enter: [0.16, 1, 0.3, 1],
  exit: [0.4, 0, 1, 1],
})

export function motionTransition(reducedMotion, duration = 'standard', easing = 'standard') {
  if (reducedMotion) return { duration: 0 }
  return {
    duration: MOTION_DURATION[duration],
    ease: MOTION_EASING[easing],
  }
}
