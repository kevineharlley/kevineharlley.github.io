// ── Shared Single-Pass GLSL Liquid-Metal & Refractive Crystal-Alloy Core ───
// Pure GLSL optical helpers consumed by both `neuronShaders.ts` and
// `brainShaders.ts` so every dorsal and sub-cortical hardware component reflects
// the exact same studio light rig, PVD anodized metal curve, and refraction law.

export const GLSL_LIQUID_CRYSTAL_CORE = /* glsl */ `
vec3 normalizeAnodizedAlloy(vec3 rawAccent) {
  float luma = dot(rawAccent, vec3(0.299, 0.587, 0.114));
  vec3 boosted = rawAccent * (0.58 / max(0.18, luma));
  return clamp(mix(rawAccent * 1.18, boosted, 0.72), vec3(0.06), vec3(1.18));
}

vec2 evalStudioLiquidEnv(vec3 R, float timeDrift) {
  float horizon = exp(-pow((R.y - 0.12 - 0.055 * sin(R.x * 2.4 + timeDrift)) * 5.2, 2.0));
  float keyDot = max(0.0, dot(R, normalize(vec3(0.38, 0.86, 0.34))));
  float keyStrip = smoothstep(0.50, 0.93, keyDot) * (0.72 + 0.28 * sin(R.z * 5.5 - timeDrift * 0.8));
  float rimStrip = pow(max(0.0, dot(R, normalize(vec3(-0.62, 0.44, -0.65)))), 5.0) * 0.82;
  float aniso = pow(max(0.0, sin(R.x * 4.1 + R.z * 3.2 + R.y * 2.4 + timeDrift * 0.6)), 8.0) * 0.44;

  float envLuma = clamp(horizon * 0.92 + keyStrip * 0.96 + rimStrip + aniso, 0.0, 1.26);
  float whiteCrest = smoothstep(0.74, 1.22, envLuma);
  return vec2(envLuma, whiteCrest);
}

vec3 tintAnodizedLiquidMetal(
  vec3 rawAccent,
  vec3 opalSilver,
  float envLuma,
  float whiteCrest,
  float fresnel,
  float isLight
) {
  vec3 alloy = normalizeAnodizedAlloy(rawAccent);
  vec3 darkTrough = vec3(0.008, 0.007, 0.016) + alloy * 0.055;
  vec3 lightNegFill = vec3(0.08, 0.10, 0.15) + alloy * 0.11;
  vec3 trough = mix(darkTrough, lightNegFill, isLight);

  vec3 molten = mix(alloy * 0.72, mix(alloy, opalSilver, 0.26) * 1.12, clamp(envLuma, 0.0, 1.0));
  vec3 body = mix(trough, molten, smoothstep(0.10, 0.74, envLuma * 0.78 + fresnel * 0.34));

  // Crisp studio negative-fill band between soft reflections and specular strips in Light mode
  float negBand = smoothstep(0.16, 0.40, envLuma) * (1.0 - smoothstep(0.56, 0.78, envLuma));
  body = mix(body, lightNegFill, negBand * isLight * 0.72);
  body = min(body, vec3(0.78));

  vec3 crestTint = mix(alloy * 1.24, vec3(1.18, 1.16, 1.22), 0.74);
  float crestGain = mix(1.40, 1.04, isLight);
  vec3 crest = crestTint * pow(clamp(whiteCrest, 0.0, 1.0), 1.35) * crestGain;
  return min(body + crest, mix(vec3(1.55), vec3(1.12), isLight));
}

float evalBevelCreaseGlint(vec3 worldNormal, float fresnel, float camDist) {
  float distAtten = 1.0 / (1.0 + camDist * 0.20);
  float curv = clamp(length(fwidth(worldNormal)) * 2.35 * distAtten, 0.0, 1.0);
  return smoothstep(0.14, 0.64, curv) * (0.38 + 0.62 * fresnel);
}

vec2 computeRefractUvOffset(vec3 V, vec3 N, float iorRatio) {
  vec3 nSafe = dot(N, V) < 0.0 ? -N : N;
  vec3 refr = refract(-V, nSafe, iorRatio);
  return refr.xz;
}

void computeCauchyRefractOffsets(
  vec3 V,
  vec3 N,
  out vec2 offR,
  out vec2 offG,
  out vec2 offB
) {
  vec3 nSafe = dot(N, V) < 0.0 ? -N : N;
  offR = refract(-V, nSafe, 0.67).xz;
  offG = refract(-V, nSafe, 0.64).xz;
  offB = refract(-V, nSafe, 0.60).xz;
}

vec3 evalBeerLambertCrystalTint(
  vec3 rawAccent,
  vec3 secondaryAccent,
  float pathDepth,
  float fresnel,
  float isLight
) {
  vec3 primaryAlloy = normalizeAnodizedAlloy(rawAccent);
  vec3 secAlloy = normalizeAnodizedAlloy(secondaryAccent);
  float optPath = clamp(pathDepth + fresnel * 1.35, 0.15, 2.8);

  vec3 darkSigma = max(vec3(0.18), vec3(1.35) - mix(primaryAlloy, secAlloy, fresnel * 0.45) * 0.95);
  vec3 darkTrans = exp(-darkSigma * optPath * 0.65) * mix(primaryAlloy, secAlloy, 0.32 + fresnel * 0.35) * 0.85;

  vec3 mineralInk = mix(primaryAlloy * 0.56, secAlloy * 0.50, fresnel * 0.50);
  vec3 lightSigma = max(vec3(0.25), vec3(1.65) - mineralInk * 1.15);
  vec3 lightTrans = exp(-lightSigma * optPath * 0.85) * mix(vec3(0.90, 0.92, 0.96), mineralInk, 0.64 + fresnel * 0.32);
  lightTrans = mix(lightTrans, mineralInk * 0.42, smoothstep(0.32, 0.90, fresnel));

  return mix(darkTrans, lightTrans, isLight);
}

float computeCrystalShellAlpha(
  float whiteCrest,
  float fresnel,
  float bevelGlint,
  float troughDark,
  float troughLight,
  float isBackSide,
  float isLight,
  float vis
) {
  if (vis < 0.015) return -1.0;
  float trough = mix(troughDark, troughLight, isLight);
  float backBoost = mix(0.0, mix(0.05, 0.08, isLight), isBackSide);
  float sharpFresnel = pow(clamp(fresnel, 0.0, 1.0), 1.35);
  float lockMask = clamp(
    whiteCrest * 0.92 + sharpFresnel * mix(0.84, 0.88, isLight) + bevelGlint * 0.90,
    0.0,
    1.0
  );
  float maxEdgeAlpha = mix(0.95, 0.72, isBackSide);
  float alpha = mix(trough + backBoost, maxEdgeAlpha, lockMask);
  return clamp(alpha * smoothstep(0.02, 0.85, vis), 0.0, 0.98);
}

float computeCrystalAlloyAlpha(
  float envLuma,
  float fresnel,
  float bevelGlint,
  float internalGlow,
  float isLight,
  float vis
) {
  if (vis < 0.015) return -1.0;
  float troughAlpha = mix(0.12, 0.20, isLight);
  float sharpSpec = smoothstep(0.74, 1.18, envLuma);
  float sharpFresnel = pow(clamp(fresnel, 0.0, 1.0), 1.35);
  float lockMask = clamp(
    sharpSpec * 0.92 + sharpFresnel * 0.88 + bevelGlint * 0.90 + internalGlow * 0.14,
    0.0,
    1.0
  );
  return clamp(mix(troughAlpha, 0.96, lockMask) * smoothstep(0.02, 0.85, vis), 0.0, 0.98);
}
`;
