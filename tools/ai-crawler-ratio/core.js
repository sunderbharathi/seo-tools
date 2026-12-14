// Counts AI crawler visits against visits AI products send back, from a web server access log.
export const BOTS = [
  ['OpenAI', /GPTBot|OAI-SearchBot|ChatGPT-User/i],
  ['Anthropic', /ClaudeBot|Claude-SearchBot|Claude-User|anthropic-ai/i],
  ['Perplexity', /PerplexityBot|Perplexity-User/i],
  ['Google', /Googlebot|GoogleOther/i],
  ['Microsoft', /bingbot/i],
  ['Meta', /meta-externalagent|meta-externalfetcher/i],
  ['Amazon', /Amazonbot/i],
  ['Apple', /Applebot/i],
  ['Common Crawl', /CCBot/i],
  ['ByteDance', /Bytespider/i],
];
const REFERRERS = [
  ['OpenAI', /(^|\.)(chatgpt\.com|chat\.openai\.com)$/],
  ['Anthropic', /(^|\.)claude\.ai$/],
  ['Perplexity', /(^|\.)perplexity\.ai$/],
  ['Google', /^(www\.google\.[a-z.]+|gemini\.google\.com)$/],
  ['Microsoft', /^((www\.)?bing\.com|copilot\.microsoft\.com)$/],
  ['Meta', /(^|\.)meta\.ai$/],
];
// Apache/Nginx "combined": ... "GET /path HTTP/1.1" 200 123 "referrer" "user agent"
const LINE = /"[A-Z]+ (\S+)[^"]*" (\d{3}) \S+ "([^"]*)" "([^"]*)"/;

export function analyseLog(text) {
  const rows = new Map();
  const row = name => rows.get(name) ?? rows.set(name, { company: name, crawls: 0, referrals: 0 }).get(name);
  let read = 0, skipped = 0;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const m = line.match(LINE);
    if (!m) { skipped++; continue; }
    read++;
    const [, path, status, referrer, agent] = m;
    const bot = BOTS.find(([, re]) => re.test(agent));
    if (bot) { row(bot[0]).crawls++; continue; }
    // Count page views only, so images and scripts do not inflate referrals.
    if (+status >= 400 || /\.(css|js|png|jpe?g|webp|gif|svg|ico|woff2?)(\?|$)/i.test(path)) continue;
    let host = '';
    try { host = new URL(referrer).hostname.toLowerCase(); } catch { continue; }
    const from = REFERRERS.find(([, re]) => re.test(host));
    if (from) row(from[0]).referrals++;
  }
  return {
    read, skipped,
    companies: [...rows.values()]
      .map(r => ({ ...r, crawlsPerReferral: r.referrals ? r.crawls / r.referrals : null }))
      .sort((a, b) => b.crawls - a.crawls),
  };
}

export const robotsFor = tokens => tokens.map(t => `User-agent: ${t}\nDisallow: /\n`).join('\n');
