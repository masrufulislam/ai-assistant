# Akhi AI

Akhi opens directly in Cloud mode. Replies stream through a Vercel function using OpenRouter's free model router. No visitor sign-in or model download is required for Cloud.

## Deploy

1. Extract this archive. Replace the previous project files in GitHub with the contents, including api and vendor. Place index.html and vercel.json at the repository root.
2. Connect the repository to Vercel. For an existing Next.js project, change Framework Preset to Other and remove old build, install and output overrides. Use the repository root.
3. In the Vercel project settings, create a sensitive environment variable named OPENROUTER_API_KEY for Production. Paste the new OpenRouter key as its value. Never put it in GitHub or client code.
4. Deploy or redeploy. Open the Vercel URL, leave Cloud selected and send a short question.

Only OPENROUTER_API_KEY is needed. AKHI_PASSWORD and AKHI_MODEL are unused. GitHub Pages alone cannot run the cloud endpoint.

## How it works

The server fixes the model to openrouter/free, requests low-latency routing and streams up to 2,048 output tokens. Speed, model choice, availability and accuracy vary. Recent messages (up to 15, including inserted text) are sent to OpenRouter and its providers. Up to 50 chats are saved in this browser when storage permits. Avoid sharing confidential information.

The endpoint is public. Visitors share the account quota. The server applies a basic per-instance request limit. For a public launch, consider additional Vercel firewall limits or deployment protection. Revoke previously exposed keys.

For an alternative when the quota is exhausted, select Cloud then On device. That mode downloads roughly 530 MB on first use and runs a small Qwen model in your browser. Mobile devices may have insufficient memory. There is no automatic switch or background model download.

## Local development

Use Node.js 22 or newer and run npm start with OPENROUTER_API_KEY set in the process environment. Visit http://127.0.0.1:8787. No dependency installation is required. Without a key, select On device.

Bundled library licenses are in vendor. On-device inference uses Transformers.js and onnx-community/Qwen2.5-0.5B-Instruct.
