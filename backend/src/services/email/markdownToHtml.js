import { marked } from 'marked';

marked.setOptions({
  breaks: true,
  gfm: true,
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Converts plain text or Markdown into clean, email-safe HTML.
 */
export function markdownToHtml(input = '') {
  if (!input || typeof input !== 'string') return '';
  const body = marked.parse(escapeHtml(input));
  return `<div style="font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.6;color:#18181b;">${body}</div>`;
}
