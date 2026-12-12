// ── High-Craft Silicon-Neuron PBR/GLSL Shaders ───────────────────────────
// Named `three` imports only. Zero dynamic PointLights.
// Combines baked 512x512 RGB lithography masks + Sobel tangent-space normal
// perturbation, thin-film silicon wafer iridescence, two-tone SMD/BGA metallic
// speculars, hybrid 45° PCB-to-optical ribbons, machined musical step-rings,
// comet-tailed photon solitons, and structured backplane lattice shaders.

import {
  AdditiveBlending,
  Color,
  DoubleSide,
  FrontSide,
  NormalBlending,
  Texture,
  Vector3,
  type ShaderMaterialParameters,
} from "three";
import { GLSL_LIQUID_CRYSTAL_CORE } from "./liquidCrystalGlsl";
import type { ResolvedThemePalette } from "./types";

const GLSL_PICK_ACCENT = /* glsl */ `
vec3 pickAccent(float idx, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {
  if (idx < 0.5) return c0;
  if (idx < 1.5) return c1;
  if (idx < 2.5) return c2;
  if (idx < 3.5) return c3;
  return c4;
}
`;

/**
 * 1. Silicon Soma / Compute Package Die Shader:
 *    • Anodized Regional Liquid-Metal studio reflection skin + bevel crease glints
 *    • 2-layer view-refracted subsurface lithography mask parallax (`uvMid` & `uvDeep`)
 *    • Semi-translucent smoked-gem troughs (`alpha ~ 0.74`) locking solid on metal/bevels
 */
export function createSiliconSomaShaderParams(opts: {
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  secondaryHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: true,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uFocus: { value: 0 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uVoiceEnergy: { value: 0.45 },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uAccent: { value: new Color(opts.accentHex) },
      uSecondary: { value: new Color(opts.secondaryHex) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
      uBoard: { value: new Color(opts.palette.boardColor) },
      uPrimary: { value: new Color(opts.palette.primary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vLocalNormal = normal;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uFocus;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uVoiceEnergy;
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;
      uniform vec3 uSurface;
      uniform vec3 uBoard;
      uniform vec3 uPrimary;
      uniform vec3 uQuaternary;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.015) discard;
        if (vis < 0.35) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis / 0.35) discard;
        }

        float topMask = smoothstep(0.38, 0.85, abs(vLocalNormal.y));
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;

        vec3 N = normalize(
          vWorldNormal + vec3(nSample.x * 0.72, 0.0, nSample.y * 0.72) * topMask
        );
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.8);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec3 R = reflect(-V, N);
        vec2 env = evalStudioLiquidEnv(R, drift);
        vec3 liquidMetal = tintAnodizedLiquidMetal(
          uAccent,
          uQuaternary,
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

        // 2-Layer Parallax Subsurface Refraction through the Smoked-Gem Crystal Body
        vec2 refractShift = computeRefractUvOffset(V, N, 0.63);
        vec2 uvMid = clamp(vUv + refractShift * 0.026 * topMask, vec2(0.0), vec2(1.0));
        vec2 uvDeep = clamp(vUv + refractShift * 0.060 * topMask, vec2(0.0), vec2(1.0));
        vec3 maskMid = texture2D(uMaskMap, uvMid).rgb;
        vec3 maskDeep = texture2D(uMaskMap, uvDeep).rgb;

        vec3 alloyAccent = normalizeAnodizedAlloy(uAccent);
        vec3 dichroicCore = normalizeAnodizedAlloy(uSecondary);
        vec3 deepGold = normalizeAnodizedAlloy(uPrimary);

        float r = length(vLocalPos.xz);
        float causticPhase = (1.0 - uReducedMotion) * uTime * 2.8;
        float radialWave = pow(0.5 + 0.5 * sin(r * 13.0 - causticPhase), 4.0);
        float burstRing = exp(-pow((r - (1.0 - uBurst) * 0.9) * 6.5, 2.0)) * uBurst;

        float midCell = smoothstep(0.24, 0.86, maskMid.r) * topMask;
        float deepTrace = smoothstep(0.20, 0.72, maskDeep.g) * topMask;
        float deepSpark = smoothstep(0.54, 0.94, maskDeep.b) * topMask;

        // Subtle astral caustic glow visible underneath the liquid-metal skin
        float troughGate = mix(1.0, 0.42, env.y);
        float emissiveGain = mix(1.04, 0.80, uIsLight) * (1.0 + uHover * 0.58 + uFocus * 0.22 + uBurst * 0.82);
        vec3 internalCrystal =
          dichroicCore * midCell * (0.24 + 0.18 * uVoiceEnergy) * troughGate * emissiveGain +
          mix(alloyAccent, deepGold, 0.38) * deepTrace * (0.34 + radialWave * 0.62 * (0.55 + 0.55 * uVoiceEnergy)) * troughGate * emissiveGain +
          mix(alloyAccent, vec3(1.42), 0.45) * deepSpark * (0.72 + radialWave * 0.55) * troughGate * emissiveGain;

        vec3 bevelColor = mix(alloyAccent, vec3(1.18), 0.55) * bevelGlint * (0.62 + uHover * 0.45);
        vec3 rimAura = mix(dichroicCore, alloyAccent, 0.5) * fresnel * (0.28 + uHover * 0.48 + uFocus * 0.16);
        vec3 shockwave = mix(alloyAccent, vec3(1.55), 0.48) * burstRing * 1.25;

        float internalLuma = clamp(midCell * 0.35 + deepTrace * 0.55 + deepSpark * 0.7, 0.0, 1.0);
        float alpha = computeCrystalAlloyAlpha(
          env.x,
          fresnel,
          bevelGlint,
          internalLuma,
          uIsLight,
          vis
        );

        vec3 finalColor = liquidMetal * (1.0 + uHover * 0.18) + internalCrystal + bevelColor + rimAura + shockwave;
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

/**
 * 2. HBM3e / HBM4 / Photonics / Skived-Fin Memory & Thermal Package Shader
 */
export function createHbmStackShaderParams(opts: {
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  secondaryHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: true,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uVoiceEnergy: { value: 0.45 },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uAccent: { value: new Color(opts.accentHex) },
      uSecondary: { value: new Color(opts.secondaryHex) },
      uPrimary: { value: new Color(opts.palette.primary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vLocalNormal = normal;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uVoiceEnergy;
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;
      uniform vec3 uPrimary;
      uniform vec3 uQuaternary;
      uniform vec3 uSurface;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.015) discard;
        if (vis < 0.35) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis / 0.35) discard;
        }

        float topMask = smoothstep(0.45, 0.85, abs(vLocalNormal.y));
        float sideMask = 1.0 - topMask;
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;

        vec3 N = normalize(vWorldNormal + vec3(nSample.x * 0.55, 0.0, nSample.y * 0.55) * topMask);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.5);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec3 R = reflect(-V, N);
        vec2 env = evalStudioLiquidEnv(R, drift);
        vec3 liquidMetal = tintAnodizedLiquidMetal(
          uAccent,
          uQuaternary,
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

        // Refracted 16-Hi wafer strata & top lithography parallax inside smoked-gem casing
        vec3 refrVec = refract(-V, dot(N, V) < 0.0 ? -N : N, 0.63);
        vec2 uvTopRefr = clamp(vUv + refrVec.xz * 0.036 * topMask, vec2(0.0), vec2(1.0));
        vec3 maskSample = texture2D(uMaskMap, uvTopRefr).rgb;

        float refrStrataY = vUv.y + refrVec.y * 0.08;
        float strata = smoothstep(0.58, 0.94, abs(sin(refrStrataY * 50.0))) * sideMask;
        float causticPhase = (1.0 - uReducedMotion) * uTime * 3.2;
        float sweep = pow(0.5 + 0.5 * sin(vLocalPos.y * 22.0 - causticPhase + vLocalPos.x * 3.5), 4.0);
        float topBus = smoothstep(0.24, 0.76, maskSample.g) * topMask;

        vec3 alloyAccent = normalizeAnodizedAlloy(uAccent);
        vec3 dichroicCore = normalizeAnodizedAlloy(uSecondary);
        vec3 strataColor = mix(alloyAccent, dichroicCore, 0.42);

        float troughGate = mix(1.0, 0.45, env.y);
        float gain = mix(1.08, 0.82, uIsLight) * (1.0 + uHover * 0.65 + uBurst * 0.85);
        vec3 glow =
          strataColor * strata * (0.30 + sweep * 0.72 * (0.55 + 0.55 * uVoiceEnergy)) * troughGate * gain +
          dichroicCore * topBus * 0.40 * troughGate * gain +
          mix(alloyAccent, vec3(1.22), 0.52) * bevelGlint * (0.58 + uHover * 0.42) +
          mix(alloyAccent, vec3(1.48), 0.38) * fresnel * (0.28 + uHover * 0.46 + uBurst * 0.62);

        float internalLuma = clamp(strata * 0.6 + topBus * 0.5, 0.0, 1.0);
        float alpha = computeCrystalAlloyAlpha(
          env.x,
          fresnel,
          bevelGlint,
          internalLuma,
          uIsLight,
          vis
        );

        gl_FragColor = vec4(liquidMetal * (1.0 + uHover * 0.16) + glow, alpha);
      }
    `,
  };
}

/**
 * 3. Hybrid 45° PCB Differential Trace + Micro-Ferrule Coupler + Smoked-Glass
 *    Optical Fiber Ribbon Shader (`vUv.y` discriminates material sub-role).
 */
export function createDendriteTraceShaderParams(opts: {
  accentHex: string;
  secondaryHex: string;
  primaryHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uAccent: { value: new Color(opts.accentHex) },
      uSecondary: { value: new Color(opts.secondaryHex) },
      uPrimary: { value: new Color(opts.primaryHex) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
      uStepsPerLink: { value: 8 },
      uStepFrac: { value: 0 },
      uStepArrival: { value: 0 },
      uVoiceEnergy: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;
      uniform vec3 uPrimary;
      uniform vec3 uQuaternary;
      uniform vec3 uSurface;
      uniform float uStepsPerLink;
      uniform float uStepFrac;
      uniform float uStepArrival;
      uniform float uVoiceEnergy;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.4);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec3 R = reflect(-V, N);
        vec2 env = evalStudioLiquidEnv(R, drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

        float gain = mix(1.08, 0.84, uIsLight) * (1.0 + uHover * 0.58 + uBurst * 0.82);

        // Sub-role A: Molten 22k Liquid-Gold & Chrome 45° PCB Differential Traces & Bond Wires
        if (vUv.y < 0.30) {
          vec3 goldAlloy = mix(uPrimary, vec3(0.98, 0.80, 0.42), 0.35);
          vec3 moltenGold = tintAnodizedLiquidMetal(goldAlloy, uQuaternary, env.x, env.y, fresnel, uIsLight);
          float pulsePhase = (1.0 - uReducedMotion) * uTime * 3.8;
          float tracePulse = pow(0.5 + 0.5 * sin(vUv.x * 12.0 - pulsePhase), 6.0) * uVoiceEnergy;
          vec3 lit = moltenGold * (0.95 + uHover * 0.2) + mix(uPrimary, uAccent, 0.38) * tracePulse * 0.45 * gain;
          lit += vec3(1.12) * bevelGlint * 0.32;
          gl_FragColor = vec4(lit, 1.0);
          return;
        }

        // Sub-role B: Anodized Regional Liquid-Metal & Mirror-Platinum Micro-Ferrule Coupler Housings
        if (vUv.y < 0.52) {
          vec3 housingBase = mix(uQuaternary * 0.85, uAccent, 0.45);
          vec3 couplerMetal = tintAnodizedLiquidMetal(housingBase, vec3(0.92, 0.95, 1.0), env.x, env.y, fresnel, uIsLight);
          float exitAperture = smoothstep(0.84, 0.98, vUv.x) + smoothstep(0.08, 0.0, abs(vUv.x - 0.5)) * 0.55;
          vec3 lit = couplerMetal * (0.96 + uHover * 0.2) + normalizeAnodizedAlloy(uAccent) * bevelGlint * 0.55;
          lit += mix(normalizeAnodizedAlloy(uAccent), vec3(1.32), 0.38) * exitAperture * (0.35 + uStepArrival * 0.85) * gain;
          gl_FragColor = vec4(lit, 1.0);
          return;
        }

        // Sub-role C: Prismatic Liquid-Glass Optical Fiber Ribbon + Hairline Core + Etched Musical Steps
        float fiberCore = pow(ndv, 4.4);
        float edgeRim = fresnel * 0.76;
        float stepCoord = vUv.x * max(1.0, uStepsPerLink);
        float stepCell = fract(stepCoord);

        float etchedStep = smoothstep(0.88, 0.98, 1.0 - abs(stepCell - 0.5) * 2.0);
        float dPulse = abs(fract(stepCoord - uStepFrac) - 0.5);
        float stepPulse = exp(-dPulse * dPulse * 38.0) * uVoiceEnergy;

        float tipPrism = smoothstep(0.95, 1.0, vUv.x);
        vec3 alloyAccent = normalizeAnodizedAlloy(uAccent);
        vec3 dichroicRim = normalizeAnodizedAlloy(uSecondary);
        vec3 cladding = mix(vec3(0.018, 0.020, 0.030), vec3(0.08, 0.10, 0.15), uIsLight) +
          mix(dichroicRim, uQuaternary, 0.45) * env.x * 0.26 +
          vec3(1.12, 1.14, 1.18) * env.y * 0.52;
        vec3 fiberTint = mix(alloyAccent, dichroicRim, fresnel * 0.65);

        vec3 color =
          cladding +
          fiberTint * (fiberCore * 0.48 + edgeRim * 0.42) * gain +
          mix(fiberTint, vec3(1.42), 0.42) * (stepPulse * 0.95 + etchedStep * 0.30) * gain +
          mix(alloyAccent, vec3(1.48), 0.48) * tipPrism * (0.65 + uStepArrival * 0.65) * gain;

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  };
}

/**
 * 4. Watchmaker Instanced Micro-Hardware Shader (Dark-Crystal/Chrome SMDs & Molten 22k Gold BGAs)
 */
export function createMicroHardwareShaderParams(
  mode: "smd" | "bga",
  palette: ResolvedThemePalette,
  accentHex = palette.primary,
  secondaryHex = palette.secondary
): ShaderMaterialParameters {
  return {
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uIsBga: { value: mode === "bga" ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uAccent: { value: new Color(accentHex) },
      uSecondary: { value: new Color(secondaryHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vLocalPos = position;
        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        worldPos = modelMatrix * worldPos;
        vWorldPos = worldPos.xyz;

        vec3 n = normal;
        #ifdef USE_INSTANCING
          n = mat3(instanceMatrix) * n;
        #endif
        vWorldNormal = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uIsBga;
      uniform vec3 uPrimary;
      uniform vec3 uQuaternary;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.5);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec3 R = reflect(-V, N);
        vec2 env = evalStudioLiquidEnv(R, drift);

        if (uIsBga > 0.5) {
          vec3 goldBase = mix(uPrimary, vec3(1.0, 0.84, 0.44), 0.42);
          vec3 moltenGold = tintAnodizedLiquidMetal(goldBase, uQuaternary, env.x, env.y, fresnel, uIsLight);
          gl_FragColor = vec4(moltenGold, 1.0);
        } else {
          // Dark smoked-crystal micro-prism core + mirror-platinum chrome endcaps
          float endcap = step(0.0068, abs(vLocalPos.x));
          float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);
          vec3 crystalPrism =
            tintAnodizedLiquidMetal(uSecondary, uAccent, env.x * 0.65, env.y * 0.52, fresnel, uIsLight) +
            normalizeAnodizedAlloy(uAccent) * (0.14 + fresnel * 0.24);
          vec3 platinumCap = tintAnodizedLiquidMetal(
            uQuaternary,
            vec3(0.95, 0.97, 1.0),
            env.x,
            env.y,
            fresnel,
            uIsLight
          );
          vec3 mat = mix(crystalPrism, platinumCap, endcap) + vec3(1.08) * bevelGlint * 0.36;
          gl_FragColor = vec4(mat, 1.0);
        }
      }
    `,
  };
}

/**
 * 5. Local Synaptic Particle Halo Point-Sprite Shader
 */
export function createSynapticHaloPointShaderParams(opts: {
  accentHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1.5 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uAccent: { value: new Color(opts.accentHex) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;

      uniform float uTime;
      uniform float uPixelRatio;

      varying float vPulse;
      varying float vPhase;

      void main() {
        vPhase = aPhase;
        vPulse = 0.65 + 0.35 * sin(uTime * 2.2 + aPhase * 6.28318);
        vec3 pos = position;
        pos.y += sin(uTime * 1.4 + aPhase * 6.28318) * 0.035;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp((24.0 * uPixelRatio) / max(0.8, -mv.z), 2.0, 11.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform vec3 uAccent;
      uniform vec3 uQuaternary;

      varying float vPulse;
      varying float vPhase;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.05, d);
        vec3 col = mix(uAccent, uQuaternary, vPhase * 0.45) * 1.3;
        vec3 finalCol = mix(col, col * 0.72, uIsLight);
        float alpha = glow * vPulse * mix(0.85, 0.7, uIsLight) * uReveal * uNodeReveal;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  };
}

/**
 * 6. Multi-Core Optical Conduit Shader:
 *    • "sheath": Translucent smoked-glass outer cladding with grazing Fresnel rim
 *    • "core":   Thin high-contrast inner laser fiber filaments
 */
export function createAxonCoreShaderParams(
  palette: ResolvedThemePalette,
  mode: "sheath" | "core" = "core"
): ShaderMaterialParameters {
  const isSheath = mode === "sheath";
  return {
    transparent: true,
    depthWrite: false,
    blending: isSheath ? NormalBlending : AdditiveBlending,
    side: isSheath ? FrontSide : DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uVelocity: { value: 0 },
      uReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uIsSheath: { value: isSheath ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
      uBoard: { value: new Color(palette.boardColor) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uVelocity;
      uniform float uReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uIsSheath;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;
      uniform vec3 uBoard;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);

        if (uIsSheath > 0.5) {
          float fresnel = pow(1.0 - ndv, 2.2);
          float drift = (1.0 - uReducedMotion) * uTime * 0.16;
          vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
          vec3 glassDark = mix(vec3(0.014, 0.016, 0.026), vec3(0.14, 0.18, 0.26), uIsLight);
          vec3 rimTint = mix(
            normalizeAnodizedAlloy(uQuaternary),
            mix(normalizeAnodizedAlloy(uSecondary), normalizeAnodizedAlloy(uPrimary), 0.35),
            0.35 + 0.25 * sin(vUv.x * 8.0 - drift)
          );
          vec3 col = mix(glassDark, rimTint, fresnel * 0.85) * mix(1.0, 0.84, uIsLight)
            + rimTint * env.x * 0.18
            + vec3(1.12, 1.15, 1.20) * env.y * 0.56;
          float alpha = clamp(
            (0.05 + fresnel * 0.30 + env.y * 0.22) * mix(1.0, 0.85, uIsLight),
            0.04,
            0.52
          ) * uReveal;
          gl_FragColor = vec4(col, alpha);
          return;
        }

        // Crisp hairline inner optical waveguide strands
        float core = pow(ndv, 1.4);
        float carrier = pow(0.5 + 0.5 * sin(vUv.x * 64.0 - uTime * 3.8), 4.0);
        float dynBoost = 1.0 + clamp(uVelocity, 0.0, 3.0) * 0.32;
        float spectrum = fract(vUv.x * 2.5 + uTime * 0.05);

        vec3 cA = mix(uQuaternary, uPrimary, smoothstep(0.0, 0.4, spectrum));
        vec3 cB = mix(uSecondary, uTertiary, smoothstep(0.4, 0.9, spectrum));
        vec3 axonTint = mix(cA, cB, 0.45);

        vec3 color = axonTint * (0.44 + carrier * 0.85) * dynBoost * mix(1.12, 0.78, uIsLight);
        float alpha = clamp((0.24 + core * 0.32 + carrier * 0.24) * mix(1.0, 0.85, uIsLight), 0.08, 0.72) * uReveal;

        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

/**
 * 7. Machined Musical Step-Ring Resonator Collar Shader
 *    • `aRingMeta`: vec4(stepFrac, voiceId [0=backbone,1=colA,2=colB], isDownbeat, accentIndex)
 *    • `vUv.y < 0.5`: Mirror-platinum chrome / molten 22k gold machined collar sleeve
 *    • `vUv.y >= 0.5`: Emissive optical resonator groove flashing on beat arrival
 */
export function createMusicalStepRingShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uVoiceGlide: { value: new Vector3(0, 0, 0) },
      uVoiceFlash: { value: new Vector3(0, 0, 0) },
      uSurface: { value: new Color(palette.surfaceColor) },
      uBoard: { value: new Color(palette.boardColor) },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRingMeta;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vRingMeta;

      void main() {
        vUv = uv;
        vRingMeta = aRingMeta;

        vec4 worldPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        worldPos = modelMatrix * worldPos;
        vWorldPos = worldPos.xyz;

        vec3 n = normal;
        #ifdef USE_INSTANCING
          n = mat3(instanceMatrix) * n;
        #endif
        vWorldNormal = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_PICK_ACCENT}
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform vec3 uVoiceGlide;
      uniform vec3 uVoiceFlash;
      uniform vec3 uSurface;
      uniform vec3 uBoard;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vRingMeta;

      void main() {
        if (uReveal < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > uReveal) discard;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.5);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

        float voiceId = vRingMeta.y;
        float isDownbeat = vRingMeta.z;
        vec3 accent = pickAccent(vRingMeta.w, uPrimary, uSecondary, uTertiary, uQuaternary, uQuinary);

        float flash = uVoiceFlash.x;
        if (voiceId > 0.5 && voiceId < 1.5) flash = uVoiceFlash.y;
        else if (voiceId >= 1.5) flash = uVoiceFlash.z;

        // Downbeat rings glow extra brightly on bar onset; inner subdivision rings respond to arrival flash
        float ringGlow = mix(0.28 + flash * 0.72, 0.55 + flash * 0.95, isDownbeat);

        vec3 chromeCollar = tintAnodizedLiquidMetal(
          uQuaternary,
          vec3(0.95, 0.97, 1.0),
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        vec3 goldCollar = tintAnodizedLiquidMetal(
          mix(uPrimary, vec3(0.98, 0.80, 0.42), 0.35),
          uQuaternary,
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        vec3 litBody = mix(chromeCollar, goldCollar, isDownbeat * 0.72) + vec3(1.1) * bevelGlint * 0.36;

        float isBand = step(0.5, vUv.y);
        vec3 bandColor = mix(normalizeAnodizedAlloy(accent), vec3(1.42), 0.32) * ringGlow * mix(1.08, 0.78, uIsLight);

        vec3 finalCol = mix(litBody, litBody * 0.35 + bandColor, isBand);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  };
}

/**
 * 8. Comet-Tailed Velocity-Scaled Photon Soliton Shader
 *    • `vUv.y` (`vAlong`): 0 = tapered comet wake, 1 = focused photonic nose
 *    • `aNoteVelocity`: 0 = musical rest (discarded), 0.4..1.0 = dynamic intensity
 */
export function createActionPotentialPacketShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uBurstBoost: { value: 0 },
      uBurstRegion: { value: -1 },
      uReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
    },
    vertexShader: /* glsl */ `
      attribute float aAccentIndex;
      attribute float aRegionIndex;
      attribute float aNoteVelocity;

      uniform float uBurstBoost;
      uniform float uBurstRegion;

      varying float vAccentIndex;
      varying float vBoost;
      varying float vAlong;
      varying float vVelocity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vAccentIndex = aAccentIndex;
        vAlong = uv.y;
        vVelocity = aNoteVelocity;

        float regionMatch = 1.0 - step(0.3, abs(aRegionIndex - uBurstRegion));
        vBoost = 1.0 + uBurstBoost * (0.4 + 0.85 * regionMatch);

        float scaleMul = aNoteVelocity > 0.01 ? (1.0 + uBurstBoost * 0.4 * regionMatch) : 0.0;
        vec3 scaled = position * scaleMul;
        vec4 worldPos = vec4(scaled, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        worldPos = modelMatrix * worldPos;
        vWorldPos = worldPos.xyz;

        vec3 n = normal;
        #ifdef USE_INSTANCING
          n = mat3(instanceMatrix) * n;
        #endif
        vWorldNormal = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_PICK_ACCENT}

      uniform float uReveal;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying float vAccentIndex;
      varying float vBoost;
      varying float vAlong;
      varying float vVelocity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        if (vVelocity < 0.02) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float centerCore = pow(max(0.0, abs(dot(N, V))), 1.25);

        // Smooth plasma comet wake toward tail (vAlong -> 0) + crisp jewel hotspot at nose (vAlong -> 1)
        float wake = pow(clamp(vAlong, 0.0, 1.0), 1.65);
        float noseHotspot = smoothstep(0.66, 0.96, vAlong) * smoothstep(1.0, 0.9, vAlong);

        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, uTertiary, uQuaternary, uQuinary);
        // Ghost notes stay rich in pure accent (< 1.05 bloom threshold); accented downbeats sparkle in HDR
        float hdrPeak = mix(0.86, 1.48, smoothstep(0.6, 1.0, vVelocity)) * vBoost;
        vec3 col = mix(accent * 1.15, vec3(1.65), noseHotspot * 0.58 * vVelocity) * hdrPeak;
        vec3 finalColor = mix(col, col * 0.72, uIsLight);

        float alpha = clamp((wake * 0.75 + noseHotspot * 0.45) * (0.45 + 0.55 * centerCore) * vVelocity, 0.0, 0.96);
        gl_FragColor = vec4(finalColor, alpha * mix(0.95, 0.85, uIsLight) * uReveal);
      }
    `,
  };
}

/**
 * 9. Structured 3D Backplane Circuit Lattice Line Shader (45°/90° Orthogonal Traces)
 */
export function createBackplaneLatticeShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    uniforms: {
      uBarPos: { value: 0 },
      uReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uQuaternary: { value: new Color(palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aTraceProgress;

      varying float vTraceProgress;
      varying vec3 vWorldPos;

      void main() {
        vTraceProgress = aTraceProgress;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBarPos;
      uniform float uReveal;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uQuaternary;

      varying float vTraceProgress;
      varying vec3 vWorldPos;

      void main() {
        float camDist = length(cameraPosition - vWorldPos);
        float distFade = smoothstep(8.2, 2.2, camDist);
        float radialFade = smoothstep(4.9, 1.4, length(vWorldPos.xz - vec2(0.0, 1.1)));

        // Subtle bar-locked harmonic pulse running along structured backplane tracks
        float wave = pow(0.5 + 0.5 * sin(vTraceProgress * 12.566 - uBarPos * 6.28318), 6.0);
        vec3 baseTint = mix(uQuaternary, uSecondary, 0.32);
        vec3 col = mix(baseTint, mix(uSecondary, uPrimary, 0.35), wave * 0.65) * mix(1.0, 0.72, uIsLight);

        float alpha = (0.09 + wave * 0.14) * distFade * radialFade * uReveal * mix(1.0, 0.85, uIsLight);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  };
}

/**
 * 10. Circular Annular SDF Micro-Via Point-Sprite Shader (Zero Square Pixels)
 */
export function createBackplaneViaPointShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    uniforms: {
      uBarPos: { value: 0 },
      uReveal: { value: 0 },
      uPixelRatio: { value: 1.5 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uQuaternary: { value: new Color(palette.quaternary) },
      uSecondary: { value: new Color(palette.secondary) },
      uPrimary: { value: new Color(palette.primary) },
    },
    vertexShader: /* glsl */ `
      attribute float aViaPhase;

      uniform float uPixelRatio;

      varying float vViaPhase;
      varying vec3 vWorldPos;

      void main() {
        vViaPhase = aViaPhase;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mv = viewMatrix * worldPos;
        gl_PointSize = clamp((19.0 * uPixelRatio) / max(1.0, -mv.z), 2.5, 9.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBarPos;
      uniform float uReveal;
      uniform float uIsLight;
      uniform vec3 uQuaternary;
      uniform vec3 uSecondary;
      uniform vec3 uPrimary;

      varying float vViaPhase;
      varying vec3 vWorldPos;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;

        // Crisp circular annular via ring + pinpoint inner copper dot
        float outerRing = smoothstep(0.5, 0.4, d) * smoothstep(0.22, 0.3, d);
        float centerPad = smoothstep(0.16, 0.06, d);
        float shape = max(outerRing * 0.85, centerPad);

        float camDist = length(cameraPosition - vWorldPos);
        float distFade = smoothstep(7.8, 2.0, camDist);
        float pulse = 0.65 + 0.35 * sin(uBarPos * 6.28318 + vViaPhase * 6.28318);

        vec3 col = mix(uQuaternary, mix(uSecondary, uPrimary, vViaPhase * 0.5), 0.45) * mix(1.05, 0.75, uIsLight);
        float alpha = shape * pulse * distFade * 0.42 * uReveal;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  };
}
