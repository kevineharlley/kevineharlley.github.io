// ── High-Craft Silicon-Neuron PBR/GLSL Shaders ───────────────────────────
// Named `three` imports only. Zero dynamic PointLights.
// Combines baked 512x512 RGB lithography masks + Sobel tangent-space normal
// perturbation, thin-film silicon wafer iridescence, two-tone SMD/BGA metallic
// speculars, hybrid 45° PCB-to-optical ribbons, machined musical step-rings,
// comet-tailed photon solitons, and structured backplane lattice shaders.

import {
  AdditiveBlending,
  BackSide,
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

const GLSL_SUBPART_RESPONSE = /* glsl */ `
vec2 evalSubPartResponse(
  float subPartId,
  float activeSubPart,
  float subPartFocus,
  float subPartCount,
  float time,
  float reducedMotion
) {
  if (subPartId < -0.25) {
    return vec2(1.0, 0.0);
  }
  float subMatch = exp(-pow((subPartId - activeSubPart) / 0.38, 2.0)) * step(-0.25, activeSubPart);
  float idleRipple = 0.5 + 0.5 * sin(
    (1.0 - reducedMotion) * time * 1.6 - subPartId * (6.28318 / max(1.0, subPartCount))
  );
  float dimFactor = mix(1.0, 0.46, subPartFocus * (1.0 - subMatch));
  float breathFactor = mix(1.0, 0.78 + 0.38 * idleRipple, 1.0 - subPartFocus * 0.65);
  float activeBoost = 1.0 + subMatch * subPartFocus * 0.72;
  return vec2(dimFactor * breathFactor * activeBoost, subMatch);
}
`;

const PACKAGE_VERTEX_SHADER = /* glsl */ `
  attribute float aSubPartId;

  varying vec2 vUv;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalNormal;
  varying float vSubPartId;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vLocalNormal = normal;
    vSubPartId = aSubPartId;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

function buildPackageUniforms(opts: {
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  secondaryHex: string;
  palette: ResolvedThemePalette;
  strataMode?: boolean;
}) {
  return {
    uTime: { value: 0 },
    uHover: { value: 0 },
    uBurst: { value: 0 },
    uFocus: { value: 0 },
    uReveal: { value: 0 },
    uNodeReveal: { value: 0 },
    uIsLight: { value: opts.palette.isLight ? 1 : 0 },
    uReducedMotion: { value: 0 },
    uVoiceEnergy: { value: 0.45 },
    uStrataMode: { value: opts.strataMode ? 1 : 0 },
    uActiveSubPart: { value: -1 },
    uSubPartFocus: { value: 0 },
    uSubPartCount: { value: 1 },
    uMaskMap: { value: opts.maskMap },
    uNormalMap: { value: opts.normalMap },
    uAccent: { value: new Color(opts.accentHex) },
    uSecondary: { value: new Color(opts.secondaryHex) },
    uSurface: { value: new Color(opts.palette.surfaceColor) },
    uBoard: { value: new Color(opts.palette.boardColor) },
    uPrimary: { value: new Color(opts.palette.primary) },
    uQuaternary: { value: new Color(opts.palette.quaternary) },
  };
}

/**
 * 1A. Nested Jewel Package — Bucket 0 Opaque Internal Silicon Chassis Shader:
 *     • `transparent: false, depthWrite: true, side: FrontSide` (early-Z pass)
 *     • High-contrast dark anodized silicon/graphite chassis (`0.08-0.14` reflectance
 *       in BOTH Dark & Light so internal dies read crisply through crystal shells)
 *     • Glowing copper/gold trace arteries, resonator veins & hover/burst energy
 */
export function createSiliconCoreShaderParams(opts: {
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  secondaryHex: string;
  palette: ResolvedThemePalette;
}): ShaderMaterialParameters {
  return {
    transparent: false,
    depthWrite: true,
    side: FrontSide,
    uniforms: buildPackageUniforms(opts),
    vertexShader: PACKAGE_VERTEX_SHADER,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}
      ${GLSL_SUBPART_RESPONSE}

      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uFocus;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uVoiceEnergy;
      uniform float uStrataMode;
      uniform float uActiveSubPart;
      uniform float uSubPartFocus;
      uniform float uSubPartCount;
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
      varying float vSubPartId;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.015) discard;
        if (vis < 0.35) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis / 0.35) discard;
        }

        vec2 subResp = evalSubPartResponse(
          vSubPartId,
          uActiveSubPart,
          uSubPartFocus,
          uSubPartCount,
          uTime,
          uReducedMotion
        );
        float subGain = subResp.x;
        float subMatch = subResp.y;
        float isTagged = step(-0.25, vSubPartId);
        float siblingDim = mix(1.0, mix(1.0, 0.46, uSubPartFocus * (1.0 - subMatch)), isTagged);

        float topMask = smoothstep(0.38, 0.85, abs(vLocalNormal.y));
        float sideMask = 1.0 - topMask;
        float planarTopGate = topMask * smoothstep(0.0004, 0.0025, fwidth(vUv.y));
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        vec3 maskSample = texture2D(uMaskMap, vUv).rgb;

        vec3 N = normalize(
          vWorldNormal + vec3(nSample.x * 0.58, 0.0, nSample.y * 0.58) * planarTopGate
        );
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.8);
        float ndl = max(0.0, dot(N, normalize(vec3(0.42, 0.88, 0.32))));

        // Dark anodized silicon/graphite chassis (0.08-0.14 reflectance in BOTH Dark & Light)
        vec3 alloyAccent = normalizeAnodizedAlloy(uAccent);
        vec3 dichroicCore = normalizeAnodizedAlloy(uSecondary);
        vec3 copperGold = mix(normalizeAnodizedAlloy(uPrimary), vec3(0.98, 0.74, 0.32), 0.42);
        vec3 graphiteBase = mix(vec3(0.055, 0.058, 0.082), vec3(0.082, 0.088, 0.118), ndl);
        vec3 chassisColor = graphiteBase * (0.85 + 0.55 * ndl) + alloyAccent * 0.045;

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);
        chassisColor += mix(copperGold, uQuaternary, 0.55) * env.x * 0.16 + vec3(0.85) * bevelGlint * 0.24;
        chassisColor *= mix(1.0, siblingDim, 0.82);

        float r = length(vLocalPos.xz);
        float causticPhase = (1.0 - uReducedMotion) * uTime * 2.8;
        float radialWave = pow(0.5 + 0.5 * sin(r * 13.0 - causticPhase), 4.0);
        float burstRing = exp(-pow((r - (1.0 - uBurst) * 0.9) * 6.5, 2.0)) * uBurst;

        float coreCell = smoothstep(0.24, 0.86, maskSample.r) * topMask;
        float copperTrace = smoothstep(0.20, 0.72, maskSample.g) * topMask;
        float sparkNode = smoothstep(0.54, 0.94, maskSample.b) * topMask;
        float sideBus = smoothstep(0.62, 0.94, abs(sin(vUv.y * 46.0))) * sideMask;

        float emissiveGain = mix(1.06, 0.96, uIsLight) *
          (1.0 + uHover * 0.60 + uFocus * 0.28 + uBurst * 0.88) *
          subGain *
          (1.0 + subMatch * uSubPartFocus * 0.38);
        vec3 veins =
          dichroicCore * coreCell * (0.34 + 0.22 * uVoiceEnergy) * emissiveGain +
          copperGold * copperTrace * (0.58 + radialWave * 0.72 * (0.55 + 0.55 * uVoiceEnergy)) * emissiveGain +
          mix(alloyAccent, vec3(1.38), 0.44) * sparkNode * (0.78 + radialWave * 0.55) * emissiveGain +
          mix(copperGold, alloyAccent, 0.35) * sideBus * (0.42 + radialWave * 0.45) * emissiveGain;

        vec3 shockwave = mix(alloyAccent, vec3(1.48), 0.45) * burstRing * 1.25;
        vec3 finalColor = chassisColor + veins + shockwave;
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  };
}

/**
 * 1B. Nested Jewel Package — Two-Pass Translucent Crystal Prism Shell Shader:
 *     • `pass === "back"`  (Bucket 2, BackSide): Beer-Lambert far-side absorption (`<= 1` tex read)
 *     • `pass === "front"` (Bucket 3, FrontSide): ultra-clear trough transmission (`0.11`/`0.19`),
 *       Cauchy RGB dispersion (`<= 4` tex reads), razor Bloom crests (`1.25-1.55`), & optional DRAM strata
 */
export function createCrystalShellShaderParams(opts: {
  maskMap: Texture;
  normalMap: Texture;
  accentHex: string;
  secondaryHex: string;
  palette: ResolvedThemePalette;
  pass: "back" | "front";
  strataMode?: boolean;
}): ShaderMaterialParameters {
  const isBack = opts.pass === "back";
  if (isBack) {
    return {
      transparent: true,
      depthWrite: false,
      side: BackSide,
      blending: NormalBlending,
      uniforms: buildPackageUniforms(opts),
      vertexShader: PACKAGE_VERTEX_SHADER,
      fragmentShader: /* glsl */ `
        ${GLSL_LIQUID_CRYSTAL_CORE}
        ${GLSL_SUBPART_RESPONSE}

        uniform float uTime;
        uniform float uHover;
        uniform float uBurst;
        uniform float uFocus;
        uniform float uReveal;
        uniform float uNodeReveal;
        uniform float uIsLight;
        uniform float uReducedMotion;
        uniform float uVoiceEnergy;
        uniform float uStrataMode;
        uniform float uActiveSubPart;
        uniform float uSubPartFocus;
        uniform float uSubPartCount;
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
        varying float vSubPartId;

        void main() {
          float vis = uReveal * uNodeReveal;
          if (vis < 0.015) discard;

          vec2 subResp = evalSubPartResponse(
            vSubPartId,
            uActiveSubPart,
            uSubPartFocus,
            uSubPartCount,
            uTime,
            uReducedMotion
          );
          float subGain = subResp.x;
          float subMatch = subResp.y;
          float isTagged = step(-0.25, vSubPartId);
          float siblingAlphaScale = mix(1.0, mix(1.0, 0.58, uSubPartFocus * (1.0 - subMatch)), isTagged);

          vec3 N = normalize(vWorldNormal);
          vec3 toCam = cameraPosition - vWorldPos;
          float camDist = length(toCam);
          vec3 V = toCam / max(1e-4, camDist);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, 2.8);

          float drift = (1.0 - uReducedMotion) * uTime * 0.16;
          vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
          float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist) * 0.45;

          // Single texture read on BackSide for subtle internal wafer/facet shimmer
          float topMask = smoothstep(0.38, 0.85, abs(vLocalNormal.y));
          float maskSpark = texture2D(uMaskMap, vUv).b * topMask;

          vec3 beerTint = evalBeerLambertCrystalTint(
            uAccent,
            uSecondary,
            0.70 + (1.0 - ndv) * 0.80,
            fresnel,
            uIsLight
          );
          vec3 rimReflect = mix(normalizeAnodizedAlloy(uSecondary), normalizeAnodizedAlloy(uAccent), 0.55) *
            (fresnel * 0.52 + env.y * 0.28 + bevelGlint * 0.48 + maskSpark * 0.22);

          vec3 backColor = (beerTint * (0.48 + uHover * 0.22) + rimReflect * mix(1.08, 0.78, uIsLight)) * subGain;
          float alpha = computeCrystalShellAlpha(
            env.y * 0.45,
            fresnel,
            bevelGlint,
            0.07,
            0.12,
            1.0,
            uIsLight,
            vis
          ) * siblingAlphaScale;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(backColor, alpha);
        }
      `,
    };
  }

  return {
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    blending: NormalBlending,
    uniforms: buildPackageUniforms(opts),
    vertexShader: PACKAGE_VERTEX_SHADER,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}
      ${GLSL_SUBPART_RESPONSE}

      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uFocus;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uVoiceEnergy;
      uniform float uStrataMode;
      uniform float uActiveSubPart;
      uniform float uSubPartFocus;
      uniform float uSubPartCount;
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
      varying float vSubPartId;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.015) discard;

        vec2 subResp = evalSubPartResponse(
          vSubPartId,
          uActiveSubPart,
          uSubPartFocus,
          uSubPartCount,
          uTime,
          uReducedMotion
        );
        float subGain = subResp.x;
        float subMatch = subResp.y;
        float isTagged = step(-0.25, vSubPartId);
        float siblingAlphaScale = mix(1.0, mix(1.0, 0.68, uSubPartFocus * (1.0 - subMatch)), isTagged);

        float topMask = smoothstep(0.38, 0.85, abs(vLocalNormal.y));
        float sideMask = 1.0 - topMask;
        float planarTopGate = topMask * smoothstep(0.0004, 0.0025, fwidth(vUv.y));

        // Tex Read #1: Sobel micro-normal on horizontal crystal table
        vec3 nSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        vec3 N = normalize(
          vWorldNormal + vec3(nSample.x * 0.46, 0.0, nSample.y * 0.46) * planarTopGate
        );

        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.0);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

        // Razor-sharp studio liquid-metal crests (<0.85 troughs, 1.25-1.55 HDR crests in Dark)
        vec3 liquidMetal = tintAnodizedLiquidMetal(
          uAccent,
          uQuaternary,
          env.x,
          env.y,
          fresnel,
          uIsLight
        );

        // Tex Reads #2, #3, #4: 3-channel Cauchy RGB Dispersion through crystal crown
        vec2 offR;
        vec2 offG;
        vec2 offB;
        computeCauchyRefractOffsets(V, N, offR, offG, offB);
        float dispScale = (0.032 + fresnel * 0.024 + bevelGlint * 0.018) *
          (1.0 + subMatch * uSubPartFocus * 0.48) *
          topMask;
        float maskR = texture2D(uMaskMap, clamp(vUv + offR * dispScale, vec2(0.0), vec2(1.0))).b;
        float maskG = texture2D(uMaskMap, clamp(vUv + offG * dispScale, vec2(0.0), vec2(1.0))).g;
        float maskB = texture2D(uMaskMap, clamp(vUv + offB * dispScale, vec2(0.0), vec2(1.0))).b;

        vec3 cauchyCaustic = vec3(
          smoothstep(0.44, 0.92, maskR),
          smoothstep(0.28, 0.82, maskG) * 0.85,
          smoothstep(0.44, 0.92, maskB)
        ) * (0.28 + fresnel * 0.62 + bevelGlint * 0.72) * topMask;

        // Optional HBM / GDDR7 refracted DRAM wafer strata on vertical facets
        vec3 refrVec = refract(-V, dot(N, V) < 0.0 ? -N : N, 0.63);
        float refrStrataY = vUv.y + refrVec.y * 0.075;
        vec3 strataDisp = vec3(
          smoothstep(0.64, 0.96, abs(sin(refrStrataY * 52.0))),
          smoothstep(0.64, 0.96, abs(sin(refrStrataY * 52.0 + 0.28))),
          smoothstep(0.64, 0.96, abs(sin(refrStrataY * 52.0 + 0.56)))
        ) * sideMask * uStrataMode;

        vec3 alloyAccent = normalizeAnodizedAlloy(uAccent);
        vec3 dichroicCore = normalizeAnodizedAlloy(uSecondary);
        vec3 beerTint = evalBeerLambertCrystalTint(uAccent, uSecondary, 0.28, fresnel, uIsLight);

        float r = length(vLocalPos.xz);
        float causticPhase = (1.0 - uReducedMotion) * uTime * 2.8;
        float radialWave = pow(0.5 + 0.5 * sin(r * 12.0 - causticPhase), 4.0);
        float burstRing = exp(-pow((r - (1.0 - uBurst) * 0.9) * 6.5, 2.0)) * uBurst;

        float edgeHighlightBoost = 1.0 + subMatch * uSubPartFocus * 0.55;
        // Tron & diamond clear-crystal: calm flat tables, high-fire chamfered bevel & Fresnel outlines
        vec3 specCrest = mix(alloyAccent, vec3(1.18, 1.16, 1.22), 0.60) *
          pow(env.y, 1.5) * mix(0.38, 0.18, uIsLight) * edgeHighlightBoost;
        vec3 bevelFire = mix(alloyAccent, vec3(1.48, 1.46, 1.55), 0.64) *
          bevelGlint * (0.88 + uHover * 0.46) * mix(1.0, 0.58, uIsLight) * edgeHighlightBoost;
        vec3 rimGlow = mix(dichroicCore, alloyAccent, 0.52) *
          fresnel * (0.56 + uHover * 0.48 + uFocus * 0.20) * mix(1.0, 0.62, uIsLight) * edgeHighlightBoost;

        vec3 causticTint = mix(alloyAccent, dichroicCore, 0.35);
        vec3 internalDisp =
          (cauchyCaustic * mix(causticTint, vec3(1.22), 0.45) * (0.38 + radialWave * 0.36 * uVoiceEnergy) +
          strataDisp * mix(alloyAccent, dichroicCore, 0.42) * (0.42 + 0.32 * uVoiceEnergy)) * subGain;

        vec3 troughSurface = mix(
          liquidMetal * 0.24 + beerTint * 0.36,
          beerTint * 0.68 + liquidMetal * 0.24,
          uIsLight
        ) * mix(1.0, subGain, isTagged * 0.75);
        vec3 finalColor =
          troughSurface * (1.0 + uHover * 0.14) +
          internalDisp * mix(1.0, 0.72, uIsLight) +
          specCrest +
          bevelFire +
          rimGlow +
          mix(alloyAccent, vec3(1.52), 0.48) * burstRing * 1.15;

        float alpha = computeCrystalShellAlpha(
          env.y,
          fresnel,
          bevelGlint,
          0.045,
          0.095,
          0.0,
          uIsLight,
          vis
        ) * siblingAlphaScale;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  };
}

/**
 * 3. Hybrid 45° PCB Differential Trace + CPO Coupler + Laminar Crystal Ribbon Shader
 *    • `pass === "opaque-bus"`: Bucket 0 opaque copper/gold traces, CPO couplers & inner filaments
 *    • `pass === "crystal-ribbon"`: Bucket 3 translucent crystal-ribbon cladding (`0.22`/`0.30` trough)
 */
export function createDendriteTraceShaderParams(opts: {
  accentHex: string;
  secondaryHex: string;
  primaryHex?: string;
  palette: ResolvedThemePalette;
  pass?: "opaque-bus" | "crystal-ribbon";
}): ShaderMaterialParameters {
  const isRibbonPass = opts.pass === "crystal-ribbon";
  return {
    transparent: isRibbonPass,
    depthWrite: !isRibbonPass,
    blending: NormalBlending,
    side: FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uBurst: { value: 0 },
      uReveal: { value: 0 },
      uNodeReveal: { value: 0 },
      uIsLight: { value: opts.palette.isLight ? 1 : 0 },
      uReducedMotion: { value: 0 },
      uIsRibbonPass: { value: isRibbonPass ? 1 : 0 },
      uActiveSubPart: { value: -1 },
      uSubPartFocus: { value: 0 },
      uSubPartCount: { value: 1 },
      uAccent: { value: new Color(opts.accentHex) },
      uSecondary: { value: new Color(opts.secondaryHex) },
      uPrimary: { value: new Color(opts.primaryHex ?? opts.palette.primary) },
      uQuaternary: { value: new Color(opts.palette.quaternary) },
      uSurface: { value: new Color(opts.palette.surfaceColor) },
      uStepsPerLink: { value: 8 },
      uStepFrac: { value: 0 },
      uStepArrival: { value: 0 },
      uVoiceEnergy: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      attribute float aSubPartId;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vSubPartId;

      void main() {
        vUv = uv;
        vSubPartId = aSubPartId;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_LIQUID_CRYSTAL_CORE}
      ${GLSL_SUBPART_RESPONSE}

      uniform float uTime;
      uniform float uHover;
      uniform float uBurst;
      uniform float uReveal;
      uniform float uNodeReveal;
      uniform float uIsLight;
      uniform float uReducedMotion;
      uniform float uIsRibbonPass;
      uniform float uActiveSubPart;
      uniform float uSubPartFocus;
      uniform float uSubPartCount;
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
      varying float vSubPartId;

      void main() {
        float vis = uReveal * uNodeReveal;
        if (vis < 0.015) discard;
        if (uIsRibbonPass < 0.5 && vis < 0.995) {
          float h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > vis) discard;
        }

        vec2 subResp = evalSubPartResponse(
          vSubPartId,
          uActiveSubPart,
          uSubPartFocus,
          uSubPartCount,
          uTime,
          uReducedMotion
        );
        float subGain = subResp.x;
        float subMatch = subResp.y;
        float isTagged = step(-0.25, vSubPartId);
        float siblingAlphaScale = mix(1.0, mix(1.0, 0.62, uSubPartFocus * (1.0 - subMatch)), isTagged);

        vec3 N = normalize(vWorldNormal);
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 V = toCam / max(1e-4, camDist);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.8);

        float drift = (1.0 - uReducedMotion) * uTime * 0.16;
        vec2 env = evalStudioLiquidEnv(reflect(-V, N), drift);
        float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);

        float gain = mix(1.08, 0.84, uIsLight) *
          (1.0 + uHover * 0.58 + uBurst * 0.82) *
          subGain;

        // Sub-role A: Molten 22k Liquid-Gold & Copper 45° PCB Differential Traces
        if (vUv.y < 0.30) {
          vec3 goldAlloy = mix(uPrimary, vec3(0.98, 0.78, 0.38), 0.38);
          vec3 moltenGold = tintAnodizedLiquidMetal(goldAlloy, uQuaternary, env.x, env.y, fresnel, uIsLight);
          float pulsePhase = (1.0 - uReducedMotion) * uTime * (3.8 + subMatch * uSubPartFocus * 2.4);
          float tracePulse = pow(0.5 + 0.5 * sin(vUv.x * 12.0 - pulsePhase), 6.0) * uVoiceEnergy;
          vec3 lit = moltenGold * (0.95 + uHover * 0.2) * subGain +
            mix(uPrimary, uAccent, 0.38) * tracePulse * 0.45 * gain;
          lit += vec3(1.12) * bevelGlint * 0.32 * subGain;
          gl_FragColor = vec4(lit, 1.0);
          return;
        }

        // Sub-role B: Anodized CPO Coupler Housings & Perimeter Landing Ring
        if (vUv.y < 0.52) {
          vec3 housingBase = mix(uQuaternary * 0.75, uAccent, 0.45);
          vec3 couplerMetal = tintAnodizedLiquidMetal(housingBase, vec3(0.92, 0.95, 1.0), env.x, env.y, fresnel, uIsLight);
          float exitAperture = smoothstep(0.84, 0.98, vUv.x) + smoothstep(0.08, 0.0, abs(vUv.x - 0.5)) * 0.55;
          vec3 lit = couplerMetal * (0.96 + uHover * 0.2) * subGain +
            normalizeAnodizedAlloy(uAccent) * bevelGlint * 0.55 * subGain;
          lit += mix(normalizeAnodizedAlloy(uAccent), vec3(1.32), 0.38) * exitAperture * (0.35 + uStepArrival * 0.85) * gain;
          gl_FragColor = vec4(lit, 1.0);
          return;
        }

        // Sub-role C: Inner Laser Filaments (opaque-bus) vs. Laminar Crystal Ribbon Cladding (crystal-ribbon)
        float stepCoord = vUv.x * max(1.0, uStepsPerLink);
        float stepCell = fract(stepCoord);
        float etchedStep = smoothstep(0.88, 0.98, 1.0 - abs(stepCell - 0.5) * 2.0);
        float dPulse = abs(fract(stepCoord - uStepFrac * (1.0 + subMatch * uSubPartFocus * 0.35)) - 0.5);
        float stepPulse = exp(-dPulse * dPulse * 38.0) * uVoiceEnergy * (1.0 + subMatch * uSubPartFocus * 0.55);
        float tipPrism = smoothstep(0.95, 1.0, vUv.x);

        vec3 alloyAccent = normalizeAnodizedAlloy(uAccent);
        vec3 dichroicRim = normalizeAnodizedAlloy(uSecondary);

        if (uIsRibbonPass < 0.5) {
          vec3 coreGlow = mix(alloyAccent, vec3(1.42), 0.38) * (0.52 + stepPulse * 0.95 + etchedStep * 0.25) * gain;
          coreGlow += mix(alloyAccent, vec3(1.48), 0.45) * tipPrism * (0.55 + uStepArrival * 0.65) * gain;
          gl_FragColor = vec4(coreGlow, 1.0);
          return;
        }

        // Translucent Clear-Diamond Ribbon Cladding (0.08 Dark / 0.14 Light troughs, crisp Fresnel/Cauchy edge)
        float cauchyEdge = pow(fresnel, 1.05);
        vec3 cauchySheen = vec3(
          smoothstep(0.12, 0.82, cauchyEdge + env.y * 0.35),
          smoothstep(0.18, 0.90, cauchyEdge + env.x * 0.22),
          smoothstep(0.24, 0.94, cauchyEdge + env.y * 0.45)
        ) * mix(alloyAccent, dichroicRim, 0.55) * 0.56 * subGain;

        vec3 beerClad = evalBeerLambertCrystalTint(uAccent, uSecondary, 0.28, fresnel, uIsLight) *
          mix(1.0, subGain, isTagged * 0.65);
        vec3 specCrest = vec3(1.32, 1.35, 1.42) * pow(env.y, 1.35) * mix(0.55, 0.30, uIsLight) *
          (1.0 + subMatch * uSubPartFocus * 0.45);
        vec3 color =
          beerClad * 0.42 +
          cauchySheen +
          specCrest +
          mix(alloyAccent, vec3(1.42), 0.40) * (stepPulse * 0.78 + etchedStep * 0.28) * gain +
          mix(alloyAccent, vec3(1.48), 0.45) * tipPrism * (0.50 + uStepArrival * 0.58) * gain;

        float alpha = computeCrystalShellAlpha(
          env.y,
          fresnel,
          bevelGlint,
          0.08,
          0.14,
          0.0,
          uIsLight,
          vis
        ) * siblingAlphaScale;
        alpha = clamp(max(alpha, stepPulse * 0.45 * vis * siblingAlphaScale), 0.0, 0.88);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(color, alpha);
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
  const isSmd = mode === "smd";
  return {
    transparent: isSmd,
    depthWrite: !isSmd,
    blending: NormalBlending,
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
        if (vis < 0.015) discard;
        if (uIsBga > 0.5 && vis < 0.995) {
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
          // Smoked-crystal ceramic body (alpha 0.24-0.36) + mirror-platinum endcaps (alpha 0.98)
          float endcap = step(0.0068, abs(vLocalPos.x));
          float bevelGlint = evalBevelCreaseGlint(vWorldNormal, fresnel, camDist);
          vec3 beerBody = evalBeerLambertCrystalTint(uSecondary, uAccent, 0.42, fresnel, uIsLight);
          vec3 crystalPrism =
            beerBody * 0.72 +
            tintAnodizedLiquidMetal(uSecondary, uAccent, env.x * 0.65, env.y * 0.55, fresnel, uIsLight) * 0.45 +
            normalizeAnodizedAlloy(uAccent) * (0.14 + fresnel * 0.34);
          vec3 platinumCap = tintAnodizedLiquidMetal(
            uQuaternary,
            vec3(0.95, 0.97, 1.0),
            env.x,
            env.y,
            fresnel,
            uIsLight
          );
          vec3 mat = mix(crystalPrism, platinumCap, endcap) + vec3(1.08) * bevelGlint * 0.36;
          float bodyAlpha = clamp(mix(0.24, 0.36, uIsLight) + fresnel * 0.42 + env.y * 0.28, 0.20, 0.76);
          float alpha = mix(bodyAlpha, 0.98, endcap) * smoothstep(0.02, 0.85, vis);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(mat, alpha);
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
    blending: opts.palette.isLight ? NormalBlending : AdditiveBlending,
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
        gl_PointSize = clamp((16.5 * uPixelRatio) / max(0.8, -mv.z), 1.8, 6.8);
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
        vec3 darkCol = mix(uAccent, uQuaternary, vPhase * 0.45) * 1.12;
        vec3 lightInk = mix(uAccent * 0.66, uQuaternary * 0.58, vPhase * 0.45);
        vec3 finalCol = mix(darkCol, lightInk, uIsLight);
        float alpha = glow * vPulse * mix(0.52, 0.40, uIsLight) * uReveal * uNodeReveal;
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
    blending: isSheath || palette.isLight ? NormalBlending : AdditiveBlending,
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

        vec3 darkColor = axonTint * (0.44 + carrier * 0.85) * dynBoost * 1.12;
        vec3 lightInk = axonTint * (0.36 + carrier * 0.56) * dynBoost * 0.64;
        vec3 color = mix(darkColor, lightInk, uIsLight);
        float alpha = clamp(
          (0.24 + core * 0.32 + carrier * 0.24) * mix(1.0, 0.92, uIsLight),
          mix(0.08, 0.14, uIsLight),
          mix(0.72, 0.88, uIsLight)
        ) * uReveal;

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
    blending: palette.isLight ? NormalBlending : AdditiveBlending,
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
        vec3 darkCol = mix(accent * 1.15, vec3(1.65), noseHotspot * 0.58 * vVelocity) * hdrPeak;
        vec3 lightInk = mix(accent * 0.66, accent * 1.08, noseHotspot * 0.55 * vVelocity) * (0.85 + 0.35 * vBoost);
        vec3 finalColor = mix(darkCol, lightInk, uIsLight);

        float alpha = clamp((wake * 0.75 + noseHotspot * 0.45) * (0.45 + 0.55 * centerCore) * vVelocity, 0.0, 0.96);
        gl_FragColor = vec4(finalColor, alpha * mix(0.95, 0.92, uIsLight) * uReveal);
      }
    `,
  };
}

/**
 * 9. Sloped 3-Stratum Computer Motherboard & Flanking Mezzanine Trace Wall Shader
 */
export function createBackplaneLatticeShaderParams(
  palette: ResolvedThemePalette
): ShaderMaterialParameters {
  return {
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uBarPos: { value: 0 },
      uReveal: { value: 0 },
      uTransitBoost: { value: 0 },
      uCollateralPulse: { value: 0 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uPrimary: { value: new Color(palette.primary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
      uQuaternary: { value: new Color(palette.quaternary) },
    },
    vertexShader: /* glsl */ `
      attribute float aTraceProgress;
      attribute float aProgress;

      varying float vTraceProgress;
      varying vec3 vWorldPos;

      void main() {
        vTraceProgress = aProgress + aTraceProgress;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBarPos;
      uniform float uReveal;
      uniform float uTransitBoost;
      uniform float uCollateralPulse;
      uniform float uIsLight;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
      uniform vec3 uQuaternary;

      varying float vTraceProgress;
      varying vec3 vWorldPos;

      void main() {
        float camDist = length(cameraPosition - vWorldPos);
        float distFade = smoothstep(26.0, 2.2, camDist);
        float cranialEnv = 1.0 - smoothstep(0.78, 1.05, length(vec3(vWorldPos.x / 6.4, (vWorldPos.y - 0.6) / 4.2, vWorldPos.z / 7.4)));

        // Deterministic lane hash selects emerald / amber / violet cascade channel
        float laneHash = fract(
          sin(floor(abs(vWorldPos.x) * 3.0) * 19.3 + floor((vWorldPos.y + 8.0) * 2.5) * 43.7) * 137.5
        );
        float drivePhase = uBarPos + uTime * 0.08;
        float cycle = fract(vTraceProgress * 1.8 - drivePhase - laneHash);
        float matrixHead = pow(cycle, 6.0);
        float wave = max(
          matrixHead,
          pow(0.5 + 0.5 * sin(vTraceProgress * 12.566 - drivePhase * 6.28318 - laneHash * 6.28318), 8.0) * 0.65
        );

        vec3 emerald = mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.48);
        vec3 amber = mix(uPrimary, vec3(1.0, 0.78, 0.34), 0.36);
        vec3 violet = mix(uSecondary, vec3(0.75, 0.42, 0.98), 0.38);
        vec3 pulseHue = emerald;
        if (laneHash > 0.66) pulseHue = amber;
        else if (laneHash > 0.33) pulseHue = violet;

        float siliconSheen = 0.72 + 0.28 * sin(vWorldPos.z * 1.4 + abs(vWorldPos.x) * 2.1);
        vec3 siliconBase = mix(vec3(0.06, 0.07, 0.10), uQuaternary * 0.48, 0.42) * siliconSheen;
        float pulseMix = clamp(wave * (0.50 + 0.32 * uTransitBoost) + uCollateralPulse * 0.22 * uTransitBoost, 0.0, 1.0);
        vec3 darkCol = mix(siliconBase * 0.62, pulseHue * (0.58 + 0.34 * uTransitBoost), pulseMix);

        vec3 lightDraftInk = mix(uQuaternary, uSecondary, 0.24) * 0.42;
        vec3 lightPulseInk = mix(lightDraftInk, pulseHue * 0.58, pulseMix);
        vec3 col = mix(darkCol, lightPulseInk, uIsLight);

        float envelope = distFade * cranialEnv * uReveal;
        float darkAlpha = mix(
          0.045 + wave * 0.055,
          0.13 + wave * 0.22 + uCollateralPulse * 0.08,
          uTransitBoost
        ) * envelope;
        float lightAlpha = mix(
          0.028 + wave * 0.032,
          0.065 + wave * 0.09 + uCollateralPulse * 0.04,
          uTransitBoost
        ) * envelope;
        float alpha = mix(darkAlpha, lightAlpha, uIsLight);
        if (alpha < 0.004) discard;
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
      uTime: { value: 0 },
      uBarPos: { value: 0 },
      uReveal: { value: 0 },
      uTransitBoost: { value: 0 },
      uCollateralPulse: { value: 0 },
      uPixelRatio: { value: 1.5 },
      uIsLight: { value: palette.isLight ? 1 : 0 },
      uQuaternary: { value: new Color(palette.quaternary) },
      uSecondary: { value: new Color(palette.secondary) },
      uTertiary: { value: new Color(palette.tertiary) },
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
        gl_PointSize = clamp((10.0 * uPixelRatio) / max(1.0, -mv.z), 1.5, 4.2);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBarPos;
      uniform float uReveal;
      uniform float uTransitBoost;
      uniform float uCollateralPulse;
      uniform float uIsLight;
      uniform vec3 uQuaternary;
      uniform vec3 uSecondary;
      uniform vec3 uTertiary;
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
        float distFade = smoothstep(26.0, 2.2, camDist);
        float cranialEnv = 1.0 - smoothstep(0.78, 1.05, length(vec3(vWorldPos.x / 6.4, (vWorldPos.y - 0.6) / 4.2, vWorldPos.z / 7.4)));
        float drivePhase = uBarPos + uTime * 0.08;
        float pulse = 0.52 + 0.48 * pow(0.5 + 0.5 * sin(drivePhase * 6.28318 + vViaPhase * 6.28318), 3.0);

        vec3 emerald = mix(uTertiary, vec3(0.290, 0.871, 0.502), 0.45);
        vec3 hue = mix(emerald, uPrimary, smoothstep(0.25, 0.65, vViaPhase));
        hue = mix(hue, uSecondary, smoothstep(0.65, 0.95, vViaPhase));

        vec3 darkCol = mix(uQuaternary * 0.82, hue * 1.18, 0.45 + 0.45 * pulse);
        vec3 lightCol = mix(uQuaternary * 0.55, hue * 0.62, 0.45);
        vec3 col = mix(darkCol, lightCol, uIsLight);

        float transitGain = mix(1.0, 2.6 + uCollateralPulse * 0.85, uTransitBoost);
        float alpha = shape * pulse * distFade * cranialEnv * mix(0.12, 0.07, uIsLight) * transitGain * uReveal;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  };
}
