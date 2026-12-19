varying vec3 vNormalWorld;
varying vec3 vViewPos;
varying vec2 vUv;
varying vec3 vLocalPos;

uniform float uTime;
uniform float uReveal;
uniform float uGlitch;
uniform float uColorIntensity;
uniform vec3 uEmerald;
uniform vec3 uTealBright;
uniform vec3 uCoral;
uniform vec3 uFgColor;

// Dusk Wave emerald -> bright teal -> sunset coral thin-film rim (grazing angles only)
vec3 duskWavePrism(float t) {
  float s = fract(t);
  if (s < 0.42) return mix(uEmerald, uTealBright, s / 0.42);
  if (s < 0.72) return mix(uTealBright, uCoral, (s - 0.42) / 0.30);
  return mix(uCoral, uEmerald, (s - 0.72) / 0.28);
}

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(vViewPos);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 3.35);

  float shift = dot(N, vec3(0.52, 0.62, 0.28)) * 0.45 + uTime * 0.035;
  vec3 rimColor = mix(uFgColor * 0.92, duskWavePrism(shift + fresnel * 0.32), uColorIntensity);

  // Key emerald specular bar on the left, warm coral sunset rim on right/behind
  vec3 keyDir = normalize(vec3(-0.72, 0.38, 0.58));
  float keySpec = pow(max(dot(N, normalize(keyDir + V)), 0.0), 46.0);
  vec3 rimDir = normalize(vec3(0.84, 0.28, -0.38));
  float rimSpec = pow(max(dot(N, normalize(rimDir + V)), 0.0), 34.0);

  vec3 col = rimColor * fresnel * 1.48;
  col += mix(uFgColor, uEmerald, uColorIntensity) * keySpec * 0.92;
  col += mix(uFgColor, uCoral, uColorIntensity) * rimSpec * 0.88;

  // Brief iridescent palette reveal sweep on load (1.2s -> 0)
  float sweep = (1.0 - smoothstep(0.0, 1.0, uReveal)) + uGlitch;
  float wave = sin(vLocalPos.y * 18.0 + uTime * 24.0);
  col += mix(uEmerald, uCoral, 0.5 + 0.5 * wave) * abs(wave) * 0.26 * sweep * max(0.25, uColorIntensity);

  float alpha = clamp(fresnel * 0.88 + (keySpec + rimSpec) * 0.46, 0.0, 0.94);
  gl_FragColor = vec4(col, alpha);
}
