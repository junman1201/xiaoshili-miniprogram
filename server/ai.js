import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { db, parseJson } from "./db.js";
import { decrypt } from "./security.js";

const uploadDirectory = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "data",
  "uploads",
);
fs.mkdirSync(uploadDirectory, { recursive: true });

const wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export class AiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function credentials(modelId) {
  const model = db
    .prepare(
      `SELECT m.*,p.name provider_name,p.protocol,p.base_url,p.api_key_enc,p.enabled provider_enabled,p.config provider_config
    FROM models m JOIN providers p ON p.id=m.provider_id WHERE m.id=?`,
    )
    .get(modelId);
  if (!model || !model.enabled || !model.provider_enabled)
    throw new AiError("所选模型未启用，请在模型管理中检查");
  const apiKey = decrypt(model.api_key_enc);
  if (!model.base_url || !apiKey)
    throw new AiError(`${model.provider_name} 尚未配置接口地址或 API Key`);
  return { ...model, apiKey, config: parseJson(model.provider_config, {}) };
}

async function request(url, options = {}, timeout = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text.slice(0, 300) };
    }
    if (!response.ok) {
      const message =
        data?.error?.message ||
        data?.message ||
        `模型服务返回 HTTP ${response.status}`;
      throw new AiError(message, response.status);
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError")
      throw new AiError("模型服务响应超时，请稍后重试", 504);
    if (error instanceof AiError) throw error;
    throw new AiError(`无法连接模型服务：${error.message}`, 502);
  } finally {
    clearTimeout(timer);
  }
}

const trimSlash = (value) => value.replace(/\/+$/, "");
const authHeaders = (key) => ({
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
});

export async function listRemoteModels(providerId) {
  const provider = db
    .prepare("SELECT * FROM providers WHERE id=?")
    .get(providerId);
  if (!provider) throw new AiError("服务商不存在", 404);
  const key = decrypt(provider.api_key_enc);
  if (!provider.base_url || !key)
    throw new AiError("请先填写接口地址和 API Key");
  const base = trimSlash(provider.base_url);
  const url =
    provider.protocol === "dashscope"
      ? `${base}/compatible-mode/v1/models`
      : `${base}/models`;
  const result = await request(url, { headers: authHeaders(key) }, 20000);
  return result.data || result.models || [];
}

export async function chat(modelId, messages) {
  const model = credentials(modelId);
  if (model.kind !== "text") throw new AiError("请选择文字推理模型");
  const stores = db
    .prepare("SELECT name,address,phone,hours FROM stores WHERE active=1")
    .all();
  const services = db
    .prepare(
      "SELECT name,category,price,duration FROM services WHERE active=1 ORDER BY sort_order",
    )
    .all();
  const context = `你是“小室里 BeautéHouse”的 AI 助手。用简洁温暖的简体中文回答。门店与项目资料如下：${JSON.stringify({ stores, services })}。帮助用户选择项目、了解门店和预约步骤，不承诺减重数值或医疗效果，不诊断疾病。遇到禁忌或健康问题，建议先咨询医生。需要预约时引导用户前往“项目”页选择项目并点击“立即预约”。`;
  const base = trimSlash(model.base_url);
  const url =
    model.protocol === "dashscope"
      ? `${base}/compatible-mode/v1/chat/completions`
      : `${base}/chat/completions`;
  const result = await request(
    url,
    {
      method: "POST",
      headers: authHeaders(model.apiKey),
      body: JSON.stringify({
        model: model.remote_model,
        messages: [{ role: "system", content: context }, ...messages],
        stream: false,
      }),
    },
    90000,
  );
  const content = result.choices?.[0]?.message?.content;
  if (!content) throw new AiError("模型未返回可显示的内容");
  return content;
}

async function saveResult(result, extensionHint = "") {
  if (result?.b64_json) {
    const filename = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.png`;
    fs.writeFileSync(
      path.join(uploadDirectory, filename),
      Buffer.from(result.b64_json, "base64"),
    );
    return `/uploads/${filename}`;
  }
  const url = result?.url || result;
  if (typeof url !== "string" || !/^https?:\/\//.test(url))
    throw new AiError("模型返回了无法识别的素材地址");
  const response = await fetch(url);
  if (!response.ok) throw new AiError("生成成功，但素材下载失败，请稍后重试");
  const type = response.headers.get("content-type") || "";
  const extension = type.includes("video")
    ? ".mp4"
    : type.includes("jpeg")
      ? ".jpg"
      : type.includes("webp")
        ? ".webp"
        : extensionHint || ".png";
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${extension}`;
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > 100 * 1024 * 1024)
    throw new AiError("生成素材超过本地 100MB 保存上限");
  fs.writeFileSync(path.join(uploadDirectory, filename), buffer);
  return `/uploads/${filename}`;
}

async function createDashscopeTask(model, endpoint, input, parameters) {
  const result = await request(`${trimSlash(model.base_url)}${endpoint}`, {
    method: "POST",
    headers: { ...authHeaders(model.apiKey), "X-DashScope-Async": "enable" },
    body: JSON.stringify({ model: model.remote_model, input, parameters }),
  });
  if (!result.output?.task_id)
    throw new AiError(result.message || "模型服务未返回任务编号");
  return result.output.task_id;
}

async function pollDashscope(model, taskId, kind) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const result = await request(
      `${trimSlash(model.base_url)}/api/v1/tasks/${taskId}`,
      { headers: authHeaders(model.apiKey) },
      20000,
    );
    const status = result.output?.task_status;
    if (status === "SUCCEEDED") {
      const output = result.output;
      const remote =
        kind === "video" ? output.video_url : output.results?.[0]?.url;
      return saveResult(remote, kind === "video" ? ".mp4" : ".png");
    }
    if (status === "FAILED" || status === "CANCELED")
      throw new AiError(result.output?.message || "生成任务失败");
    await wait(5000);
  }
  throw new AiError("生成等待超过 10 分钟，请在任务记录中重试", 504);
}

async function generateImage(model, prompt, options) {
  if (model.protocol === "dashscope") {
    const taskId = await createDashscopeTask(
      model,
      "/api/v1/services/aigc/text2image/image-synthesis",
      { prompt },
      {
        size: options.size || "1024*1024",
        n: 1,
        prompt_extend: true,
      },
    );
    return pollDashscope(model, taskId, "image");
  }
  const result = await request(
    `${trimSlash(model.base_url)}/images/generations`,
    {
      method: "POST",
      headers: authHeaders(model.apiKey),
      body: JSON.stringify({
        model: model.remote_model,
        prompt,
        n: 1,
        size: (options.size || "1024x1024").replace("*", "x"),
        response_format: "b64_json",
      }),
    },
    180000,
  );
  return saveResult(result.data?.[0]);
}

async function generateVideo(model, prompt, options) {
  if (model.protocol === "dashscope") {
    const taskId = await createDashscopeTask(
      model,
      "/api/v1/services/aigc/video-generation/video-synthesis",
      { prompt },
      {
        size: options.size || "1280*720",
        duration: Number(options.duration || 5),
        prompt_extend: true,
      },
    );
    return pollDashscope(model, taskId, "video");
  }
  const createPath = model.config.videoCreatePath || "/videos";
  const result = await request(
    `${trimSlash(model.base_url)}${createPath}`,
    {
      method: "POST",
      headers: authHeaders(model.apiKey),
      body: JSON.stringify({
        model: model.remote_model,
        prompt,
        size: options.size || "1280x720",
        seconds: String(options.duration || 5),
      }),
    },
    90000,
  );
  let task = result;
  for (
    let attempt = 0;
    attempt < 120 &&
    !["completed", "succeeded", "failed", "cancelled"].includes(task.status);
    attempt++
  ) {
    await wait(5000);
    const queryPath = (model.config.videoQueryPath || "/videos/{id}").replace(
      "{id}",
      task.id,
    );
    task = await request(
      `${trimSlash(model.base_url)}${queryPath}`,
      { headers: authHeaders(model.apiKey) },
      20000,
    );
  }
  if (["failed", "cancelled"].includes(task.status))
    throw new AiError(task.error?.message || "视频生成失败");
  const remote =
    task.url || task.output?.url || task.output?.video_url || task.video_url;
  if (!remote) throw new AiError("视频任务已结束，但未返回可下载的视频地址");
  return saveResult(remote, ".mp4");
}

export async function runAiTask(taskId) {
  const task = db.prepare("SELECT * FROM ai_tasks WHERE id=?").get(taskId);
  if (!task || !["queued", "processing"].includes(task.status)) return;
  db.prepare(
    "UPDATE ai_tasks SET status='processing',updated_at=CURRENT_TIMESTAMP WHERE id=?",
  ).run(taskId);
  const startedAt = Date.now();
  try {
    const model = credentials(task.model_id);
    const options = parseJson(task.options, {});
    const result =
      task.kind === "image"
        ? await generateImage(model, task.prompt, options)
        : await generateVideo(model, task.prompt, options);
    db.prepare(
      "UPDATE ai_tasks SET status='succeeded',result=?,error=NULL,elapsed_ms=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
    ).run(result, Date.now() - startedAt, taskId);
  } catch (error) {
    db.prepare(
      "UPDATE ai_tasks SET status='failed',error=?,elapsed_ms=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
    ).run(error.message, Date.now() - startedAt, taskId);
  }
}
