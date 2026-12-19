// Draws assets/images/*.png from assets/icon-source/*.svg with Chrome. Run after editing an SVG:
//   node scripts/render-icons.mjs          (set CHROME to its path if it isn't found)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const root = join(import.meta.dirname, '..', 'assets');

const IMAGES = [
  { out: 'icon', from: 'icon', size: 1024 },
  { out: 'favicon', from: 'icon', size: 48 },
  { out: 'android-icon-foreground', from: 'foreground', size: 1024 },
  { out: 'android-icon-monochrome', from: 'monochrome', size: 1024 },
  { out: 'splash-icon', from: 'foreground', size: 1024 },
  { out: 'notification-icon', from: 'notification', size: 96 },
];

const temp = mkdtempSync(join(tmpdir(), 'pitaka-icons-'));
try {
  for (const { out, from, size } of IMAGES) {
    const svg = readFileSync(join(root, 'icon-source', `${from}.svg`), 'utf8');
    const page = join(temp, `${out}.html`);
    writeFileSync(
      page,
      `<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    execFileSync(
      chrome,
      [
        '--headless',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--default-background-color=00000000',
        `--user-data-dir=${join(temp, 'profile')}`,
        `--window-size=${size},${size}`,
        `--screenshot=${join(root, 'images', `${out}.png`)}`,
        `file:///${page.replaceAll('\\', '/')}`,
      ],
      { stdio: 'ignore' },
    );
    console.log(`${out}.png ${size}x${size}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
}
