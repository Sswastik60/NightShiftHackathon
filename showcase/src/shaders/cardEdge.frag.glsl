varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

uniform sampler2D uMap;
uniform float uFocus;
uniform float uHover;
uniform float uTime;
uniform vec3 uCardHue;
uniform vec3 uTealBright;
uniform vec3 uEmerald;
uniform vec3 uCoral;
uniform vec3 uFgColor;
uniform float uColorIntensity;

float roundedBoxSDF(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Dusk Wave teal -> emerald -> coral thin 1px edge sweep
vec3 duskWaveEdge(float t) {
  float s = fract(t);
  if (s < 0.38) return mix(uTealBright, uEmerald, s / 0.38);
  if (s < 0.72) return mix(uEmerald, uCoral, (s - 0.38) / 0.34);
  return mix(uCoral, uTealBright, (s - 0.72) / 0.28);
}

void main() {
  vec2 centered = vUv - 0.5;
  float dist = roundedBoxSDF(centered, vec2(0.495, 0.495), 0.048);
  float mask = 1.0 - smoothstep(-0.003, 0.003, dist);
  if (mask < 0.01) discard;

  vec3 tex = texture2D(uMap, vUv).rgb;

  // Crisp thin edge carrying teal-to-coral sweep (brighter on active/hover card)
  float edgeBand = smoothstep(-0.014, -0.001, dist);
  float outerHalo = smoothstep(-0.056, -0.002, dist) * 0.18;
  float angle = atan(centered.y, centered.x) * 0.15915 + 0.5;
  vec3 sweepColor = mix(uFgColor * 0.88, duskWaveEdge(angle + uTime * 0.035), uColorIntensity);
  vec3 activeHue = mix(uFgColor * 0.94, uCardHue, uColorIntensity);
  vec3 rimCol = mix(sweepColor, activeHue, uFocus * 0.52);

  // Delicate soft optical glass sheen sweeping diagonally across card
  float glintPos = centered.x + centered.y * 0.65 - (uHover * 0.16 - 0.12 + sin(uTime * 0.32) * 0.03);
  float glint = pow(smoothstep(0.24, 0.0, abs(glintPos)), 2.8);

  float brightness = mix(0.52, 1.08, uFocus) + uHover * 0.12;
  vec3 col = tex * brightness;
  col += rimCol * edgeBand * (0.58 + uFocus * 0.92 + uHover * 0.48);
  col += activeHue * outerHalo * (uFocus + uHover * 0.65);
  col += mix(uFgColor, uTealBright, 0.22) * glint * (0.025 + uFocus * 0.045);

  float alpha = mask * mix(0.58, 0.96, uFocus);
  gl_FragColor = vec4(col, alpha);
}
