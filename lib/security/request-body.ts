
import "server-only";
import { NextResponse } from "next/server";

type JsonBodyResult =
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse };

function reject(
  error: string,
  status: number
): JsonBodyResult {
  return {
    ok: false,
    response: NextResponse.json(
      { error },
      { status }
    ),
  };
}

export async function readJsonBody(
  request: Request,
  maxBytes = 8192
): Promise<JsonBodyResult> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return reject("Content-Type must be application/json.", 415);
  }

  const contentLength = request.headers.get("content-length");

  if (
    contentLength !== null &&
    Number(contentLength) > maxBytes
  ) {
    return reject("Request body is too large.", 413);
  }

  if (!request.body) {
    return reject("Request body is required.", 400);
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });

  let totalBytes = 0;
  let body = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return reject("Request body is too large.", 413);
      }

      body += decoder.decode(value, { stream: true });
    }

    body += decoder.decode();

    return {
      ok: true,
      data: JSON.parse(body),
    };
  } catch {
    await reader.cancel().catch(() => {});
    return reject("Invalid JSON request body.", 400);
  } finally {
    reader.releaseLock();
  }
}
