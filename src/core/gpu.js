// Qué tarjeta gráfica está usando el navegador.
export function readGpu(renderer) {
  const gl = renderer.getContext();
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    .replace(/^ANGLE \((.*)\)$/, '$1')
    .replace(/,? ?Direct3D.*$/, '')
    .replace(/\(0x[0-9A-F]+\)/i, '')
    .trim();
  return {
    name,
    software: /swiftshader|llvmpipe|basic render|software/i.test(name),
    integrated: /intel|uhd|iris|radeon\(tm\) graphics|vega \d+ /i.test(name),
  };
}
