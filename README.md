# Yaqoob Voice Studio

A mobile-first Urdu voice-over PWA. The app sends text to a Cloudflare Worker, which calls Gemini text-to-speech while keeping the API key in Cloudflare Secrets.

## Use

- Open the app over HTTPS.
- Write up to 4,000 characters and choose a voice style.
- Generate and preview a WAV voice track.
- Select a background audio file from the device. The file stays in the browser and is not uploaded.
- Adjust voice and background levels, then download the combined WAV.

## Setup

1. Deploy `worker.js` as a Cloudflare Worker.
2. Add a Production secret named `GEMINI_API_KEY` to the Worker.
3. Keep the app hosted at `https://yk4665703-png.github.io`; the Worker allows requests from this origin.

## Notes

- Gemini TTS availability and free quotas depend on the Google account and can change.
- Text is sent to Google's TTS service. On its free tier, Google may use submitted content to improve its products.
- Audio mixing and WAV encoding run in the user's browser. Selected background audio is not uploaded or committed.
- No API keys or private audio files are included.
