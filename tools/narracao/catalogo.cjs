// Extrai do jogo todos os textos que precisam de narração (window.game.narrationCatalog) e grava em JSON.
// Uso: node catalogo.cjs ../../oncokit.html catalogo.json   (precisa do Playwright com Chromium)
const { chromium } = require('playwright');
const { writeFileSync } = require('fs');
const { resolve } = require('path');
const { pathToFileURL } = require('url');

(async () => {
  const [html, saida] = process.argv.slice(2);
  if (!html || !saida) { console.error('uso: node catalogo.cjs <jogo.html> <catalogo.json>'); process.exit(1); }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
    await page.goto(pathToFileURL(resolve(html)).href + '?direto', { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game?.narrationCatalog, null, { timeout: 90000 });
    const itens = await page.evaluate(() => window.game.narrationCatalog());
    writeFileSync(saida, JSON.stringify(itens, null, 1));
    console.log(`${itens.length} falas em ${saida}`);
  } finally { await browser.close(); }
})();
