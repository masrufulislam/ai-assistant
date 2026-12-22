let model, loading;
async function init() {
  const { pipeline, TextStreamer, env } =
    await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js");
  env.allowLocalModels = false;
  env.backends.onnx.wasm.numThreads = 1;
  const generate = await pipeline(
    "text-generation",
    "onnx-community/Qwen2.5-0.5B-Instruct",
    {
      device: "wasm",
      dtype: "q8",
      progress_callback(p) {
        if (p.status === "progress" && p.file.endsWith(".onnx"))
          postMessage({ progress: Math.round((p.loaded / 512096557) * 100) });
      },
    },
  );
  return { generate, TextStreamer };
}
onmessage = async ({ data }) => {
  try {
    const { generate, TextStreamer } = (model ||= await (loading ||= init()));
    postMessage({ ready: true });
    const streamer = new TextStreamer(generate.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (chunk) => postMessage({ chunk }),
    });
    const messages = data.messages;
    const count = () =>
      generate.tokenizer.apply_chat_template(messages, {
        add_generation_prompt: true,
      }).size;
    while (messages.length > 2 && count() > 1600) messages.splice(1, 2);
    if (count() > 3000)
      return postMessage({
        error: "Please shorten the message or switch to Cloud.",
      });
    await generate(messages, {
      streamer,
      max_new_tokens: 512,
      do_sample: false,
      repetition_penalty: 1.08,
    });
    postMessage({ done: true });
  } catch (e) {
    console.error(e);
    loading = null;
    postMessage({
      error: model
        ? "Local generation failed. Try a shorter message."
        : "Could not load the model. Check your connection and available memory, then retry in Chrome or Edge.",
    });
  }
};
