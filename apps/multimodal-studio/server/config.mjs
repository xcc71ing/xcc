import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function loadConfig(projectRoot) {
  const envPath = path.join(projectRoot, ".env");

  if (existsSync(envPath)) {
    const source = await readFile(envPath, "utf8");

    for (const rawLine of source.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      const separator = line.indexOf("=");
      if (separator < 1) continue;

      const key = line.slice(0, separator).trim();
      let value = line.slice(separator + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  }

  const dashscopeKey = process.env.DASHSCOPE_API_KEY || "";
  const xfyunAppId = process.env.XFYUN_APP_ID || "";
  const xfyunApiKey = process.env.XFYUN_API_KEY || "";
  const xfyunApiSecret = process.env.XFYUN_API_SECRET || "";
  const ossAccessKeyId = process.env.OSS_ACCESS_KEY_ID || "";
  const ossAccessKeySecret = process.env.OSS_ACCESS_KEY_SECRET || "";
  const ossEndpoint = (process.env.OSS_ENDPOINT || "").replace(/\/+$/, "");
  const ossBucket = process.env.OSS_BUCKET || "";

  return {
    port: Number(process.env.PORT || 8787),
    projectRoot,
    uploadRoot: path.join(projectRoot, "work"),
    dashscope: {
      apiKey: dashscopeKey,
      baseUrl: (process.env.DASHSCOPE_BASE_URL || "https://dashscope.aliyuncs.com/compatible-mode/v1").replace(/\/+$/, ""),
      configured: Boolean(dashscopeKey)
    },
    xfyun: {
      appId: xfyunAppId,
      apiKey: xfyunApiKey,
      apiSecret: xfyunApiSecret,
      configured: Boolean(xfyunAppId && xfyunApiKey && xfyunApiSecret)
    },
    oss: {
      endpoint: ossEndpoint,
      bucket: ossBucket,
      accessKeyId: ossAccessKeyId,
      accessKeySecret: ossAccessKeySecret,
      publicBaseUrl: (process.env.OSS_PUBLIC_BASE_URL || "").replace(/\/+$/, ""),
      configured: Boolean(
        ossEndpoint &&
        ossBucket &&
        ossAccessKeyId &&
        ossAccessKeySecret
      )
    }
  };
}
