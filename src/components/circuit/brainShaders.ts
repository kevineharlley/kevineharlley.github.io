// ── Cyber-Brain 3D Hybrid Cortex, Semiconductor Armor & Ventral Light-Strings ─
// Named `three` imports only. Zero dynamic PointLights, zero `extensions`
// fields (`@types/three@0.186` safe), and 100% live CSS `--color-*` uniform
// synchronization across Dark (`#030408` obsidian) and Light (`#e8ecf2` quartz).

import {
  AdditiveBlending,
  BackSide,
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

const GLSL_BRAIN_SCALE = /* glsl */ `
const float INV_BRAIN_SCALE = 1.0 / 2.6;
`;

const GLSL_BAYER_DITHER = /* glsl */ `
float bayer4x4(vec2 pos) {
  int x = int(mod(pos.x, 4.0));
  int y = int(mod(pos.y, 4.0));
  int idx = x + y * 4;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}
`;

const GLSL_PICK_ACCENT = /* glsl */ `
vec3 pickAccent(float idx, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {
  if (idx < 0.5) return c0;
  if (idx < 1.5) return c1;
  if (idx < 2.5) return c2;
  if (idx < 3.5) return c3;
  return c4;
}
`;

// ── 0. Internal Glowing 3D Fiber-Optic Neural Arbor (Inside Clear Cortex) ─

export function createInternalNeuralArborShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: palette.isLight ? NormalBlending : AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uActiveDomain: { value: -1 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uCollateralFlash: { value: 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aDomainIndex;
      attribute float aBranchHash;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vDomainIndex;
      varying float vBranchHash;

      void main() {
        vUv = uv;
        vDomainIndex = aDomainIndex;
        vBranchHash = aBranchHash;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_PICK_ACCENT}

      uniform float uTime;
      uniform float uHover;
      uniform float uActiveDomain;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uCollateralFlash;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vDomainIndex;
      varying float vBranchHash;

      void main() {
        float vis = 1.0 - smoothstep(0.18, 0.88, uDiveFade);
        if (vis < 0.012) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float core = pow(ndv, 1.2);

        float hasActive = step(-0.5, uActiveDomain);
        float roundedDomain = floor(vDomainIndex + 0.5);
        float isDomainMatch = hasActive * (1.0 - step(0.25, abs(roundedDomain - uActiveDomain)));
        float domainHover = clamp(isDomainMatch * max(0.75, uHover), 0.0, 1.0);

        float phase = (1.0 - uReducedMotion) * uTime * 2.8;
        float actionPulse = pow(0.5 + 0.5 * sin(vUv.x * 10.0 - phase + vBranchHash * 6.28318), 4.0);
        float voiceFlash = (1.0 - uReducedMotion) * clamp(uCollateralFlash, 0.0, 1.0);

        vec3 goldTract = mix(uPrimary, vec3(1.06, 0.78, 0.34), 0.38);
        vec3 violetTract = mix(uSecondary, vec3(0.74, 0.40, 0.98), 0.48);
        vec3 emeraldTract = mix(uTertiary, vec3(0.29, 0.87, 0.54), 0.36);
        vec3 domainAccent = pickAccent(
          roundedDomain,
          violetTract,
          emeraldTract,
          goldTract,
          violetTract,
          goldTract
        );

        vec3 baseHue = mix(goldTract, violetTract, smoothstep(0.22, 0.78, fract(vBranchHash * 2.7 + vUv.x * 0.25)));
        baseHue = mix(baseHue, domainAccent, domainHover * 0.75);

        float taperTip = smoothstep(1.0, 0.76, vUv.x);
        float energy = 0.28 + 0.36 * actionPulse + voiceFlash * 0.28 + domainHover * 0.82;
        vec3 darkCol = mix(baseHue, vec3(1.16, 1.04, 0.92), clamp(actionPulse * 0.34 + voiceFlash * 0.18, 0.0, 0.72)) *
          (0.56 + 0.46 * core) * energy;
        vec3 lightCol = mix(baseHue * 0.62, baseHue * 0.88, actionPulse * 0.38) *
          (0.52 + 0.40 * core) * (0.54 + domainHover * 0.56);
        vec3 finalCol = mix(darkCol, lightCol, uIsLight);

        float alpha = clamp((0.18 + 0.28 * core + actionPulse * 0.16 + domainHover * 0.32) * taperTip * mix(1.0, 0.82, uIsLight) * vis, 0.0, 0.82);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  };
}

// ── 1. Two-Pass See-Through Smoked-Quartz Crystal Cortex ───────────────────

export function createCorticalCrystalShaderParams(opts: {
  maskMap: Texture;
  normalMap: Texture;
  palette: ResolvedThemePalette;
  pass: "back" | "front";
}): ShaderMaterialParameters {
  const isBack = opts.pass === "back";
  return {
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: isBack ? BackSide : FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uActiveDomain: { value: -1 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uPrimary: { value: new Color(opts.palette.primary) },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uTertiary: { value: new Color(opts.palette.tertiary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aSulcusDepth;
      attribute float aDomainIndex;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vSulcusDepth;
      varying float vDomainIndex;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vSulcusDepth = aSulcusDepth;
        vDomainIndex = aDomainIndex;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}
      ${GLSL_PICK_ACCENT}

      uniform float uTime;
      uniform float uHover;
      uniform float uActiveDomain;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vSulcusDepth;
      varying float vDomainIndex;

      void main() {
        float diveVis = 1.0 - smoothstep(0.18, 0.88, uDiveFade);
        if (diveVis < 0.015) discard;

        vec3 baseN = normalize(vWorldNormal);
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        vec3 N = normalize(
          baseN + vec3(nSample.x * 0.36, nSample.y * 0.22, -nSample.y * 0.36) * ${isBack ? "0.18" : "1.0"}
        );

        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float baseNdv = clamp(abs(dot(baseN, V)), 0.0, 1.0);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);

        float hasActive = step(-0.5, uActiveDomain);
        float roundedDomain = floor(vDomainIndex + 0.5);
        float isDomainMatch = hasActive * (1.0 - step(0.25, abs(roundedDomain - uActiveDomain)));
        float domainHover = clamp(isDomainMatch * max(0.75, uHover), 0.0, 1.0) * diveVis;

        vec3 bronzeBright = mix(uPrimary, vec3(0.96, 0.68, 0.24), 0.42);
        vec3 plumBright = mix(uSecondary, vec3(0.72, 0.34, 0.96), 0.52);
        vec3 domainAccent = pickAccent(
          roundedDomain,
          plumBright,
          uTertiary,
          bronzeBright,
          plumBright,
          bronzeBright
        );

        // Continuous gossamer sulcal valley illumination + crisp major fissure core + 3D gyral shoulder rim
        float sulcalSoft = pow(smoothstep(0.34, 0.86, vSulcusDepth), 1.65);
        float sulcalCore = pow(smoothstep(0.68, 0.98, vSulcusDepth), 2.3);
        float maskArtery = smoothstep(0.45, 0.88, texture2D(uMaskMap, vUv).r);
        float sulcalFilament = sulcalSoft * 0.46 + sulcalCore * 0.72 + maskArtery * sulcalSoft * 0.22;
        float gyralCrown = 1.0 - smoothstep(0.28, 0.76, vSulcusDepth);
        float gyralRim = gyralCrown * pow(1.0 - baseNdv, 1.85);

        float pulseWave = 0.5 + 0.5 * sin(
          length(vLocalPos) * 2.8 - (1.0 - uReducedMotion) * uTime * 2.3
        );
        float pulseCrest = pow(pulseWave, 4.0);

        float drift = (1.0 - uReducedMotion) * uTime * 0.14;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);

        ${
          isBack
            ? /* glsl */ `
        // BackSide interior far glass wall: whisper-clear center (3.5% Dark / 7.5% Light) + Beer-Lambert rim depth
        float backFresnel = pow(1.0 - ndv, 2.8);
        vec3 beerBack = evalBeerLambertCrystalTint(uSecondary, uPrimary, 0.65, backFresnel, uIsLight);
        vec3 lightQuartzRim = mix(vec3(0.20, 0.11, 0.34), uPrimary * 0.68, 0.22);
        vec3 darkBackRim = mix(plumBright, uQuaternary, 0.36);

        vec3 backCol = mix(
          beerBack * 0.52 + darkBackRim * (backFresnel * 0.56 + env.y * 0.18),
          mix(beerBack * 0.72, lightQuartzRim, backFresnel * 0.65),
          uIsLight
        );
        backCol += mix(plumBright, bronzeBright, 0.35) * sulcalFilament * (0.20 + 0.24 * pulseCrest) * mix(1.0, 0.75, uIsLight);
        backCol += domainAccent * backFresnel * domainHover * 0.42;

        float backAlpha = clamp(
          (mix(0.035, 0.075, uIsLight) + backFresnel * mix(0.32, 0.36, uIsLight) + sulcalFilament * 0.16) * diveVis,
          0.0,
          0.44
        );
        if (backAlpha < 0.008) discard;
        gl_FragColor = vec4(backCol, backAlpha);
        `
            : /* glsl */ `
        // FrontSide outer cut-quartz crystal shell: zero diffuse wax, razor Fresnel contours, gyral shoulders & pinpoint diamond glints
        float fresnel = pow(1.0 - ndv, 3.4);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist * 0.38);

        vec3 Lkey = normalize(vec3(-0.48, 0.82, 0.56));
        vec3 Lrim = normalize(vec3(0.18, 0.65, -0.78));
        float keySpec = pow(max(0.0, dot(reflect(-Lkey, N), V)), 135.0);
        float rimSpec = pow(max(0.0, dot(reflect(-Lrim, N), V)), 90.0);
        float pinpointGlint = clamp(keySpec * 1.45 + rimSpec * 1.1 + pow(env.y, 2.2) * 0.85, 0.0, 1.8);

        vec3 beerFront = evalBeerLambertCrystalTint(uSecondary, uPrimary, 0.32, fresnel, uIsLight);
        vec3 darkRimCol = mix(plumBright, vec3(0.86, 0.88, 1.0), 0.38 + bevelGlint * 0.28);
        vec3 lightQuartzInk = mix(vec3(0.20, 0.11, 0.34), bronzeBright * 0.72, 0.20);

        vec3 darkSurface =
          beerFront * 0.18 +
          darkRimCol * (fresnel * 0.92 + bevelGlint * 0.64 + gyralRim * 0.38) +
          mix(vec3(1.18, 1.16, 1.28), bronzeBright, 0.25) * pinpointGlint * 1.18;
        vec3 lightSurface =
          mix(beerFront * 0.42, lightQuartzInk, clamp(fresnel * 0.78 + bevelGlint * 0.52 + gyralRim * 0.30, 0.0, 1.0)) +
          vec3(0.98, 0.96, 1.0) * pinpointGlint * 0.78;

        vec3 color = mix(darkSurface, lightSurface, uIsLight);

        float colorSel = smoothstep(
          0.2,
          0.8,
          0.5 + 0.5 * sin(vLocalPos.x * 2.4 + vLocalPos.z * 1.9 + vLocalPos.y * 1.7)
        );
        vec3 filamentHue = mix(
          mix(plumBright, bronzeBright, 0.26 + 0.38 * sulcalCore * colorSel),
          domainAccent,
          domainHover * 0.75
        );
        color += filamentHue * sulcalFilament * (0.38 + 0.42 * pulseCrest) * mix(1.0, 0.76, uIsLight) * (1.0 + domainHover * 0.85);
        color += domainAccent * (fresnel * 0.85 + bevelGlint * 0.45) * domainHover;

        float edgeLock = clamp(
          fresnel * 0.94 + bevelGlint * 0.72 + pinpointGlint * 0.65 + sulcalFilament * 0.46 + gyralRim * 0.30 + domainHover * 0.22,
          0.0,
          1.0
        );
        float troughAlpha = mix(0.055, 0.11, uIsLight);
        float alpha = clamp(mix(troughAlpha, 0.86, edgeLock) * diveVis, 0.0, 0.90);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(color, alpha);
        `
        }
      }
    `,
  };
}

// ── 2. Machined Semiconductor Armor Plates & Recessed Circular Gold Micro-Ports ─

export function createCyberArmorShaderParams(opts: {
  maskMap: Texture;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: false,
    depthWrite: true,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uActiveDomain: { value: -1 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uMaskMap: { value: opts.maskMap },
      uPrimary: { value: new Color(opts.palette.primary) },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uTertiary: { value: new Color(opts.palette.tertiary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aDomainIndex;
      attribute float aBevelMask;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vDomainIndex;
      varying float vBevelMask;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vDomainIndex = aDomainIndex;
        vBevelMask = aBevelMask;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}
      ${GLSL_PICK_ACCENT}
      ${GLSL_BRAIN_SCALE}
      ${GLSL_BAYER_DITHER}

      uniform float uTime;
      uniform float uHover;
      uniform float uActiveDomain;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform sampler2D uMaskMap;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;

      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vDomainIndex;
      varying float vBevelMask;

      void main() {
        float diveVis = 1.0 - smoothstep(0.18, 0.88, uDiveFade);
        if (diveVis < 0.015) discard;
        if (diveVis < 0.995 && diveVis <= bayer4x4(gl_FragCoord.xy)) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.4);

        float hasActive = step(-0.5, uActiveDomain);
        float roundedDomain = floor(vDomainIndex + 0.5);
        float isDomainMatch = hasActive * (1.0 - step(0.25, abs(roundedDomain - uActiveDomain)));
        float domainHover = clamp(isDomainMatch * max(0.75, uHover), 0.0, 1.0) * diveVis;

        float isGoldPort = step(vUv.y, -0.5);

        vec3 Lkey = normalize(vec3(-0.48, 0.82, 0.56));
        float keyDiff = max(0.0, dot(N, Lkey));
        float keySpec = pow(max(0.0, dot(reflect(-Lkey, N), V)), 34.0);
        float drift = (1.0 - uReducedMotion) * uTime * 0.14;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(N, fresnel, camDist * INV_BRAIN_SCALE);

        // Linear-space brushed titanium-bronze / satin-platinum armor distinct from dark cortex
        vec3 brushedDark = mix(
          vec3(0.016, 0.018, 0.025),
          vec3(0.085, 0.092, 0.118),
          keyDiff * 0.78 + env.x * 0.24
        );
        vec3 brushedLight = mix(
          vec3(0.36, 0.39, 0.46),
          vec3(0.72, 0.76, 0.82),
          keyDiff * 0.75 + env.x * 0.20
        );
        vec3 titaniumBody = mix(brushedDark, brushedLight, uIsLight);

        // Warm 22k bronze-titanium anodized alloy sheen + chamfered bevel highlights
        vec3 warmAlloy = mix(uQuaternary, mix(uPrimary, vec3(0.78, 0.56, 0.28), 0.5), 0.36);
        titaniumBody += warmAlloy * (keySpec * 0.38 + env.y * 0.14 + fresnel * 0.18);

        // Subtle semiconductor lithography micro-etch
        vec2 triUv = clamp(vec2(vUv.x, abs(vUv.y)), 0.0, 1.0);
        float microEtch = smoothstep(0.32, 0.82, texture2D(uMaskMap, triUv).g) * 0.08 * vBevelMask;
        titaniumBody += mix(uPrimary, uQuaternary, 0.5) * microEtch;

        // Precision machined longitudinal & transverse panel seam grooves
        float seamU = min(
          abs(vUv.x - 0.22),
          min(abs(vUv.x - 0.48), abs(vUv.x - 0.74))
        );
        float seamV = abs(vUv.y - 0.38);
        float seamDist = min(seamU, seamV * 0.85);
        float panelSeam = (1.0 - smoothstep(0.004, 0.015, seamDist)) * vBevelMask * step(-0.1, vUv.y);
        titaniumBody *= mix(1.0, 0.22, panelSeam);

        // Crisp 45° chamfered armor border rim (1.0 - vBevelMask)
        float chamferMask = 1.0 - smoothstep(0.25, 0.75, vBevelMask);
        titaniumBody += mix(warmAlloy, vec3(0.68), 0.42) * chamferMask * (0.18 + 0.26 * fresnel + bevelGlint * 0.32);
        titaniumBody += vec3(0.55) * bevelGlint * 0.14;

        // Warm 22k gold optical pinpoints inside circular cheek/mastoid sensor ports (vUv.y < -0.5)
        vec3 portGold = mix(uPrimary, vec3(1.18, 0.90, 0.42), 0.55) * (0.82 + 0.28 * sin(uTime * 2.4 + vLocalPos.z * 3.0));
        vec3 finalMetal = mix(titaniumBody, portGold, isGoldPort * 0.92);

        vec3 domainAccent = pickAccent(roundedDomain, uSecondary, uTertiary, uPrimary, uSecondary, uPrimary);
        finalMetal += domainAccent * fresnel * domainHover * 0.42;

        gl_FragColor = vec4(min(finalMetal, mix(vec3(1.24), vec3(1.04), uIsLight)), 1.0);
      }
    `,
  };
}

// ── 3. Two-Pass Clear Smoked-Quartz Striated 3D Cerebellum ─────────────────

export function createCerebellumCrystalShaderParams(opts: {
  palette: ResolvedThemePalette;
  pass: "back" | "front";
}): ShaderMaterialParameters {
  const isBack = opts.pass === "back";
  return {
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: isBack ? BackSide : FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uPrimary: { value: new Color(opts.palette.primary) },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aSulcusDepth;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vSulcusDepth;

      void main() {
        vLocalPos = position;
        vSulcusDepth = aSulcusDepth;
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
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uQuaternary;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vSulcusDepth;

      void main() {
        float diveVis = 1.0 - smoothstep(0.18, 0.88, uDiveFade);
        if (diveVis < 0.015) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, ${isBack ? "2.8" : "3.3"});

        float drift = (1.0 - uReducedMotion) * uTime * 0.14;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist * 0.38);

        vec3 bronzeBright = mix(uPrimary, vec3(0.95, 0.66, 0.28), 0.42);
        vec3 plumBright = mix(uSecondary, vec3(0.74, 0.36, 0.96), 0.52);
        vec3 cereCrystal = evalBeerLambertCrystalTint(uSecondary, uPrimary, 0.46, fresnel, uIsLight);
        float foliaEdge = pow(smoothstep(0.48, 0.94, vSulcusDepth), 2.0);
        float pulse = pow(0.5 + 0.5 * sin(vLocalPos.y * 8.0 - (1.0 - uReducedMotion) * uTime * 2.2), 3.5);

        ${
          isBack
            ? /* glsl */ `
        vec3 col = mix(
          cereCrystal * 0.55 + mix(plumBright, uQuaternary, 0.35) * fresnel * 0.48,
          mix(cereCrystal * 0.72, vec3(0.20, 0.11, 0.34), fresnel * 0.62),
          uIsLight
        );
        col += mix(bronzeBright, plumBright, 0.5) * foliaEdge * 0.22;
        float alpha = clamp((mix(0.035, 0.075, uIsLight) + fresnel * 0.32 + foliaEdge * 0.14) * diveVis, 0.0, 0.42);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
        `
            : /* glsl */ `
        vec3 Lkey = normalize(vec3(-0.48, 0.82, 0.56));
        float keySpec = pow(max(0.0, dot(reflect(-Lkey, N), V)), 120.0);
        vec3 rimTint = mix(plumBright, vec3(0.88, 0.90, 1.0), 0.35);
        vec3 lightInk = mix(vec3(0.20, 0.11, 0.34), bronzeBright * 0.72, 0.22);

        vec3 darkCol = cereCrystal * 0.20 + rimTint * (fresnel * 0.88 + bevelGlint * 0.55) + vec3(1.18) * (keySpec * 1.15 + pow(env.y, 2.2) * 0.75);
        vec3 lightCol = mix(cereCrystal * 0.45, lightInk, clamp(fresnel * 0.78 + bevelGlint * 0.48, 0.0, 1.0)) + vec3(0.95) * keySpec * 0.65;
        vec3 color = mix(darkCol, lightCol, uIsLight);
        color += mix(bronzeBright, plumBright, 0.5 + 0.5 * sin(vLocalPos.x * 2.0)) * foliaEdge * (0.28 + 0.38 * pulse) * mix(1.0, 0.75, uIsLight) * (1.0 + uHover * 0.45);

        float edgeLock = clamp(fresnel * 0.90 + bevelGlint * 0.62 + foliaEdge * 0.42, 0.0, 1.0);
        float alpha = clamp(mix(mix(0.05, 0.10, uIsLight), 0.84, edgeLock) * diveVis, 0.0, 0.88);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(color, alpha);
        `
        }
      }
    `,
  };
}

// ── 4. Bioluminescent Descending Ventral Strings of Light ──────────────────

export function createVentralLightStringShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: palette.isLight ? NormalBlending : AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uCollateralFlash: { value: 0 },
      uCollateralEnergy: { value: 0.35 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uQuaternary: { value: new Color(palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aStrandHash;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vStrandHash;

      void main() {
        vUv = uv;
        vStrandHash = aStrandHash;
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
      uniform float uReducedMotion;
      uniform float uCollateralFlash;
      uniform float uCollateralEnergy;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uQuaternary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vStrandHash;

      void main() {
        float vis = 1.0 - smoothstep(0.15, 0.82, uDiveFade);
        if (vis < 0.008) discard;

        // Taper smoothly into the black-opal void at the trailing bottom tip (vUv.x -> 1.0)
        float tipFade = smoothstep(1.0, 0.64, vUv.x) * smoothstep(0.0, 0.05, vUv.x);
        if (tipFade < 0.008) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float core = pow(ndv, 1.25);
        float rim = pow(1.0 - ndv, 2.0);

        float phase = (1.0 - uReducedMotion) * uTime * 2.1;
        float flow = 0.5 + 0.5 * sin(vUv.x * 9.0 - phase + vStrandHash * 6.28318);
        float voiceBoost = (1.0 - uReducedMotion) * clamp(uCollateralFlash, 0.0, 1.0);
        float crest = clamp(pow(flow, 4.0) * (0.72 + uCollateralEnergy * 0.45) + voiceBoost * 0.42, 0.0, 1.35);

        vec3 goldStrand = mix(uPrimary, vec3(1.05, 0.80, 0.38), 0.35);
        vec3 violetOpal = mix(mix(uSecondary, vec3(0.72, 0.38, 0.98), 0.45), uQuaternary, 0.42);
        vec3 baseTint = mix(goldStrand, violetOpal, smoothstep(0.25, 0.78, fract(vStrandHash * 3.7 + vUv.x * 0.25)));

        vec3 darkGlow = mix(baseTint * 0.88, vec3(1.26, 1.06, 0.78), min(1.0, crest * 0.48)) * (0.58 + 0.50 * core + 0.18 * rim + voiceBoost * 0.26);
        vec3 lightInk = mix(baseTint * 0.68, baseTint * 0.94, min(1.0, crest * 0.42)) * (0.56 + 0.42 * core + voiceBoost * 0.20);
        vec3 finalColor = mix(darkGlow, lightInk, uIsLight);

        float alpha = clamp((0.34 + 0.46 * core + 0.22 * crest + voiceBoost * 0.14) * tipFade * mix(1.0, 0.82, uIsLight) * vis, 0.0, 0.94);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

// ── 5. Recessed Thalamus Star-Core + Jewel Facets (Inside Midline Fissure) ─

export function createThalamusInnerCoreShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: false,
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
      uQuaternary: { value: new Color(palette.quaternary) },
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
      ${GLSL_BRAIN_SCALE}
      ${GLSL_BAYER_DITHER}

      uniform float uTime;
      uniform float uHoverBoost;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uQuaternary;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        float vis = 1.0 - smoothstep(0.08, 0.92, uDiveFade);
        if (vis < 0.02) discard;
        if (vis < 0.995 && vis <= bayer4x4(gl_FragCoord.xy)) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.4);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevel = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist * INV_BRAIN_SCALE);

        float pulse = 0.82 + 0.18 * sin((1.0 - uReducedMotion) * uTime * 2.6);
        float r = length(vLocalPos.xz);
        float star = exp(-r * 8.5);
        vec3 bronzeMetal = tintAnodizedLiquidMetal(
          uPrimary,
          uQuaternary,
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        vec3 coreColor =
          bronzeMetal * 0.82 +
          mix(uSecondary, uPrimary, 0.55) * fresnel * 0.65 +
          mix(uPrimary * 1.15, vec3(1.24, 0.96, 0.48), 0.45) * star * pulse * (0.72 + uHoverBoost * 0.35) +
          vec3(1.15) * bevel * 0.38;

        gl_FragColor = vec4(min(coreColor, mix(vec3(1.24), vec3(0.95), uIsLight)), 1.0);
      }
    `,
  };
}

export function createCentralCoreShaderParams(
  palette: ResolvedThemePalette,
  pass: "back" | "front" = "front"
): ShaderMaterialParameters {
  const isBack = pass === "back";
  return {
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: isBack ? BackSide : FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHoverBoost: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uIsBackSide: { value: isBack ? 1 : 0 },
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
      ${GLSL_BRAIN_SCALE}

      uniform float uTime;
      uniform float uHoverBoost;
      uniform float uDiveFade;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uIsBackSide;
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
        float vis = 1.0 - smoothstep(0.15, 0.92, uDiveFade);
        if (vis < 0.008) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.0);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist * INV_BRAIN_SCALE);

        vec3 beerTint = evalBeerLambertCrystalTint(
          uPrimary,
          uSecondary,
          0.42 + fresnel * 0.85,
          fresnel,
          uIsLight
        );

        if (uIsBackSide > 0.5) {
          vec3 backColor = beerTint * 0.88 + mix(uSecondary, uPrimary, 0.4) * fresnel * 0.36 + vec3(0.95) * bevelGlint * 0.25;
          float backAlpha = computeCrystalShellAlpha(env.y, fresnel, bevelGlint, 0.16, 0.22, 1.0, uIsLight, vis);
          if (backAlpha < 0.006) discard;
          gl_FragColor = vec4(backColor, backAlpha);
          return;
        }

        vec2 offR;
        vec2 offG;
        vec2 offB;
        computeCauchyRefractOffsets(V, N, offR, offG, offB);
        float dR = (abs(vLocalPos.x + offR.x * 0.045) / 0.44 + abs(vLocalPos.z + offR.y * 0.045) / 0.46);
        float dG = (abs(vLocalPos.x + offG.x * 0.045) / 0.44 + abs(vLocalPos.z + offG.y * 0.045) / 0.46);
        float dB = (abs(vLocalPos.x + offB.x * 0.045) / 0.44 + abs(vLocalPos.z + offB.y * 0.045) / 0.46);

        float etchZone = smoothstep(0.16, 0.36, dG) * smoothstep(1.02, 0.55, dG);
        float gridR = 1.0 - smoothstep(0.0, 0.075, abs(fract(dR * 3.2) - 0.5));
        float gridG = 1.0 - smoothstep(0.0, 0.075, abs(fract(dG * 3.2) - 0.5));
        float gridB = 1.0 - smoothstep(0.0, 0.075, abs(fract(dB * 3.2) - 0.5));
        vec3 cauchyEtch = vec3(gridR * 1.15, gridG, gridB * 1.2) * etchZone * mix(uPrimary, uSecondary, fresnel) * 0.55;

        vec3 liquidCrown = tintAnodizedLiquidMetal(
          mix(uPrimary, uSecondary, 0.35),
          uQuaternary,
          env.x,
          env.y,
          fresnel,
          uIsLight
        );
        vec3 specularBevel = mix(uPrimary, vec3(1.22, 1.18, 1.26), 0.62) * bevelGlint * (0.58 + uHoverBoost * 0.3);
        vec3 rawColor = beerTint * 0.48 + liquidCrown * 0.64 + cauchyEtch + specularBevel;
        vec3 finalColor = min(rawColor, mix(vec3(1.24), vec3(1.02), uIsLight));

        float alpha = computeCrystalShellAlpha(
          env.y,
          fresnel,
          bevelGlint,
          0.14,
          0.20,
          0.0,
          uIsLight,
          vis
        );
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

// ── 6. Sparse Synaptic Glint Points Along Sulcal Valleys & Light-Strings ───

export function createCloudConstellationPointShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: palette.isLight ? NormalBlending : AdditiveBlending,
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

        float phaseWave = sin(aGyriPhase * 6.2831853 - uTime * 2.1 + aCoreProximity * 3.1);
        vPulse = 0.68 + 0.32 * phaseWave;

        float hasActive = step(-0.5, uActiveDomain);
        float isMatch = 1.0 - step(0.25, abs(aDomainIndex - uActiveDomain));
        vDomainBoost = mix(1.0, mix(0.55, 1.55, isMatch), hasActive);

        vec3 pos = position;
        pos.y += sin(uTime * 1.5 + aGyriPhase * 6.2831853) * 0.015;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float baseSize = mix(7.0, 11.5, aCoreProximity) * aScale * vPulse * mix(1.0, 1.24, hasActive * isMatch);
        gl_PointSize = clamp((baseSize * uPixelRatio) / max(1.0, -mvPosition.z), 1.2, 4.6);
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

        float halo = smoothstep(0.5, 0.08, d);
        float core = smoothstep(0.22, 0.0, d);

        vec3 plumBright = mix(uSecondary, vec3(0.76, 0.36, 0.98), 0.45);
        vec3 domainAccent = pickAccent(vAccentIndex, uPrimary, plumBright, uTertiary, uQuaternary, uQuinary);
        vec3 baseColor = mix(mix(uPrimary, plumBright, vCoreProximity), domainAccent, 0.52);

        vec3 hdrColor = min(mix(baseColor * 1.04, baseColor * 1.22, core * 0.4) * vDomainBoost, vec3(1.12));
        vec3 finalColor = mix(hdrColor, baseColor * 0.56, uIsLight);

        float alpha = clamp(halo * vPulse * mix(0.46, 0.54, uIsLight) * min(1.15, vDomainBoost), 0.0, 0.65) * mix(1.0, 0.0, smoothstep(0.15, 0.88, uDiveFade));
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}
