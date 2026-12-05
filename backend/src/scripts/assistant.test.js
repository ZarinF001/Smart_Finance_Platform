import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../config/env.js';
import { requestGeminiWithFallback } from '../services/assistant.service.js';

test('uses the fallback model after the primary request times out', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = env.GEMINI_API_KEY;
  const requestedUrls = [];

  t.after(() => {
    globalThis.fetch = originalFetch;
    env.GEMINI_API_KEY = originalApiKey;
  });

  env.GEMINI_API_KEY = 'test-key';
  globalThis.fetch = async (url) => {
    requestedUrls.push(url);
    if (requestedUrls.length === 1) {
      const error = new Error('Request timed out');
      error.name = 'TimeoutError';
      throw error;
    }

    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Hello' }] } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const { response, result } = await requestGeminiWithFallback(
    ['primary-model', 'fallback-model'],
    { contents: [] }
  );

  assert.equal(response.ok, true);
  assert.equal(result.candidates[0].content.parts[0].text, 'Hello');
  assert.equal(requestedUrls.length, 2);
  assert.match(requestedUrls[1], /fallback-model/);
});

test('does not retry a non-transient Gemini response', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = env.GEMINI_API_KEY;
  let requestCount = 0;

  t.after(() => {
    globalThis.fetch = originalFetch;
    env.GEMINI_API_KEY = originalApiKey;
  });

  env.GEMINI_API_KEY = 'test-key';
  globalThis.fetch = async () => {
    requestCount += 1;
    return new Response(JSON.stringify({ error: { message: 'Invalid request' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const { response } = await requestGeminiWithFallback(
    ['primary-model', 'fallback-model'],
    { contents: [] }
  );

  assert.equal(response.status, 400);
  assert.equal(requestCount, 1);
});
