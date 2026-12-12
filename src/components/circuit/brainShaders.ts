// ── Cyber-Brain v3 Crystal-Neural Shaders & Live CSS Theme Bridge ──────────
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

const GLSL_PICK_ACCENT = /* glsl */ `
vec3 pickAccent(float idx, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {
  if (idx < 0.5) return c0;
  if (idx < 1.5) return c1;
  if (idx < 2.5) return c2;
  if (idx < 3.5) return c3;
  return c4;
}
`;

// ── 1. Bucket 3: Translucent Smoked-Black-Opal Crystal Hemispheres ──────────

export function createCorticalDieShaderParams(opts: {
  albedoMap: Texture;
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uActiveDomain: { value: -1 },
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
      attribute float aSulcusDepth;
      attribute float aDomainIndex;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldTangentX;
      varying vec3 vWorldTangentY;
      varying float vCapMask;
      varying float vSulcusDepth;
      varying float vDomainIndex;

      void main() {
        vUv = uv;
        vCapMask = aCapMask;
        vSulcusDepth = aSulcusDepth;
        vDomainIndex = aDomainIndex;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        mat3 nMat = mat3(modelMatrix);
        vWorldNormal = normalize(nMat * normal);
        vWorldTangentX = normalize(nMat * vec3(1.0, 0.0, 0.0));
        vWorldTangentY = normalize(nMat * vec3(0.0, 1.0, 0.0));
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
      varying vec3 vWorldTangentX;
      varying vec3 vWorldTangentY;
      varying float vCapMask;
      varying float vSulcusDepth;
      varying float vDomainIndex;

      void main() {
        float diveVis = 1.0 - smoothstep(0.15, 0.96, uDiveFade);
        if (diveVis < 0.008) discard;

        float topCapMask = smoothstep(0.35, 0.85, vCapMask);
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;

        // Transform tangent-space Sobel normal into world space (tracks rootGroup pointer tilt)
        vec3 perturbedN = normalize(
          vWorldNormal + (vWorldTangentX * nSample.x + vWorldTangentY * nSample.y) * 0.92 * topCapMask
        );

        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 viewDir = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(perturbedN, viewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.2);

        float hasActive = step(-0.5, uActiveDomain);
        float roundedDomain = floor(vDomainIndex + 0.5);
        float isDomainMatch = hasActive * (1.0 - step(0.25, abs(roundedDomain - uActiveDomain)));
        float domainHover = clamp(isDomainMatch * max(0.75, uHover), 0.0, 1.0);

        // Unified smoked Black-Opal & liquid-amber resting crystal tone; domain color flares smoothly on hover
        vec3 restingCrystal = mix(uSecondary * 0.82, uPrimary * 0.94, 0.34 + 0.16 * sin(vWorldPos.z * 0.45 + abs(vWorldPos.x) * 0.35));
        vec3 domainAccent = pickAccent(roundedDomain, uSecondary, uTertiary, uPrimary, uSecondary, uPrimary);
        vec3 activeTint = mix(restingCrystal, domainAccent, domainHover * 0.78);

        float coreDist = length(vec2(vWorldPos.x, vWorldPos.z + 0.04));
        float radialNorm = clamp(coreDist / 3.4, 0.0, 1.0);
        float fissureWallAtten = smoothstep(0.22, 0.68, abs(vWorldPos.x)) * 0.72 + 0.28;

        // Studio Liquid-Crystal reflection rig + curvature glints
        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec3 R = reflect(-viewDir, perturbedN);
        vec2 env = evalStudioLiquidEnv(R, drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist) * 0.58;

        vec3 liquidRibbon = tintAnodizedLiquidMetal(
          mix(activeTint, uPrimary, 0.32),
          uQuaternary,
          env.x * (0.34 + 0.66 * topCapMask) * fissureWallAtten,
          env.y * topCapMask * fissureWallAtten,
          fresnel,
          uIsLight
        );

        // Sulcal cavity ambient occlusion (0.45 in deep sulci -> 1.0 on gyral crowns)
        float sulcalAO = mix(1.0, 0.45, smoothstep(0.10, 0.92, vSulcusDepth));
        vec4 albedoSample = texture2D(uAlbedoMap, vUv);
        float gyriLum = dot(albedoSample.rgb, vec3(0.299, 0.587, 0.114));

        // Beer-Lambert smoked Black-Opal filtration (deepened in sulci; jewel mineral ink in Light mode)
        vec3 beerTint = evalBeerLambertCrystalTint(
          mix(uSecondary, activeTint, 0.48 + domainHover * 0.42),
          uTertiary,
          0.36 + vSulcusDepth * 0.85,
          fresnel,
          uIsLight
        );

        // Cauchy RGB dispersion across internal 45° arterial lithography (4 total tex reads: albedo, normal, maskR, maskB)
        vec2 offR;
        vec2 offG;
        vec2 offB;
        computeCauchyRefractOffsets(viewDir, perturbedN, offR, offG, offB);
        vec3 maskR = texture2D(uMaskMap, clamp(vUv + offR * 0.022 * topCapMask, 0.0, 1.0)).rgb;
        vec3 maskB = texture2D(uMaskMap, clamp(vUv + offB * 0.022 * topCapMask, 0.0, 1.0)).rgb;

        float arteryR = smoothstep(0.20, 0.70, maskR.r) * topCapMask;
        float arteryB = smoothstep(0.20, 0.70, maskB.r) * topCapMask;
        float arteryMid = (arteryR + arteryB) * 0.5;
        float pinpointSpark = smoothstep(0.56, 0.95, max(maskR.b, maskB.b)) * topCapMask * smoothstep(0.45, 0.82, coreDist);

        vec3 forestBright = vec3(0.290, 0.871, 0.502);
        vec3 arteryBase = mix(
          mix(uPrimary, mix(uTertiary, forestBright, 0.42), smoothstep(0.2, 0.75, radialNorm)),
          activeTint,
          0.45 + domainHover * 0.45
        );
        // Subtle chromatic dispersion along refracted arterial ridges
        vec3 cauchyArtery = vec3(
          arteryR * arteryBase.r * 1.15,
          arteryMid * arteryBase.g,
          arteryB * mix(arteryBase.b, uSecondary.b, 0.35) * 1.15
        );

        float wave = 0.5 + 0.5 * sin(coreDist * 3.6 - (1.0 - uReducedMotion) * uTime * 2.6 + vWorldPos.x * 0.65);
        float pulseCrest = pow(wave, 4.0);
        float emissiveGain = mix(0.96, 0.72, uIsLight) * (1.0 + domainHover * 0.75);

        vec3 arteryGlow =
          cauchyArtery * (0.58 + pulseCrest * 0.82) * emissiveGain +
          mix(arteryBase, vec3(1.18), 0.34) * pinpointSpark * (0.72 + pulseCrest * 0.65) * emissiveGain;

        vec3 darkBody =
          beerTint * (0.65 + gyriLum * 0.55) * sulcalAO +
          liquidRibbon * (0.52 + 0.24 * topCapMask + domainHover * 0.28) +
          mix(uTertiary, activeTint, 0.5) * fresnel * (0.28 + domainHover * 0.46) +
          mix(activeTint, vec3(1.22), 0.52) * bevelGlint * (0.48 + domainHover * 0.38);

        vec3 lightBody =
          beerTint * (0.82 + 0.18 * gyriLum) * sulcalAO +
          liquidRibbon * (0.46 + 0.20 * topCapMask) +
          mix(uSecondary, activeTint, 0.45) * fresnel * (0.34 + domainHover * 0.35) +
          mix(activeTint, vec3(1.06), 0.35) * bevelGlint * 0.42;

        vec3 crystalColor = mix(darkBody, lightBody, uIsLight) + arteryGlow;

        // 0.26–0.34 gyral crowns (revealing endocranium & callosal arches) -> 0.54–0.64 sulcal valleys
        float troughDark = mix(0.26, 0.56, smoothstep(0.08, 0.90, vSulcusDepth));
        float troughLight = mix(0.32, 0.64, smoothstep(0.08, 0.90, vSulcusDepth));
        float shellAlpha = computeCrystalShellAlpha(
          env.y * topCapMask,
          fresnel,
          bevelGlint,
          troughDark,
          troughLight,
          0.0,
          uIsLight,
          diveVis
        );
        float finalAlpha = clamp(
          shellAlpha + arteryMid * 0.16 * diveVis + domainHover * 0.12 * diveVis,
          0.0,
          0.96
        );
        if (finalAlpha < 0.008) discard;

        gl_FragColor = vec4(crystalColor, finalAlpha);
      }
    `,
  };
}

// ── 2. Bucket 2: Tucked Bilateral Cerebellum Crystal Shell ─────────────────

export function createCerebellumCrystalShaderParams(opts: {
  maskMap: Texture;
  normalMap: Texture;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uDiveFade: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uMaskMap: { value: opts.maskMap },
      uNormalMap: { value: opts.normalMap },
      uPrimary: { value: new Color(opts.palette.primary) },
      uSecondary: { value: new Color(opts.palette.secondary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aCapMask;
      attribute float aSulcusDepth;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vCapMask;
      varying float vSulcusDepth;

      void main() {
        vUv = uv;
        vCapMask = aCapMask;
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
      uniform sampler2D uMaskMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uQuaternary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vCapMask;
      varying float vSulcusDepth;

      void main() {
        float diveVis = 1.0 - smoothstep(0.15, 0.96, uDiveFade);
        if (diveVis < 0.008) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.0);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist) * 0.55;

        vec3 cerebellarCrystal = mix(uSecondary * 0.74, uPrimary * 0.88, 0.28);
        vec3 liquid = tintAnodizedLiquidMetal(
          cerebellarCrystal,
          uQuaternary,
          env.x * 0.74,
          env.y * 0.72,
          fresnel,
          uIsLight
        );
        vec3 beerTint = evalBeerLambertCrystalTint(
          uSecondary,
          uPrimary,
          0.56 + vSulcusDepth * 0.72,
          fresnel,
          uIsLight
        );

        float foliaMask = smoothstep(0.22, 0.72, texture2D(uMaskMap, vUv).r) * smoothstep(0.35, 0.85, vCapMask);
        float foliaAO = mix(0.88, 0.36, vSulcusDepth);
        float pulse = pow(0.5 + 0.5 * sin(vWorldPos.z * 3.5 - (1.0 - uReducedMotion) * uTime * 2.5), 3.0);

        vec3 color =
          beerTint * foliaAO +
          liquid * (0.42 + uHover * 0.25) +
          mix(uPrimary, uSecondary, 0.38) * foliaMask * (0.38 + pulse * 0.54) * mix(1.0, 0.72, uIsLight) * (1.0 + uHover * 0.5) +
          mix(uSecondary, vec3(1.12), 0.42) * bevelGlint;

        float alpha = computeCrystalShellAlpha(
          env.y,
          fresnel,
          bevelGlint,
          0.26 + vSulcusDepth * 0.20,
          0.32 + vSulcusDepth * 0.22,
          0.0,
          uIsLight,
          diveVis
        );
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

// ── 3. Bucket 0 Inset Thalamus Star-Core + Bucket 2/3 Crystal Facet Gem ────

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
        if (vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.4);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevel = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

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
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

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

        // FrontSide jewel pass with Cauchy RGB dispersion across crystal crown facets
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
        vec3 specularBevel = mix(uPrimary, vec3(1.42, 1.38, 1.48), 0.65) * bevelGlint * (0.72 + uHoverBoost * 0.32);
        vec3 rawColor = beerTint * 0.48 + liquidCrown * 0.72 + cauchyEtch + specularBevel;
        vec3 finalColor = min(rawColor, mix(vec3(1.42), vec3(1.08), uIsLight));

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

// ── 4. Split-Hemisphere Fresnel Smoked-Quartz Glass Interposer Shader ──────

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
        float alpha = clamp((baseAlpha + fresnel * 0.34 + env.y * 0.16 + busMask * 0.36 + sparkPin * 0.28) * delamVis, 0.0, 0.78) * mix(1.0, 0.0, smoothstep(0.15, 0.96, uDiveFade));
        if (alpha < 0.006) discard;

        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

// ── 5. Bucket 1 Delam-Gated TSV Optical Waveguides & Bucket 4 Packets ──────

export function createTsvWaveguideShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: palette.isLight ? NormalBlending : AdditiveBlending,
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
        // Strictly gated to uDelam > 0.04 (zero needles at Hero scroll = 0)
        float delamGain = smoothstep(0.04, 0.36, clamp(uDelam, 0.0, 1.0));
        if (delamGain < 0.005) discard;

        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.45), uQuaternary, uQuinary);
        float endGlow =
          exp(-vAlong * 10.0) * 0.72 +
          exp(-(1.0 - vAlong) * 9.0) * 0.65 +
          0.15;
        float shimmer = 0.85 + 0.15 * sin(vAlong * 14.0 - uTime * 3.2 + vAccentIndex * 1.7);
        float alpha = clamp(endGlow * shimmer * mix(0.38, 0.68, uIsLight) * delamGain, 0.0, 0.68) * mix(1.0, 0.0, smoothstep(0.15, 0.96, uDiveFade));
        if (alpha < 0.006) discard;

        gl_FragColor = vec4(accent * mix(1.08, 0.62, uIsLight), alpha);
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
    blending: palette.isLight ? NormalBlending : AdditiveBlending,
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
        float delamGain = smoothstep(0.04, 0.36, clamp(uDelam, 0.0, 1.0));
        if (delamGain < 0.005) discard;

        vec3 accent = pickAccent(vAccentIndex, uPrimary, uSecondary, mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.45), uQuaternary, uQuinary);
        float wake = pow(clamp(vCoreMix, 0.0, 1.0), 1.6);
        float nose = smoothstep(0.65, 0.96, vCoreMix);
        float beatBoost = 1.0 + uBeatFlash * 0.28;
        vec3 hdrCore = mix(accent * 1.24, vec3(1.22), nose * 0.45) * beatBoost;
        vec3 lightCore = mix(accent * 0.68, accent * 1.08, nose * 0.36) * (1.0 + uBeatFlash * 0.14);
        vec3 finalColor = mix(hdrCore, lightCore, uIsLight);
        float alpha = vAlpha * (0.42 + 0.55 * wake) * delamGain * mix(0.92, 0.88, uIsLight) * mix(1.0, 0.0, smoothstep(0.15, 0.96, uDiveFade));
        if (alpha < 0.006) discard;

        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

// ── 6. Bucket 4 Split-Hemisphere Canopy & Sparse Jewel Gyri Glints ─────────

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
        float alpha = clamp(tex.a * (0.48 + rim * 0.22) * delamGain * 0.7 * mix(1.0, 0.85, uIsLight), 0.0, 0.65) * mix(1.0, 0.0, smoothstep(0.15, 0.96, uDiveFade));
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  };
}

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

        float phaseWave = sin(aGyriPhase * 6.2831853 - uTime * 2.3 + aCoreProximity * 3.1);
        vPulse = 0.74 + 0.26 * phaseWave;

        float hasActive = step(-0.5, uActiveDomain);
        float isMatch = 1.0 - step(0.25, abs(aDomainIndex - uActiveDomain));
        vDomainBoost = mix(1.0, mix(0.55, 1.65, isMatch), hasActive);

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

        vec3 forestBright = vec3(0.290, 0.871, 0.502);
        vec3 outerEmerald = mix(uTertiary, forestBright, 0.58) * 1.12;
        vec3 midViolet = uSecondary * 1.28;
        vec3 bronzeCore = mix(uPrimary * 1.18, uQuinary, 0.3);
        vec3 domainAccent = pickAccent(vAccentIndex, uPrimary, uSecondary, mix(uTertiary, forestBright, 0.52), uQuaternary, uQuinary);

        vec3 spectral = mix(outerEmerald, midViolet, smoothstep(0.18, 0.52, vCoreProximity));
        spectral = mix(spectral, bronzeCore, smoothstep(0.52, 0.85, vCoreProximity));

        float domainMix = clamp((vDomainBoost - 1.0) * 1.1 + 0.25, 0.0, 0.82);
        vec3 baseColor = mix(spectral, domainAccent * 1.16, domainMix);

        vec3 hdrColor = min(mix(baseColor * 1.08, baseColor * 1.26, core * 0.45) * vDomainBoost, vec3(1.08));
        vec3 finalColor = mix(hdrColor, baseColor * 0.58, uIsLight);

        float alpha = clamp(halo * vPulse * mix(0.62, 0.76, uIsLight) * min(1.15, vDomainBoost), 0.0, 0.78) * mix(1.0, 0.0, smoothstep(0.15, 0.96, uDiveFade));
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

// ── 7. Bucket 0 Opaque Sub-Cortical Endocranium, Callosal Arches & Core ─────

export function createEndocraniumShaderParams(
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
        float vis = 1.0 - smoothstep(0.08, 0.95, uDiveFade);
        if (vis < 0.02) discard;
        if (vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(0.0, dot(N, normalize(vec3(0.36, 0.84, 0.52))));
        float fresnel = pow(1.0 - max(0.0, abs(dot(N, V))), 2.6);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float cleftGate = smoothstep(0.45, 1.35, length(vWorldPos.xz));
        vec3 terraceAlloy = tintAnodizedLiquidMetal(
          mix(uSecondary, uTertiary, 0.35),
          uSecondary * 0.65,
          env.x * 0.48 * cleftGate,
          env.y * 0.36 * cleftGate,
          fresnel,
          uIsLight
        );

        // Stepped dark silicon terrace visible beneath translucent crystal hemispheres
        float r = length(vLocalPos.xz);
        float terraceBand = 1.0 - smoothstep(0.0, 0.08, abs(fract(vWorldPos.y * 4.5) - 0.5));
        float busX = 1.0 - smoothstep(0.0, 0.055, abs(fract(vWorldPos.x * 3.8 + vWorldPos.z * 3.8) - 0.5));
        float busZ = 1.0 - smoothstep(0.0, 0.055, abs(fract(vWorldPos.x * 3.8 - vWorldPos.z * 3.8) - 0.5));
        float wave = 0.5 + 0.5 * sin(r * 4.2 - (1.0 - uReducedMotion) * uTime * 2.4);

        vec3 darkBody = mix(vec3(0.010, 0.008, 0.018), uBoard * 0.58 + uSurface * 0.18, 0.55);
        vec3 lightBody = vec3(0.08, 0.09, 0.14);
        vec3 base = mix(darkBody, lightBody, uIsLight) * (0.36 + ndl * 0.52) + terraceAlloy * 0.24;

        vec3 forestMid = mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.35);
        vec3 traceGlow =
          uSecondary * 0.34 * terraceBand +
          uPrimary * 0.26 * busX * (0.45 + 0.55 * wave) +
          forestMid * 0.24 * busZ * (0.4 + 0.6 * (1.0 - wave));

        vec3 rim = mix(forestMid, uSecondary * 1.25, 0.55) * fresnel * (0.32 + uHoverBoost * 0.28);
        vec3 color = base + traceGlow * mix(1.08, 0.95, uIsLight) + rim;

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  };
}

export function createPhotonicRibShaderParams(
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
        float vis = 1.0 - smoothstep(0.08, 0.95, uDiveFade);
        if (vis < 0.02) discard;
        if (vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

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
        vec3 darkConduit = liquidRib * 0.72 + ribColor * (0.42 + pulse * 0.56 + fresnel * 0.48) + vec3(1.12) * bevelGlint * 0.35;
        vec3 color = darkConduit * (1.0 + uHoverBoost * 0.25) * mix(1.0, 0.88, uIsLight);
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  };
}

// ── 8. Bucket 1 Valley-Hugging Sulcal Light-Filaments ──────────────────────

export function createSulcalFilamentShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    blending: palette.isLight ? NormalBlending : AdditiveBlending,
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

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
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

      void main() {
        float vis = 1.0 - smoothstep(0.15, 0.96, uDiveFade);
        if (vis < 0.008) discard;

        float phase = (1.0 - uReducedMotion) * uTime * 2.6;
        float pulse = pow(0.5 + 0.5 * sin(vUv.x * 16.0 - phase + abs(vWorldPos.x)), 4.0);
        float band = fract(abs(vWorldPos.z) * 0.25 + abs(vWorldPos.x) * 0.18);
        vec3 col = mix(uSecondary, uPrimary, smoothstep(0.2, 0.65, band));
        col = mix(col, uTertiary, smoothstep(0.65, 0.95, band));

        vec3 finalCol = mix(col * (0.72 + pulse * 0.68), col * 0.68, uIsLight) * (1.0 + uHoverBoost * 0.35);
        float alpha = clamp((0.36 + pulse * 0.34) * mix(1.0, 0.85, uIsLight), 0.0, 0.74) * vis;
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  };
}
