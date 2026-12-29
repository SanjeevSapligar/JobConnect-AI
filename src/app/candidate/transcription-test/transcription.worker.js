import { pipeline, env } from '@huggingface/transformers';

let transcriberPromise;
env.allowLocalModels = false;
env.useBrowserCache = true;

async function loadTranscriber(modelId) {
  if (navigator.gpu) {
    try {
      self.postMessage({ type: 'status', message: 'WebGPU detected. Trying GPU acceleration…' });
      const accelerated = await pipeline('automatic-speech-recognition', modelId, {
        dtype: 'fp32',
        device: 'webgpu',
        progress_callback: progress => self.postMessage({ type: 'progress', progress })
      });
      self.postMessage({ type: 'status', message: 'Whisper loaded with WebGPU acceleration.' });
      return { transcriber: accelerated, device: 'webgpu' };
    } catch (error) {
      self.postMessage({ type: 'status', message: 'WebGPU could not be used on this device. Falling back to WASM CPU processing…' });
    }
  } else {
    self.postMessage({ type: 'status', message: 'WebGPU is not available. Using WASM CPU processing…' });
  }

  const transcriber = await pipeline('automatic-speech-recognition', modelId, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: progress => self.postMessage({ type: 'progress', progress })
  });
  return { transcriber, device: 'wasm' };
}

self.onmessage = async event => {
  const { audio, language, model } = event.data || {};
  try {
    const modelId = model === 'small' ? 'Xenova/whisper-small' : model === 'base' ? 'Xenova/whisper-base' : 'Xenova/whisper-tiny';
    if (!transcriberPromise) transcriberPromise = loadTranscriber(modelId);
    const loaded = await transcriberPromise;
    const transcriber = loaded.transcriber;
    const parts = [];
    const segmentSamples = 85 * 16000;
    const total = Math.ceil(audio.length / segmentSamples);
    for (let index = 0; index < total; index++) {
      const segment = audio.subarray(index * segmentSamples, Math.min((index + 1) * segmentSamples, audio.length));
      self.postMessage({ type: 'status', message: 'Transcribing segment ' + (index + 1) + ' of ' + total + ' using ' + loaded.device.toUpperCase() + '…' });
      const options = { sampling_rate: 16000, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 };
      if (language !== 'auto') options.language = language;
      const result = await transcriber(segment, options);
      if (result?.text?.trim()) parts.push(result.text.trim());
    }
    self.postMessage({ type: 'done', text: parts.join('\\n\\n'), total, device: loaded.device });
  } catch (error) {
    transcriberPromise = null;
    self.postMessage({ type: 'error', message: error?.message || 'Unknown transcription error' });
  }
};
