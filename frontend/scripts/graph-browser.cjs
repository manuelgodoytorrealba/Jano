/* global document */
const { chromium } = require('playwright');

const hardware = process.env.GRAPH_GPU === '1';

exports.launch = () =>
  chromium.launch({
    executablePath: process.env.CHROME,
    args: [
      '--enable-precise-memory-info',
      ...(hardware
        ? ['--enable-gpu', '--use-angle=vulkan', '--disable-software-rasterizer']
        : ['--enable-unsafe-swiftshader']),
    ],
  });

// Check the product's context without creating a second context for diagnostics.
exports.verifyRenderer = async (page) => {
  const renderer = await page.evaluate(() => {
    const gl = document.querySelector('.spatial-host canvas:last-child').getContext('webgl2');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  });
  if (
    hardware &&
    (!renderer || /swiftshader|llvmpipe|lavapipe|software|basic render/i.test(renderer))
  )
    throw Error('Hardware renderer unavailable: ' + renderer);
  return renderer;
};
