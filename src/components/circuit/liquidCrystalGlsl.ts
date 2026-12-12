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
  vec3 darkTrough = vec3(0.012, 0.010, 0.020) + alloy * 0.065;
  vec3 lightTrough = vec3(0.055, 0.062, 0.090) + alloy * 0.115;
  vec3 trough = mix(darkTrough, lightTrough, isLight);

  vec3 molten = mix(alloy * 0.92, mix(alloy, opalSilver, 0.24) * 1.26, clamp(envLuma, 0.0, 1.0));
  vec3 body = mix(trough, molten, smoothstep(0.04, 0.68, envLuma + fresnel * 0.38));
  vec3 crest = mix(alloy * 1.22, vec3(1.16, 1.15, 1.20), 0.66) * whiteCrest * mix(0.88, 0.68, isLight);
  return body + crest;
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

float computeCrystalAlloyAlpha(
  float envLuma,
  float fresnel,
  float bevelGlint,
  float internalGlow,
  float isLight,
  float vis
) {
  if (vis < 0.015) return -1.0;
  float troughAlpha = mix(0.74, 0.85, isLight);
  float metalSolid = clamp(
    envLuma * 0.92 + fresnel * 0.86 + bevelGlint * 0.85 + internalGlow * 0.30,
    0.0,
    1.0
  );
  return clamp(mix(troughAlpha, 1.0, metalSolid) * smoothstep(0.02, 0.85, vis), 0.0, 1.0);
}
`;
