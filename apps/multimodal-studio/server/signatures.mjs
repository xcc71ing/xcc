import { createHmac } from "node:crypto";

function hmacSha256(secret, content) {
  return createHmac("sha256", secret).update(content, "utf8").digest("base64");
}

function hmacSha1(secret, content) {
  return createHmac("sha1", secret).update(content, "utf8").digest("base64");
}

export function createXfyunSignedUrl({ baseUrl, apiKey, apiSecret }) {
  // 讯飞 WebSocket 使用 HMAC-SHA256 对 host、date 和请求行签名。
  const target = new URL(baseUrl);
  const date = new Date().toUTCString();
  const signatureOrigin = [
    `host: ${target.host}`,
    `date: ${date}`,
    `GET ${target.pathname} HTTP/1.1`
  ].join("\n");
  const signature = hmacSha256(apiSecret, signatureOrigin);
  const authorizationOrigin = [
    `api_key="${apiKey}"`,
    'algorithm="hmac-sha256"',
    'headers="host date request-line"',
    `signature="${signature}"`
  ].join(", ");
  const authorization = Buffer.from(authorizationOrigin, "utf8").toString("base64");

  target.searchParams.set("authorization", authorization);
  target.searchParams.set("date", date);
  target.searchParams.set("host", target.host);
  return target.toString();
}

export function createOssSignedPutUrl({
  endpoint,
  bucket,
  accessKeyId,
  accessKeySecret
}, objectKey, contentType) {
  // OSS V1 服务端直传签名：把 HTTP 方法、Content-Type、Date 和资源路径纳入签名。
  const objectUrl = new URL(`${endpoint}/${encodeObjectKey(objectKey)}`);
  const date = new Date().toUTCString();
  const stringToSign = [
    "PUT",
    "",
    contentType,
    date,
    `/${bucket}/${objectKey}`
  ].join("\n");
  const signature = hmacSha1(accessKeySecret, stringToSign);

  return {
    url: objectUrl.toString(),
    headers: {
      Date: date,
      "Content-Type": contentType,
      Authorization: `OSS ${accessKeyId}:${signature}`
    }
  };
}

export function createOssSignedGetUrl({
  endpoint,
  bucket,
  accessKeyId,
  accessKeySecret
}, objectKey, lifetimeSeconds = 3600) {
  // 私有 Bucket 的短时 GET URL；默认一小时失效，适合交给模型临时读取。
  const objectUrl = new URL(`${endpoint}/${encodeObjectKey(objectKey)}`);
  const expires = Math.floor(Date.now() / 1000) + lifetimeSeconds;
  const stringToSign = [
    "GET",
    "",
    "",
    String(expires),
    `/${bucket}/${objectKey}`
  ].join("\n");
  const signature = hmacSha1(accessKeySecret, stringToSign);

  objectUrl.searchParams.set("OSSAccessKeyId", accessKeyId);
  objectUrl.searchParams.set("Expires", String(expires));
  objectUrl.searchParams.set("Signature", signature);
  return objectUrl.toString();
}

function encodeObjectKey(key) {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}
