import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css=readFileSync(new URL('../src/styles/app.css',import.meta.url),'utf8');
const root=css.slice(css.indexOf(':root {'),css.indexOf('.dark {'));
const color=name=>{const found=root.match(new RegExp('--tea-'+name+':\\s*(#[0-9a-f]{6})','i'));assert.ok(found,name);return found[1]};
const lum=hex=>{const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
test('core light palette text meets AA and visible input borders exceed 3:1',()=>{
 for(const [a,b] of [['on-brand','brand'],['champagne','brand'],['ink','panel'],['muted','panel'],['muted','canvas'],['accent','accent-soft'],['success','panel'],['danger','panel'],['selection-ink','selection'],['on-brand','teal'],['seafoam','petrol'],['petrol','amber']]) assert.ok(ratio(color(a),color(b))>=4.5,a+' on '+b);
 assert.ok(ratio(color('input-outline'),color('panel'))>=3);
});

const dark=css.slice(css.indexOf('.dark {'),css.indexOf('\nbody {'));
const darkColor=name=>dark.match(new RegExp('--tea-'+name+':\\s*(#[0-9a-f]{6})','i'))?.[1]??color(name);
test('dark neutral accent and text contrast meet AA',()=>{
 for(const [a,b] of [['ink','panel'],['muted','panel'],['muted','canvas'],['accent','accent-soft'],['success','panel'],['danger','panel']]) assert.ok(ratio(darkColor(a),darkColor(b))>=4.5,a+' on '+b);
 assert.ok(ratio(darkColor('input-outline'),darkColor('panel'))>=3);
});
