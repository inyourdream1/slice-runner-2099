export type TouchAction = 'left' | 'right' | 'jump' | 'duck';
export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

export interface ResponsiveCameraParams {
  fov: number;
  camZOffset: number;
  camYOffset: number;
}

export interface TitleCameraParams {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/**
 * Classifies a touch displacement (dx, dy in CSS pixels) into a cardinal swipe
 * direction once it exceeds the swipe threshold with clear axis dominance.
 */
export function classifySwipeGesture(
  dx: number,
  dy: number,
  thresholdPx = 24,
): SwipeDirection | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < thresholdPx && absY < thresholdPx) {
    return null;
  }
  if (absX >= absY * 1.05) {
    return dx < 0 ? 'left' : 'right';
  }
  return dy < 0 ? 'up' : 'down';
}

/**
 * Maps a cardinal swipe direction to a discrete gameplay touch action.
 */
export function swipeDirectionToAction(dir: SwipeDirection): TouchAction {
  switch (dir) {
    case 'left':
      return 'left';
    case 'right':
      return 'right';
    case 'up':
      return 'jump';
    case 'down':
      return 'duck';
  }
}

export interface SwipeGestureState {
  activeTouchId: number | null;
  startX: number;
  startY: number;
  consumed: boolean;
  duckHeld: boolean;
}

export function createSwipeGestureState(): SwipeGestureState {
  return {
    activeTouchId: null,
    startX: 0,
    startY: 0,
    consumed: false,
    duckHeld: false,
  };
}

export function beginSwipeGesture(
  state: SwipeGestureState,
  touchId: number,
  clientX: number,
  clientY: number,
): boolean {
  if (state.activeTouchId !== null) return false;
  state.activeTouchId = touchId;
  state.startX = clientX;
  state.startY = clientY;
  state.consumed = false;
  state.duckHeld = false;
  return true;
}

/**
 * Evaluates a touchmove coordinate against the current swipe gesture.
 * Locks the gesture once a swipe is triggered so a single continuous drag
 * (e.g. 25px -> 140px across multiple move events) emits strictly 1 action.
 */
export function evaluateSwipeMove(
  state: SwipeGestureState,
  clientX: number,
  clientY: number,
  thresholdPx = 24,
): TouchAction | null {
  if (state.activeTouchId === null || state.consumed) {
    return null;
  }
  const dx = clientX - state.startX;
  const dy = clientY - state.startY;
  const dir = classifySwipeGesture(dx, dy, thresholdPx);
  if (!dir) return null;

  const action = swipeDirectionToAction(dir);
  state.consumed = true;
  state.duckHeld = action === 'duck';
  return action;
}

export function endSwipeGesture(
  state: SwipeGestureState,
  touchId: number,
): boolean {
  if (state.activeTouchId !== touchId) return false;
  state.activeTouchId = null;
  state.consumed = false;
  state.duckHeld = false;
  return true;
}

export function resetSwipeGestureState(state: SwipeGestureState): void {
  state.activeTouchId = null;
  state.startX = 0;
  state.startY = 0;
  state.consumed = false;
  state.duckHeld = false;
}

/**
 * Adapts chase-camera vertical FOV and pullback for narrow portrait viewports
 * (e.g., 390x844 phones) so all 3 highway lanes and both outer neon grind rails
 * stay clearly readable. Desktop / landscape viewports (>= 1.15 aspect) receive
 * zero offset so desktop framing remains untouched.
 */
export function computeResponsiveCameraParams(
  aspect: number,
  baseFov: number,
): ResponsiveCameraParams {
  const safeAspect = Math.max(0.35, Math.min(3.5, aspect || 1.6));
  if (safeAspect >= 1.15) {
    return {
      fov: baseFov,
      camZOffset: 0,
      camYOffset: 0,
    };
  }

  // Smoothly ramp portrait compensation as aspect drops from 1.15 down to 0.45
  const portraitT = Math.max(0, Math.min(1, (1.15 - safeAspect) / 0.7));
  const fovBoost = portraitT * 18;
  const fov = Math.min(88, baseFov + fovBoost);
  const camZOffset = portraitT * 3.1;
  const camYOffset = portraitT * 0.95;

  return { fov, camZOffset, camYOffset };
}

/**
 * Computes responsive title-screen hero camera framing so the cruising
 * Hover-Vespa remains prominently centered in the lower third on portrait
 * mobile phones as well as widescreen desktops.
 */
export function computeTitleCameraParams(
  aspect: number,
  elapsed: number,
  playerX: number,
): TitleCameraParams {
  const safeAspect = Math.max(0.35, Math.min(3.5, aspect || 1.6));
  if (safeAspect >= 1.05) {
    const orbitX = 2.15 + Math.sin(elapsed * 0.35) * 0.85;
    const orbitY = 2.05 + Math.sin(elapsed * 0.5) * 0.16;
    const orbitZ = 5.2 + Math.cos(elapsed * 0.35) * 0.35;
    return {
      camX: playerX * 0.4 + orbitX,
      camY: orbitY,
      camZ: orbitZ,
      lookX: playerX * 0.55 - 0.15,
      lookY: 2.35,
      lookZ: -3.8,
      fov: 62,
    };
  }

  // Portrait hero framing: slightly wider & further back so the Vespa + wet neon highway
  // sit cleanly in the lower half underneath the title logo and Start/Garage buttons
  const portraitT = Math.max(0, Math.min(1, (1.05 - safeAspect) / 0.6));
  const orbitX = 1.45 - portraitT * 0.35 + Math.sin(elapsed * 0.38) * 0.55;
  const orbitY = 2.35 + portraitT * 0.5 + Math.sin(elapsed * 0.5) * 0.14;
  const orbitZ = 6.2 + portraitT * 2.1 + Math.cos(elapsed * 0.35) * 0.3;
  return {
    camX: playerX * 0.35 + orbitX,
    camY: orbitY,
    camZ: orbitZ,
    lookX: playerX * 0.45,
    lookY: 2.1 + portraitT * 0.35,
    lookZ: -4.2,
    fov: 64 + portraitT * 10,
  };
}

/**
 * Pure predicate deciding whether on-screen touch controls and touch hints
 * should be displayed. Enables controls on portrait phones (< 768px),
 * landscape phones (<= 500px tall), and coarse-pointer / touch tablets,
 * while staying completely hidden on standard desktop viewports (e.g. 1440x900).
 */
export function shouldShowTouchControls(
  width: number,
  height: number,
  isCoarsePointer: boolean,
  maxTouchPoints: number,
): boolean {
  if (isCoarsePointer) return true;
  if (width < 768) return true;
  if (height <= 500 && width <= 1024) return true;
  if (maxTouchPoints > 0 && (width <= 1024 || height <= 600)) return true;
  return false;
}

/**
 * True when running on a short landscape phone viewport (e.g. 844x390).
 */
export function isCompactLandscapeViewport(width: number, height: number): boolean {
  return height <= 500 && width >= 560;
}

/**
 * Detects whether the current environment is primarily touch/mobile-sized.
 */
export function isCompactOrTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none)').matches);
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0;
  return shouldShowTouchControls(
    window.innerWidth,
    window.innerHeight,
    coarse,
    maxTouchPoints,
  );
}
