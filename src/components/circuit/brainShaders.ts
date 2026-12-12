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
import { GLSL_LIQUID_CRYSTAL_CORE } from "./liquidCrystalGlsl";
import type { ResolvedThemePalette } from "./types";

const DARK_DEFAULTS: ResolvedThemePalette = {
  primary: "#d97706",
  secondary: "#6b21a8",
  tertiary: "#15803d",
  quaternary: "#8a99ad",
  quinary: "#b46914",
  voidColor: "#030408",
  surfaceColor: "#090b12",
  boardColor: "#1b0b2e",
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
      uReducedMotion: { value: 0 },
      uAlbedoMap: { value: opts.albedoMap },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uAccent: { value: new Color(opts.accentHex) },
      uPrimary: { value: new Color(opts.palette.primary) },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uTertiary: { value: new Color(opts.palette.tertiary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uQuinary: { value: new Color(opts.palette.quinary) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
      uBoard: { value: new Color(opts.palette.boardColor) },
    },
    vertexShader: /* glsl */ `
      attribute float aCapMask;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;
      varying float vCapMask;

      void main() {
        vUv = uv;
        vLocalNormal = normal;
        vCapMask = aCapMask;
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
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform sampler2D uAlbedoMap;
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uAccent;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;
      uniform vec3 uSurface;
      uniform vec3 uBoard;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;
      varying float vCapMask;

      void main() {
        float topCapMask = smoothstep(0.35, 0.85, vCapMask);

        vec4 albedoSample = texture2D(uAlbedoMap, vUv);
        vec3 maskSample = texture2D(uMaskMap, vUv).rgb;
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;

        // Perturb world normal using multi-scale gyri + PCB groove Sobel normal map
        vec3 perturbedN = normalize(
          vWorldNormal + vec3(nSample.x * 1.15, 0.0, -nSample.y * 1.15) * topCapMask
        );

        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 viewDir = toCam / max(1e-4, camDist);

        // Overhead-forward key light illuminates both anterior frontal (-Z) & posterior occipital (+Z) 3D domes evenly
        vec3 keyLight = normalize(vec3(0.42, 0.90, 0.14));
        vec3 rimLight = normalize(vec3(-0.46, 0.68, -0.56));

        float ndl = max(0.0, dot(perturbedN, keyLight));
        float rimNdl = max(0.0, dot(perturbedN, rimLight));
        float ndv = clamp(abs(dot(perturbedN, viewDir)), 0.0, 1.0);
        vec3 halfVec = normalize(keyLight + viewDir);
        float wetSpec = pow(max(0.0, dot(perturbedN, halfVec)), 96.0);
        float opalSpec = pow(max(0.0, dot(perturbedN, halfVec)), 20.0);
        float fresnel = pow(1.0 - ndv, 3.0);

        // Normalized radial distance from central Thalamus Nexus (0 at core -> 1 at outer gyri)
        float coreDist = length(vec2(vWorldPos.x, vWorldPos.z + 0.04));
        float radialNorm = clamp(coreDist / 3.4, 0.0, 1.0);
        float outerGyriWeight = smoothstep(0.32, 0.72, radialNorm);
        float centerPurpleWeight = 1.0 - smoothstep(0.08, 0.72, radialNorm);

        // Unified Studio Liquid-Metal Reflection Rig (gated clear of steep outer contour edges)
        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec3 R = reflect(-viewDir, perturbedN);
        vec2 env = evalStudioLiquidEnv(R, drift);
        float rimGlareGate = topCapMask * smoothstep(0.18, 0.54, ndv) * smoothstep(0.98, 0.70, radialNorm);
        float innerBevelMask = smoothstep(0.97, 0.76, radialNorm);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist) * innerBevelMask;

        vec3 liquidRibbon = tintAnodizedLiquidMetal(
          uAccent,
          uQuaternary,
          env.x * (0.45 + 0.55 * rimGlareGate),
          env.y * rimGlareGate,
          fresnel * innerBevelMask,
          uIsLight
        );

        // Wet-gloss Black Opal body with a deep dark Tyrian-purple central gradient (smoked tourmaline in light mode)
        vec3 pitchOpal = mix(vec3(0.018, 0.016, 0.028), vec3(0.065, 0.072, 0.105), uIsLight);
        vec3 purpleCoreBase = mix(uSurface, uBoard * 0.65 + uSecondary * 0.22, 0.78);
        vec3 darkDieBase = mix(pitchOpal, purpleCoreBase, centerPurpleWeight);
        vec3 lightDieBase = mix(vec3(0.09, 0.10, 0.14), uBoard * 0.34, 0.24);
        vec3 proceduralBase = mix(darkDieBase, lightDieBase, uIsLight);

        // Neutralize old blue/cyan relief casts into high-contrast glossy black-opal gyri folds
        float gyriLum = dot(albedoSample.rgb, vec3(0.299, 0.587, 0.114));
        float gyriSculpt = pow(clamp(gyriLum * 1.48, 0.0, 1.0), 1.24);
        vec3 darkRelief = mix(pitchOpal, vec3(0.17, 0.15, 0.22), gyriSculpt) + uSecondary * centerPurpleWeight * 0.08;
        vec3 lightRelief = mix(vec3(0.07, 0.08, 0.11), albedoSample.rgb * (0.58 + 0.24 * outerGyriWeight), 0.72);
        vec3 sourceRelief = mix(darkRelief, lightRelief, uIsLight);

        vec3 sculptedAlbedo = mix(
          proceduralBase,
          sourceRelief,
          albedoSample.a * topCapMask * (0.62 + 0.34 * outerGyriWeight)
        );

        // Forest Emerald (#065f46 -> #15803d -> #4ade80) & Dark Tyrian Plum internal Black-Opal rim sheen
        vec3 forestDeep = vec3(0.024, 0.373, 0.275);
        vec3 forestBright = vec3(0.290, 0.871, 0.502);
        float opalPhase = 0.5 + 0.5 * sin(vWorldPos.z * 1.35 - vWorldPos.x * 0.9 + (1.0 - ndv) * 4.5);
        vec3 emeraldTone = mix(forestDeep, mix(uTertiary, forestBright, 0.55), 0.72);
        vec3 emeraldVioletRim = mix(emeraldTone * 1.12, uSecondary * 1.32, opalPhase);

        vec3 litSilicon =
          sculptedAlbedo * (0.38 + ndl * 0.68 + rimNdl * 0.48) +
          liquidRibbon * (0.48 + 0.34 * topCapMask + uHover * 0.24) +
          vec3(0.95, 0.96, 1.0) * wetSpec * 0.48 * rimGlareGate +
          emeraldVioletRim * opalSpec * 0.20 * smoothstep(0.12, 0.45, ndv) +
          mix(emeraldVioletRim, normalizeAnodizedAlloy(uAccent), 0.46) * fresnel * (0.28 + uHover * 0.46) +
          mix(normalizeAnodizedAlloy(uAccent), vec3(1.16), 0.5) * bevelGlint * (0.40 + uHover * 0.35);

        // Refracted second-depth subsurface lithography mask beneath primary 45° cortical arteries
        vec2 refractShift = computeRefractUvOffset(viewDir, perturbedN, 0.65);
        vec2 uvDeep = clamp(vUv + refractShift * 0.022 * topCapMask, vec2(0.0), vec2(1.0));
        vec3 maskDeep = texture2D(uMaskMap, uvDeep).rgb;

        // Multi-weight 45° PCB arteries: 22k bronze-gold, dark Tyrian plum & Forest Emerald
        float arteryMask = smoothstep(0.18, 0.68, maskSample.r) * topCapMask;
        float deepArteryMask = smoothstep(0.24, 0.74, maskDeep.r) * topCapMask;
        vec3 arteryPalette = mix(
          mix(uPrimary, mix(uTertiary, forestBright, 0.42), smoothstep(0.18, 0.7, radialNorm)),
          uAccent,
          0.54 + uHover * 0.34
        );

        // Razor-sharp pinpoint HDR glints strictly on outer etched gyri traces (gated clear of central gem & perimeter)
        float outerSparkGate = smoothstep(0.54, 0.90, coreDist) * smoothstep(0.96, 0.74, radialNorm);
        float pinpointSpark = smoothstep(0.56, 0.95, maskSample.b) * topCapMask * outerSparkGate;
        float coreHalo = smoothstep(0.14, 0.7, maskSample.b) * exp(-coreDist * 1.65) * topCapMask;

        // Traveling cortical artery wave outward from Thalamus Nexus
        float wave = 0.5 + 0.5 * sin(coreDist * 3.6 - (1.0 - uReducedMotion) * uTime * 2.6 + vWorldPos.x * 0.65);
        float pulseCrest = pow(wave, 4.0);

        float emissiveGain = mix(1.06, 0.80, uIsLight) * (1.0 + uHover * 0.62);
        vec3 arteryGlow =
          arteryPalette * arteryMask * (0.72 + pulseCrest * 0.88) * (1.0 - outerGyriWeight * 0.22) * emissiveGain +
          mix(uSecondary, emeraldVioletRim, 0.5) * deepArteryMask * 0.28 * emissiveGain +
          mix(arteryPalette, vec3(1.12), 0.32) * pinpointSpark * (0.85 + pulseCrest * 0.65) * emissiveGain +
          mix(uSecondary * 0.86, uPrimary * 0.62, 0.34) * coreHalo * 0.38 * emissiveGain;

        // Sculpted 3D rounded undercut flank shading (shadowed underbelly + directional rim)
        float sideMask = 1.0 - topCapMask;
        float subsurfaceCore = exp(-coreDist * 1.45) * (0.45 + 0.55 * max(0.0, dot(-vWorldNormal, normalize(vec3(vWorldPos.x + 1e-4, 0.0, vWorldPos.z + 0.04)))));
        float flankWrap = 0.28 + 0.72 * ndl;
        vec3 innerWallGlow =
          mix(uSecondary, uTertiary, 0.32) * subsurfaceCore * (0.30 + sideMask * 0.42) * mix(1.0, 0.72, uIsLight) +
          mix(emeraldVioletRim, uAccent, 0.44) * sideMask * flankWrap * (0.14 + fresnel * 0.24 + uHover * 0.36);

        float metalSolid = clamp(env.x * 0.85 * rimGlareGate + fresnel * 0.8 + bevelGlint * 0.8, 0.0, 1.0);
        float alpha = mix(0.86, 0.99, metalSolid) * mix(1.0, 0.16, uDiveFade);
        gl_FragColor = vec4((litSilicon + arteryGlow + innerWallGlow) * mix(1.0, 0.72, uDiveFade), alpha);
      }
    `,
  };
}

// ── 2. Central Black-Opal Silicon Faceted Gem + Bronze-Gold & Purple Spark ───

export function createCentralCoreShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: true,
    blending: NormalBlending,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHoverBoost: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uSurface: { value: new Color(palette.surfaceColor) },
      uBoard: { value: new Color(palette.boardColor) },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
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
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uHoverBoost;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform vec3 uSurface;
      uniform vec3 uBoard;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;
      uniform vec3 uQuinary;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.6);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

        vec3 keyDir = normalize(vec3(0.42, 0.86, 0.48));
        vec3 rimDir = normalize(vec3(-0.56, 0.52, -0.58));
        vec3 halfKey = normalize(keyDir + V);
        vec3 halfRim = normalize(rimDir + V);
        float facetKeySpec = pow(max(0.0, dot(N, halfKey)), 68.0);
        float facetRimSpec = pow(max(0.0, dot(N, halfRim)), 26.0);
        float ndl = max(0.0, dot(N, keyDir));

        // 1. Glossy Black-Opal silicon crystal facets + studio liquid-metal facet sheen
        float opalAngle = 0.5 + 0.5 * sin(vLocalPos.x * 7.2 - vLocalPos.z * 6.4 + fresnel * 3.8);
        vec3 forestHighlight = mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.45);
        vec3 opalBase = mix(vec3(0.014, 0.012, 0.024), uBoard * 0.42 + uSurface * 0.28, 0.55);
        vec3 opalInternal = mix(forestHighlight * 0.74, uSecondary * 0.95, opalAngle);
        vec3 liquidCrown = tintAnodizedLiquidMetal(
          mix(uPrimary, uSecondary, opalAngle * 0.5),
          uQuaternary,
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        vec3 gemBody = opalBase * (0.40 + 0.50 * ndl)
          + liquidCrown * 0.56
          + opalInternal * fresnel * 0.54
          + vec3(0.92, 0.96, 1.0) * facetKeySpec * 0.50
          + mix(uSecondary, forestHighlight, 0.42) * facetRimSpec * 0.42
          + mix(uPrimary, vec3(1.16), 0.55) * bevelGlint * 0.48;

        // 2. Refracted silicon lithographic micro-traces etched across outer crown facets
        vec2 refrShift = computeRefractUvOffset(V, N, 0.63) * 0.045;
        vec2 refrPos = vLocalPos.xz + refrShift;
        float r = length(vLocalPos.xz);
        float dDiamond = (abs(refrPos.x) / 0.44 + abs(refrPos.y) / 0.46);
        float traceGridA = 1.0 - smoothstep(0.0, 0.075, abs(fract((refrPos.x + refrPos.y) * 11.5) - 0.5));
        float traceGridB = 1.0 - smoothstep(0.0, 0.075, abs(fract((refrPos.x - refrPos.y) * 11.5) - 0.5));
        float radialStep = 1.0 - smoothstep(0.0, 0.09, abs(fract(dDiamond * 3.2) - 0.5));
        float etchZone = smoothstep(0.16, 0.36, dDiamond) * smoothstep(1.02, 0.55, dDiamond);
        vec3 siliconEtch =
          uPrimary * 0.40 * traceGridA * etchZone +
          uSecondary * 0.50 * traceGridB * etchZone +
          mix(uTertiary, uPrimary, 0.5) * 0.34 * radialStep * etchZone;

        // 3. Contained Tyrian-Purple Corona + Pinpoint 22k Bronze-Gold Star Spark (tamed below Bloom blowout)
        float pulse = 0.86 + 0.14 * sin((1.0 - uReducedMotion) * uTime * 2.4 - dDiamond * 5.0);
        float purpleCorona = exp(-pow((dDiamond - 0.24) * 5.6, 2.0)) * 0.85 + exp(-dDiamond * 3.4) * 0.42;
        float bronzeNucleus = exp(-r * 17.5);
        float starSpokes =
          exp(-abs(vLocalPos.x) * 32.0) * exp(-abs(vLocalPos.z) * 8.0) +
          exp(-abs(vLocalPos.z) * 32.0) * exp(-abs(vLocalPos.x) * 8.0);
        float goldSparkMask = clamp(bronzeNucleus + starSpokes * 0.42, 0.0, 1.0);

        vec3 purpleSparkColor = mix(uSecondary * 1.15, vec3(0.68, 0.24, 0.96), 0.38);
        vec3 bronzeSparkColor = mix(uPrimary * 1.08, vec3(1.0, 0.78, 0.34), 0.42);
        vec3 coreSpark =
          purpleSparkColor * purpleCorona * 0.72 * pulse +
          bronzeSparkColor * goldSparkMask * 0.98 * (0.9 + 0.1 * pulse);

        vec3 rawColor = (gemBody + siliconEtch + coreSpark) * (1.0 + uHoverBoost * 0.22) * mix(1.0, 0.82, uIsLight);
        // Clamp below 1.14 so HDR Bloom yields only a delicate jewel glint without whiteout
        vec3 finalColor = min(rawColor, vec3(1.14));

        float alpha = clamp(0.86 + fresnel * 0.12 + env.y * 0.1, 0.0, 0.99) * mix(1.0, 0.0, smoothstep(0.15, 0.92, uDiveFade));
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
      uDelam: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uMaskMap: { value: opts.maskMap },
      uBoard: { value: new Color(opts.palette.boardColor) },
      uPrimary: { value: new Color(opts.palette.primary) },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uTertiary: { value: new Color(opts.palette.tertiary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uQuinary: { value: new Color(opts.palette.quinary) },
    },
    vertexShader: /* glsl */ `
      attribute float aCapMask;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vCapMask;

      void main() {
        vUv = uv;
        vCapMask = aCapMask;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uLayerPhase;
      uniform float uHoverBoost;
      uniform float uDelam;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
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
      varying float vCapMask;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.5);
        float topMask = smoothstep(0.35, 0.85, vCapMask);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);

        vec3 maskSample = texture2D(uMaskMap, vUv).rgb;
        float busMask = smoothstep(0.22, 0.74, maskSample.g) * topMask;
        float sparkPin = smoothstep(0.56, 0.94, maskSample.b) * topMask * smoothstep(0.55, 0.9, length(vWorldPos.xz));

        vec3 forestBright = vec3(0.290, 0.871, 0.502);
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
          busTint = mix(uTertiary, forestBright, 0.42);
        }

        float flow = sin(
          (abs(vWorldPos.x) * 2.6 + vWorldPos.z * 2.0) - (1.0 - uReducedMotion) * uTime * 3.0 + uLayerPhase * 3.14159
        );
        float pulse = pow(0.5 + 0.5 * flow, 3.5);

        // Flush invisible at scroll = 0 -> emerges smoothly as crystal wafer delamination begins
        float delamVis = smoothstep(0.02, 0.36, clamp(uDelam, 0.0, 1.0));
        if (delamVis < 0.005) discard;
        vec3 opalRim = mix(mix(uTertiary, forestBright, 0.35), uSecondary, uLayerPhase);
        vec3 glassTint = mix(uBoard * 0.55, opalRim, 0.54);
        vec3 darkGlass = glassTint * (0.14 + fresnel * 1.18);
        vec3 lightGlass = mix(vec3(0.06, 0.22, 0.16), glassTint, 0.65) * (0.36 + fresnel * 0.82);
        vec3 color = mix(darkGlass, lightGlass, uIsLight)
          + opalRim * env.x * 0.16
          + vec3(1.10, 1.13, 1.18) * env.y * 0.50;

        float hdrScale = mix(1.06, 0.78, uIsLight) * (1.0 + uHoverBoost * 0.22) * delamVis;
        color += busTint * busMask * (0.38 + pulse * 0.84) * hdrScale;
        color += mix(busTint, vec3(1.12), 0.30) * sparkPin * (0.50 + pulse * 0.60) * hdrScale;

        float baseAlpha = mix(0.04, 0.08, uIsLight);
        float alpha = clamp((baseAlpha + fresnel * 0.34 + env.y * 0.16 + busMask * 0.36 + sparkPin * 0.28) * delamVis, 0.0, 0.78) * mix(1.0, 0.18, uDiveFade);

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
      uCloudBaseY: { value: 0.20 },
      uDieBaseY: { value: 0.04 },
      uTime: { value: 0 },
      uDelam: { value: 0 },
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

        float yBot = uDieBaseY + aDomeHeight * 1.02;
        float yTop = max(yBot + 0.08, uCloudBaseY + aDomeHeight * 1.07);
        float yWorld = mix(yBot, yTop, vAlong);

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
      uniform float uDelam;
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
        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.45), uQuaternary, uQuinary);
        float endGlow =
          exp(-vAlong * 10.0) * 0.72 +
          exp(-(1.0 - vAlong) * 9.0) * 0.65 +
          0.15;
        float shimmer = 0.85 + 0.15 * sin(vAlong * 14.0 - uTime * 3.2 + vAccentIndex * 1.7);
        float delamGain = mix(0.26, 1.0, clamp(uDelam, 0.0, 1.0));
        float alpha = clamp(endGlow * shimmer * mix(0.38, 0.54, uIsLight) * delamGain, 0.01, 0.58) * mix(1.0, 0.2, uDiveFade);

        gl_FragColor = vec4(accent * mix(1.08, 0.8, uIsLight), alpha);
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
      uDieBaseY: { value: 0.04 },
      uCloudBaseY: { value: 0.20 },
      uTime: { value: 0 },
      uDelam: { value: 0 },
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

        float yBot = uDieBaseY + aDomeHeight * 1.02;
        float yTop = max(yBot + 0.08, uCloudBaseY + aDomeHeight * 1.07);
        float span = max(0.18, yTop - yBot);
        float yCenter = mix(yBot, yTop, t);

        vAlpha = smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.88, t);
        vAccentIndex = aPacketMeta.w;
        vCoreMix = uv.y;

        vec3 localScaled = vec3(
          position.x * 1.1,
          position.y * dirSign * (1.1 + 0.35 * span),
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

      uniform float uDelam;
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
        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.45), uQuaternary, uQuinary);
        float wake = pow(clamp(vCoreMix, 0.0, 1.0), 1.6);
        float nose = smoothstep(0.65, 0.96, vCoreMix);
        float beatBoost = 1.0 + uBeatFlash * 0.28;
        vec3 hdrCore = mix(accent * 1.24, vec3(1.22), nose * 0.45) * beatBoost;
        vec3 lightCore = mix(accent, vec3(1.0), nose * 0.32);
        vec3 finalColor = mix(hdrCore, lightCore, uIsLight);
        float delamGain = mix(0.32, 1.0, clamp(uDelam, 0.0, 1.0));

        gl_FragColor = vec4(finalColor, vAlpha * (0.42 + 0.55 * wake) * delamGain * mix(0.92, 0.85, uIsLight) * mix(1.0, 0.15, uDiveFade));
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
      uDelam: { value: 0 },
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
      uniform float uDelam;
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
        if (tex.a < 0.025) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float rim = pow(1.0 - abs(dot(N, V)), 2.5);

        float r = length(vWorldPos.xz);
        float ripple = 0.5 + 0.5 * sin(r * 4.4 - uTime * 2.2);

        vec3 canopyTint = mix(uQuinary, uSecondary, smoothstep(0.6, 2.1, r));
        canopyTint = mix(canopyTint, uQuaternary, smoothstep(1.9, 3.4, r));

        vec3 color = mix(tex.rgb, canopyTint * (0.75 + tex.rgb * 0.85), 0.48);
        color += canopyTint * rim * 0.22 + uQuaternary * pow(ripple, 5.0) * 0.16;
        color *= mix(1.02, 0.78, uIsLight);

        float delamGain = smoothstep(0.02, 0.36, clamp(uDelam, 0.0, 1.0));
        if (delamGain < 0.005) discard;
        float alpha = clamp(tex.a * (0.48 + rim * 0.22) * delamGain * 0.7 * mix(1.0, 0.85, uIsLight), 0.0, 0.65) * mix(1.0, 0.14, uDiveFade);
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
        pos.y += sin(uTime * 1.7 + aGyriPhase * 6.2831853) * 0.012;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float baseSize = mix(9.5, 14.5, aCoreProximity) * aScale * vPulse * mix(1.0, 1.24, hasActive * isMatch);
        gl_PointSize = clamp((baseSize * uPixelRatio) / max(1.0, -mvPosition.z), 1.4, 6.2);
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

        float halo = smoothstep(0.5, 0.1, d);
        float core = smoothstep(0.22, 0.0, d);

        // Jewel-toned spectral gradient: outer botanical Forest Emerald (#065f46 -> #4ade80) -> mid Tyrian plum -> inner 22k bronze-gold
        vec3 forestBright = vec3(0.290, 0.871, 0.502);
        vec3 outerEmerald = mix(uTertiary, forestBright, 0.58) * 1.12;
        vec3 midViolet = uSecondary * 1.28;
        vec3 bronzeCore = mix(uPrimary * 1.18, uQuinary, 0.3);
        vec3 domainAccent = pickAccent(vAccentIndex, uPrimary, uSecondary, mix(uTertiary, forestBright, 0.52), uQuaternary, uQuinary);

        vec3 spectral = mix(outerEmerald, midViolet, smoothstep(0.18, 0.52, vCoreProximity));
        spectral = mix(spectral, bronzeCore, smoothstep(0.52, 0.85, vCoreProximity));

        // Weave domain accent subtly at rest, strongly when domain is highlighted
        float domainMix = clamp((vDomainBoost - 1.0) * 1.1 + 0.25, 0.0, 0.82);
        vec3 baseColor = mix(spectral, domainAccent * 1.16, domainMix);

        vec3 hdrColor = min(mix(baseColor * 1.08, baseColor * 1.26, core * 0.45) * vDomainBoost, vec3(1.08));
        vec3 finalColor = mix(hdrColor, hdrColor * 0.72, uIsLight);

        float alpha = clamp(halo * vPulse * mix(0.62, 0.58, uIsLight) * min(1.15, vDomainBoost), 0.0, 0.68) * mix(1.0, 0.18, uDiveFade);
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

// ── 6. Inner Sub-Cortical Silicon Endocranium & Photonic Bridge Ribs ───────

export function createEndocraniumShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: true,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHoverBoost: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uSurface: { value: new Color(palette.surfaceColor) },
      uBoard: { value: new Color(palette.boardColor) },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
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
      ${GLSL_LIQUID_CRYSTAL_CORE}

      uniform float uTime;
      uniform float uHoverBoost;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform vec3 uSurface;
      uniform vec3 uBoard;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(0.0, dot(N, normalize(vec3(0.36, 0.84, 0.52))));
        float fresnel = pow(1.0 - max(0.0, abs(dot(N, V))), 2.6);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        vec3 terraceAlloy = tintAnodizedLiquidMetal(
          mix(uSecondary, uTertiary, 0.35),
          vec3(0.84, 0.88, 0.95),
          env.x * 0.72,
          env.y * 0.65,
          fresnel,
          uIsLight
        );

        // Stepped dark Tyrian-obsidian silicon substrate underneath the high-arch lobes
        float r = length(vLocalPos.xz);
        float terraceBand = 1.0 - smoothstep(0.0, 0.08, abs(fract(vWorldPos.y * 4.5) - 0.5));
        float busX = 1.0 - smoothstep(0.0, 0.055, abs(fract(vWorldPos.x * 3.8 + vWorldPos.z * 3.8) - 0.5));
        float busZ = 1.0 - smoothstep(0.0, 0.055, abs(fract(vWorldPos.x * 3.8 - vWorldPos.z * 3.8) - 0.5));
        float wave = 0.5 + 0.5 * sin(r * 4.2 - (1.0 - uReducedMotion) * uTime * 2.4);

        vec3 darkBody = mix(vec3(0.012, 0.010, 0.020), uBoard * 0.72 + uSurface * 0.25, 0.65);
        vec3 lightBody = mix(vec3(0.08, 0.09, 0.14), uBoard * 0.34, 0.25);
        vec3 base = mix(darkBody, lightBody, uIsLight) * (0.36 + ndl * 0.62) + terraceAlloy * 0.38;

        vec3 forestMid = mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.35);
        vec3 traceGlow =
          uSecondary * 0.26 * terraceBand +
          uPrimary * 0.16 * busX * (0.45 + 0.55 * wave) +
          forestMid * 0.16 * busZ * (0.4 + 0.6 * (1.0 - wave));

        vec3 rim = mix(forestMid, uSecondary * 1.25, 0.55) * fresnel * (0.28 + uHoverBoost * 0.28);
        vec3 color = (base + traceGlow * mix(1.0, 0.72, uIsLight) + rim) * mix(1.0, 0.82, uDiveFade);
        float alpha = mix(0.96, 0.16, uDiveFade);

        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

export function createPhotonicRibShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: true,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHoverBoost: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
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
      uniform float uHoverBoost;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);
        float pulse = pow(0.5 + 0.5 * sin(vUv.x * 12.566 - (1.0 - uReducedMotion) * uTime * 3.1 + abs(vWorldPos.x)), 3.0);

        vec3 forestBright = vec3(0.290, 0.871, 0.502);
        float band = fract(abs(vWorldPos.x) * 0.45 + vWorldPos.z * 0.35);
        vec3 ribColor = mix(uSecondary * 1.15, uPrimary * 1.05, smoothstep(0.2, 0.6, band));
        ribColor = mix(ribColor, mix(uTertiary, forestBright, 0.45), smoothstep(0.65, 0.95, band));

        vec3 liquidRib = tintAnodizedLiquidMetal(
          ribColor,
          vec3(0.90, 0.94, 1.0),
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        vec3 darkConduit = liquidRib * 0.72 + ribColor * (0.36 + pulse * 0.54 + fresnel * 0.48) + vec3(1.12) * bevelGlint * 0.35;
        vec3 color = darkConduit * (1.0 + uHoverBoost * 0.25) * mix(1.0, 0.78, uIsLight);
        float alpha = clamp(0.84 + fresnel * 0.16, 0.0, 0.98) * mix(1.0, 0.14, uDiveFade);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

// ── 7. Whisper-Thin Outer Black-Opal Fresnel Meniscus Shell ────────────────

export function createOpalMeniscusShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHoverBoost: { value: 0 },
      uDelam: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uPrimary: { value: new Color(palette.primary) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHoverBoost;
      uniform float uDelam;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uPrimary;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        // Zero occlusion head-on, delicate iridescent meniscus ONLY along 3D silhouette curvature
        float rim = smoothstep(0.12, 0.72, pow(1.0 - ndv, 3.6));

        vec3 forestEmerald = mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.45);
        float irid = 0.5 + 0.5 * sin(vWorldPos.x * 1.15 - vWorldPos.z * 0.95 + uTime * 0.55);
        vec3 meniscusColor = mix(forestEmerald, uSecondary * 1.28, irid);
        meniscusColor = mix(meniscusColor, uPrimary, 0.14 * pow(irid, 3.0));

        float alpha = rim * (0.22 + uHoverBoost * 0.10) * mix(1.0, 0.72, uDelam) * mix(1.0, 0.08, uDiveFade) * mix(1.0, 0.75, uIsLight);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(meniscusColor, alpha);
      }
    `,
  };
}
