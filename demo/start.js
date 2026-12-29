// Runs the app outside Claude. It opens the real page, index.html, with a made-up library and a stand-in for Claude.
import { demoLibrary } from './library.js';
import { replyTo } from './replies.js';

window.SEED = demoLibrary();
await import('../tests/browser/fake-claude.js');

// Long enough to see what the app does while it waits
const thinking = 900;
fake.model = 'ready-made replies, as this is a demo';
fake.answer = async (prompt) => {
  await new Promise((done) => setTimeout(done, thinking));
  return replyTo(prompt);
};
fake.save = ({ filename, data }) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};

const banner = `<p id="demo-note" style="margin:0;padding:8px 16px;background:#23302b;color:#fff;font:14px/1.4 Rubik,system-ui,sans-serif;text-align:center">
Demo with made-up recipes. Claude's replies are ready-made, and changes are lost when you reload.</p>`;

const page = await (await fetch('index.html', { cache: 'no-cache' })).text();
document.open();
document.write(page.replace(/<body[^>]*>/, (body) => body + banner));
document.close();
