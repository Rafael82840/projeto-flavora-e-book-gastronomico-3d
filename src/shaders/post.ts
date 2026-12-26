/** Pós-processamento: brilho controlado, profundidade de campo, desfoque de movimento e acabamento. */
export const FULLSCREEN = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const NEUTRAL = /* glsl */ `
vec3 neutral(vec3 c) {
  const float s = .76, k = .15;
  c = max(c, 0.);
  float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04;
  c -= o;
  float p = max(c.r, max(c.g, c.b));
  if (p < s) return c;
  float d = 1. - s, n = 1. - d * d / (p + d - s);
  c *= n / p;
  return mix(c, vec3(n), 1. - 1. / (k * (p - n) + 1.));
}`;

/** Extrai o brilho e reduz pela metade. Só objetos brilham: o fundo tem alfa zero. */
export const BLOOM_DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float threshold;
vec3 s(vec2 o) {
  vec4 c = texture2D(t, vUv + o * px);
  if (threshold <= 0.) return c.rgb;
  float l = max(c.r, max(c.g, c.b));
  return min(c.rgb * smoothstep(threshold, threshold * 1.8, l) * clamp(c.a, 0., 1.), vec3(6.));
}
void main() {
  vec3 c = s(vec2(0.)) * 4. + s(vec2(1.)) + s(vec2(-1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.));
  gl_FragColor = vec4(c / 8., 1.);
}`;
export const BLOOM_UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
void main() {
  vec3 c = texture2D(t, vUv + vec2(-2., 0.) * px).rgb + texture2D(t, vUv + vec2(2., 0.) * px).rgb + texture2D(t, vUv + vec2(0., 2.) * px).rgb + texture2D(t, vUv + vec2(0., -2.) * px).rgb;
  c += 2. * (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb);
  gl_FragColor = vec4(c / 12., 1.);
}`;

/** Curva de tons. O fundo sai com a cor exata da interface. */
export const GRADE = /* glsl */ `
varying vec2 vUv; uniform sampler2D t, tBloom; uniform float bloom;
${NEUTRAL}
void main() {
  vec4 c = texture2D(t, vUv);
  c.rgb += texture2D(tBloom, vUv).rgb * bloom;
  gl_FragColor = vec4(mix(c.rgb, neutral(c.rgb), clamp(c.a, 0., 1.)), 1.);
}`;

/** Desfoque por disco em meia resolução, guiado pela profundidade. */
export const DOF = /* glsl */ `
varying vec2 vUv; uniform sampler2D t, tDepth; uniform vec2 px; uniform float near, far, focus, range, maxR;
float dist(vec2 uv) { float z = texture2D(tDepth, uv).r; return near * far / (far - z * (far - near)); }
float coc(float d) { return clamp((abs(d - focus) - range * .35) / range, 0., 1.) * (d < focus ? 1.15 : .85); }
void main() {
  // Menor profundidade dos vizinhos: preserva traços finos em foco.
  vec2 e = px * .75;
  float d0 = min(min(dist(vUv + e), dist(vUv - e)), min(dist(vUv + vec2(e.x, -e.y)), dist(vUv + vec2(-e.x, e.y)))), c0 = coc(d0), r = max(c0, .35) * maxR, w = 1., m = c0;
  vec3 sum = texture2D(t, vUv).rgb;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
  for (int i = 0; i < 26; i++) {
    float f = sqrt((float(i) + .5) / 26.); a += 2.39996;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * f * maxR * px;
    float d = dist(uv), c = coc(d);
    // Uma amostra só contribui se o próprio desfoque alcançar este ponto.
    float reach = d < d0 - .05 ? c : min(c, max(c0, .001));
    float k = smoothstep(f - .12, f + .12, reach);
    sum += texture2D(t, uv).rgb * k; w += k; if (d < d0 - .05) m = max(m, k * c);
  }
  gl_FragColor = vec4(sum / w, m);
}`;

export const FINAL = /* glsl */ `
varying vec2 vUv; uniform sampler2D t, tBloom, tDof; uniform float bloom, time, vignette, grain; uniform vec2 motion, px;
${NEUTRAL}
vec3 at(vec2 uv) {
  #ifdef DOF
    // Reamostragem em tenda: apaga o granulado do disco em meia resolução.
    vec4 d = texture2D(tDof, uv) * 2.;
    d += texture2D(tDof, uv + px * vec2(1.4, .6)) + texture2D(tDof, uv + px * vec2(-1.4, -.6)) + texture2D(tDof, uv + px * vec2(-.6, 1.4)) + texture2D(tDof, uv + px * vec2(.6, -1.4));
    d += texture2D(tDof, uv + px * vec2(2.2, -2.2)) + texture2D(tDof, uv + px * vec2(-2.2, 2.2)) + texture2D(tDof, uv + px * vec2(2.2, 2.2)) + texture2D(tDof, uv + px * vec2(-2.2, -2.2));
    d /= 10.;
    return mix(texture2D(t, uv).rgb, d.rgb, smoothstep(.05, .4, d.a));
  #else
    vec4 c = texture2D(t, uv);
    c.rgb += texture2D(tBloom, uv).rgb * bloom;
    return mix(c.rgb, neutral(c.rgb), clamp(c.a, 0., 1.));
  #endif
}
void main() {
  vec3 c = at(vUv);
  float l = length(motion);
  if (l > .0008) {
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    // O centro, onde está o prato escolhido, permanece legível.
    float k = smoothstep(.05, .5, abs(vUv.x - .5) + abs(vUv.y - .5) * .4);
    for (int i = 0; i < 8; i++) c += at(vUv + motion * k * ((float(i) + n) / 8. - .5));
    c /= 9.;
  }
  vec2 q = vUv - .5;
  c *= 1. - vignette * smoothstep(.25, .95, dot(q, q) * 2.2);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + time * 60., vec2(12.9898, 78.233))) * 43758.5453) - .5) * grain;
}`;
