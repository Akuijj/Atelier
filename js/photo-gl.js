(() => {
  'use strict';

  const STYLE_INDEX = {
    portal_dolly: 0,
    partition_wipe: 1,
    corridor_turn: 2,
    focus_pull: 3,
    spatial_depth: 4,
    horizon_glide: 5,
    fluted_glass: 6,
    doorway_iris: 7,
    louver_sweep: 8,
    vertical_elevator: 9,
    daylight_veil: 10,
    steadicam_pan: 11,
  };

  const INTENSITY_MULT = {
    subtle: 0.65,
    cinematic: 1.0,
    dramatic: 1.35,
  };

  const VALID_DWELL_MOTIONS = new Set([
    'forward_dolly',
    'lateral_pan',
    'crane_arc',
    'still_crisp',
  ]);

  const TRANSITION_START = 0.64;

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function smootherstep(t) {
    const c = clamp01(t);
    return c * c * c * (c * (c * 6 - 15) + 10);
  }

  const VERT_SRC = `#version 300 es
precision highp float;

const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 v_uv;

void main() {
  vec2 p = POS[gl_VertexID];
  gl_Position = vec4(p, 0.0, 1.0);
  // Top-left origin (0,0) -> bottom-right (1,1) matching HTML/hotspot coords
  v_uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
}
`;

  const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_texA;
uniform sampler2D u_texB;
uniform vec2 u_texAspect;   // (aspectA, aspectB)
uniform float u_vpAspect;
uniform float u_panX;

uniform int u_style;        // 0..11
uniform float u_intensity;  // 0.65 / 1.0 / 1.35
uniform float u_velocity;   // 0..1 damped live scroll speed (0 when velocityReactive is off)
uniform float u_dwell;      // 0..1 dwell progress inside current room
uniform float u_trans;      // 0..1 quintic transition progress
uniform float u_scaleA;     // exact dwell/transition scale for room A
uniform float u_scaleB;     // exact dwell/transition scale for room B
uniform vec2 u_focalA;      // doorway focal point for room A (0..1)
uniform vec2 u_focalB;      // doorway focal point for room B (0..1)
uniform vec2 u_driftA;      // exact dwell pan drift for room A (-0.5..0.5)
uniform vec2 u_driftB;      // exact dwell pan drift for room B (-0.5..0.5)
uniform vec2 u_pointer;     // subtle damped mouse/pointer offset (-1..1)

const float PI = 3.14159265359;

// Cover-fit viewport UV into normalized [0,1] photo space (exact match to JS)
vec2 coverFit(vec2 uv, float texAspect, float vpAspect, float panX) {
  float visW = 1.0;
  float visH = 1.0;
  float offX = 0.0;
  float offY = 0.0;
  if (texAspect > vpAspect) {
    visW = vpAspect / texAspect;
    offX = (1.0 - visW) * panX;
  } else {
    visH = texAspect / vpAspect;
    offY = (1.0 - visH) * 0.5;
  }
  return vec2(offX + uv.x * visW, offY + uv.y * visH);
}

// Apply exact dolly zoom + dwell pan crop around focal point (exact match to JS)
vec2 applyCrop(vec2 coverUV, float scale, vec2 focal, vec2 drift) {
  float size = 1.0 / max(1.0, scale);
  vec2 center = vec2(0.5) + (focal - vec2(0.5)) * (1.0 - size) + drift * (1.0 - size);
  vec2 origin = clamp(center - vec2(0.5 * size), vec2(0.0), vec2(1.0 - size));
  return origin + coverUV * size;
}

vec2 roomUV(vec2 screenUV, float texAspect, float scale, vec2 focal, vec2 drift) {
  return applyCrop(coverFit(screenUV, texAspect, u_vpAspect, u_panX), scale, focal, drift);
}

vec3 sampleClamped(sampler2D tex, vec2 uv) {
  return texture(tex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
}

// 12-tap Golden-Angle Disc Bokeh Blur
vec3 sampleBokeh(sampler2D tex, vec2 uv, float radius) {
  if (radius < 0.0006) return sampleClamped(tex, uv);
  vec3 sum = sampleClamped(tex, uv) * 0.16;
  float wSum = 0.16;
  vec2 aspectFix = vec2(1.0 / max(1.0, u_vpAspect), 1.0);
  const float GOLDEN = 2.39996323;
  for (int i = 1; i <= 12; i++) {
    float fi = float(i);
    float r = sqrt(fi / 12.0) * radius;
    float a = fi * GOLDEN;
    vec2 ofs = vec2(cos(a), sin(a)) * r * aspectFix;
    vec3 s = sampleClamped(tex, uv + ofs);
    float lum = dot(s, vec3(0.299, 0.587, 0.114));
    float w = 1.0 + smoothstep(0.65, 1.0, lum) * 0.45;
    sum += s * w;
    wSum += w;
  }
  return sum / wSum;
}

// 7-tap Directional Radial Zoom Blur toward focal point
vec3 sampleRadialBlur(sampler2D tex, vec2 uv, vec2 center, float strength) {
  if (strength < 0.0005) return sampleClamped(tex, uv);
  vec2 dir = uv - center;
  vec3 acc = vec3(0.0);
  float wSum = 0.0;
  for (int i = -3; i <= 3; i++) {
    float t = float(i) / 3.0;
    float w = 1.0 - abs(t) * 0.42;
    vec2 sUv = uv - dir * (t * strength);
    acc += sampleClamped(tex, sUv) * w;
    wSum += w;
  }
  return acc / wSum;
}

// 5-tap Horizontal Cinema Shutter Motion Blur (1 tap at rest)
vec3 sampleHorizBlur(sampler2D tex, vec2 uv, float strength) {
  if (strength < 0.0006) return sampleClamped(tex, uv);
  vec3 acc = vec3(0.0);
  float wSum = 0.0;
  for (int i = -2; i <= 2; i++) {
    float t = float(i) * 0.5;
    float w = 1.0 - abs(t) * 0.34;
    acc += sampleClamped(tex, uv + vec2(t * strength, 0.0)) * w;
    wSum += w;
  }
  return acc / wSum;
}

// Procedural 3D Architectural Room-Box Depth Field (0.0 = far back wall, 1.0 = near foreground)
float proceduralRoomDepth(vec2 uv, vec2 focal, sampler2D tex) {
  vec2 d = (uv - focal) * vec2(1.35, 1.15);
  float radial = clamp(length(d) * 1.15, 0.0, 1.0);
  float floorPlane = smoothstep(0.50, 0.98, uv.y) * 0.72;
  float sideWalls = smoothstep(0.22, 0.50, abs(uv.x - 0.5)) * 0.48;
  float ceiling = smoothstep(0.22, 0.0, uv.y) * 0.34;
  float geomDepth = clamp(max(radial * 0.72, max(floorPlane, max(sideWalls, ceiling))), 0.0, 1.0);

  vec3 col = sampleClamped(tex, uv);
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  float relief = (0.5 - luma) * 0.12;
  return clamp(geomDepth + relief, 0.0, 1.0);
}

// Subtle filmic warm daylight polish on transitions
vec3 warmBloom(vec3 col, float amount) {
  vec3 warmTint = vec3(1.04, 0.99, 0.92);
  return mix(col, min(vec3(1.0), col * warmTint + vec3(0.08, 0.07, 0.055)), amount);
}

// Signed distance to rounded architectural doorway box
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  float e = u_trans;
  float bell = sin(PI * e);
  float inten = u_intensity;
  float velBoost = 1.0 + u_velocity * 0.45;

  // =========================================================================
  // STYLE 0: PORTAL DOLLY — Optical Threshold Push-Through
  // =========================================================================
  if (u_style == 0) {
    vec2 uvA = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA), 1.0);
      return;
    }

    vec2 uvB = roomUV(v_uv, u_texAspect.y, u_scaleB, u_focalB, u_driftB);

    vec2 deltaA = uvA - u_focalA;
    float r2A = dot(deltaA, deltaA);
    vec2 warpA = uvA - deltaA * (r2A * 0.18 * e * inten);

    vec2 deltaB = uvB - u_focalB;
    float r2B = dot(deltaB, deltaB);
    vec2 warpB = uvB + deltaB * (r2B * 0.10 * (1.0 - e) * inten);

    float blurOut = 0.055 * pow(e, 1.15) * inten * velBoost;
    float blurIn  = 0.040 * pow(1.0 - e, 1.2) * inten * velBoost;

    vec3 colA = sampleRadialBlur(u_texA, warpA, u_focalA, blurOut);
    vec3 colB = sampleRadialBlur(u_texB, warpB, u_focalB, blurIn);

    float blend = smoothstep(0.18, 0.88, e);
    vec3 col = mix(colA, colB, blend);
    col = warmBloom(col, bell * 0.24 * inten);
    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 1: PARTITION WIPE — Architectural Frosted-Glass Curtain Reveal
  // =========================================================================
  if (u_style == 1) {
    vec2 uvA = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA), 1.0);
      return;
    }

    float slant = (v_uv.y - 0.5) * 0.045;
    float edge = mix(1.08, -0.08, e) + slant;
    float dist = v_uv.x - edge;

    vec2 shiftA = vec2(e * 0.045 * inten, 0.0);
    vec2 shiftB = vec2(-(1.0 - e) * 0.045 * inten, 0.0);
    vec2 uvA2 = roomUV(v_uv + shiftA, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    vec2 uvB2 = roomUV(v_uv + shiftB, u_texAspect.y, u_scaleB, u_focalB, u_driftB);

    vec3 colA = sampleClamped(u_texA, uvA2);
    vec3 colB = sampleClamped(u_texB, uvB2);

    float castShadow = smoothstep(-0.055, 0.0, dist) * (1.0 - step(0.0, dist));
    colA *= 1.0 - castShadow * 0.22 * bell;

    float mask = smoothstep(-0.004, 0.004, dist);
    vec3 col = mix(colA, colB, mask);

    float glassBand = exp(-pow(dist / (0.022 * inten * velBoost), 2.0)) * bell;
    if (glassBand > 0.004) {
      vec2 refractA = uvA2 + vec2(0.012 * inten, 0.0);
      vec2 refractB = uvB2 - vec2(0.012 * inten, 0.0);
      vec3 frostA = sampleBokeh(u_texA, refractA, 0.014 * inten);
      vec3 frostB = sampleBokeh(u_texB, refractB, 0.014 * inten);
      vec3 frost = mix(frostA, frostB, mask) * 1.06 + vec3(0.045, 0.042, 0.036);
      col = mix(col, frost, glassBand * 0.72);

      float specular = exp(-pow(dist / 0.0022, 2.0)) * bell;
      col += vec3(0.95, 0.92, 0.86) * specular * (0.38 + 0.14 * u_velocity);
    }

    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 2: CORRIDOR TURN — 3D Spatial Corner Pivot
  // =========================================================================
  if (u_style == 2) {
    vec2 uvA = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA), 1.0);
      return;
    }

    float seam = mix(1.0, 0.0, e);
    float perspStrength = 0.24 * inten;
    vec3 bg = vec3(0.06, 0.055, 0.05);

    if (v_uv.x < seam) {
      float uLocal = v_uv.x / max(0.0001, seam);
      float turnAmt = e * perspStrength;
      float yScale = mix(1.0 + turnAmt * 0.45, 1.0 - turnAmt * 0.22, uLocal);
      float yMapped = (v_uv.y - 0.5) * yScale + 0.5;
      if (yMapped < 0.0 || yMapped > 1.0) {
        outColor = vec4(bg, 1.0);
        return;
      }
      float uPersp = mix(uLocal, pow(clamp(uLocal, 0.0, 1.0), 1.0 + e * 0.28 * inten), 0.7);
      vec2 pUvA = roomUV(vec2(uPersp, yMapped), u_texAspect.x, u_scaleA, u_focalA, u_driftA);
      vec3 colA = sampleClamped(u_texA, pUvA);
      float shade = mix(1.0, 0.42, pow(e, 0.9) * (0.55 + 0.45 * (1.0 - uLocal)));
      float crease = 1.0 - exp(-abs(v_uv.x - seam) / 0.018) * 0.28 * bell;
      outColor = vec4(colA * shade * crease, 1.0);
      return;
    } else {
      float uLocal = (v_uv.x - seam) / max(0.0001, 1.0 - seam);
      float remain = 1.0 - e;
      float turnAmt = remain * perspStrength;
      float yScale = mix(1.0 - turnAmt * 0.22, 1.0 + turnAmt * 0.45, uLocal);
      float yMapped = (v_uv.y - 0.5) * yScale + 0.5;
      if (yMapped < 0.0 || yMapped > 1.0) {
        outColor = vec4(bg, 1.0);
        return;
      }
      float uPersp = mix(uLocal, 1.0 - pow(clamp(1.0 - uLocal, 0.0, 1.0), 1.0 + remain * 0.28 * inten), 0.7);
      vec2 pUvB = roomUV(vec2(uPersp, yMapped), u_texAspect.y, u_scaleB, u_focalB, u_driftB);
      vec3 colB = sampleClamped(u_texB, pUvB);
      float shade = mix(1.0, 0.48, pow(remain, 0.9) * (0.45 + 0.55 * uLocal));
      float crease = 1.0 - exp(-abs(v_uv.x - seam) / 0.018) * 0.24 * bell;
      outColor = vec4(colB * shade * crease, 1.0);
      return;
    }
  }

  // =========================================================================
  // STYLE 3: FOCUS PULL — Cinematic Depth-of-Field Rack Focus
  // =========================================================================
  if (u_style == 3) {
    vec2 uvA = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA), 1.0);
      return;
    }

    vec2 uvB = roomUV(v_uv, u_texAspect.y, u_scaleB, u_focalB, u_driftB);
    float blurA = pow(smoothstep(0.0, 0.78, e), 1.35) * 0.032 * inten;
    float blurB = pow(1.0 - smoothstep(0.22, 1.0, e), 1.35) * 0.032 * inten;

    vec3 colA = sampleBokeh(u_texA, uvA, blurA);
    vec3 colB = sampleBokeh(u_texB, uvB, blurB);

    float blend = smoothstep(0.16, 0.84, e);
    vec3 col = mix(colA, colB, blend);
    col *= 1.0 + bell * 0.06 * inten;
    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 4: SPATIAL DEPTH — 2.5D Spatial Parallax Walkthrough
  // =========================================================================
  if (u_style == 4) {
    vec2 baseA = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    float depthA = proceduralRoomDepth(baseA, u_focalA, u_texA);
    vec2 ptrShiftA = u_pointer * (depthA - 0.35) * 0.018 * inten;
    vec2 fromFocalA = baseA - u_focalA;
    float pushAmtA = ((u_dwell - 0.5625) * 0.042 + e * 0.145) * inten;
    vec2 uvA = baseA - fromFocalA * (depthA * pushAmtA) + ptrShiftA;

    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA), 1.0);
      return;
    }

    vec2 baseB = roomUV(v_uv, u_texAspect.y, u_scaleB, u_focalB, u_driftB);
    float depthB = proceduralRoomDepth(baseB, u_focalB, u_texB);
    vec2 ptrShiftB = u_pointer * (depthB - 0.35) * 0.018 * inten;
    vec2 fromFocalB = baseB - u_focalB;
    float pullAmtB = (1.0 - e) * 0.105 * inten;
    vec2 uvB = baseB + fromFocalB * (depthB * pullAmtB) + ptrShiftB;

    float localBlend = clamp((e * 1.32 - 0.16) + (depthA - 0.45) * 0.28 * bell, 0.0, 1.0);
    localBlend = smoothstep(0.0, 1.0, localBlend);

    vec3 colA = sampleRadialBlur(u_texA, uvA, u_focalA, 0.024 * e * depthA * inten * velBoost);
    vec3 colB = sampleRadialBlur(u_texB, uvB, u_focalB, 0.020 * (1.0 - e) * depthB * inten * velBoost);

    vec3 col = mix(colA, colB, localBlend);
    col = warmBloom(col, bell * 0.14 * inten);
    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 5: HORIZON GLIDE — Architectural Gallery Elevation Glide
  // =========================================================================
  if (u_style == 5) {
    vec2 uvA0 = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA0), 1.0);
      return;
    }

    float mullionHalf = 0.0045 * bell;
    float seamPos = mix(1.0 + mullionHalf, -mullionHalf, e);
    float dSeam = v_uv.x - seamPos;

    if (abs(dSeam) < mullionHalf) {
      float edgeHighlight = smoothstep(mullionHalf, mullionHalf * 0.6, abs(dSeam));
      outColor = vec4(mix(vec3(0.11, 0.10, 0.095), vec3(0.05, 0.047, 0.043), edgeHighlight), 1.0);
      return;
    }

    if (dSeam < 0.0) {
      float shiftedX = v_uv.x + e * (1.0 - 0.14 * inten);
      vec2 uvA = roomUV(vec2(shiftedX, v_uv.y), u_texAspect.x, u_scaleA, u_focalA, u_driftA);
      vec3 colA = sampleClamped(u_texA, uvA);
      float edgeShadow = 1.0 - exp(dSeam / 0.032) * 0.18 * bell;
      outColor = vec4(colA * edgeShadow, 1.0);
      return;
    } else {
      float shiftedX = v_uv.x - (1.0 - e) * (1.0 - 0.14 * inten);
      vec2 uvB = roomUV(vec2(shiftedX, v_uv.y), u_texAspect.y, u_scaleB, u_focalB, u_driftB);
      vec3 colB = sampleClamped(u_texB, uvB);
      float edgeShadow = 1.0 - exp(-dSeam / 0.032) * 0.18 * bell;
      outColor = vec4(colB * edgeShadow, 1.0);
      return;
    }
  }

  // =========================================================================
  // STYLE 6: FLUTED GLASS — Reeded Architectural Glass Passage
  // =========================================================================
  if (u_style == 6) {
    vec2 uvA0 = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA0), 1.0);
      return;
    }

    float edge = mix(1.16, -0.16, e);
    float dist = v_uv.x - edge;
    float bandWidth = 0.24 * inten;
    float glassMask = exp(-pow(dist / max(0.05, bandWidth), 2.0)) * bell;

    // Analytical vertical reeded glass ribs (zero normal-map texture overhead)
    float flutes = 38.0;
    float phase = v_uv.x * flutes * PI;
    float wave = sin(phase);
    float rib = sign(wave) * pow(abs(wave), 0.62);

    float refractX = rib * 0.024 * glassMask * inten * velBoost;
    vec2 shiftA = vec2(e * 0.03 * inten + refractX, 0.0);
    vec2 shiftB = vec2(-(1.0 - e) * 0.03 * inten + refractX, 0.0);

    vec2 uvA = roomUV(v_uv + shiftA, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    vec2 uvB = roomUV(v_uv + shiftB, u_texAspect.y, u_scaleB, u_focalB, u_driftB);

    // Subtle horizontal frost inside the fluted glass zone (only 2 extra taps)
    float frostSpread = 0.006 * glassMask * inten;
    vec3 colA = 0.5 * sampleClamped(u_texA, uvA - vec2(frostSpread, 0.0)) +
                0.5 * sampleClamped(u_texA, uvA + vec2(frostSpread, 0.0));
    vec3 colB = 0.5 * sampleClamped(u_texB, uvB - vec2(frostSpread, 0.0)) +
                0.5 * sampleClamped(u_texB, uvB + vec2(frostSpread, 0.0));

    float blend = smoothstep(-0.085, 0.085, dist);
    vec3 col = mix(colA, colB, blend);

    // Subtle frosted milky veil + vertical architectural glass ridge speculars
    col = mix(col, col * 1.05 + vec3(0.045, 0.043, 0.039), glassMask * 0.36);
    float ridgeSpec = pow(abs(cos(phase)), 12.0) * glassMask;
    col += vec3(0.96, 0.93, 0.87) * ridgeSpec * (0.20 + 0.12 * u_velocity);
    // Subtle dark vertical flute trough shading for tactile 3D glass depth
    float trough = pow(abs(wave), 3.0) * glassMask;
    col *= 1.0 - trough * 0.09;

    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 7: DOORWAY IRIS — Architectural Portal / Pocket-Door Reveal
  // =========================================================================
  if (u_style == 7) {
    vec2 uvA0 = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA0), 1.0);
      return;
    }

    // Center tall architectural doorway aperture on the admin's doorway focal point
    vec2 center = u_focalA;
    vec2 p = v_uv - center;
    float openW = mix(0.0, 1.18, pow(e, 1.06));
    float openH = mix(0.0, 1.32, pow(e, 0.88));
    float cornerR = 0.022 * (1.0 - e);

    float sdf = sdRoundBox(p, vec2(openW, openH), cornerR);
    float insideMask = 1.0 - smoothstep(-0.004, 0.004, sdf);

    // Subtle double pocket-door outward slide on the outgoing room panels
    float panelSlide = sign(p.x) * e * 0.048 * inten;
    vec2 uvA = roomUV(v_uv - vec2(panelSlide, 0.0), u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    vec2 uvB = roomUV(v_uv, u_texAspect.y, u_scaleB, u_focalB, u_driftB);

    vec3 colA = sampleClamped(u_texA, uvA);
    vec3 colB = sampleClamped(u_texB, uvB);

    // Soft doorway jamb ambient shadow around outer frame & warm bevel light at threshold
    float outerAO = exp(-max(0.0, sdf) / 0.045) * bell;
    colA *= 1.0 - outerAO * 0.30;

    float innerAO = exp(-max(0.0, -sdf) / 0.028) * bell;
    colB *= 1.0 - innerAO * 0.14;

    vec3 col = mix(colA, colB, insideMask);

    // Hairline architectural brass/light doorframe glint while opening
    float frameGlint = exp(-abs(sdf) / 0.0038) * bell;
    col += vec3(0.95, 0.88, 0.76) * frameGlint * 0.28;

    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 8: LOUVER SWEEP — Architectural Timber Louver / Brise-Soleil Wave
  // =========================================================================
  if (u_style == 8) {
    vec2 uvA0 = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA0), 1.0);
      return;
    }

    float slats = 14.0;
    float idx = floor(v_uv.x * slats);
    float slatNorm = idx / max(1.0, slats - 1.0);
    float localX = fract(v_uv.x * slats);

    // Cascading wave across louvers left-to-right
    float rawLocal = clamp((e * 1.48 - slatNorm * 0.48), 0.0, 1.0);
    float localE = rawLocal * rawLocal * (3.0 - 2.0 * rawLocal);

    float angle = localE * PI;
    float c = cos(angle);
    float absC = abs(c);

    // Subtle foreshortening inside each rotating architectural slat
    float projX = 0.5 + (localX - 0.5) / max(0.22, absC);
    float inBlade = smoothstep(0.0, 0.05, projX) * (1.0 - smoothstep(0.95, 1.0, projX));
    float mappedScreenX = clamp((idx + clamp(projX, 0.0, 1.0)) / slats, 0.0, 1.0);

    vec2 uvA = roomUV(vec2(mappedScreenX, v_uv.y), u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    vec2 uvB = roomUV(vec2(mappedScreenX, v_uv.y), u_texAspect.y, u_scaleB, u_focalB, u_driftB);

    float showB = step(0.5, localE);
    vec3 faceCol = mix(sampleClamped(u_texA, uvA), sampleClamped(u_texB, uvB), showB);

    // Directional architectural lighting across rotating blades + warm edge seam
    float lightShade = 0.68 + 0.32 * absC;
    vec3 seamTimber = vec3(0.11, 0.09, 0.075);
    vec3 col = mix(seamTimber, faceCol * lightShade, inBlade);

    // Warm sunlight glint at the 90-degree louver turnover crest
    float glint = exp(-pow(absC / 0.16, 2.0)) * sin(PI * localE);
    col += vec3(0.96, 0.89, 0.76) * glint * 0.14 * inten;

    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 9: VERTICAL ELEVATOR — Architectural Cutaway Section Rise
  // =========================================================================
  if (u_style == 9) {
    vec2 uvA0 = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA0), 1.0);
      return;
    }

    // Structural concrete floor slab rises smoothly bottom-to-top
    float slabHalf = 0.0068 * bell;
    float seamY = mix(1.0 + slabHalf, -slabHalf, e);
    float dSeam = v_uv.y - seamY;

    if (abs(dSeam) < slabHalf) {
      // Warm architectural concrete floor-slab edge (echoing index.html slabs)
      float topLit = smoothstep(slabHalf, -slabHalf, dSeam);
      vec3 slabCol = mix(vec3(0.08, 0.075, 0.07), vec3(0.24, 0.225, 0.205), topLit);
      outColor = vec4(slabCol, 1.0);
      return;
    }

    if (dSeam < 0.0) {
      float shiftedY = v_uv.y + e * (1.0 - 0.14 * inten);
      vec2 uvA = roomUV(vec2(v_uv.x, shiftedY), u_texAspect.x, u_scaleA, u_focalA, u_driftA);
      vec3 colA = sampleClamped(u_texA, uvA);
      float floorShadow = 1.0 - exp(dSeam / 0.042) * 0.22 * bell;
      outColor = vec4(colA * floorShadow, 1.0);
      return;
    } else {
      float shiftedY = v_uv.y - (1.0 - e) * (1.0 - 0.14 * inten);
      vec2 uvB = roomUV(vec2(v_uv.x, shiftedY), u_texAspect.y, u_scaleB, u_focalB, u_driftB);
      vec3 colB = sampleClamped(u_texB, uvB);
      float ceilShadow = 1.0 - exp(-dSeam / 0.052) * 0.26 * bell;
      outColor = vec4(colB * ceilShadow, 1.0);
      return;
    }
  }

  // =========================================================================
  // STYLE 10: DAYLIGHT VEIL — Golden-Hour Sunlight Cross-Wash
  // =========================================================================
  if (u_style == 10) {
    vec2 uvA0 = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    if (e <= 0.0005) {
      outColor = vec4(sampleClamped(u_texA, uvA0), 1.0);
      return;
    }

    // Diagonal shaft of natural daylight gliding gently across the apartment
    float diag = v_uv.x * 0.76 + (1.0 - v_uv.y) * 0.24;
    float wavePos = mix(-0.34, 1.34, e);
    float blend = 1.0 - smoothstep(wavePos - 0.34, wavePos + 0.34, diag);

    vec2 uvA = roomUV(v_uv + vec2(e * 0.018 * inten, 0.0), u_texAspect.x, u_scaleA, u_focalA, u_driftA);
    vec2 uvB = roomUV(v_uv - vec2((1.0 - e) * 0.018 * inten, 0.0), u_texAspect.y, u_scaleB, u_focalB, u_driftB);

    vec3 colA = sampleClamped(u_texA, uvA);
    vec3 colB = sampleClamped(u_texB, uvB);
    vec3 col = mix(colA, colB, blend);

    // Filmic warm highlight veil along the moving sunbeam crest
    float sunCrest = exp(-pow((diag - wavePos) / 0.26, 2.0)) * bell;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float bloomAmt = (0.12 + 0.26 * pow(luma, 1.6)) * sunCrest * inten;
    col = mix(col, min(vec3(1.0), col * vec3(1.08, 1.02, 0.91) + vec3(0.16, 0.135, 0.095)), bloomAmt);

    outColor = vec4(col, 1.0);
    return;
  }

  // =========================================================================
  // STYLE 11: STEADICAM PAN — Velocity-Reactive Architectural Whip-Pan
  // =========================================================================
  vec2 uvA_s = roomUV(v_uv, u_texAspect.x, u_scaleA, u_focalA, u_driftA);
  if (e <= 0.0005) {
    outColor = vec4(sampleClamped(u_texA, uvA_s), 1.0);
    return;
  }

  // Subtle horizontal cinema shutter squeeze + velocity-reactive motion blur
  float blurStrength = (0.036 * bell + 0.038 * u_velocity * bell) * inten;
  float seamPan = mix(1.05, -0.05, e);
  float feather = 0.055 * bell;
  float maskPan = smoothstep(-feather, feather, v_uv.x - seamPan);

  // Subtle shutter lens breathing during rapid whip-pan
  float breath = 1.0 + 0.025 * bell * inten;
  vec2 centeredUV = (v_uv - 0.5) / breath + 0.5;

  float xA = centeredUV.x + e * 0.96;
  float xB = centeredUV.x - (1.0 - e) * 0.96;

  vec2 pUvA = roomUV(vec2(xA, centeredUV.y), u_texAspect.x, u_scaleA, u_focalA, u_driftA);
  vec2 pUvB = roomUV(vec2(xB, centeredUV.y), u_texAspect.y, u_scaleB, u_focalB, u_driftB);

  vec3 cA = sampleHorizBlur(u_texA, pUvA, blurStrength);
  vec3 cB = sampleHorizBlur(u_texB, pUvB, blurStrength);

  outColor = vec4(mix(cA, cB, maskPan), 1.0);
}
`;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
      gl.deleteShader(shader);
      throw new Error(`WebGL2 shader error: ${log}`);
    }
    return shader;
  }

  function createProgram(gl, vertSrc, fragSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || 'Unknown program link error';
      gl.deleteProgram(prog);
      throw new Error(`WebGL2 program link error: ${log}`);
    }
    return prog;
  }

  class PhotoWalkthroughGL {
    constructor(canvas, style = 'portal_dolly', config = {}) {
      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: true,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      if (!gl) {
        throw new Error('WebGL2 unavailable');
      }

      this.canvas = canvas;
      this.gl = gl;
      this.rooms = []; // [{ texture, width, height, aspect, focal }]
      this.setStyle(style, config);

      this.anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      this.maxAniso = this.anisoExt
        ? Math.min(8, gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4)
        : 1;

      this.program = createProgram(gl, VERT_SRC, FRAG_SRC);
      this.vao = gl.createVertexArray();

      this.uniforms = {
        texA: gl.getUniformLocation(this.program, 'u_texA'),
        texB: gl.getUniformLocation(this.program, 'u_texB'),
        texAspect: gl.getUniformLocation(this.program, 'u_texAspect'),
        vpAspect: gl.getUniformLocation(this.program, 'u_vpAspect'),
        panX: gl.getUniformLocation(this.program, 'u_panX'),
        style: gl.getUniformLocation(this.program, 'u_style'),
        intensity: gl.getUniformLocation(this.program, 'u_intensity'),
        velocity: gl.getUniformLocation(this.program, 'u_velocity'),
        dwell: gl.getUniformLocation(this.program, 'u_dwell'),
        trans: gl.getUniformLocation(this.program, 'u_trans'),
        scaleA: gl.getUniformLocation(this.program, 'u_scaleA'),
        scaleB: gl.getUniformLocation(this.program, 'u_scaleB'),
        focalA: gl.getUniformLocation(this.program, 'u_focalA'),
        focalB: gl.getUniformLocation(this.program, 'u_focalB'),
        driftA: gl.getUniformLocation(this.program, 'u_driftA'),
        driftB: gl.getUniformLocation(this.program, 'u_driftB'),
        pointer: gl.getUniformLocation(this.program, 'u_pointer'),
      };

      this.vw = window.innerWidth || 1280;
      this.vh = window.innerHeight || 720;
      this.vpAspect = this.vw / Math.max(1, this.vh);
      this.resize();
    }

    setStyle(style, config = {}) {
      this.styleName = STYLE_INDEX[style] !== undefined ? style : 'portal_dolly';
      this.styleIndex = STYLE_INDEX[this.styleName];
      this.intensityKey = (config && config.intensity) || 'cinematic';
      this.intensity = INTENSITY_MULT[this.intensityKey] || 1.0;
      const dm = config && config.dwellMotion;
      this.dwellMotion = VALID_DWELL_MOTIONS.has(dm) ? dm : 'forward_dolly';
      this.velocityReactive = config && config.velocityReactive !== undefined
        ? Boolean(config.velocityReactive)
        : true;
    }

    resize() {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      let bw = Math.round(vw * dpr);
      let bh = Math.round(vh * dpr);
      const maxDim = 2560;
      if (Math.max(bw, bh) > maxDim) {
        const s = maxDim / Math.max(bw, bh);
        bw = Math.round(bw * s);
        bh = Math.round(bh * s);
      }

      if (this.canvas.width !== bw || this.canvas.height !== bh) {
        this.canvas.width = bw;
        this.canvas.height = bh;
      }

      this.vw = vw;
      this.vh = vh;
      this.vpAspect = vw / vh;
      this.gl.viewport(0, 0, bw, bh);
    }

    uploadRooms(photoEntries) {
      const gl = this.gl;
      this.disposeTextures();

      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

      this.rooms = photoEntries.map((entry) => {
        const bmp = entry.bitmap;
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);

        if (this.anisoExt && this.maxAniso > 1) {
          gl.texParameterf(
            gl.TEXTURE_2D,
            this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT,
            this.maxAniso
          );
        }

        const w = bmp.width || 1920;
        const h = bmp.height || 1080;
        const focal = Array.isArray(entry.focal) && entry.focal.length >= 2
          ? [clamp01(Number(entry.focal[0]) || 0.5), clamp01(Number(entry.focal[1]) || 0.5)]
          : [0.5, 0.5];

        return {
          texture: tex,
          width: w,
          height: h,
          aspect: w / Math.max(1, h),
          focal,
        };
      });

      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    getBaseScale() {
      if (this.dwellMotion === 'still_crisp') {
        return this.styleIndex === 4 ? 1.04 : 1.0;
      }
      if (this.dwellMotion === 'lateral_pan') {
        return this.styleIndex === 4 ? 1.11 : 1.095;
      }
      if (this.dwellMotion === 'crane_arc') {
        return this.styleIndex === 4 ? 1.06 : 1.035;
      }
      // Default: forward_dolly
      return this.styleIndex === 4 ? 1.055 : 1.025;
    }

    // Returns { scale, driftX, driftY } for dwell progress t in [0, 1]
    computeDwellPose(localNorm) {
      const t = clamp01(localNorm);
      const base = this.getBaseScale();

      if (this.dwellMotion === 'still_crisp') {
        return { scale: base, driftX: 0, driftY: 0 };
      }

      if (this.dwellMotion === 'lateral_pan') {
        const span = Math.min(0.48, 0.42 * this.intensity);
        return { scale: base, driftX: (t - 0.5) * 2.0 * span, driftY: 0 };
      }

      if (this.dwellMotion === 'crane_arc') {
        const curve = t * (0.85 + 0.15 * t);
        const zoomAdd = 0.062 * curve * this.intensity;
        const panSpan = Math.min(0.32, 0.26 * this.intensity);
        return {
          scale: base + zoomAdd,
          driftX: (t - 0.5) * 2.0 * panSpan,
          driftY: (0.4 - t * 0.8) * 0.22 * this.intensity,
        };
      }

      // Default: forward_dolly (continuous C1 zoom flow into transition)
      const curve = t * (0.85 + 0.15 * t);
      let zoomAmp = 0.055;
      switch (this.styleIndex) {
        case 0: // portal_dolly
        case 7: // doorway_iris
          zoomAmp = 0.085;
          break;
        case 3: // focus_pull
        case 10: // daylight_veil
          zoomAmp = 0.068;
          break;
        case 4: // spatial_depth
          zoomAmp = 0.058;
          break;
        case 1: // partition_wipe
        case 6: // fluted_glass
        case 8: // louver_sweep
          zoomAmp = 0.050;
          break;
        default:
          zoomAmp = 0.048;
      }
      return { scale: base + zoomAmp * curve * this.intensity, driftX: 0, driftY: 0 };
    }

    computeActiveCropMeta(room, scale, driftX, driftY, panX) {
      const size = 1.0 / Math.max(1.0, scale);
      const fx = room.focal[0];
      const fy = room.focal[1];
      const cx = 0.5 + (fx - 0.5) * (1.0 - size) + driftX * (1.0 - size);
      const cy = 0.5 + (fy - 0.5) * (1.0 - size) + driftY * (1.0 - size);
      const originX = Math.max(0, Math.min(1 - size, cx - 0.5 * size));
      const originY = Math.max(0, Math.min(1 - size, cy - 0.5 * size));

      let visW = 1.0;
      let visH = 1.0;
      let offX = 0.0;
      let offY = 0.0;
      if (room.aspect > this.vpAspect) {
        visW = this.vpAspect / room.aspect;
        offX = (1.0 - visW) * panX;
      } else {
        visH = room.aspect / this.vpAspect;
        offY = (1.0 - visH) * 0.5;
      }

      return {
        originX,
        originY,
        size,
        visW,
        visH,
        offX,
        offY,
        texAspect: room.aspect,
        vw: this.vw,
        vh: this.vh,
      };
    }

    render(progress, panX = 0.5, pointerX = 0, pointerY = 0, velocity = 0) {
      const n = this.rooms.length;
      if (n === 0) return null;

      const seg = progress * n;
      const roomIdx = Math.min(n - 1, Math.floor(seg));
      const local = roomIdx === n - 1 ? clamp01(seg - roomIdx) : seg - roomIdx;

      const roomA = this.rooms[roomIdx];
      const hasNext = roomIdx < n - 1;
      const roomB = hasNext ? this.rooms[roomIdx + 1] : roomA;

      const startPoseB = this.computeDwellPose(0.0);
      let dwell = 0;
      let trans = 0;
      let scaleA = startPoseB.scale;
      let scaleB = startPoseB.scale;
      let driftAx = 0;
      let driftAy = 0;
      let driftBx = startPoseB.driftX;
      let driftBy = startPoseB.driftY;

      if (hasNext && local >= TRANSITION_START) {
        dwell = 1.0;
        const rawT = (local - TRANSITION_START) / (1.0 - TRANSITION_START);
        trans = smootherstep(rawT);

        const endPoseA = this.computeDwellPose(1.0);
        driftAx = endPoseA.driftX;
        driftAy = endPoseA.driftY;

        const pushEase = rawT * (0.45 + 0.55 * trans);
        if (this.styleIndex === 0) {
          scaleA = endPoseA.scale + 0.18 * pushEase * this.intensity;
          scaleB = startPoseB.scale + 0.055 * (1.0 - trans) * this.intensity;
        } else if (this.styleIndex === 7) {
          // Doorway portal pushes Room A toward threshold while Room B emerges from depth
          scaleA = endPoseA.scale + 0.12 * pushEase * this.intensity;
          scaleB = startPoseB.scale + 0.12 * (1.0 - trans) * this.intensity;
        } else if (this.styleIndex === 3) {
          scaleA = endPoseA.scale + 0.08 * pushEase * this.intensity;
          scaleB = startPoseB.scale + 0.038 * (1.0 - trans) * this.intensity;
        } else if (this.styleIndex === 4) {
          scaleA = endPoseA.scale + 0.095 * pushEase * this.intensity;
          scaleB = startPoseB.scale + 0.042 * (1.0 - trans) * this.intensity;
        } else if (this.styleIndex === 10) {
          scaleA = endPoseA.scale + 0.045 * pushEase * this.intensity;
          scaleB = startPoseB.scale + 0.025 * (1.0 - trans) * this.intensity;
        } else {
          scaleA = endPoseA.scale + 0.035 * pushEase * this.intensity;
          scaleB = startPoseB.scale;
        }
      } else {
        const localNorm = clamp01(local / TRANSITION_START);
        dwell = localNorm;
        trans = 0.0;
        const poseA = this.computeDwellPose(localNorm);
        scaleA = poseA.scale;
        driftAx = poseA.driftX;
        driftAy = poseA.driftY;
        scaleB = startPoseB.scale;
      }

      const activeVel = this.velocityReactive ? clamp01(velocity) : 0.0;

      const gl = this.gl;
      gl.useProgram(this.program);
      gl.bindVertexArray(this.vao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, roomA.texture);
      gl.uniform1i(this.uniforms.texA, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, roomB.texture);
      gl.uniform1i(this.uniforms.texB, 1);

      gl.uniform2f(this.uniforms.texAspect, roomA.aspect, roomB.aspect);
      gl.uniform1f(this.uniforms.vpAspect, this.vpAspect);
      gl.uniform1f(this.uniforms.panX, panX);

      gl.uniform1i(this.uniforms.style, this.styleIndex);
      gl.uniform1f(this.uniforms.intensity, this.intensity);
      gl.uniform1f(this.uniforms.velocity, activeVel);
      gl.uniform1f(this.uniforms.dwell, dwell);
      gl.uniform1f(this.uniforms.trans, trans);
      gl.uniform1f(this.uniforms.scaleA, scaleA);
      gl.uniform1f(this.uniforms.scaleB, scaleB);
      gl.uniform2f(this.uniforms.focalA, roomA.focal[0], roomA.focal[1]);
      gl.uniform2f(this.uniforms.focalB, roomB.focal[0], roomB.focal[1]);
      gl.uniform2f(this.uniforms.driftA, driftAx, driftAy);
      gl.uniform2f(this.uniforms.driftB, driftBx, driftBy);
      gl.uniform2f(this.uniforms.pointer, pointerX, pointerY);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);

      const useB = trans > 0.5;
      return this.computeActiveCropMeta(
        useB ? roomB : roomA,
        useB ? scaleB : scaleA,
        useB ? driftBx : driftAx,
        useB ? driftBy : driftAy,
        panX
      );
    }

    disposeTextures() {
      const gl = this.gl;
      for (const r of this.rooms) {
        if (r.texture) gl.deleteTexture(r.texture);
      }
      this.rooms = [];
    }

    dispose() {
      this.disposeTextures();
      if (this.vao) this.gl.deleteVertexArray(this.vao);
      if (this.program) this.gl.deleteProgram(this.program);
      this.vao = null;
      this.program = null;
    }
  }

  PhotoWalkthroughGL.STYLES = [
    // Spatial & Camera
    {
      id: 'portal_dolly',
      group: 'Spatial & Camera',
      name: 'Portal Dolly',
      desc: 'Optical push-through toward each doorway with subtle radial motion blur & warm daylight bloom.',
    },
    {
      id: 'doorway_iris',
      group: 'Spatial & Camera',
      name: 'Architectural Doorway Portal',
      desc: 'Framed double pocket-door threshold opens outward directly from each room’s focal doorway.',
    },
    {
      id: 'corridor_turn',
      group: 'Spatial & Camera',
      name: '3D Corridor Turn',
      desc: 'Perspective 3D corner pivot with realistic directional wall shadow dimming.',
    },
    {
      id: 'spatial_depth',
      group: 'Spatial & Camera',
      name: '2.5D Spatial Parallax',
      desc: 'Foreground floor & furniture separate from far walls on scroll and subtle desktop cursor tilt.',
    },
    {
      id: 'steadicam_pan',
      group: 'Spatial & Camera',
      name: 'Steadicam Velocity Pan',
      desc: 'Horizontal cinema whip-pan whose motion blur responds organically to your scroll speed.',
    },
    // Architectural Surfaces
    {
      id: 'fluted_glass',
      group: 'Architectural Surfaces',
      name: 'Fluted Glass Passage',
      desc: 'Vertical reeded architectural glass partition refracting silhouettes before revealing crisp 2K clarity.',
    },
    {
      id: 'partition_wipe',
      group: 'Architectural Surfaces',
      name: 'Architectural Partition Wipe',
      desc: 'Frosted-glass divider sweeping cleanly between rooms with opposing depth parallax.',
    },
    {
      id: 'louver_sweep',
      group: 'Architectural Surfaces',
      name: 'Timber Louver Wave',
      desc: 'Cascading vertical architectural louvers pivot cleanly from room to room with sunlit edge glints.',
    },
    {
      id: 'horizon_glide',
      group: 'Architectural Surfaces',
      name: 'Gallery Horizon Glide',
      desc: 'Continuous lateral elevation tracking shot with slim dark architectural mullion seam.',
    },
    {
      id: 'vertical_elevator',
      group: 'Architectural Surfaces',
      name: 'Vertical Section Rise',
      desc: 'Architectural cutaway elevation glide with concrete floor-slab divider—ideal on portrait mobile.',
    },
    // Optical & Light
    {
      id: 'focus_pull',
      group: 'Optical & Light',
      name: 'Cinematic Focus-Pull',
      desc: 'Smooth optical rack-focus bokeh softly defocusing out and resolving sharply into the next room.',
    },
    {
      id: 'daylight_veil',
      group: 'Optical & Light',
      name: 'Golden-Hour Daylight Veil',
      desc: 'Diagonal shaft of warm natural sunlight washes gently across rooms with editorial calm.',
    },
  ];

  window.PhotoWalkthroughGL = PhotoWalkthroughGL;
})();
