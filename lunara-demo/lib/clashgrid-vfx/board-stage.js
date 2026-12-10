// CSS coordinates stay aligned with the board at every device pixel ratio.
export function boardStage(layer, className) {
  const {width, height} = layer.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio, 1.5);
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  layer.append(canvas);
  return {canvas, context, width, height};
}

export const clamp = value => Math.max(0, Math.min(1, value));
export const smooth = value => {
  const x = clamp(value);
  return x * x * (3 - 2 * x);
};
