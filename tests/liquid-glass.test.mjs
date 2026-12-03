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

test('liquid glass text contrast over a white source pixel with nominal compositing', () => {
  const scrim = css.match(/linear-gradient\(155deg, (rgb\([^)]*\)), (rgb\([^)]*\))\)/);
  const sheen = css.match(/--tea-glass-sheen: linear-gradient\(145deg, (rgb\([^)]*\))/);
  assert.ok(scrim && sheen);
  for(const end of scrim.slice(1)) {
    const backdrop = blend(layer(end),[255,255,255]);
    const surface = blend(layer(sheen[1]),blend(tokenLayer('glass'),backdrop));
    for(const token of ['ink','muted','accent']) assert.ok(ratio(hex(token),surface)>=4.5,token);
    assert.ok(ratio(hex('input-outline'),surface)>=3);
    assert.ok(ratio(hex('ink'),backdrop)>=4.5);
  }
});
test('lobby photo and blur are screen-only, with print reset and Safari support', () => {
  assert.match(css,/Lobby_Chandelier\+CMYK\.jpg\?format=1000w/);
  assert.match(css,/-webkit-backdrop-filter: blur\(20px\)/);
  assert.match(css,/@media print[\s\S]*body::before \{ display: none !important; \}/);
});
