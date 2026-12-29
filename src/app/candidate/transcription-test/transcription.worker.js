import { pipeline, env } from '@huggingface/transformers';

let transcriberPromise;
env.allowLocalModels = false;
env.useBrowserCache = true;

self.onmessage = async event => {
  const { audio, language, model } = event.data || {};
  try {
    if (!transcriberPromise) {
      self.postMessage({ type: 'status', message: 'Loading the local Whisper model in a background worker…' });
      transcriberPromise = pipeline('automatic-speech-recognition', (model === 'small' ? 'Xenova/whisper-small' : model === 'base' ? 'Xenova/whisper-base' : 'Xenova/whisper-tiny'), {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: progress => self.postMessage({ type: 'progress', progress })
      });
    }
    const transcriber = await transcriberPromise;
    const parts = [];
    const segmentSamples = 85 * 16000;
    const total = Math.ceil(audio.length / segmentSamples);
    for (let index = 0; index < total; index++) {
      const segment = audio.subarray(index * segmentSamples, Math.min((index + 1) * segmentSamples, audio.length));
      self.postMessage({ type: 'status', message: `Transcribing segment ${index + 1} of ${total} in the background…` });
      const options = { sampling_rate: 16000, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 };
      if (language !== 'auto') options.language = language;
      const result = await transcriber(segment, options);
      if (result?.text?.trim()) parts.push(result.text.trim());
    }
    self.postMessage({ type: 'done', text: parts.join('\n\n'), total });
  } catch (error) {
    self.postMessage({ type: 'error', message: error?.message || 'Unknown transcription error' });
  }
};
