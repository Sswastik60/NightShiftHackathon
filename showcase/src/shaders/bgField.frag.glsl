varying vec2 vUv;

uniform float uTime;
uniform float uProjectMode;
uniform vec2 uPointer;
uniform vec3 uBgColor;
uniform vec3 uBgDeepColor;
uniform vec3 uTealColor;
uniform vec3 uKeyColor;
uniform vec3 uCoralColor;
uniform vec3 uCoralSoftColor;
uniform vec3 uFgColor;
uniform float uTealHazeIntensity;
uniform float uCoralHazeIntensity;
uniform float uColorIntensity;

void main() {
  vec2 uv = vUv;
  vec2 aspect = vec2(1.6, 1.0);
  vec2 p = (uv - 0.5) * aspect;

  // True Dusk Wave dark teal-black base (--bg)
  vec3 col = uBgColor;

  // Upper/right deep-teal volumetric haze behind the hero glass object
  vec2 heroPos = vec2(0.28, 0.08) + uPointer * 0.05;
  vec2 upperTealPos = vec2(0.18, 0.28) + uPointer * 0.03;
  // Low coral sunset glow along the bottom edge / horizon behind the floor reflection
  vec2 horizonPos = vec2(0.26, -0.44) + uPointer * 0.025;
  vec2 coralRimPos = vec2(0.58, -0.34) + uPointer * 0.02;

  float deepLift = exp(-dot(p - upperTealPos, p - upperTealPos) * 1.65);
  float tealCloud = exp(-dot(p - heroPos, p - heroPos) * 2.55);
  float keyCore = exp(-dot(p - heroPos, p - heroPos) * 8.4);

  // Flattened wide band for the distant sunset horizon
  vec2 hp = p - horizonPos;
  float coralBand = exp(-(hp.x * hp.x * 1.15 + hp.y * hp.y * 12.5));
  float coralLift = exp(-dot(p - coralRimPos, p - coralRimPos) * 3.8);

  vec3 monoLow = uFgColor * 0.06;
  vec3 monoMid = uFgColor * 0.22;
  vec3 monoHi = uFgColor * 0.42;

  vec3 deepMix = mix(monoLow, uBgDeepColor * 2.2, uColorIntensity);
  vec3 tealMix = mix(monoLow * 1.4, uTealColor * 1.85, uColorIntensity);
  vec3 keyMix = mix(monoMid, uKeyColor, uColorIntensity);
  vec3 coralMix = mix(monoMid * 0.75, uCoralColor, uColorIntensity);
  vec3 coralSoftMix = mix(monoHi * 0.55, uCoralSoftColor, uColorIntensity);

  float modeDim = 1.0 - uProjectMode * 0.42;
  float tealScale = uTealHazeIntensity * modeDim;
  float coralScale = uCoralHazeIntensity * modeDim;

  col += deepMix * deepLift * 0.22 * tealScale;
  col += tealMix * tealCloud * 0.24 * tealScale;
  col += keyMix * keyCore * 0.16 * tealScale;
  col += coralMix * coralBand * 0.15 * coralScale;
  col += coralSoftMix * coralLift * 0.055 * coralScale;

  // Keep left headline zone dark and razor-sharp for 7:1+ contrast
  float leftQuiet = smoothstep(-0.78, 0.08, p.x);
  col = mix(mix(uBgColor, col, 0.36), col, leftQuiet);

  // Thin neutral white grid at very low opacity, catching emerald/active hue near glass & pointer
  vec2 gridUv = uv * vec2(28.0, 16.0);
  vec2 g = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
  float line = 1.0 - min(min(g.x, g.y), 1.0);

  float nearObj = exp(-dot(p - heroPos, p - heroPos) * 2.4);
  float nearPtr = exp(-dot(p - uPointer * 0.5, p - uPointer * 0.5) * 4.8);
  float gridGlow = clamp(nearObj * 0.85 + nearPtr * 0.55, 0.0, 1.0);
  vec3 gridColor = mix(uFgColor * 0.45, keyMix * 1.15, gridGlow * 0.9);
  col += gridColor * line * (0.014 + gridGlow * 0.068);

  // Gentle vignette settling back to --bg
  float vig = smoothstep(1.38, 0.34, length(p));
  col = mix(uBgColor, col, mix(0.32, 1.0, vig));

  gl_FragColor = vec4(max(col, uBgColor * 0.85), 1.0);
}
