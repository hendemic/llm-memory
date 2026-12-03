import MarkdownIt from "markdown-it";

// Memories are written by LLMs as well as the owner, so nothing in them is trusted: raw HTML is
// shown as text, links are limited to markdown-it's safe schemes, and images are never loaded.
// Single line breaks are kept, so memories written as plain text still read as they were typed.
const md = new MarkdownIt({ html: false, linkify: true, breaks: true }).disable("image");

const renderToken: NonNullable<typeof md.renderer.rules.link_open> = (tokens, idx, options, _env, self) =>
  self.renderToken(tokens, idx, options);

const linkOpen = md.renderer.rules.link_open ?? renderToken;
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx]?.attrSet("target", "_blank");
  tokens[idx]?.attrSet("rel", "noopener noreferrer");
  return linkOpen(tokens, idx, options, env, self);
};

// Each block carries the source line it starts on, so a click can be mapped back to the source.
md.core.ruler.push("source_lines", (state) => {
  for (const token of state.tokens) {
    if (token.map && token.nesting >= 0 && token.type !== "inline") token.attrSet("data-line", String(token.map[0]));
  }
});

export function renderMarkdown(source: string): string {
  return md.render(source);
}

function lineStart(source: string, line: number): number {
  let at = 0;
  for (let i = 0; i < line; i++) {
    const next = source.indexOf("\n", at);
    if (next === -1) break;
    at = next + 1;
  }
  return at;
}

/**
 * The offset in `source` matching a point in its rendered form (a node inside `root` and an offset
 * into it), found by walking the text of the enclosing block. Best effort: where the rendered text
 * differs from the source (escapes, entities) it falls back to the start of the block.
 */
export function sourceOffset(source: string, root: HTMLElement, node: Node, offset: number): number | undefined {
  if (!root.contains(node)) return undefined;
  const block = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>("[data-line]");
  if (!block || !root.contains(block)) return undefined;
  let at = lineStart(source, Number(block.dataset.line));
  if (node.nodeType !== Node.TEXT_NODE) return at;

  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
    if (!text.data.trim()) continue;
    const found = source.indexOf(text.data, at);
    if (text === node) return found === -1 ? at : found + offset;
    if (found !== -1) at = found + text.data.length;
  }
  return at;
}
