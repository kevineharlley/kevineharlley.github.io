// ── High-Craft Silicon-Neuron PBR/GLSL Shaders ───────────────────────────
// Named `three` imports only. Zero dynamic PointLights.
// Combines baked 512x512 RGB lithography masks + Sobel tangent-space normal
// perturbation, thin-film silicon wafer iridescence, two-tone SMD/BGA metallic
// speculars, cylindrical Fresnel organic fiber dendrites, and HDR packets.

import {
  AdditiveBlending,
  Color,
  DoubleSide,
  FrontSide,
  Texture,
  type ShaderMaterialParameters,
} from "three";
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
 *    • Samples baked WebP lithography mask (R=cells, G=buses, B=pinpoint glints)
 *    • Samples baked WebP Sobel tangent-space normal map for micro-bevel relief
 *    • Thin-film silicon wafer diffraction iridescence along Fresnel grazing angles
 */
export function createSiliconSomaShaderParams(opts: {
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  secondaryHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uFocus: { value: 0 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uAccent: { value: new Color(opts.accentHex) },
      uSecondary: { value: new Color(opts.secondaryHex) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
      uBoard: { value: new Color(opts.palette.boardColor) },
      uPrimary: { value: new Color(opts.palette.primary) },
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
      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uFocus;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;
      uniform vec3 uSurface;
      uniform vec3 uBoard;
      uniform vec3 uPrimary;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

        float topMask = smoothstep(0.38, 0.85, abs(vLocalNormal.y));
        vec3 maskSample = texture2D(uMaskMap, vUv).rgb;
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;

        vec3 N = normalize(
          vWorldNormal + vec3(nSample.x * 0.65, 0.0, nSample.y * 0.65) * topMask
        );
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 keyLight = normalize(vec3(0.42, 0.88, 0.45));
        vec3 fillLight = normalize(vec3(-0.58, 0.42, -0.52));

        float ndl = max(0.0, dot(N, keyLight));
        float fill = max(0.0, dot(N, fillLight));
        float ndv = max(0.0, dot(N, V));
        vec3 H = normalize(keyLight + V);
        float spec = pow(max(0.0, dot(N, H)), 64.0);
        float specSoft = pow(max(0.0, dot(N, H)), 14.0);
        float fresnel = pow(1.0 - ndv, 3.0);

        // Thin-film silicon wafer rainbow diffraction iridescence
        vec3 waferIridescence = 0.5 + 0.5 * cos(6.28318 * (ndv * 1.9 + vec3(0.0, 0.33, 0.67)));

        vec3 darkDie = mix(uSurface * 0.92, uBoard * 0.38, 0.32);
        vec3 lightDie = mix(vec3(0.18, 0.23, 0.34), uBoard * 0.36, 0.28);
        vec3 dieBase = mix(darkDie, lightDie, uIsLight);
        dieBase += maskSample.r * topMask * mix(vec3(0.04, 0.06, 0.11), uAccent * 0.14, 0.5);

        float r = length(vLocalPos.xz);
        float radialWave = pow(0.5 + 0.5 * sin(r * 13.0 - uTime * 3.4), 4.0);
        float burstRing = exp(-pow((r - (1.0 - uBurst) * 0.9) * 6.5, 2.0)) * uBurst;

        vec3 litDie =
          dieBase * (0.44 + ndl * 0.78 + fill * 0.28) +
          mix(vec3(0.75, 0.88, 1.0), waferIridescence, 0.48) * spec * 0.65 +
          waferIridescence * specSoft * 0.12 * topMask;

        float traceMask = smoothstep(0.22, 0.72, maskSample.g) * topMask;
        float sparkMask = smoothstep(0.55, 0.94, maskSample.b) * topMask;
        float cellEdge = smoothstep(0.5, 0.92, maskSample.r) * (1.0 - maskSample.r * 0.5) * topMask;

        float emissiveGain = mix(1.12, 0.82, uIsLight) * (1.0 + uHover * 0.65 + uFocus * 0.2 + uBurst * 0.85);
        vec3 traceGlow =
          mix(uPrimary, uAccent, 0.55) * traceMask * (0.36 + radialWave * 0.88) * emissiveGain +
          mix(uAccent, uSecondary, 0.4) * cellEdge * 0.24 * emissiveGain +
          mix(uAccent, vec3(1.55), 0.52) * sparkMask * (0.85 + radialWave * 0.65) * emissiveGain +
          mix(uAccent, waferIridescence, 0.35) * fresnel * (0.28 + uHover * 0.55 + uFocus * 0.18) +
          mix(uAccent, vec3(1.7), 0.5) * burstRing * 1.35;

        gl_FragColor = vec4(litDie + traceGlow, 1.0);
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
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uAccent: { value: new Color(opts.accentHex) },
      uSecondary: { value: new Color(opts.secondaryHex) },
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
      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;
      uniform vec3 uSurface;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

        float topMask = smoothstep(0.45, 0.85, abs(vLocalNormal.y));
        float sideMask = 1.0 - topMask;
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        vec3 maskSample = texture2D(uMaskMap, vUv).rgb;

        vec3 N = normalize(vWorldNormal + vec3(nSample.x * 0.55, 0.0, nSample.y * 0.55) * topMask);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 keyLight = normalize(vec3(0.4, 0.85, 0.5));
        float ndl = max(0.0, dot(N, keyLight));
        float spec = pow(max(0.0, dot(N, normalize(keyLight + V))), 48.0);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.5);

        // Crisp 16-Hi wafer strata along side walls + top lithography detail
        float strata = smoothstep(0.58, 0.94, abs(sin(vUv.y * 50.0))) * sideMask;
        float sweep = pow(0.5 + 0.5 * sin(vLocalPos.y * 22.0 - uTime * 4.0 + vLocalPos.x * 3.5), 4.0);
        float topBus = smoothstep(0.25, 0.75, maskSample.g) * topMask;

        vec3 baseMat = mix(uSurface * 1.15, vec3(0.24, 0.30, 0.42), uIsLight);
        vec3 litBase = baseMat * (0.44 + ndl * 0.72) + vec3(0.75, 0.86, 1.0) * spec * 0.38;

        float gain = mix(1.16, 0.84, uIsLight) * (1.0 + uHover * 0.7 + uBurst * 0.9);
        vec3 strataColor = mix(uAccent, uSecondary, 0.35);
        vec3 glow =
          strataColor * strata * (0.34 + sweep * 0.95) * gain +
          uAccent * topBus * 0.45 * gain +
          mix(uAccent, vec3(1.65), 0.42) * fresnel * (0.32 + uHover * 0.48 + uBurst * 0.65);

        gl_FragColor = vec4(litBase + glow, 1.0);
      }
    `,
  };
}

/**
 * 3. Organic Curved Fiber-Optic & Copper Dendrite Arbor Shader:
 *    • Cylindrical Fresnel glow + inward traveling action-potential pulses
 *    • Synaptic terminal boutons (`vUv.x ≈ 1.0`) emit soft warm synaptic glints
 */
export function createDendriteTraceShaderParams(opts: {
  accentHex: string;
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
      uAccent: { value: new Color(opts.accentHex) },
      uPrimary: { value: new Color(opts.primaryHex) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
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
      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform vec3 uAccent;
      uniform vec3 uPrimary;
      uniform vec3 uSurface;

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
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = max(0.0, dot(N, V));
        float fresnel = pow(1.0 - ndv, 1.9);

        // Synaptic pulse propagating inward along UV.x (tip -> Soma)
        float pulse = pow(0.5 + 0.5 * sin(vUv.x * 16.0 + uTime * 4.4), 5.0);
        float tipGlow = smoothstep(0.86, 1.0, vUv.x);

        vec3 fiberColor = mix(uPrimary, uAccent, 0.62);
        vec3 darkCore = mix(uSurface * 1.1, vec3(0.22, 0.28, 0.36), uIsLight) * 0.45;
        float gain = mix(1.18, 0.85, uIsLight) * (1.0 + uHover * 0.72 + uBurst * 0.95);

        vec3 color =
          darkCore +
          fiberColor * (0.28 + fresnel * 0.85 + pulse * 0.95) * gain +
          mix(fiberColor, vec3(1.5), 0.42) * tipGlow * 0.78 * gain;

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  };
}

/**
 * 4. Instanced Micro-Hardware Shader (SMD MLCC Capacitors & Gold BGA Balls)
 */
export function createMicroHardwareShaderParams(
  mode: "smd" | "bga",
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    side: FrontSide,
    uniforms: {
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uIsBga: { value: mode === "bga" ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uQuaternary: { value: new Color(palette.quaternary) },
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
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uIsBga;
      uniform vec3 uPrimary;
      uniform vec3 uQuaternary;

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
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(vec3(0.45, 0.85, 0.45));
        float ndl = max(0.0, dot(N, L));
        float spec = pow(max(0.0, dot(N, normalize(L + V))), 44.0);

        if (uIsBga > 0.5) {
          vec3 gold = mix(uPrimary, vec3(1.0, 0.86, 0.52), 0.45);
          gl_FragColor = vec4(gold * (0.45 + ndl * 0.7) + vec3(1.2) * spec * 0.55, 1.0);
        } else {
          // Two-tone MLCC ceramic body + metallic endcap terminals
          float endcap = step(0.0068, abs(vLocalPos.x));
          vec3 ceramic = mix(vec3(0.28, 0.22, 0.16), vec3(0.38, 0.30, 0.22), uIsLight);
          vec3 silverCap = mix(vec3(0.76, 0.82, 0.90), uQuaternary, 0.2);
          vec3 mat = mix(ceramic, silverCap, endcap);
          gl_FragColor = vec4(mat * (0.5 + ndl * 0.65) + vec3(0.95) * spec * 0.45 * endcap, 1.0);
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
 * 6. Optical Axon Core Waveguide Shader
 */
export function createAxonCoreShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uVelocity: { value: 0 },
      uReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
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
      uniform float uTime;
      uniform float uVelocity;
      uniform float uReveal;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float core = pow(abs(dot(N, V)), 1.2);

        float carrier = pow(0.5 + 0.5 * sin(vUv.x * 54.0 - uTime * (4.0 + uVelocity * 3.5)), 4.0);
        float spectrum = fract(vUv.x * 2.5 + uTime * 0.06);

        vec3 cA = mix(uQuinary, uSecondary, smoothstep(0.0, 0.35, spectrum));
        vec3 cB = mix(uQuaternary, uPrimary, smoothstep(0.35, 0.8, spectrum));
        vec3 axonTint = mix(cA, cB, 0.5);

        vec3 color = axonTint * (0.48 + carrier * 0.95) * mix(1.15, 0.78, uIsLight);
        float alpha = clamp((0.18 + core * 0.28 + carrier * 0.24) * mix(1.0, 0.82, uIsLight), 0.04, 0.65) * uReveal;

        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

/**
 * 7. Segmented Myelin Sheath / Ferrule Shader
 */
export function createOpticalMyelinShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uQuaternary: { value: new Color(palette.quaternary) },
      uSecondary: { value: new Color(palette.secondary) },
      uBoard: { value: new Color(palette.boardColor) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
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
      uniform float uTime;
      uniform float uReveal;
      uniform float uIsLight;
      uniform vec3 uQuaternary;
      uniform vec3 uSecondary;
      uniform vec3 uBoard;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);
        float shimmer = 0.5 + 0.5 * sin(vWorldPos.z * 2.2 - uTime * 2.4);

        vec3 baseTint = mix(uBoard, mix(uQuaternary, uSecondary, shimmer), 0.55);
        vec3 color = baseTint * (0.35 + fresnel * 1.15) * mix(1.0, 0.72, uIsLight);
        float alpha = clamp((0.12 + fresnel * 0.38) * mix(1.0, 0.85, uIsLight), 0.05, 0.52) * uReveal;

        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

/**
 * 8. HDR Action-Potential Soliton Packet Shader
 */
export function createActionPotentialPacketShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uVelocity: { value: 0 },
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

      uniform float uBurstBoost;
      uniform float uBurstRegion;

      varying float vAccentIndex;
      varying float vBoost;

      void main() {
        vAccentIndex = aAccentIndex;
        float regionMatch = 1.0 - step(0.3, abs(aRegionIndex - uBurstRegion));
        vBoost = 1.0 + uBurstBoost * (0.45 + 0.9 * regionMatch);

        vec3 scaled = position * (1.0 + uBurstBoost * 0.55 * regionMatch);
        vec4 worldPos = vec4(scaled, 1.0);
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * worldPos;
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

      void main() {
        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, uTertiary, uQuaternary, uQuinary);
        vec3 hdr = mix(accent * 1.45, vec3(1.85), 0.45) * vBoost;
        vec3 finalColor = mix(hdr, hdr * 0.72, uIsLight);
        gl_FragColor = vec4(finalColor, mix(0.95, 0.85, uIsLight) * uReveal);
      }
    `,
  };
}
