import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/desert-glass.css', import.meta.url), 'utf8');
const hex = name => {
  const match = css.match(new RegExp('--tea-' + name + ':\\s*#([0-9a-f]{6})', 'i'));
  assert.ok(match, name);
  return match[1].match(/../g).map(n => parseInt(n,16));
};
const layer = value => {
  const match = value.match(/rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)/);
  assert.ok(match, value);
  return [match.slice(1,4).map(Number), Number(match[4])/100];
};
const tokenLayer = name => {
  const match = css.match(new RegExp('--tea-' + name + ':\\s*(rgb\\([^;]+\\))'));
  assert.ok(match, name);
  return layer(match[1]);
};
const blend = ([fg, opacity], bg) => fg.map((v,i) => v*opacity + bg[i]*(1-opacity));
const luminance = rgb => rgb.map(n => n/255).map(n => n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
  .reduce((total,n,i) => total+n*[.2126,.7152,.0722][i],0);
const ratio = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);

// Conservatively test the image with an all-black underlying pixel as well as
// the gradient fallback. The translucent warm tint bounds the darkest image area.
const backgroundRule = css.match(/body::before\s*\{([^}]+)\}/)[1];
const gradientStops = [...backgroundRule.matchAll(/#([0-9a-f]{6})\b/gi)].map(m => m[1].match(/../g).map(n => parseInt(n,16)));
const darkestBackdrop = () => {
  assert.ok(gradientStops.length >= 3, 'expected multiple opaque gradient stops');
  const tint = layer(backgroundRule.match(/background-image:\s*linear-gradient\((rgb\([^)]*\))/)[1]);
  const tintedBlack = blend(tint,[0,0,0]);
  return [0,1,2].map(i => Math.min(tintedBlack[i], ...gradientStops.map(rgb => rgb[i]), hex('canvas')[i]));
};

test('liquid glass text contrast over the darkest tinted artwork backdrop', () => {
  const backdrop = darkestBackdrop();
  const surface = blend(tokenLayer('glass'),backdrop);
  for(const token of ['ink','muted','accent']) assert.ok(ratio(hex(token),surface)>=4.5,token);
  assert.ok(ratio(hex('input-outline'),surface)>=3);
  const header = blend(tokenLayer('glass-header'),backdrop);
  assert.ok(ratio(hex('accent'),header)>=4.5);
  assert.ok(ratio(hex('muted'),header)>=4.5);
});
test('high-resolution artwork and gradient fallback are screen-only, with print reset and Safari support', () => {
  assert.match(backgroundRule,/background:\s*radial-gradient/);
  assert.match(backgroundRule,/linear-gradient\([^;]+#[0-9a-f]{6} 100%\)/i);
  assert.match(backgroundRule,/url\('\.\.\/assets\/tea-liquid-background\.webp'\)/);
  assert.match(backgroundRule,/background-size: cover/);
  assert.match(backgroundRule,/background-position: center/);
  assert.match(css,/@media \(prefers-contrast: more\)[\s\S]*?body::before \{ background: var\(--tea-canvas\); \}/);
  const image=readFileSync(new URL('../src/assets/tea-liquid-background.webp', import.meta.url));
  assert.equal(image.toString('ascii',0,4),'RIFF');
  assert.equal(image.toString('ascii',8,12),'WEBP');
  assert.equal(image.toString('ascii',12,16),'VP8 ');
  const width=image.readUInt16LE(26)&0x3fff;
  const height=image.readUInt16LE(28)&0x3fff;
  assert.equal(width,1448);
  assert.equal(height,1086);
  assert.ok(image.length<300000,'keep mobile background lightweight');
  assert.match(css,/body \{ background: var\(--tea-canvas\)/);
  assert.match(css,/-webkit-backdrop-filter: blur\(16px\)/);
  assert.match(css,/@media print[\s\S]*body::before \{ display: none !important; \}/);
});

test('rounded glass reflection masks only the rim and does not intercept taps', () => {
  assert.match(css,/--tea-glass-rim: conic-gradient/);
  assert.match(css,/border-radius: inherit;\s*padding: var\(--tea-glass-rim-width\);/);
  assert.match(css,/-webkit-mask-composite: xor/);
  assert.match(css,/mask-composite: exclude/);
  assert.match(css,/mask-composite: exclude;\s*pointer-events: none/);
});

test('tea liquid tint retains AA contrast even with all dark tint stops composited together', () => {
  const liquid = css.match(/--tea-glass-liquid: ([^;]+);/)[1];
  const darkLayers = [...liquid.matchAll(/rgb\([^)]*\)/g)].map(m=>layer(m[0])).filter(([rgb])=>rgb[0]<220);
  for (const backdrop of [darkestBackdrop(), ...gradientStops]) {
    for (const token of ['glass','glass-header']) {
      const surface = darkLayers.reduce((bg, tint)=>blend(tint,bg),blend(tokenLayer(token),backdrop));
      for (const fg of ['ink','muted','accent']) assert.ok(ratio(hex(fg),surface)>=4.5,fg+' on '+token);
    }
  }
  assert.match(css,/--tea-glass-rim: conic-gradient[^;]*#693024/);
  assert.match(css,/\.tabs \.ui-button[^\n]*::after|\.tabs \.ui-button, \.settlement-checkouts/);
  assert.match(css,/var\(--tea-glass-sheen\), var\(--tea-glass-liquid\), var\(--tea-glass\)/);
});

test('modern glass uses compact shared radii and a fine reflective edge', () => {
  for (const [token, value] of [['card',17],['section',19],['control',13],['nav',19]]) {
    assert.match(css,new RegExp('--tea-radius-' + token + ': ' + value + 'px'));
  }
  assert.match(css,/--tea-glass-rim-width: 2(?:\.5)?px/);
  assert.match(css,/border-radius: var\(--tea-radius-card\)/);
  assert.match(css,/backdrop-filter: blur\(7px\) saturate\(140%\)/);
});

test('liquid glass uses curved specular highlights and a luminous outer rim on connected workspaces', () => {
  assert.match(css,/--tea-glass-sheen:[^;]*radial-gradient\(ellipse 76% 54%[^;]*radial-gradient\(ellipse 58% 72%/);
  assert.match(css,/--tea-glass-rim:[^;]*#ffffff/);
  assert.match(css,/\.server-report-group, \.settlement-details-group\)::after/);
  assert.match(css,/--tea-glass-rim-width: 1px; opacity: \.78/);
  assert.match(css,/\.ui-button-outline \{ background: var\(--tea-glass-sheen\), var\(--tea-glass-control\); \}/);
  assert.match(css,/\.field :is\(input, select\)[\s\S]*background: var\(--tea-glass-control\);/);
});

test('mobile dock is one continuous glass surface with safe area clearance and an active-only highlight', () => {
  assert.match(css, /left: 0; right: 0;/);
  assert.match(css, /max\(6px, env\(safe-area-inset-right\)\)/);
  assert.match(css, /max\(6px, env\(safe-area-inset-left\)\)/);
  assert.match(css, /bottom: 0;/);
  assert.match(css, /calc\(6px \+ env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /\.tabs \.ui-button \{ min-height: 48px/);
  assert.match(css, /\.tabs \.ui-button:not\(\.selected\) \{ background: transparent; border: 1px solid transparent; box-shadow: none/);
  assert.match(css, /\.tabs \.ui-button:not\(\.selected\)::after \{ display: none; \}/);
  assert.match(css, /\.app-shell--workflow \{ padding-bottom: calc\(4\.5rem \+ env\(safe-area-inset-bottom\)\)/);
});

test('distinct oxblood parent and champagne inner glass retain text contrast', () => {
  const dark = darkestBackdrop();
  const outerDark = blend(tokenLayer('glass-oxblood'),dark);
  const outerBright = blend(tokenLayer('glass-oxblood'),[255,255,255]);
  assert.ok(ratio(hex('glass-outer-ink'),outerBright)>=4.5);
  const liquid = css.match(/--tea-glass-liquid: ([^;]+);/)[1];
  const darkLayers = [...liquid.matchAll(/rgb\([^)]*\)/g)].map(m=>layer(m[0])).filter(([rgb])=>rgb[0]<220);
  const champagne = darkLayers.reduce((bg,tint)=>blend(tint,bg),blend(tokenLayer('glass-inset'),outerDark));
  for(const token of ['ink','muted','accent']) assert.ok(ratio(hex(token),champagne)>=4.5,token);
  assert.match(css,/\.server-report-group, \.settlement-details-group, \.daily-roster\) \{\s*background: var\(--tea-glass-outer-gloss\), var\(--tea-glass-oxblood\)/);
});

test('repeated champagne cards have varied static specular shapes and rim angles', () => {
  for (const [suffix, angle, position] of [['b',113,2],['c',227,3],['d',302,4]]) {
    assert.ok(css.includes('--tea-glass-sheen-'+suffix+': radial-gradient'));
    assert.ok(css.includes(':nth-child(4n+'+position+')'));
    assert.ok(css.includes('--tea-glass-card-sheen: var(--tea-glass-sheen-'+suffix+')'));
    assert.ok(css.includes('--tea-glass-rim-angle: '+angle+'deg'));
  }
  assert.match(css,/conic-gradient\(from var\(--tea-glass-rim-angle\)/);
  assert.match(css,/background: var\(--tea-glass-card-sheen\), var\(--tea-glass-liquid\), var\(--tea-glass-inset\)/);
});

test('larger floating dock and cocktail header use distinct dark chrome with accessible contrast', () => {
  const bright = blend(tokenLayer('glass-chrome'), [255,255,255]);
  const highlighted = blend(layer('rgb(255 226 186 / 22%)'), bright);
  assert.ok(ratio(hex('glass-outer-ink'), highlighted) >= 4.5);
  assert.match(css, /:is\(\.tabs, \.cocktail-catalog-details\) \{\s*background: var\(--tea-glass-chrome-gloss\), var\(--tea-glass-chrome\)/);
  assert.match(css, /\.tabs \.ui-button svg \{ width: 20px; height: 20px/);
  assert.match(css, /\.tabs \.ui-button:not\(\.selected\) \{ color: var\(--tea-glass-outer-ink\)/);
  assert.match(css, /\.cocktail-catalog-details > \.workspace-disclosure-header > \.workspace-disclosure-toggle \{\s*background: transparent; color: var\(--tea-glass-outer-ink\)/);
  assert.match(css, /\.cocktail-catalog-details > \.workspace-disclosure-body\[data-workspace-open="true"\] \{[^}]*background: var\(--tea-glass-sheen\), var\(--tea-glass-inset\)/);
  assert.match(css, /html:has\(\.app-shell--workflow\) \{ scroll-padding-bottom: calc\(4\.5rem \+ env\(safe-area-inset-bottom\)\)/);
});

test('approved liquid hierarchy uses separate shared shell, heading, champagne and input tokens', () => {
  for (const token of ['shell','heading','champagne','input','edge']) assert.ok(css.includes('--tea-liquid-' + token + ':'));
  assert.ok(css.includes('background: var(--tea-liquid-shell)'));
  assert.ok(css.includes('background: var(--tea-liquid-input)'));
  assert.ok(css.includes('mask-composite: exclude;'));
  assert.ok(css.includes('prefers-contrast: more'));
});

test('standalone actions align to their full container without changing contextual row actions', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const shared = readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');
  assert.ok(app.includes('className="centered-actions back-to-top-actions"'));
  assert.match(shared, /\.centered-actions \{[^}]*justify-content: center;[^}]*width: 100%/);
  assert.match(css, /\.settlement-save-footer > \.ui-button \{[^}]*justify-self: center/);
  assert.match(css, /\.settings-outlet-reset \{ justify-content: center/);
  assert.match(css, /\.server-board-empty \{ justify-items: center/);
});

test('collapsed server totals retain internal padding and dimensional glass', () => {
  assert.match(css, /\.server-card-glance\s*\{[^}]*padding: \.75rem;[^}]*min-width: 0/);
  assert.match(css, /--tea-liquid-edge: var\(--tea-glass-reflection\), 0 2px 5px/);
});


test('home does not reserve workflow dock space', () => {
  const layout = readFileSync(new URL('../src/components/Layout.tsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const home = readFileSync(new URL('../src/features/home-screen.css', import.meta.url), 'utf8');
  const mobile = readFileSync(new URL('../src/styles/mobile.css', import.meta.url), 'utf8');
  assert.ok(app.includes('<Layout header={null} variant="home">'));
  assert.ok(layout.includes("variant = 'workflow'"));
  assert.match(home, /\.app-shell\.app-shell--home\s*\{[^}]*min-height: 100dvh/);
  assert.doesNotMatch(mobile, /\.app-shell\s*\{\s*padding-bottom: calc\(5\.5rem/);
  assert.doesNotMatch(css, /\.app-shell\s*\{\s*padding-bottom: calc\(4\.5rem/);
});

test('effective default glass tokens retain distinct curved specular highlights', () => {
  for (const name of ['glass-sheen','glass-sheen-b','glass-sheen-c','glass-sheen-d','glass-chrome-gloss']) {
    const values = [...css.matchAll(new RegExp('--tea-'+name+':([^;]+);','g'))].map(match=>match[1].trim());
    assert.ok(values[0].includes('radial-gradient'),name);
    assert.ok(values.slice(1).every(value=>value==='none'),name+' must not be flattened by a later override');
  }
  assert.match(css,/--tea-liquid-champagne: var\(--tea-glass-liquid\), var\(--tea-glass-inset\)/);
});


test('champagne reading surfaces use oxblood text, dark shells retain cream', () => {
  assert.deepEqual(hex('ink'), hex('accent'));
  assert.deepEqual(hex('ink'), [72,28,32]);
  assert.ok(ratio(hex('ink'),hex('panel')) >= 4.5);
  assert.ok(ratio(hex('muted'),hex('panel')) >= 4.5);
  assert.match(css,/\.editable-workspace-grid \.editable-grid-row-hints :is\(small,strong\) \{ color: var\(--tea-ink\)/);
  assert.match(css,/\.support-role-tab\.is-selected \{ background: var\(--tea-glass-selected\); color: var\(--tea-on-brand\)/);
});
