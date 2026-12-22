const $ = (s) => document.querySelector(s);
const paths = {
  history: "M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2",
  plus: "M12 4v16M4 12h16",
  x: "M6 6l12 12M18 6L6 18",
  clip: "M21 11l-9 9A6 6 0 0 1 3.5 11.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8L15 6",
  arrow: "M12 20V4m-7 7 7-7 7 7",
  down: "M6 9l6 6 6-6",
  pen: "M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4",
  code: "M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  idea: "M9 17c0-3-4-4-4-9a7 7 0 0 1 14 0c0 5-4 6-4 9zM10 21h4",
  stop: "M6 6h12v12H6z",
};
function icon(el, id) {
  el.querySelector("svg")?.remove();
  el.insertAdjacentHTML(
    "afterbegin",
    '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="' +
      (id === "stop" ? "currentColor" : "none") +
      '" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="' +
      paths[id] +
      '"/></svg>',
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => icon(el, el.dataset.icon));
// Draw the ambient ribbon once per viewport size.
function wave() {
  const c = $("canvas"),
    w = c.clientWidth,
    h = c.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(devicePixelRatio, 2);
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext("2d");
  g.scale(scale, scale);
  const width = Math.min(w * 1.23, 1160);
  g.translate((w - width) / 2, h * 0.53);
  g.globalCompositeOperation = "lighter";
  for (let j = 0; j < 72; j++) {
    const t = j / 71;
    g.beginPath();
    for (let i = 0; i <= 650; i++) {
      const x = i / 650,
        u = x - 0.5,
        a = Math.exp(-u * u * 17);
      const y =
        (Math.sin(15 * u + 3.3 * t - 1.65) * 0.31 +
          Math.sin(24 * u - 2 * t + 1) * 0.115 +
          (t - 0.5) * 0.22) *
        a;
      g.lineTo(x * width, y * h);
    }
    const color = g.createLinearGradient(0, 0, width, 0);
    for (const [x, rgb] of [
      [0, "0,60,200"],
      [0.24, "0,119,255"],
      [0.45, "9,252,234"],
      [0.61, "5,169,255"],
      [0.8, "40,81,255"],
      [1, "0,32,115"],
    ])
      color.addColorStop(
        x,
        "rgba(" +
          rgb +
          "," +
          Math.sin(Math.PI * x) ** 2 * (0.18 + 0.35 * t) +
          ")",
      );
    g.strokeStyle = color;
    g.lineWidth = 0.78;
    g.stroke();
    if (j % 6 === 0) {
      g.shadowColor = "#068dff";
      g.shadowBlur = 22;
      g.lineWidth = 4;
      g.globalAlpha = 0.3;
      g.stroke();
      g.globalAlpha = 1;
      g.shadowBlur = 0;
    }
  }
}
window.addEventListener("resize", wave);
wave();
const input = $("#prompt"),
  chat = $("#chat"),
  notice = $("#notice"),
  send = $("#send");
let chats = [],
  current,
  worker,
  busy = false,
  controller,
  cloud = true,
  partial = "",
  output,
  ready = false;
try {
  chats = JSON.parse(localStorage.getItem("akhi.v1") || "[]");
} catch {}
function save() {
  chats = [current, ...chats.filter((c) => c.id !== current.id)].slice(0, 50);
  persist();
}
function persist() {
  try {
    localStorage.setItem("akhi.v1", JSON.stringify(chats));
  } catch {
    notice.textContent =
      "Browser storage full or disabled. This change may not be saved.";
  }
}
function button(parent, label, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = fn;
  parent.append(b);
  return b;
}
function resize() {
  input.style.height = "auto";
  input.style.height = input.scrollHeight + "px";
}
input.oninput = resize;
function draft(str) {
  input.value = str;
  resize();
  input.focus();
}
document
  .querySelectorAll("[data-prompt]")
  .forEach((b) => (b.onclick = () => draft(b.dataset.prompt + input.value)));
$("#attach").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  if (f.size > 24000)
    return (notice.textContent = "Choose a smaller text file (24 KB maximum).");
  const s = await f.text();
  if (
    s.includes("\0") ||
    s.length + input.value.length + f.name.length + 6 > 24000
  )
    return (notice.textContent = "Choose a shorter plain text file.");
  draft(input.value + "\n" + f.name + "\n" + s + "\n");
};
function bottom() {
  chat.scrollTop = chat.scrollHeight;
}
function markdown(el, s) {
  el.innerHTML = DOMPurify.sanitize(marked.parse(s, { breaks: true }), {
    ALLOWED_TAGS:
      "p br hr h1 h2 h3 h4 h5 h6 strong em del ul ol li blockquote a pre code table thead tbody tr th td".split(
        " ",
      ),
    ALLOWED_ATTR: ["href"],
  });
  el.querySelectorAll("a").forEach((a) => {
    if (!/^https?:\/\//i.test(a.getAttribute("href")))
      a.removeAttribute("href");
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });
}
function copy(el, s) {
  const b = button(el, "Copy", async () => {
    try {
      await navigator.clipboard.writeText(s);
      b.textContent = "Copied";
    } catch {
      b.textContent = "Select text to copy";
    }
    setTimeout(() => (b.textContent = "Copy"), 1800);
  });
}
function render() {
  chat.replaceChildren();
  const active = current.messages.length > 0;
  document.body.classList.toggle("active", active);
  chat.hidden = !active;
  if (!active) wave();
  current.messages.forEach(({ role, content }, i) => {
    const a = document.createElement("article");
    a.className = role;
    a.dir = "auto";
    chat.append(a);
    if (role === "user") a.textContent = content;
    else {
      markdown(a, content);
      a.querySelectorAll("pre").forEach((pre) => copy(pre, pre.textContent));
      copy(a, content);
      if (i === current.messages.length - 1 && !busy)
        button(a, "Regenerate", () => {
          current.messages.pop();
          run();
        });
    }
  });
  if (!busy && current.messages.at(-1)?.role === "user")
    button(chat, "Retry", run);
  bottom();
}
function openChat(c) {
  if (busy) cancel();
  current = c || {
    id: crypto.randomUUID?.() || Date.now().toString(),
    messages: [],
  };
  notice.textContent = "";
  input.value = "";
  render();
  resize();
}
$("#fresh").onclick = () => {
  openChat();
  input.focus();
};
document
  .querySelectorAll("dialog [data-icon=x]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
function historyList() {
  const list = $("#list");
  list.textContent = chats.length ? "" : "No saved chats yet.";
  for (const c of chats) {
    const row = document.createElement("div");
    row.className = "row";
    list.append(row);
    button(row, c.messages[0].content, () => {
      $("#drawer").close();
      openChat(c);
    });
    button(row, "Delete", () => {
      if (!confirm("Delete this chat?")) return;
      if (current.id === c.id) openChat();
      chats = chats.filter((v) => v.id !== c.id);
      persist();
      historyList();
    });
  }
}
$("#historyBtn").onclick = () => {
  historyList();
  $("#drawer").showModal();
};
function mode(use) {
  cloud = use;
  $("#mode span").textContent = use ? "Cloud" : "On device";
  $("#options").close();
  notice.textContent = use ? "Recent messages will be sent to OpenRouter." : "";
}
$("#mode").onclick = () => $("#options").showModal();
$("#local").onclick = () => mode(false);
$("#cloud").onclick = () => mode(true);
function toggle(v) {
  busy = v;
  icon(send, v ? "stop" : "arrow");
  send.ariaLabel = v ? "Stop generating" : "Send message";
  $("#mode").disabled = v;
}
let timeout;
function watchdog() {
  clearTimeout(timeout);
  timeout = setTimeout(() => {
    resetWorker();
    finish(
      "The local model stopped responding. Check your connection and retry.",
    );
  }, 180000);
}
function finish(error) {
  clearTimeout(timeout);
  toggle(false);
  if (partial.trim())
    current.messages.push({ role: "assistant", content: partial.trim() });
  else if (!error) error = "No answer received. Please retry.";
  notice.textContent = error || "";
  save();
  render();
}
function resetWorker() {
  worker?.terminate();
  worker = null;
  ready = false;
}
function cancel() {
  if (cloud) controller.abort();
  else resetWorker();
  finish("Generation stopped.");
}
function append(chunk) {
  const follow = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 90;
  if (!partial) output.textContent = "";
  partial += chunk;
  output.append(chunk);
  if (follow) bottom();
}
function localReply(messages) {
  watchdog();
  worker ||= new Worker("./engine.js");
  worker.onerror = () => {
    resetWorker();
    finish("Open the app through a web server. See README for instructions.");
  };
  worker.onmessage = ({ data: d }) => {
    watchdog();
    if (d.progress != null)
      notice.textContent =
        d.progress >= 100
          ? "Starting model…"
          : "Downloading local model · " + d.progress + "% of 512 MB";
    if (d.ready) {
      ready = true;
      notice.textContent = "";
    }
    if (d.chunk) append(d.chunk);
    if (d.error || d.done) finish(d.error);
  };
  worker.postMessage({ messages });
}
async function cloudReply(messages) {
  controller = new AbortController();
  const signal = controller.signal;
  try {
    const r = await fetch("./api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages }),
      signal,
    });
    if (signal.aborted) return;
    if (
      !r.ok ||
      !r.headers.get("content-type")?.includes("text/event-stream")
    ) {
      const errors = {
        401: "The server API key was rejected. Check OPENROUTER_API_KEY in Vercel.",
        429: "Free chat limit reached. Try again later or select On device.",
        503: "Set OPENROUTER_API_KEY in Vercel and redeploy, or select On device.",
        504: "The provider took too long. Retry or select On device.",
        400: "Please shorten your message and retry.",
      };
      throw Error(
        errors[r.status] || "Cloud unavailable. Retry or choose On device.",
      );
    }
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (signal.aborted) return;
      if (done) {
        if (buffer.trim() === "data: [DONE]") return finish();
        throw Error("Connection ended early. Please retry.");
      }
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const s = line.slice(5).trim();
        if (s === "[DONE]") return finish();
        const d = JSON.parse(s);
        if (d.error) throw Error("Cloud generation failed.");
        if (d.choices?.[0]?.delta?.content) append(d.choices[0].delta.content);
      }
    }
  } catch (e) {
    if (!signal.aborted) finish(e.message);
  }
}
function run() {
  if (busy) return;
  partial = "";
  toggle(true);
  notice.textContent =
    cloud || ready ? "" : "Loading Qwen · First download is about 530 MB";
  save();
  render();
  output = document.createElement("article");
  output.className = "assistant";
  output.style.whiteSpace = "pre-wrap";
  output.textContent = "Thinking…";
  chat.append(output);
  bottom();
  const messages = [
    {
      role: "system",
      content:
        "You are Akhi, a helpful general-purpose AI assistant. Use the conversation above the latest question to resolve follow-ups. Give clear, accurate, direct answers in the user’s language. Say when unsure.",
    },
    ...current.messages.slice(cloud ? -15 : -7),
  ];
  if (cloud) {
    while (messages.length > 2 && JSON.stringify(messages).length > 48000)
      messages.splice(1, 2);
    cloudReply(messages.slice(1));
  } else
    try {
      localReply(messages);
    } catch {
      finish("Use a web server to open Akhi. See README.");
    }
}
$("#box").onsubmit = (e) => {
  e.preventDefault();
  if (busy) return cancel();
  const content = input.value.trim();
  if (!content) return input.focus();
  if (!cloud && content.length > 7500) {
    notice.textContent =
      "Please shorten this message to 7,500 characters for local chat.";
    return;
  }
  if (current.messages.at(-1)?.role === "user") current.messages.pop();
  current.messages.push({ role: "user", content });
  input.value = "";
  resize();
  run();
};
input.onkeydown = (e) => {
  if (
    e.key === "Enter" &&
    !e.shiftKey &&
    !e.isComposing &&
    matchMedia("(pointer:fine)").matches
  ) {
    e.preventDefault();
    if (!busy) $("#box").requestSubmit();
  }
};
openChat();
