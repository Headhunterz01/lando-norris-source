// The loader should stay responsive while the graphics driver starts.
try {
  const context = new OffscreenCanvas(8, 8).getContext('webgl2', {powerPreference:'high-performance'});
  if(context) {
    context.clearColor(.25, .5, .75, 1);
    context.clear(context.COLOR_BUFFER_BIT);
    const pixel = new Uint8Array(4);
    context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel);
    postMessage(pixel[3]===255);
  } else postMessage(null);
} catch { postMessage(null); }
