const fetch = (...args) => import('node-fetch').then(({ default: fetchFn }) => fetchFn(...args));

const DEFAULT_OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const inferProvider = () => (process.env.LLM_PROVIDER || 'gemini').toLowerCase();

const ensureEnv = (value, name) => {
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
};

const parseJsonSafe = (text) => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
};

const extractJsonFromText = (text) => {
  if (!text || typeof text !== 'string') return null;

  const trimmed = text.trim();
  const withoutFences = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const direct = parseJsonSafe(withoutFences);
  if (direct) return direct;

  const start = withoutFences.indexOf('{');
  const end = withoutFences.lastIndexOf('}');

  if (start !== -1 && end !== -1 && end > start) {
    const candidate = withoutFences.slice(start, end + 1);
    const parsedCandidate = parseJsonSafe(candidate);
    if (parsedCandidate) return parsedCandidate;
  }

  return null;
};

const toArrayMessages = (messages) => {
  if (Array.isArray(messages)) return messages;
  if (typeof messages === 'string') {
    return [{ role: 'user', content: messages }];
  }
  throw new Error('Messages must be an array or string');
};

const normalizeStopSequences = (stop) => {
  if (!stop) return undefined;
  if (Array.isArray(stop)) return stop;
  return [stop];
};

const callGemini = async ({ messages, temperature, maxTokens, responseFormat, stop }) => {
  const apiKey = ensureEnv(process.env.GEMINI_API_KEY, 'GEMINI_API_KEY');
  const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  const baseUrl = process.env.GEMINI_API_BASE_URL || DEFAULT_GEMINI_BASE;
  const url = `${baseUrl}/models/${model}:generateContent?key=${apiKey}`;

  let systemInstruction;
  const contents = [];

  messages.forEach(({ role, content }) => {
    const parts = Array.isArray(content)
      ? content.map((item) => (typeof item === 'string' ? { text: item } : item))
      : [{ text: String(content) }];

    if (role === 'system') {
      systemInstruction = { role: 'system', parts };
    } else {
      contents.push({
        role: role === 'assistant' ? 'model' : 'user',
        parts,
      });
    }
  });

  const generationConfig = {
    temperature,
    maxOutputTokens: maxTokens,
    stopSequences: normalizeStopSequences(stop),
  };

  if (responseFormat === 'json') {
    generationConfig.responseMimeType = 'application/json';
  }

  const body = {
    contents,
    generationConfig,
  };

  if (systemInstruction) {
    body.systemInstruction = systemInstruction;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini request failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const candidate = data?.candidates?.[0];
  const parts = candidate?.content?.parts || [];

  const textParts = parts
    .filter((part) => typeof part?.text === 'string')
    .map((part) => part.text)
    .join('')
    .trim();

  let payload = textParts;

  if (!payload) {
    const functionCallArgs = parts.find((part) => part?.functionCall?.args)?.functionCall?.args;
    if (functionCallArgs) {
      payload = typeof functionCallArgs === 'string' ? functionCallArgs : JSON.stringify(functionCallArgs);
    }
  }

  if (!payload) {
    const inlineData = parts.find((part) => part?.inlineData?.data)?.inlineData?.data;
    if (inlineData) {
      payload = Buffer.from(inlineData, 'base64').toString('utf8');
    }
  }

  const text = payload || '';

  const json = parseJsonSafe(text) || extractJsonFromText(text);

  return {
    raw: data,
    text,
    json,
  };
};

const callOpenAI = async ({ messages, temperature, maxTokens, responseFormat, stop }) => {
  const apiKey = ensureEnv(process.env.OPENAI_API_KEY, 'OPENAI_API_KEY');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const url = process.env.OPENAI_BASE_URL || DEFAULT_OPENAI_URL;

  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
  };

  if (stop) body.stop = stop;
  if (responseFormat === 'json') {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content?.trim();

  const json = responseFormat === 'json' ? parseJsonSafe(content) || extractJsonFromText(content) : parseJsonSafe(content);

  return {
    raw: data,
    text: content,
    json,
  };
};

const callOllama = async ({ messages, temperature, maxTokens, responseFormat, stop }) => {
  const model = ensureEnv(process.env.OLLAMA_MODEL, 'OLLAMA_MODEL');
  const url = process.env.OLLAMA_BASE_URL || 'http://localhost:11434/api/chat';

  const body = {
    model,
    messages,
    options: {
      temperature,
      num_predict: maxTokens,
      stop,
    },
    format: responseFormat === 'json' ? 'json' : undefined,
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama request failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const content = data?.message?.content?.trim();

  return {
    raw: data,
    text: content,
    json: responseFormat === 'json' ? parseJsonSafe(content) : parseJsonSafe(content),
  };
};

const callGeneric = async ({ messages, temperature, maxTokens, responseFormat, stop }) => {
  const url = ensureEnv(process.env.LLM_BASE_URL, 'LLM_BASE_URL');
  const apiKey = process.env.LLM_API_KEY;

  const body = {
    messages,
    temperature,
    max_tokens: maxTokens,
    response_format: responseFormat,
    stop,
  };

  const headers = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM request failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content || data?.output || data?.message;
  const text = typeof content === 'string' ? content.trim() : JSON.stringify(content);

  return {
    raw: data,
    text,
    json: parseJsonSafe(text),
  };
};

const callLLM = async ({
  messages,
  temperature = 0.7,
  maxTokens = 800,
  responseFormat,
  stop,
}) => {
  const normalizedMessages = toArrayMessages(messages);
  const provider = inferProvider();

  switch (provider) {
    case 'gemini':
      return callGemini({ messages: normalizedMessages, temperature, maxTokens, responseFormat, stop });
    case 'openai':
      return callOpenAI({ messages: normalizedMessages, temperature, maxTokens, responseFormat, stop });
    case 'ollama':
      return callOllama({ messages: normalizedMessages, temperature, maxTokens, responseFormat, stop });
    case 'generic':
      return callGeneric({ messages: normalizedMessages, temperature, maxTokens, responseFormat, stop });
    default:
      throw new Error(`Unsupported LLM provider: ${provider}`);
  }
};

module.exports = {
  callLLM,
};
