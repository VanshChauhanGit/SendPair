import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { PUBLIC_API_URL } from '../lib/api';
import { copyToClipboard } from '../lib/helpers';

const LANGUAGES = [
  { id: 'curl', label: 'cURL' },
  { id: 'node', label: 'Node.js' },
  { id: 'python', label: 'Python' },
  { id: 'flutter', label: 'Flutter / Dart' },
  { id: 'swift', label: 'Swift (iOS)' },
];

export function CodeSnippetTabs({
  to = 'recipient@example.com',
  subject = 'Hello from SendPair',
  html = '<h1>Hello!</h1><p>Sent via SendPair.</p>',
  text = '',
  mailboxId = '',
  apiKey = 'sp_live_YOUR_API_KEY',
}) {
  const [lang, setLang] = useState('curl');
  const [copied, setCopied] = useState(false);

  const payload = useMemo(() => {
    const obj = { to: [to], subject };
    if (mailboxId) obj.mailbox_id = mailboxId;
    if (html) obj.html = html;
    if (text) obj.text = text;
    return obj;
  }, [to, subject, html, text, mailboxId]);

  const jsonBody = useMemo(() => JSON.stringify(payload, null, 2), [payload]);
  const endpoint = `${PUBLIC_API_URL}/v1/emails`;

  const snippets = useMemo(() => {
    return {
      curl: `curl -X POST "${endpoint}" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: req_$(date +%s)" \\
  -d '${jsonBody}'`,

      node: `const response = await fetch("${endpoint}", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${apiKey}",
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  },
  body: JSON.stringify(${jsonBody}),
});

const data = await response.json();
console.log(response.status, data); // 202 Accepted`,

      python: `import requests

response = requests.post(
    "${endpoint}",
    headers={
        "Authorization": "Bearer ${apiKey}",
        "Content-Type": "application/json",
    },
    json=${jsonBody.replace(/true/g, 'True').replace(/false/g, 'False').replace(/null/g, 'None')},
    timeout=15,
)

print(response.status_code, response.json())  # 202 Accepted`,

      flutter: `import 'dart:convert';
import 'package:http/http.dart' as http;

Future<void> sendEmail() async {
  final response = await http.post(
    Uri.parse('${endpoint}'),
    headers: {
      'Authorization': 'Bearer ${apiKey}',
      'Content-Type': 'application/json',
    },
    body: jsonEncode(${jsonBody.replace(/"/g, "'")}),
  );

  print('\${response.statusCode}: \${response.body}'); // 202 Accepted
}`,

      swift: `import Foundation

let url = URL(string: "${endpoint}")!
var request = URLRequest(url: url)
request.httpMethod = "POST"
request.setValue("Bearer ${apiKey}", forHTTPHeaderField: "Authorization")
request.setValue("application/json", forHTTPHeaderField: "Content-Type")

let body: [String: Any] = [
  "to": ["${to}"],
  "subject": "${subject.replace(/"/g, '\\"')}",
  ${mailboxId ? `"mailbox_id": "${mailboxId}",\n  ` : ''}"html": "${(html || '').replace(/\n/g, '\\n').replace(/"/g, '\\"')}"
]
request.httpBody = try JSONSerialization.data(withJSONObject: body)

let (data, response) = try await URLSession.shared.data(for: request)
print((response as? HTTPURLResponse)?.statusCode ?? 0, String(data: data, encoding: .utf8) ?? "")`,
    };
  }, [endpoint, apiKey, jsonBody, to, subject, mailboxId, html]);

  const handleCopy = async () => {
    await copyToClipboard(snippets[lang]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/70 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {LANGUAGES.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLang(l.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                lang === l.id
                  ? 'bg-brand text-white'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-zinc-800"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-zinc-200">
        <code>{snippets[lang]}</code>
      </pre>
    </div>
  );
}
