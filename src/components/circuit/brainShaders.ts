// ── Cyber-Brain v2 Single-Pass GLSL Shaders & Live CSS Theme Bridge ────────
// Named `three` imports only. Zero dynamic PointLights, zero clearcoat shader
// recompilations, and 100% live CSS `--color-*` uniform synchronization across
// Dark (`#06060f` obsidian) and Light (`#d6e4e9` quartz) themes.

import {
  AdditiveBlending,
  Color,
  DataTexture,
  DoubleSide,
  FrontSide,
  LinearSRGBColorSpace,
  NormalBlending,
  RGBAFormat,
  Texture,
  UnsignedByteType,
  type ShaderMaterialParameters,
} from "three";
import type { ResolvedThemePalette } from "./types";

const DARK_DEFAULTS: ResolvedThemePalette = {
  primary: "#eab308",
  secondary: "#9333ea",
  tertiary: "#16a34a",
  quaternary: "#7c90a6",
  quinary: "#c29546",
  voidColor: "#090c10",
  surfaceColor: "#141a23",
  boardColor: "#222c3a",
  isLight: false,
};

/** Reads current CSS custom properties directly from `document.documentElement`. */
export function readThemePaletteFromCSS(): ResolvedThemePalette {
  if (typeof window === "undefined") return DARK_DEFAULTS;
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const read = (prop: string, fallback: string) =>
    styles.getPropertyValue(prop).trim() || fallback;

  return {
    primary: read("--color-primary", DARK_DEFAULTS.primary),
    secondary: read("--color-secondary", DARK_DEFAULTS.secondary),
    tertiary: read("--color-tertiary", DARK_DEFAULTS.tertiary),
    quaternary: read("--color-quaternary", DARK_DEFAULTS.quaternary),
    quinary: read("--color-quinary", DARK_DEFAULTS.quinary),
    voidColor: read("--color-void", DARK_DEFAULTS.voidColor),
    surfaceColor: read("--color-surface", DARK_DEFAULTS.surfaceColor),
    boardColor: read("--color-board", DARK_DEFAULTS.boardColor),
    isLight: root.getAttribute("data-theme") === "light",
  };
}

/** Creates a tiny 1×1 placeholder texture used until WebP maps finish uploading. */
export function createPlaceholderTexture(
  r: number,
  g: number,
  b: number,
  a = 255
): DataTexture {
  const data = new Uint8Array([r, g, b, a]);
  const tex = new DataTexture(data, 1, 1, RGBAFormat, UnsignedByteType);
  tex.colorSpace = LinearSRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const GLSL_PICK_ACCENT = /* glsl */ `
vec3 pickAccent(float idx, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {
  if (idx < 0.5) return c0;
  if (idx < 1.5) return c1;
  if (idx < 2.5) return c2;
  if (idx < 3.5) return c3;
  return c4;
}
`;

// ── 1. Stratum 0: Sculpted Obsidian Gyri -> 45° PCB Cortical Die Shader ────

export function createCorticalDieShaderParams(opts: {
  albedoMap: Texture;
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uAlbedoMap: { value: opts.albedoMap },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uAccent: { value: new Color(opts.accentHex) },
      uPrimary: { value: new Color(opts.palette.primary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uQuinary: { value: new Color(opts.palette.quinary) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
      uBoard: { value: new Color(opts.palette.boardColor) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        vUv = uv;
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
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform sampler2D uAlbedoMap;
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uAccent;
      uniform vec3 uPrimary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;
      uniform vec3 uSurface;
      uniform vec3 uBoard;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        float topCapMask = smoothstep(0.45, 0.85, vLocalNormal.z);

        vec4 albedoSample = texture2D(uAlbedoMap, vUv);
        vec3 maskSample = texture2D(uMaskMap, vUv).rgb;
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;

        // Perturb world normal using multi-scale gyri + PCB groove Sobel normal map
        vec3 perturbedN = normalize(
          vWorldNormal + vec3(nSample.x * 0.90, 0.0, -nSample.y * 0.90) * topCapMask
        );

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 keyLight = normalize(vec3(0.38, 0.86, 0.52));
        vec3 rimLight = normalize(vec3(-0.62, 0.48, -0.58));

        float ndl = max(0.0, dot(perturbedN, keyLight));
        float rimNdl = max(0.0, dot(perturbedN, rimLight));
        vec3 halfVec = normalize(keyLight + viewDir);
        float spec = pow(max(0.0, dot(perturbedN, halfVec)), 46.0);
        float fresnel = pow(1.0 - max(0.0, dot(perturbedN, viewDir)), 3.0);

        // Normalized radial distance from central Thalamus Nexus (0 at core -> 1 at outer gyri)
        float coreDist = length(vec2(vWorldPos.x, vWorldPos.z + 0.04));
        float radialNorm = clamp(coreDist / 3.65, 0.0, 1.0);
        float outerGyriWeight = smoothstep(0.36, 0.72, radialNorm);

        // Blend sculpted dark-obsidian/ceramic outer gyri relief from Nano Banana source plate
        vec3 darkDieBase = mix(uSurface * 0.88, uBoard * 0.36, 0.28);
        vec3 lightDieBase = mix(vec3(0.12, 0.16, 0.24), uBoard * 0.34, 0.24);
        vec3 proceduralBase = mix(darkDieBase, lightDieBase, uIsLight);

        vec3 sourceRelief = mix(albedoSample.rgb * 1.48, albedoSample.rgb * (0.68 + 0.28 * outerGyriWeight) + vec3(0.08, 0.11, 0.16), uIsLight);
        vec3 sculptedAlbedo = mix(
          proceduralBase,
          sourceRelief,
          albedoSample.a * topCapMask * (0.52 + 0.38 * outerGyriWeight)
        );

        vec3 litSilicon =
          sculptedAlbedo * (0.42 + ndl * 0.74 + rimNdl * 0.28) +
          mix(vec3(0.62, 0.82, 1.0), uAccent, 0.42) * spec * 0.48 +
          uAccent * fresnel * (0.20 + uHover * 0.48);

        // Multi-weight 45° PCB arteries: copper-gold (uPrimary) & electric-cyan (uQuaternary) + domain accent
        float arteryMask = smoothstep(0.18, 0.68, maskSample.r) * topCapMask;
        vec3 arteryPalette = mix(
          mix(uPrimary, uQuaternary, smoothstep(0.15, 0.65, radialNorm)),
          uAccent,
          0.52 + uHover * 0.35
        );

        // Razor-sharp pinpoint HDR glints strictly at trace-vertex sparks (B channel)
        float pinpointSpark = smoothstep(0.52, 0.95, maskSample.b) * topCapMask;
        float coreHalo = smoothstep(0.12, 0.65, maskSample.b) * exp(-coreDist * 1.45) * topCapMask;

        // Traveling cortical artery wave outward from Thalamus Nexus
        float wave = 0.5 + 0.5 * sin(coreDist * 3.6 - uTime * 2.6 + vWorldPos.x * 0.65);
        float pulseCrest = pow(wave, 4.0);

        float emissiveGain = mix(1.05, 0.80, uIsLight) * (1.0 + uHover * 0.65);
        vec3 arteryGlow =
          arteryPalette * arteryMask * (0.72 + pulseCrest * 0.95) * (1.0 - outerGyriWeight * 0.28) * emissiveGain +
          mix(arteryPalette, vec3(1.65), 0.62) * pinpointSpark * (1.15 + pulseCrest * 0.85) * emissiveGain +
          mix(uQuinary, uQuaternary, 0.5) * coreHalo * 0.55 * emissiveGain;

        // Subsurface inner-wall glow cast outward from the central diamond Thalamus Nexus
        float sideMask = 1.0 - topCapMask;
        float subsurfaceCore = exp(-coreDist * 1.35) * (0.45 + 0.55 * max(0.0, dot(-vWorldNormal, normalize(vec3(vWorldPos.x + 1e-4, 0.0, vWorldPos.z + 0.04)))));
        vec3 innerWallGlow =
          mix(uQuinary, uQuaternary, 0.48) * subsurfaceCore * (0.38 + sideMask * 0.65) * mix(1.0, 0.72, uIsLight) +
          uAccent * sideMask * (0.14 + uHover * 0.40);

        float alpha = mix(1.0, 0.16, uDiveFade);
        gl_FragColor = vec4((litSilicon + arteryGlow + innerWallGlow) * mix(1.0, 0.72, uDiveFade), alpha);
      }
    `,
  };
}

// ── 2. Central Radiant Diamond Thalamus Nexus + Twin-Rail Fissure Shader ───

export function createCentralCoreShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uHoverBoost: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHoverBoost;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(N, V));
        float fresnel = pow(1.0 - ndv, 2.2);

        float r = length(vLocalPos.xz);
        float rings = pow(0.5 + 0.5 * sin(r * 36.0 - uTime * 3.2), 4.0);
        float apex = exp(-r * 7.5);
        float facetHighlight = pow(max(0.0, dot(N, normalize(vec3(0.4, 0.85, 0.45)))), 18.0);

        // Dark photonic obsidian interior with crisp interference rings & controlled rim glints
        vec3 crystalBody = mix(vec3(0.05, 0.06, 0.14), mix(uQuinary, uQuaternary, fresnel) * 0.65, fresnel * 0.72);
        vec3 ringSpectrum = mix(uQuinary, uQuaternary, smoothstep(0.1, 0.45, r));
        vec3 hdrEdge = mix(ringSpectrum * 1.15, uPrimary * 1.25, apex * 0.4) * (rings * 0.75 + fresnel * 0.95 + facetHighlight * 0.45 + apex * 0.55);
        vec3 finalColor = (crystalBody + hdrEdge) * (1.0 + uHoverBoost * 0.25) * mix(1.0, 0.76, uIsLight);

        float alpha = clamp(0.68 + fresnel * 0.26 + apex * 0.14, 0.0, 0.94) * mix(1.0, 0.0, smoothstep(0.15, 0.92, uDiveFade));
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

// ── 3. Split-Hemisphere Fresnel Smoked-Quartz Glass Interposer Shader ──────

export function createInterposerGlassShaderParams(opts: {
  maskMap: Texture;
  layerPhase: number;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uLayerPhase: { value: opts.layerPhase },
      uHoverBoost: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uMaskMap: { value: opts.maskMap },
      uBoard: { value: new Color(opts.palette.boardColor) },
      uPrimary: { value: new Color(opts.palette.primary) },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uTertiary: { value: new Color(opts.palette.tertiary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uQuinary: { value: new Color(opts.palette.quinary) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        vUv = uv;
        vLocalNormal = normal;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLayerPhase;
      uniform float uHoverBoost;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform sampler2D uMaskMap;
      uniform vec3 uBoard;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.5);
        float topMask = smoothstep(0.35, 0.85, abs(vLocalNormal.z));

        vec3 maskSample = texture2D(uMaskMap, vUv).rgb;
        float busMask = smoothstep(0.18, 0.7, maskSample.g) * topMask;
        float sparkPin = smoothstep(0.5, 0.94, maskSample.b) * topMask;

        vec3 busTint = uQuaternary;
        if (length(vWorldPos.xz) < 1.15) {
          busTint = uPrimary;
        } else if (vWorldPos.z < -0.85) {
          busTint = uSecondary;
        } else if (vWorldPos.z > 1.65) {
          busTint = uSecondary;
        } else if (abs(vWorldPos.x) > 1.92) {
          busTint = uPrimary;
        } else {
          busTint = uTertiary;
        }

        float flow = sin(
          (abs(vWorldPos.x) * 2.6 + vWorldPos.z * 2.0) - uTime * 3.0 + uLayerPhase * 3.14159
        );
        float pulse = pow(0.5 + 0.5 * flow, 3.5);

        vec3 glassTint = mix(uBoard, mix(uQuaternary, uSecondary, uLayerPhase), 0.45);
        vec3 darkGlass = glassTint * (0.24 + fresnel * 1.12);
        vec3 lightGlass = mix(vec3(0.08, 0.24, 0.30), glassTint, 0.65) * (0.42 + fresnel * 0.88);
        vec3 color = mix(darkGlass, lightGlass, uIsLight);

        float hdrScale = mix(1.22, 0.82, uIsLight) * (1.0 + uHoverBoost * 0.25);
        color += busTint * busMask * (0.44 + pulse * 0.92) * hdrScale;
        color += mix(busTint, vec3(1.5), 0.5) * sparkPin * (0.65 + pulse * 0.75) * hdrScale;

        float baseAlpha = mix(0.09, 0.17, uIsLight);
        float alpha = clamp(
          baseAlpha + fresnel * 0.30 + busMask * 0.40 + sparkPin * 0.35,
          0.0,
          0.84
        ) * mix(1.0, 0.22, uDiveFade);

        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

// ── 4. Pinpoint Vertical TSV Optical Waveguides & Bidirectional Packets ────

export function createTsvWaveguideShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uCloudBaseY: { value: 0.68 },
      uDieBaseY: { value: 0.14 },
      uTime: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
    },
    vertexShader: /* glsl */ `
      attribute float aAccentIndex;
      attribute float aDomeHeight;

      uniform float uDieBaseY;
      uniform float uCloudBaseY;

      varying float vAlong;
      varying float vAccentIndex;

      void main() {
        vAlong = clamp(position.y, 0.0, 1.0);
        vAccentIndex = aAccentIndex;

        float yTop = uCloudBaseY + aDomeHeight * 0.88;
        float yWorld = mix(uDieBaseY, yTop, vAlong);

        vec4 anchor = vec4(position.x, 0.0, position.z, 1.0);
        #ifdef USE_INSTANCING
          anchor = instanceMatrix * anchor;
        #endif
        anchor.y += yWorld;

        gl_Position = projectionMatrix * modelViewMatrix * anchor;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_PICK_ACCENT}

      uniform float uTime;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying float vAlong;
      varying float vAccentIndex;

      void main() {
        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, uTertiary, uQuaternary, uQuinary);
        float endGlow =
          exp(-vAlong * 10.0) * 0.72 +
          exp(-(1.0 - vAlong) * 9.0) * 0.65 +
          0.15;
        float shimmer = 0.85 + 0.15 * sin(vAlong * 14.0 - uTime * 3.2 + vAccentIndex * 1.7);
        float alpha = clamp(endGlow * shimmer * mix(0.38, 0.54, uIsLight), 0.03, 0.6) * mix(1.0, 0.2, uDiveFade);

        gl_FragColor = vec4(accent * mix(1.12, 0.8, uIsLight), alpha);
      }
    `,
  };
}

export function createTsvPacketShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uDieBaseY: { value: 0.15 },
      uCloudBaseY: { value: 0.68 },
      uTime: { value: 0 },
      uMusicalBarPos: { value: 0 },
      uBeatFlash: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aPacketMeta;
      attribute float aDomeHeight;

      uniform float uDieBaseY;
      uniform float uCloudBaseY;
      uniform float uTime;
      uniform float uMusicalBarPos;

      varying float vAlpha;
      varying float vAccentIndex;
      varying float vCoreMix;

      void main() {
        float phaseAdvance = uMusicalBarPos > 0.001 ? (uMusicalBarPos * (0.5 + aPacketMeta.y)) : (uTime * aPacketMeta.y);
        float rawT = fract(aPacketMeta.x + phaseAdvance);
        float dirSign = aPacketMeta.z > 0.0 ? 1.0 : -1.0;
        float t = dirSign > 0.0 ? rawT : (1.0 - rawT);

        float yTop = uCloudBaseY + aDomeHeight * 0.88;
        float span = max(0.25, yTop - uDieBaseY);
        float yCenter = mix(uDieBaseY, yTop, t);

        vAlpha = smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.88, t);
        vAccentIndex = aPacketMeta.w;
        vCoreMix = uv.y;

        vec3 localScaled = vec3(
          position.x * 1.1,
          position.y * dirSign * (1.25 + 0.35 * span),
          position.z * 1.1
        );
        vec4 anchor = vec4(localScaled.x, 0.0, localScaled.z, 1.0);
        #ifdef USE_INSTANCING
          anchor = instanceMatrix * anchor;
        #endif
        anchor.y += yCenter + localScaled.y;

        gl_Position = projectionMatrix * modelViewMatrix * anchor;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_PICK_ACCENT}

      uniform float uDiveFade;
      uniform float uBeatFlash;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying float vAlpha;
      varying float vAccentIndex;
      varying float vCoreMix;

      void main() {
        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, uTertiary, uQuaternary, uQuinary);
        float wake = pow(clamp(vCoreMix, 0.0, 1.0), 1.6);
        float nose = smoothstep(0.65, 0.96, vCoreMix);
        float beatBoost = 1.0 + uBeatFlash * 0.32;
        vec3 hdrCore = mix(accent * 1.38, vec3(1.68), nose * 0.65) * beatBoost;
        vec3 lightCore = mix(accent, vec3(1.0), nose * 0.35);
        vec3 finalColor = mix(hdrCore, lightCore, uIsLight);

        gl_FragColor = vec4(finalColor, vAlpha * (0.45 + 0.55 * wake) * mix(0.95, 0.85, uIsLight) * mix(1.0, 0.15, uDiveFade));
      }
    `,
  };
}

// ── 5. Split-Hemisphere Canopy & 1,800-Node Spectral Gyri Point-Cloud ──────

export function createCloudCanopyShaderParams(opts: {
  canopyMap: Texture;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uCanopyMap: { value: opts.canopyMap },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uQuinary: { value: new Color(opts.palette.quinary) },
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
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform sampler2D uCanopyMap;
      uniform vec3 uSecondary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 tex = texture2D(uCanopyMap, vUv);
        if (tex.a < 0.015) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float rim = pow(1.0 - abs(dot(N, V)), 2.3);

        float r = length(vWorldPos.xz);
        float ripple = 0.5 + 0.5 * sin(r * 4.4 - uTime * 2.2);

        vec3 canopyTint = mix(uQuinary, uSecondary, smoothstep(0.6, 2.1, r));
        canopyTint = mix(canopyTint, uQuaternary, smoothstep(1.9, 3.4, r));

        vec3 color = mix(tex.rgb, canopyTint * (0.75 + tex.rgb * 0.85), 0.42);
        color += canopyTint * rim * 0.28 + uQuaternary * pow(ripple, 5.0) * 0.22;
        color *= mix(1.15, 0.8, uIsLight);

        float alpha = clamp(tex.a * (0.58 + rim * 0.24) * mix(1.0, 0.85, uIsLight), 0.0, 0.82) * mix(1.0, 0.14, uDiveFade);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

/**
 * 1,800-Node Volumetric Gyri Point-Cloud Shader featuring Reference Image 2's
 * Vertical & Radial Spectral Gradient:
 *   • Deep/central thalamus core (`aCoreProximity` high): white-hot -> fiery coral/gold (`uQuinary` / `uPrimary`)
 *   • Mid-elevation gyri: electric violet (`uSecondary`)
 *   • Outer/upper scalloped cortical ridges: icy cyan (`uQuaternary`)
 */
export function createCloudConstellationPointShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1.5 },
      uActiveDomain: { value: -1 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
      uQuinary: { value: new Color(palette.quinary) },
    },
    vertexShader: /* glsl */ `
      attribute float aAccentIndex;
      attribute float aDomainIndex;
      attribute float aScale;
      attribute float aCoreProximity;
      attribute float aGyriPhase;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uActiveDomain;

      varying float vAccentIndex;
      varying float vCoreProximity;
      varying float vPulse;
      varying float vDomainBoost;

      void main() {
        vAccentIndex = aAccentIndex;
        vCoreProximity = aCoreProximity;

        float phaseWave = sin(aGyriPhase * 6.2831853 - uTime * 2.3 + aCoreProximity * 3.1);
        vPulse = 0.74 + 0.26 * phaseWave;

        float hasActive = step(-0.5, uActiveDomain);
        float isMatch = 1.0 - step(0.25, abs(aDomainIndex - uActiveDomain));
        vDomainBoost = mix(1.0, mix(0.55, 1.65, isMatch), hasActive);

        // Subtle volumetric gyri breathing along ridge normal
        vec3 pos = position;
        pos.y += sin(uTime * 1.7 + aGyriPhase * 6.2831853) * 0.016;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float baseSize = mix(19.0, 29.0, aCoreProximity) * aScale * vPulse * mix(1.0, 1.28, hasActive * isMatch);
        gl_PointSize = clamp((baseSize * uPixelRatio) / max(1.0, -mvPosition.z), 1.8, 14.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_PICK_ACCENT}

      uniform float uDiveFade;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying float vAccentIndex;
      varying float vCoreProximity;
      varying float vPulse;
      varying float vDomainBoost;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;

        float halo = smoothstep(0.5, 0.06, d);
        float core = smoothstep(0.2, 0.0, d);

        // Spectral gradient: outer icy cyan -> mid electric violet -> inner fiery coral/gold -> white-hot nexus
        vec3 outerCyan = uQuaternary;
        vec3 midViolet = uSecondary;
        vec3 fieryCore = mix(uPrimary, uQuinary, 0.58);
        vec3 domainAccent = pickAccent(vAccentIndex, uPrimary, uSecondary, uTertiary, uQuaternary, uQuinary);

        vec3 spectral = mix(outerCyan, midViolet, smoothstep(0.16, 0.48, vCoreProximity));
        spectral = mix(spectral, fieryCore, smoothstep(0.46, 0.78, vCoreProximity));
        spectral = mix(spectral, vec3(1.65), smoothstep(0.76, 0.98, vCoreProximity) * 0.65);

        // Weave domain accent subtly at rest, strongly when domain is highlighted
        float domainMix = clamp((vDomainBoost - 1.0) * 1.1 + 0.2, 0.0, 0.78);
        vec3 baseColor = mix(spectral, domainAccent * 1.25, domainMix);

        vec3 hdrColor = mix(baseColor * 1.22, vec3(1.65), core * 0.62) * vDomainBoost;
        vec3 finalColor = mix(hdrColor, hdrColor * 0.72, uIsLight);

        float alpha = clamp(halo * vPulse * mix(0.88, 0.76, uIsLight) * min(1.2, vDomainBoost), 0.0, 0.98) * mix(1.0, 0.18, uDiveFade);
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}
