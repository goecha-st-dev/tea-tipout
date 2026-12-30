import { hourUnits, moneyFromPaste, numberOf } from './money.ts';

export type DictationValueKind = 'money' | 'quantity' | 'hours';

const small = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens = ['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];

function digitToken(word: string): number {
  if (/^[0-9]$/.test(word)) return Number(word);
  const n = small.indexOf(word);
  return n >= 0 && n <= 9 ? n : -1;
}

function underHundred(words: string[]): number | null {
  if (words.length === 1) {
    const token = words[0] ?? '';
    if (/^\d{1,2}$/.test(token)) return Number(token);
    const unit = small.indexOf(token);
    if (unit >= 0) return unit;
    const ten = tens.indexOf(words[0] ?? '');
    return ten >= 0 ? (ten + 2) * 10 : null;
  }
  const ten = tens.indexOf(words[0] ?? '');
  const unit = digitToken(words[1] ?? '');
  return words.length === 2 && ten >= 0 && unit > 0 && unit < 10 ? (ten + 2) * 10 + unit : null;
}

function hundredGroup(words: string[], allowExtended = false): number | null {
  if (words.length === 1 && /^\d{1,3}$/.test(words[0] ?? '')) return Number(words[0]);
  const scale = words.indexOf('hundred');
  if (scale === -1) return underHundred(words);
  const head = underHundred(words.slice(0, scale));
  if (head === null || head <= 0 || head > (allowExtended ? 99 : 9)) return null;
  let rest = words.slice(scale + 1);
  if (!rest.length) return head * 100;
  if (rest[0] === 'and') rest = rest.slice(1);
  const tail = underHundred(rest);
  return tail !== null && tail > 0 ? head * 100 + tail : null;
}

/** Conservative English cardinal grammar. No digit concatenation or guessed corrections. */
function whole(raw: string): number | null {
  if (/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)) {
    const n = Number(raw.replace(/,/g, ''));
    return Number.isSafeInteger(n) && n <= 1_000_000 ? n : null;
  }
  if (raw === 'one million' || raw === '1 million') return 1_000_000;
  if (!/^(?:[a-z]+|\d+)(?:[ -](?:[a-z]+|\d+))*$/.test(raw)) return null;
  const words = raw.split(/[ -]/);
  const scale = words.indexOf('thousand');
  if (scale === -1) return hundredGroup(words, true);
  const head = hundredGroup(words.slice(0, scale));
  if (head === null || head === 0) return null;
  let tailWords = words.slice(scale + 1);
  if (!tailWords.length) return head * 1000;
  if (tailWords[0] === 'and') tailWords = tailWords.slice(1);
  const tail = hundredGroup(tailWords);
  return tail !== null && tail > 0 ? head * 1000 + tail : null;
}

function decimalWords(raw: string): string | null {
  const parts = raw.split(' point ');
  if (parts.length === 1) {
    const value = whole(raw);
    return value === null ? null : String(value);
  }
  if (parts.length !== 2) return null;
  const value = whole(parts[0] ?? '');
  const fractionWords = (parts[1] ?? '').split(/[ -]/);
  // Preserve explicitly spoken decimal digits (including leading zero).
  const digits = fractionWords.map(word => {
    const n = word === 'oh' ? 0 : digitToken(word);
    return n >= 0 ? String(n) : /^\d{2}$/.test(word) ? word : '';
  });
  let fraction = digits.every(Boolean) && /^\d{1,2}$/.test(digits.join('')) ? digits.join('') : null;
  // A cardinal fraction such as "point twenty-five" also means .25.
  if (fraction === null) {
    const n = underHundred(fractionWords);
    if (n !== null && n >= 10) fraction = String(n);
  }
  return value === null || fraction === null ? null : String(value) + '.' + fraction;
}

/** Accept only complete, bounded transcripts and reuse financial/domain validators. */
export function parseReportDictation(transcript: string, kind: DictationValueKind): string | null {
  if (transcript.length > 160) return null;
  const raw = transcript.toLowerCase().trim().replace(/\s+/g, ' ').replace(/\.$/, '');
  if (!raw) return null;
  try {
    if (kind === 'money') {
      const direct = moneyFromPaste(raw);
      if (direct !== null) return direct;
      // iOS can insert the dollar marker between the whole amount and its decimal.
      // Only accept a single, unambiguous amount; retain the shared bounds and cent parser.
      const splitCurrency = raw.match(/^(\d+|\d{1,3}(?:,\d{3})+)\s+\$\s*\.(\d{1,2})$/);
      if (splitCurrency) return moneyFromPaste(`${splitCurrency[1]}.${splitCurrency[2]}`);
      const currency = raw.match(/^(.+?) dollars?(?:(?: and)? (.+?) cents?)?$/);
      if (currency) {
        if (!currency[2]) {
          const amount = moneyFromPaste(currency[1] ?? '') ?? decimalWords(currency[1] ?? '');
          return amount === null ? null : moneyFromPaste(amount);
        }
        const dollars = whole(currency[1] ?? '');
        const pennies = whole(currency[2]);
        if (dollars === null || pennies === null || pennies > 99) return null;
        return moneyFromPaste(String(dollars) + '.' + String(pennies).padStart(2, '0'));
      }
      const pennies = raw.match(/^(.+?) cents?$/);
      if (pennies) {
        const n = whole(pennies[1] ?? '');
        return n !== null && n <= 99 ? moneyFromPaste('0.' + String(n).padStart(2, '0')) : null;
      }
      const amount = decimalWords(raw);
      return amount === null ? null : moneyFromPaste(amount);
    }
    if (kind === 'quantity') {
      const n = whole(raw);
      return n === null ? null : String(numberOf(String(n), 'Quantity'));
    }
    const hours = raw.replace(/ hours?$/, '');
    const amount = /^\d+(?:\.\d{1,2})?$/.test(hours) ? hours : decimalWords(hours);
    return amount === null ? null : String(hourUnits(amount, 'Hours') / 100);
  } catch {
    return null;
  }
}
