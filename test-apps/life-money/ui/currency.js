/**
 * Baht or dollars on the screen. The ledger always counts in baht, so a saved plan never changes:
 * this file only changes how an amount is written, at one fixed rate that the game says out loud.
 */

const KEY = "money-plan-currency";
export const RATE = 30; // 1 dollar is 30 baht in this game

let current = "THB";
try { if (localStorage.getItem(KEY) === "USD") current = "USD"; } catch (err) { /* private mode */ }

export function inDollars() {
  return current === "USD";
}

export function setDollars(on) {
  current = on ? "USD" : "THB";
  try { localStorage.setItem(KEY, current); } catch (err) { /* private mode */ }
}

/** 12,000 baht as "$400". Small change keeps its cents. */
export function usd(baht) {
  const n = Math.abs(baht) / RATE;
  if (n > 0 && n < 10 && Math.round(n * 100) % 100) return "$" + n.toFixed(2);
  return "$" + Math.round(n).toLocaleString("en-US");
}

const num = (text) => Number(text.replace(/,/g, ""));
const big = (text) => { // millions are round talk, so they stay round
  const n = Number(text) * 1e6 / RATE;
  const step = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return "$" + (Math.round(n / step) * step).toLocaleString("en-US");
};

/** Every amount in a sentence, rewritten in dollars. Years, ages, percents and gold weights stay as they are. */
export function dollars(text) {
  return String(text)
    .replace(/the low 20,000s/g, "about $700")
    .replace(/A few thousand baht/g, "About a hundred dollars")
    .replace(/(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?) million/g, (m, a, b) => big(a) + "–" + big(b))
    .replace(/(\d+(?:\.\d+)?) million/g, (m, a) => big(a))
    .replace(/\b(\d+)k\b/g, (m, a) => usd(Number(a) * 1000))
    .replace(/(\d[\d,]*)-baht\b(?!-weight)/g, (m, a) => usd(num(a)) + "-a-day")
    .replace(/(\d[\d,]*)–(\d[\d,]*) baht\b(?!-weight)/g, (m, a, b) => usd(num(a)) + "–" + usd(num(b)))
    .replace(/(\d[\d,]*(?:\.\d+)?) baht\b(?!-weight)/g, (m, a) => usd(num(a)))
    .replace(/\b(Juristic|Wage floor|rents near) (\d{3})\b(?!,)/g, (m, word, a) => word + " " + usd(num(a)))
    .replace(/(?<![\d.,$])\d{1,3}(?:,\d{3})+(?! Thai views)/g, (m) => usd(num(m)))
    .replace(/a few hundred to about a thousand baht/g, "about $10 to $30")
    .replace(/where spare baht goes/g, "where spare dollars go")
    .replace(/spare baht\b/g, "spare dollar")
    .replace(/\bBaht to spend\b/g, "Dollars to spend");
}

/** A message as the reader wants it. */
export function shown(text) {
  return inDollars() ? dollars(text) : String(text == null ? "" : text);
}

/** The finished page as the reader wants it: words on the screen and words read aloud. */
export function dress(root) {
  if (!inDollars() || !root) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode, next = dollars(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
  root.querySelectorAll("[aria-label]").forEach((el) => el.setAttribute("aria-label", dollars(el.getAttribute("aria-label"))));
}
