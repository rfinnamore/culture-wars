// A very small stand-in for a browser, so the screens can be rendered and pressed in Node. No layout, no painting: check looks in a real browser.
const drop = (s) => s.replace(/([A-Z])/g, '-$1').toLowerCase()
class Node { constructor() { this.parentNode = null } get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === document.body } remove() { if (this.parentNode) { this.parentNode.childNodes = this.parentNode.childNodes.filter((x) => x !== this); this.parentNode = null } } get parentElement() { return this.parentNode } }
class Text extends Node { constructor(t) { super(); this.textContent = String(t) } }
class El extends Node {
  constructor(tag) {
    super(); this.tagName = tag.toUpperCase(); this.childNodes = []; this.attrs = {}; this.on = {}; this.scrollTop = 0; this.scrollLeft = 0; this.disabled = false; this.hidden = false; this.inert = false; this.className = ''; this.value = ''
    if (tag === 'canvas') { this.width = 300; this.height = 150 }
    const el = this
    this.style = new Proxy({ cssText: '', setProperty() {}, removeProperty() {} }, { set(t, k, v) { t[k] = v; return true } })
    this.dataset = new Proxy({}, { get: (_, k) => (typeof k === 'string' ? el.attrs[`data-${drop(k)}`] : undefined), set: (_, k, v) => { el.attrs[`data-${drop(k)}`] = String(v); return true }, has: (_, k) => `data-${drop(k)}` in el.attrs, deleteProperty: (_, k) => delete el.attrs[`data-${drop(k)}`] })
    this.classList = { list: () => el.className.split(/\s+/).filter(Boolean), contains: (c) => el.classList.list().includes(c), add: (...c) => { el.className = [...new Set([...el.classList.list(), ...c])].join(' ') }, remove: (...c) => { el.className = el.classList.list().filter((x) => !c.includes(x)).join(' ') }, toggle: (c, on) => { const want = on ?? !el.classList.contains(c); el.classList[want ? 'add' : 'remove'](c); return want } }
  }
  get children() { return this.childNodes.filter((x) => x instanceof El) } get firstChild() { return this.childNodes[0] ?? null } get lastChild() { return this.childNodes.at(-1) ?? null } get firstElementChild() { return this.children[0] ?? null }
  get textContent() { return this.childNodes.map((x) => x.textContent).join(' ') } set textContent(t) { this.replaceChildren(String(t)) }
  get id() { return this.attrs.id ?? '' } set id(v) { this.attrs.id = v }
  append(...kids) { for (const k of kids) { const n = k instanceof Node ? k : new Text(k); n.remove(); n.parentNode = this; this.childNodes.push(n) } }
  appendChild(k) { this.append(k); return k } prepend(...kids) { const old = this.childNodes; this.childNodes = []; this.append(...kids); this.childNodes.push(...old) }
  insertBefore(k, ref) { k.remove(); k.parentNode = this; const i = ref ? this.childNodes.indexOf(ref) : this.childNodes.length; this.childNodes.splice(i, 0, k); return k }
  replaceChildren(...kids) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; this.append(...kids) }
  replaceWith(...kids) { const p = this.parentNode, i = p.childNodes.indexOf(this); this.remove(); kids.forEach((k, n) => p.insertBefore(k instanceof Node ? k : new Text(k), p.childNodes[i + n])) }
  setAttribute(k, v) { if (k === 'class') this.className = String(v); else this.attrs[k] = String(v) } getAttribute(k) { return k === 'class' ? this.className : this.attrs[k] ?? null } hasAttribute(k) { return k in this.attrs } removeAttribute(k) { delete this.attrs[k] } toggleAttribute(k, on) { if (on ?? !(k in this.attrs)) this.attrs[k] = ''; else delete this.attrs[k] }
  addEventListener(t, f) { (this.on[t] ??= []).push(f) } removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter((x) => x !== f) }
  dispatchEvent(e) { e.target ??= this; let n = this; while (n && !e.stopped) { e.currentTarget = n; for (const f of n.on?.[e.type] || []) f(e); n = n.parentNode } return true }
  click() { if (this.disabled || this.blocked()) return; this.dispatchEvent(event('click')) }
  blocked() { let n = this; while (n) { if (n.inert || n.hidden) return true; n = n.parentNode } return false }
  focus() { document.activeElement = this } blur() { document.activeElement = document.body } scrollIntoView() {} scrollTo() {} animate() { return { finished: Promise.resolve(), cancel() {}, onfinish: null } }
  getBoundingClientRect() { return { left: 0, top: 0, right: 375, bottom: 480, width: 375, height: 480, x: 0, y: 0 } } get clientWidth() { return 375 } get clientHeight() { return 480 } get offsetWidth() { return 375 } get offsetHeight() { return 480 } get scrollHeight() { return 480 } get scrollWidth() { return 375 }
  getContext() { return new Proxy({}, { get: (t, k) => t[k] ?? (k === 'getImageData' || k === 'createImageData' ? (...a) => ({ data: new Uint8ClampedArray(4 * (a.at(-1) || 1) * (a.at(-2) || 1)) }) : () => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true } }) }
  contains(x) { while (x) { if (x === this) return true; x = x.parentNode } return false }
  matches(sel) { return sel.split(',').some((s) => match(this, s.trim().split(/\s*>\s*|\s+/))) } closest(sel) { let n = this; while (n instanceof El) { if (n.matches(sel)) return n; n = n.parentNode } return null }
  querySelectorAll(sel) { const out = []; const walk = (n) => n.children.forEach((c) => { if (c.matches(sel)) out.push(c); walk(c) }); walk(this); return out } querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null }
}
const one = (el, s) => { const m = s.match(/^([a-z0-9]*)(.*)$/i); if (m[1] && el.tagName !== m[1].toUpperCase()) return false; return [...m[2].matchAll(/#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:([\^]?)="([^"]*)")?\]/g)].every(([, id, cls, at, op, v]) => (id ? el.id === id : cls ? el.classList.contains(cls) : v === undefined ? at in el.attrs : op ? (el.attrs[at] ?? '').startsWith(v) : el.attrs[at] === v)) }
const match = (el, parts) => { if (!one(el, parts.at(-1))) return false; let i = parts.length - 2, n = el.parentNode; while (i >= 0 && n instanceof El) { if (one(n, parts[i])) i--; n = n.parentNode } return i < 0 }
const event = (type, more = {}) => ({ type, stopped: false, preventDefault() {}, stopPropagation() { this.stopped = true }, ...more })
const document = { createElement: (t) => new El(t), createElementNS: (_, t) => new El(t), createTextNode: (t) => new Text(t), body: new El('body'), hidden: false, visibilityState: 'visible', on: {}, addEventListener(t, f) { (this.on[t] ??= []).push(f) }, removeEventListener() {}, querySelector: (s) => document.body.querySelector(s), querySelectorAll: (s) => document.body.querySelectorAll(s), getElementById: (id) => document.body.querySelector(`#${id}`) }
document.documentElement = new El('html'); document.activeElement = document.body

/** Puts a fake browser into globalThis. localStorage starts empty. */
export function install() {
  const store = new Map(), soon = (f) => { const t = setTimeout(f, 0); t.unref?.(); return t }
  const every = globalThis.setInterval, later = globalThis.setTimeout
  Object.assign(globalThis, { document, Node, HTMLElement: El, Element: El, HTMLCanvasElement: El, innerWidth: 375, innerHeight: 667, devicePixelRatio: 2, scrollTo() {},
    matchMedia: (q) => ({ matches: /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {} }), requestAnimationFrame: (f) => soon(() => f(performance.now())), cancelAnimationFrame: clearTimeout,
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} }, Image: class extends El { constructor() { super('img'); this.complete = true; this.naturalWidth = 1; this.naturalHeight = 1 } decode() { return Promise.resolve() } },
    addEventListener() {}, removeEventListener() {}, localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() },
    setInterval: (f, ms, ...a) => { const t = every(f, ms, ...a); t.unref(); return t }, setTimeout: (f, ms, ...a) => { const t = later(f, ms, ...a); t.unref(); return t } })
  globalThis.window = globalThis
}
export const key = (k) => { for (const f of document.on.keydown || []) f(event('keydown', { key: k })) }
