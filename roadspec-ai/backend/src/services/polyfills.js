import * as canvas from '@napi-rs/canvas';

globalThis.DOMMatrix ??= canvas.DOMMatrix;
globalThis.Path2D ??= canvas.Path2D;
globalThis.ImageData ??= canvas.ImageData;