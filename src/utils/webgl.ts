import type { PerformanceProfile } from '../types/city';

export interface WebGLCapabilitiesReport {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererString: string;
  maxTextureSize: number;
  recommendedProfile: PerformanceProfile;
}

let cachedReport: WebGLCapabilitiesReport | null = null;

/**
 * Probes WebGL2 support and detects software WebGL rasterizers (SwiftShader, llvmpipe, WARP)
 * from the GPU renderer string so rendering cost adapts gracefully without changing scene content.
 */
export function detectWebGLCapabilities(): WebGLCapabilitiesReport {
  if (cachedReport) return cachedReport;

  if (typeof document === 'undefined') {
    cachedReport = {
      supported: false,
      isSoftwareGl: true,
      rendererString: 'SSR',
      maxTextureSize: 2048,
      recommendedProfile: 'performance',
    };
    return cachedReport;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);

    if (!gl) {
      cachedReport = {
        supported: false,
        isSoftwareGl: true,
        rendererString: 'Unavailable',
        maxTextureSize: 0,
        recommendedProfile: 'performance',
      };
      return cachedReport;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || 'Unknown WebGL');
    const maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);

    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const isMobile =
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;

    let recommendedProfile: PerformanceProfile = 'balanced';
    if (isSoftwareGl || (isMobile && cores <= 4)) {
      recommendedProfile = 'performance';
    } else if (!isMobile && cores >= 8 && maxTextureSize >= 8192) {
      recommendedProfile = 'high';
    }

    cachedReport = {
      supported: true,
      isSoftwareGl,
      rendererString: gpu,
      maxTextureSize,
      recommendedProfile,
    };
    return cachedReport;
  } catch {
    cachedReport = {
      supported: false,
      isSoftwareGl: true,
      rendererString: 'Error',
      maxTextureSize: 0,
      recommendedProfile: 'performance',
    };
    return cachedReport;
  }
}

export interface QualityPresetConfig {
  dpr: number;
  shadows: boolean;
  shadowMapSize: number;
  chunkRadius: number;
  trafficCount: number;
  pedestrianCount: number;
  rainCount: number;
  enableBloom: boolean;
  fogFar: number;
  lodHighDistance: number;
}

export function getQualityPreset(profile: PerformanceProfile, isSoftwareGl: boolean): QualityPresetConfig {
  if (isSoftwareGl) {
    return {
      dpr: 1,
      shadows: false,
      shadowMapSize: 512,
      chunkRadius: 2,
      trafficCount: profile === 'high' ? 18 : profile === 'balanced' ? 12 : 8,
      pedestrianCount: profile === 'high' ? 28 : profile === 'balanced' ? 18 : 10,
      rainCount: profile === 'performance' ? 250 : 500,
      enableBloom: false,
      fogFar: 620,
      lodHighDistance: 200,
    };
  }

  switch (profile) {
    case 'high':
      return {
        dpr: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2),
        shadows: true,
        shadowMapSize: 2048,
        chunkRadius: 3,
        trafficCount: 30,
        pedestrianCount: 48,
        rainCount: 1400,
        enableBloom: true,
        fogFar: 820,
        lodHighDistance: 320,
      };
    case 'balanced':
      return {
        dpr: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5),
        shadows: true,
        shadowMapSize: 1024,
        chunkRadius: 2,
        trafficCount: 20,
        pedestrianCount: 30,
        rainCount: 800,
        enableBloom: false,
        fogFar: 680,
        lodHighDistance: 240,
      };
    case 'performance':
    default:
      return {
        dpr: 1,
        shadows: false,
        shadowMapSize: 512,
        chunkRadius: 2,
        trafficCount: 10,
        pedestrianCount: 14,
        rainCount: 350,
        enableBloom: false,
        fogFar: 540,
        lodHighDistance: 160,
      };
  }
}
