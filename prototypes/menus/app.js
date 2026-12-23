/* Frame: header, tabs, one sheet stack, toasts. Screens and sheets register on App and only read App.store. */
(function () {
  'use strict'
  const { h, icon, tok } = Kit
  const App = (globalThis.App = {
    screens: {}, sheets: {}, ui: {}, view: 'map', stack: [], store: null,
    go(view) { App.view = view; App.stack = []; App.render(); scrollTo(0, 0) },
    open(name, arg) { App.stack.push({ name, arg, from: document.activeElement?.dataset?.key }); App.render(); document.querySelector('.sheet:last-child [data-close]')?.focus({ preventScroll: true }) },
    close() { const top = App.stack.pop(); App.render(); if (top?.from) document.querySelector(`[data-key="${CSS.escape(top.from)}"]`)?.focus({ preventScroll: true }) },
    /** Runs a store action, shows its message, redraws. Returns the result. */
    act(name, ...args) { const r = App.store.act(name, ...args); App.toast(r.ok ? r.message : r.error, !r.ok); App.render(); return r },
    toast(text, bad) {
      if (!text) return
      const t = h('div', { class: bad ? 'toast bad' : 'toast', role: bad ? 'alert' : 'status' }, text)
      document.getElementById('toasts').replaceChildren(t); setTimeout(() => t.remove(), bad ? 7000 : 4000)
    },
    render
  })
  const TABS = [['map', 'Map'], ['exchange', 'Exchange'], ['vault', 'Vault'], ['clan', 'Clan'], ['ranks', 'Ranks']]

  function render() {
    const root = document.getElementById('app'), s = App.store.state
    const focus = document.activeElement?.dataset?.key, scroll = document.querySelector('.sheet')?.scrollTop
    if (App.view === 'title') { root.style.display = 'block'; root.replaceChildren(App.screens.title()); return }
    root.style.display = ''
    const unread = s.activity.filter((a) => !a.read).length
    const main = h('main', { id: 'main' })
    main.append(!s.online ? App.screens.offline() : '', s.loading ? App.screens.loading() : App.screens[App.view]())
    root.replaceChildren(
      h('header', { class: 'top' }, h('span', { class: 'purse' }, tok(s.wallet, 20)), h('span', { class: 'right' }),
        h('button', { class: 'icon', type: 'button', 'data-key': 'activity', 'aria-label': unread ? `Activity, ${unread} new` : 'Activity', onclick: () => App.open('activity') }, icon('bell', 24), unread > 0 && h('span', { class: 'badge', 'aria-hidden': 'true' }, unread)),
        h('button', { class: 'icon', type: 'button', 'data-key': 'settings', 'aria-label': 'Settings', onclick: () => App.open('settings') }, icon('gear', 24))),
      h('nav', { class: 'tabs', 'aria-label': 'Game' }, TABS.map(([id, text]) => h('button', { type: 'button', class: 'tab', 'data-key': `tab:${id}`, 'aria-current': App.view === id ? 'page' : undefined, onclick: () => App.go(id) }, icon(id, 24), text))),
      main)
    const top = App.stack.at(-1)
    if (top) {
      const sheet = App.sheets[top.name](top.arg)
      root.append(h('div', { class: 'veil', onmousedown: (e) => { if (e.target === e.currentTarget) App.close() } },
        h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': sheet.title },
          h('div', { class: 'sheet-top' }, h('h2', {}, sheet.title), h('button', { type: 'button', class: 'btn right', 'data-close': true, 'data-key': 'close', onclick: App.close }, App.stack.length > 1 ? 'Back' : 'Close')), sheet.body)))
      document.querySelector('.sheet').scrollTop = scroll ?? 0
    }
    document.body.style.overflow = top ? 'hidden' : ''
    for (const el of root.querySelectorAll('header,nav,main')) el.inert = Boolean(top)
    if (focus) document.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true })
  }
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && App.stack.length) App.close()
  })
})()
