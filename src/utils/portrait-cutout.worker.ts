import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import wasmModule from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import wasmBinary from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

const modelSide = 1024;
const plane = modelSide * modelSide;
type ModelFile = { size: number; chunks: { hash: string; offsets: [number, number] }[] };

async function loadPortraitModel() {
  const response = await fetch('/imgly-data/resources.json');
  if (!response.ok) throw new Error('Portrait model list unavailable.');
  const manifest: Record<string, ModelFile> = await response.json();
  const model = manifest['/models/medium'];
  if (!model || !Number.isSafeInteger(model.size) || model.size <= 0 || model.size > 100 * 1024 ** 2) {
    throw new Error('Portrait model unavailable.');
  }
  const bytes = new Uint8Array(model.size);
  let offset = 0;
  for (const { hash, offsets } of model.chunks) {
    if (!/^[a-f0-9]{64}$/.test(hash) || offsets[0] !== offset || offsets[1] > model.size) {
      throw new Error('Invalid portrait model chunk.');
    }
    const part = await fetch('/imgly-data/' + hash);
    if (!part.ok) throw new Error('Portrait model download failed.');
    const chunk = new Uint8Array(await part.arrayBuffer());
    if (!chunk.length || chunk.length !== offsets[1] - offset) throw new Error('Portrait model download incomplete.');
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  if (offset !== model.size) throw new Error('Portrait model download incomplete.');
  env.wasm.numThreads = 1;
  env.wasm.proxy = false;
  env.wasm.wasmPaths = { mjs: new URL(wasmModule, self.location.href).href, wasm: new URL(wasmBinary, self.location.href).href };
  return InferenceSession.create(bytes, { executionProviders: ['wasm'] });
}

async function cutout(photo: Blob) {
  const image = await createImageBitmap(photo);
  const small = new OffscreenCanvas(modelSide, modelSide);
  const pixels = small.getContext('2d', { willReadFrequently: true })!;
  pixels.drawImage(image, 0, 0, modelSide, modelSide);
  const mask = pixels.getImageData(0, 0, modelSide, modelSide);
  const channels = new Float32Array(plane * 3);
  // The hosted IS-Net model expects normalized RGB planes and returns a
  // foreground probability for each pixel.
  for (let i = 0; i < plane; i++) {
    for (let channel = 0; channel < 3; channel++) {
      channels[channel * plane + i] = (mask.data[4 * i + channel] - 128) / 256;
    }
  }
  const session = await loadPortraitModel();
  const input = new Tensor('float32', channels, [1, 3, modelSide, modelSide]);
  const { output } = await session.run({ input }, ['output']);
  const foreground = output.data;
  if (!(foreground instanceof Float32Array) || foreground.length !== plane) throw new Error('Unexpected portrait mask.');
  for (let i = 0; i < plane; i++) mask.data[4 * i + 3] = foreground[i] * 255;
  pixels.putImageData(mask, 0, 0);
  // Both admin editors export 800 x 1000. Retain resolution for cropping,
  // while bounding the final canvas for full-size phone camera photos.
  const scale = Math.min(1, 4096 / Math.max(image.width, image.height));
  const result = new OffscreenCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
  const draw = result.getContext('2d')!;
  draw.drawImage(image, 0, 0, result.width, result.height);
  draw.globalCompositeOperation = 'destination-in';
  draw.drawImage(small, 0, 0, result.width, result.height);
  image.close();
  return result.convertToBlob({ type: 'image/png' });
}

self.onmessage = async ({ data }: MessageEvent<Blob>) => {
  try {
    self.postMessage(await cutout(data));
  } catch (error) {
    self.postMessage(error instanceof Error ? error.message : 'Portrait processing failed.');
  }
};
