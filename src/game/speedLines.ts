import * as THREE from 'three';

export const SPEED_LINES_THRESHOLD_KMH = 150;
export const SPEED_LINES_MAX_KMH = 260;

/**
 * Pure speed-to-intensity mapping for the Three.js Speed-Lines shader overlay.
 * Returns 0 at or below 150 km/h (or outside active gameplay), ramping smoothly to 1.0
 * at high-speed overdrive (260+ km/h).
 */
export function computeSpeedLinesIntensity(
  speedKmh: number,
  phase: 'title' | 'playing' | 'paused' | 'gameover',
): number {
  if (phase !== 'playing' && phase !== 'paused') {
    return 0;
  }
  if (!Number.isFinite(speedKmh) || speedKmh <= SPEED_LINES_THRESHOLD_KMH) {
    return 0;
  }
  const linear = Math.min(
    1,
    (speedKmh - SPEED_LINES_THRESHOLD_KMH) / (SPEED_LINES_MAX_KMH - SPEED_LINES_THRESHOLD_KMH),
  );
  return Math.pow(linear, 0.82);
}

/**
 * Builds an 8-triangle hollow screen-space frame in clip space [-1, 1] with an open center hole
 * [-0.36, 0.36] so the GPU skips shading the center corridor completely (zero offscreen render
 * targets, zero EffectComposer overhead, zero texture reads).
 */
function createHollowScreenFrameGeometry(): THREE.BufferGeometry {
  const h = 0.34;
  const positions = new Float32Array([
    // Outer ring corners (0..3)
    -1, -1, 0,
     1, -1, 0,
     1,  1, 0,
    -1,  1, 0,
    // Inner hole corners (4..7)
    -h, -h, 0,
     h, -h, 0,
     h,  h, 0,
    -h,  h, 0,
  ]);

  const indices = [
    // Bottom strip
    0, 1, 5, 0, 5, 4,
    // Right strip
    1, 2, 6, 1, 6, 5,
    // Top strip
    2, 3, 7, 2, 7, 6,
    // Left strip
    3, 0, 4, 3, 4, 7,
  ];

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  return geom;
}

export interface SpeedLinesOverlay {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  update: (time: number, intensity: number, boostMix: number) => void;
  setAspect: (aspect: number) => void;
  dispose: () => void;
}

/**
 * Ultra-lightweight single-draw-call Three.js ShaderMaterial speed-lines overlay.
 * Renders directly onto the main framebuffer with additive blending and a hollow center
 * (zero EffectComposer / offscreen WebGLRenderTarget / MSAA resolve overhead).
 */
export function createSpeedLinesOverlay(aspect = 16 / 9): SpeedLinesOverlay {
  const geometry = createHollowScreenFrameGeometry();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uBoostMix: { value: 0 },
      uAspect: { value: aspect },
    },
    vertexShader: /* glsl */ `
      varying vec2 vNdc;

      void main() {
        vNdc = position.xy;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uBoostMix;
      uniform float uAspect;

      varying vec2 vNdc;

      const float TWO_PI = 6.28318530718;

      float hash11(float p) {
        p = fract(p * 0.1031);
        p *= p + 33.33;
        p *= p + p;
        return fract(p);
      }

      void main() {
        vec2 edgeCoord = vNdc - vec2(0.0, 0.04);
        float edgeDist = length(edgeCoord);

        // Keep center highway corridor completely unobstructed; tighten inward at max speed
        float innerRadius = mix(0.62, 0.40, uIntensity);
        float outerRadius = mix(0.95, 0.72, uIntensity);
        float edgeMask = smoothstep(innerRadius, outerRadius, edgeDist);
        if (edgeMask <= 0.002) discard;

        // Aspect-corrected polar angle for crisp circular radial streaks
        vec2 aspectCoord = vec2(edgeCoord.x * uAspect, edgeCoord.y);
        float angleNorm = fract((atan(aspectCoord.y, aspectCoord.x) + 3.14159265359) / TWO_PI);

        // Single streamlined radial streak evaluation (fast & GPU-friendly)
        float scaled = angleNorm * 72.0;
        float sector = floor(scaled);
        float local = fract(scaled);

        float hGate = hash11(sector * 1.73 + 17.3);
        float rayEnabled = step(mix(0.56, 0.14, uIntensity), hGate);
        if (rayEnabled < 0.5) discard;

        float hCenter = 0.22 + hash11(sector * 3.17 + 17.3) * 0.56;
        float hWidth = mix(0.11, 0.23, hash11(sector * 5.29 + 17.3));
        float angMask = smoothstep(hWidth, 0.0, abs(local - hCenter));

        float rFreq = 0.55 + hash11(sector * 7.11 + 17.3) * 0.55;
        float rOffset = hash11(sector * 11.43 + 17.3) * 10.0;
        float speedRate = mix(3.2, 7.6, uIntensity);
        float pulse = fract(edgeDist * rFreq - uTime * speedRate + rOffset);
        float streakTail = smoothstep(0.0, 0.18, pulse) * smoothstep(1.0, 0.20, pulse);

        float streak = angMask * (0.28 + 0.72 * streakTail);
        float alpha = streak * edgeMask * mix(0.32, 0.84, uIntensity) * smoothstep(0.0, 0.10, uIntensity);
        if (alpha <= 0.005) discard;

        // Electric cyan & white streaks, shifting to neon magenta/gold accents during boost
        vec3 cyanCore = mix(vec3(0.18, 0.95, 1.0), vec3(0.96, 0.99, 1.0), streak);
        vec3 boostAccent = mix(vec3(1.0, 0.18, 0.68), vec3(1.0, 0.84, 0.30), step(0.70, hGate));
        float accentMix = clamp(uBoostMix * 0.72 + max(0.0, uIntensity - 0.45) * 0.5, 0.0, 0.85) * step(0.44, hGate);
        vec3 streakColor = mix(cyanCore, boostAccent, accentMix);

        // AdditiveBlending uses SRC_ALPHA * RGB + ONE * DST, so output un-premultiplied RGB + alpha
        gl_FragColor = vec4(streakColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'SpeedLinesOverlay';
  mesh.frustumCulled = false;
  mesh.renderOrder = 999;
  mesh.visible = false;

  return {
    mesh,
    material,
    update: (time: number, intensity: number, boostMix: number) => {
      const visible = intensity > 0.005;
      mesh.visible = visible;
      if (visible) {
        material.uniforms.uTime.value = time;
        material.uniforms.uIntensity.value = intensity;
        material.uniforms.uBoostMix.value = boostMix;
      }
    },
    setAspect: (nextAspect: number) => {
      material.uniforms.uAspect.value = nextAspect;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
