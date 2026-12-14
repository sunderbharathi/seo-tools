// Draws a 1200x630 share card and downloads it as PNG. Nothing is uploaded.
export function downloadCard({ title, headline, lines, filename }) {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 630;
  const g = c.getContext('2d');
  g.fillStyle = '#0f172a'; g.fillRect(0, 0, 1200, 630);
  g.fillStyle = '#93c5fd'; g.font = '32px system-ui, sans-serif'; g.fillText(title, 60, 90);
  g.fillStyle = '#ffffff'; g.font = 'bold 64px system-ui, sans-serif'; g.fillText(headline, 60, 200, 1080);
  g.fillStyle = '#cbd5e1'; g.font = '30px system-ui, sans-serif';
  lines.forEach((l, i) => g.fillText(l, 60, 290 + i * 52, 1080));
  g.fillStyle = '#93c5fd'; g.font = '24px system-ui, sans-serif';
  g.fillText('github.com/sunderbharathi/seo-tools - an estimate, not proof', 60, 580);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png'); a.download = filename; a.click();
}
