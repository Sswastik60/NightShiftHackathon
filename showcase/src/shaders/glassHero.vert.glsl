varying vec3 vNormalWorld;
varying vec3 vViewPos;
varying vec2 vUv;
varying vec3 vLocalPos;

uniform float uTime;
uniform float uReveal;
uniform float uGlitch;

void main() {
  vUv = uv;
  vLocalPos = position;

  vec3 pos = position;
  if (uGlitch > 0.001) {
    float slice = sin(pos.y * 14.0 + uTime * 20.0);
    pos.x += step(0.9, abs(slice)) * slice * 0.03 * uGlitch;
  }

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vec4 mvPos = viewMatrix * worldPos;
  vViewPos = -mvPos.xyz;

  gl_Position = projectionMatrix * mvPos;
}
