// Stand-in for the embeddings endpoint, for local development without an API key.
// Point the server at it with EMBEDDING_BASE_URL=http://localhost:4010/v1 (any EMBEDDING_API_KEY).
// Vectors are hashed bags of words: texts sharing words score as similar, but nothing here understands meaning.
import { createHash } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_EMBEDDINGS_PORT ?? 4010);

function embed(text: string, dimensions: number): number[] {
  const vector = new Array<number>(dimensions).fill(0);
  for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    const digest = createHash("sha256").update(word).digest();
    vector[digest.readUInt32BE(0) % dimensions] += digest[4] % 2 ? 1 : -1;
  }
  const norm = Math.hypot(...vector);
  // pgvector's cosine distance is undefined for a zero vector.
  if (norm === 0) vector[0] = 1;
  return norm === 0 ? vector : vector.map((value) => value / norm);
}

createServer((req, res) => {
  if (req.method !== "POST" || !req.url?.endsWith("/embeddings")) {
    res.writeHead(404).end();
    return;
  }
  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", () => {
    const { input, model, dimensions = 1536 } = JSON.parse(raw) as {
      input: string | string[];
      model: string;
      dimensions?: number;
    };
    const data = [input].flat().map((text, index) => ({ object: "embedding", index, embedding: embed(text, dimensions) }));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ object: "list", data, model, usage: { prompt_tokens: 0, total_tokens: 0 } }));
  });
}).listen(PORT, () => console.log(`Fake embeddings on http://localhost:${PORT}/v1`));
