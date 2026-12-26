export const EARTH_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vP;
void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const EARTH_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vP;
uniform sampler2D day, night, data; uniform vec3 sun, air; uniform float cloud, spin;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  vec2 px = vec2(1. / 1024., 1. / 512.);
  vec3 d = texture2D(data, vUv).rgb;
  // Relevo por diferença de altura, no plano tangente da esfera.
  float hx = texture2D(data, vUv + vec2(px.x, 0.)).r - texture2D(data, vUv - vec2(px.x, 0.)).r, hy = texture2D(data, vUv + vec2(0., px.y)).r - texture2D(data, vUv - vec2(0., px.y)).r;
  vec3 T = normalize(cross(vec3(0., 1., 0.), N)), B = cross(N, T);
  vec3 n = normalize(N - (T * hx + B * hy) * 1.5);
  float l = dot(N, sun), light = smoothstep(-.12, .55, dot(n, sun)), dayK = smoothstep(-.14, .24, l);
  vec3 c = pow(texture2D(day, vUv).rgb, vec3(.86));
  c = mix(c, c * vec3(1.08, 1.02, .92), 1. - d.g);
  float shade = texture2D(data, vUv + vec2(spin + .004, .003)).b * cloud;
  vec3 col = c * (light * 1.75 + .05) * (1. - shade * .5);
  vec3 H = normalize(sun + V);
  col += vec3(1., .9, .72) * pow(max(dot(N, H), 0.), 90.) * d.g * .22 * dayK;
  vec3 lamp = texture2D(night, vUv).rgb;
  col += lamp * lamp * vec3(2.6, 1.7, .8) * (1. - dayK) * (1. - shade * .7);
  float f = pow(1. - max(dot(N, V), 0.), 3.2);
  col = mix(col, air * (.35 + dayK * 1.15), f * .72 * (.25 + dayK));
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export const CLOUD_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vP; uniform sampler2D data; uniform vec3 sun;
void main() {
  float a = texture2D(data, vUv).b, l = smoothstep(-.12, .5, dot(normalize(vN), sun));
  float edge = smoothstep(0., .35, dot(normalize(vN), normalize(cameraPosition - vP)));
  gl_FragColor = vec4(vec3(l * 1.25 + .03), smoothstep(.06, .9, a) * .85 * edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export const AIR_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vP; uniform vec3 sun, air; uniform float k;
void main() {
  vec3 V = normalize(cameraPosition - vP); float d = dot(-normalize(vN), V);
  // Casca externa vista por dentro: densa no limbo, some no vazio.
  float g = pow(clamp(d * 1.75, 0., 1.), 5.), l = smoothstep(-.55, .5, dot(normalize(vP), sun));
  gl_FragColor = vec4(air * (.35 + l * 1.3), g * k * (.18 + l * .82));
  #include <colorspace_fragment>
}`;
