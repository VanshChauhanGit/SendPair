/**
 * Renders `{{variable}}` placeholders in subject/html/text templates.
 * HTML values are escaped when `escapeHtml` is true to prevent XSS.
 */
function escapeHtmlStr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderTemplateString(template = '', variables = {}, { escapeHtml = false } = {}) {
  if (!template) return '';
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, key) => {
    const parts = key.split('.');
    let current = variables;
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return match;
      }
    }
    if (current === undefined || current === null) return '';
    return escapeHtml ? escapeHtmlStr(current) : String(current);
  });
}

export function extractTemplateVariables(...strings) {
  const vars = new Set();
  const regex = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  for (const str of strings) {
    if (!str || typeof str !== 'string') continue;
    let m;
    while ((m = regex.exec(str)) !== null) {
      vars.add(m[1]);
    }
  }
  return Array.from(vars);
}
