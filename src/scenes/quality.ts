/** Níveis de qualidade e detecção do aparelho. Sem dependência de Three.js. */
export type Tier = 'economico' | 'equilibrado' | 'cinematografico';
export type QualityPref = 'auto' | Tier;

export interface Quality {
  tier: Tier; dpr: number; post: boolean; dof: boolean; mirror: boolean; motionBlur: boolean;
  shadow: number; density: number; particles: number; fps: number; samples: number;
}
export const QUALITY: Record<Tier, Quality> = {
  economico: { tier: 'economico', dpr: 1, post: false, dof: false, mirror: false, motionBlur: false, shadow: 0, density: 0.4, particles: 0.25, fps: 30, samples: 0 },
  equilibrado: { tier: 'equilibrado', dpr: 1.5, post: true, dof: false, mirror: false, motionBlur: true, shadow: 1024, density: 0.7, particles: 0.6, fps: 60, samples: 4 },
  cinematografico: { tier: 'cinematografico', dpr: 2, post: true, dof: true, mirror: true, motionBlur: true, shadow: 2048, density: 1, particles: 1, fps: 60, samples: 4 },
};
export const LOWER: Record<Tier, Tier | null> = { cinematografico: 'equilibrado', equilibrado: 'economico', economico: null };

let gpu: string | null | undefined;
/** Nome da GPU, ou null quando não há WebGL 2. */
export function gpuName(): string | null {
  if (gpu !== undefined) return gpu;
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2');
    if (!gl) return (gpu = null);
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || 'desconhecida');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { gpu = null; }
  return gpu;
}
export const hasWebGL = () => gpuName() !== null;

export function detectTier(name = gpuName() ?? '', nav: { cores?: number; memory?: number; coarse?: boolean; saveData?: boolean } = deviceInfo()): Tier {
  const g = name.toLowerCase();
  if (nav.saveData || /swiftshader|llvmpipe|software|basic render/.test(g)) return 'economico';
  if (/mali-(4|t|g3|g5[127])|adreno \(tm\) [2-5]\d\d|adreno [2-5]\d\d|powervr|videocore|intel.*(hd graphics [2-5]\d{2,3}\b)/.test(g)) return 'economico';
  if ((nav.cores ?? 8) <= 4 && (nav.memory ?? 8) <= 3) return 'economico';
  if (nav.coarse) return 'equilibrado';
  if (/nvidia|geforce|rtx|radeon (rx|pro)|apple m\d|apple gpu/.test(g) && (nav.cores ?? 8) >= 8) return 'cinematografico';
  return 'equilibrado';
}
export function deviceInfo() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return { cores: n.hardwareConcurrency, memory: n.deviceMemory, coarse: matchMedia('(pointer: coarse)').matches, saveData: n.connection?.saveData };
}
