/* Clan, ranks, settings, help and admin screens. */
(function () {
  'use strict'
  const { h, icon, tok, num, btn, win, segments, left } = Kit
  const ROLE = { leader: 'Leader', officer: 'Officer', member: 'Member' }
  const roleName = (role) => ROLE[role] || role
  const rolePhrase = (role) => (role === 'leader' ? 'the leader' : role === 'officer' ? 'an officer' : 'a member')
  const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`

  const memberIds = (clan) => new Set(clan.members.map((m) => m.player))

  function clanHubs(s, clan) {
    const ids = memberIds(clan)
    return Object.values(s.hubs).filter((hub) => hub.owner && ids.has(hub.owner))
  }

  function strongholdCount(s, clan) {
    const owned = new Set(clanHubs(s, clan).map((hub) => hub.slug))
    if (owned.size === 0) return 0
    const adj = new Map()
    for (const slug of owned) adj.set(slug, new Set())
    for (const [a, b] of s.edges) {
      if (adj.has(a) && adj.has(b)) {
        adj.get(a).add(b)
        adj.get(b).add(a)
      }
    }
    const seen = new Set()
    let count = 0
    for (const slug of owned) {
      if (seen.has(slug)) continue
      const stack = [slug]
      seen.add(slug)
      let size = 0
      while (stack.length) {
        const cur = stack.pop()
        size++
        for (const nb of adj.get(cur) || []) {
          if (!seen.has(nb) && owned.has(nb)) {
            seen.add(nb)
            stack.push(nb)
          }
        }
      }
      if (size >= s.config.strongholdMin) count++
    }
    return count
  }

  function playerCounts(s, playerId) {
    let hubs = 0
    let creatures = 0
    for (const hub of Object.values(s.hubs)) if (hub.owner === playerId) hubs++
    for (const c of Object.values(s.creatures)) if (c.owner === playerId && !c.retired) creatures++
    return { hubs, creatures }
  }

  const fact = (label, value) => h('div', { class: 'well' },
    h('dt', { class: 'muted small' }, label),
    h('dd', {}, value))

  const swatch = (clan) => h('span', { class: 'clan-swatch', style: `--c:${clan.colour}` },
    h('span', { class: 'clan-swatch-tag' }, clan.tag))

  const rankPlate = (rank) => {
    const metal = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : ''
    return h('span', { class: `rank-plate ${metal}`.trim() }, num(rank))
  }

  App.screens.clan = () => {
    const { state: s, get } = App.store
    const myClan = get.myClan()

    if (!myClan) {
      const waitUntil = s.clanWaitUntil && s.clanWaitUntil > s.now ? s.clanWaitUntil : null
      const waitText = waitUntil ? `You can join again in ${left(waitUntil, s.now)}` : null
      const cost = s.config.clanCost
      const short = s.wallet < cost
      const armed = App.ui.clanFoundArmed === true && App.ui.clanFoundPrice === cost
      const blockedNote = waitText || (short ? `You need ${num(cost - s.wallet)} more Tokens` : !s.online ? "You're offline. Try again in a moment." : undefined)
      const blocked = Boolean(waitText) || short || !s.online

      const found = () => {
        if (!(App.ui.clanFoundArmed === true && App.ui.clanFoundPrice === cost)) {
          App.ui.clanFoundArmed = true
          App.ui.clanFoundPrice = cost
          App.render()
          return
        }
        App.ui.clanFoundArmed = false
        const r = App.act('createClan', App.ui.clanTag ?? '', App.ui.clanName ?? '')
        if (r.ok) {
          App.ui.clanTag = ''
          App.ui.clanName = ''
          App.render()
        }
      }

      const clans = Object.values(s.clans)
      const list = clans.length
        ? h('ul', { class: 'list clan-list' }, clans.map((clan) => {
            const hubs = clanHubs(s, clan).length
            const strong = strongholdCount(s, clan)
            const full = clan.members.length >= s.config.clanMax
            const disabled = Boolean(waitText) || full || !s.online
            const note = waitText || (full ? 'That clan is full.' : !s.online ? "You're offline. Try again in a moment." : undefined)
            return h('li', { 'data-key': `clan:${clan.id}` },
              h('div', { class: 'line' },
                swatch(clan),
                h('div', { class: 'grow' },
                  h('b', { class: 'px' }, clan.name),
                  h('div', { class: 'small muted' }, `${clan.members.length} of ${s.config.clanMax} members`),
                  h('div', { class: 'small muted' }, `${plural(hubs, 'hub', 'hubs')} · ${plural(strong, 'Stronghold', 'Strongholds')}`)),
                btn('Join', {
                  key: `join:${clan.id}`,
                  disabled,
                  note,
                  onclick: () => App.act('joinClan', clan.id)
                })))
          }))
        : h('p', { class: 'muted' }, 'No clans yet. Found one below.')

      return h('div', { class: 'stack' },
        h('h1', {}, 'Clans'),
        h('p', { class: 'muted' }, 'Hold land together. Five connected hubs make a Stronghold.'),
        waitText && h('div', { class: 'note warn' }, waitText),
        win(null, list),
        win('Found a clan',
          h('label', { class: 'field' },
            h('span', {}, 'Tag'),
            h('input', {
              type: 'text',
              'data-key': 'clan-tag',
              value: App.ui.clanTag ?? '',
              maxlength: '4',
              autocomplete: 'off',
              autocapitalize: 'characters',
              oninput: (e) => { App.ui.clanTag = e.target.value }
            }),
            h('small', { class: 'muted' }, '2 to 4 letters or numbers')),
          h('label', { class: 'field' },
            h('span', {}, 'Name'),
            h('input', {
              type: 'text',
              'data-key': 'clan-name',
              value: App.ui.clanName ?? '',
              maxlength: '32',
              autocomplete: 'off',
              oninput: (e) => { App.ui.clanName = e.target.value }
            }),
            h('small', { class: 'muted' }, '2 to 32 characters')),
          btn(armed ? `Confirm: ${num(cost)} Tokens` : `Found it for ${num(cost)} Tokens`, {
            kind: armed ? 'armed' : 'gold',
            wide: true,
            key: 'clan-found',
            disabled: blocked,
            note: blockedNote,
            onclick: found
          })))
    }

    const role = get.myRole()
    const ids = memberIds(myClan)
    const myHubs = clanHubs(s, myClan)
    const strong = strongholdCount(s, myClan)
    const myId = myClan.id

    const hero = win(null,
      h('div', { class: 'clan-pennant', style: `--c:${myClan.colour}` }, h('span', {}, myClan.tag)),
      h('h1', {}, myClan.name),
      h('dl', { class: 'facts' },
        fact('Your role', roleName(role)),
        fact('Members', `${myClan.members.length} of ${s.config.clanMax}`),
        fact('Hubs', num(myHubs.length)),
        fact('Strongholds', num(strong)),
        fact('Treasury', tok(myClan.treasury))))

    const sieges = Object.values(s.hubs).filter((hub) =>
      hub.siege && (hub.siege.clan === myId || (hub.owner && ids.has(hub.owner))))

    const siegeWin = sieges.length
      ? win('Under siege', h('ul', { class: 'list' }, sieges.map((hub) => {
          const attacking = hub.siege.clan === myId
          const status = attacking ? 'Besieging' : 'Under siege'
          const strike = hub.siege.nextStripAt <= s.now
            ? 'Strike ready'
            : `Next strike in ${left(hub.siege.nextStripAt, s.now)}`
          return h('li', { 'data-key': `siege-row:${hub.slug}` },
            h('button', {
              type: 'button',
              class: 'line',
              'data-key': `siege:${hub.slug}`,
              onclick: () => App.open('hub', hub.slug)
            },
              icon('swords', 20),
              h('span', { class: 'grow' },
                h('b', {}, hub.name),
                h('span', { class: 'small muted', style: 'display:block' }, `Time left ${left(hub.siege.endsAt, s.now)}. ${strike}.`)),
              h('span', { class: `tag ${attacking ? 'mine' : 'bad'}` }, status)))
        })))
      : null

    const canWithdraw = role === 'leader' || role === 'officer'
    const amount = () => {
      const n = Number(App.ui.treasuryAmount ?? '')
      return Number.isFinite(n) ? n : NaN
    }
    const donate = () => {
      const r = App.act('donate', amount())
      if (r.ok) {
        App.ui.treasuryAmount = ''
        App.render()
      }
    }
    const withdraw = () => {
      const r = App.act('withdraw', amount())
      if (r.ok) {
        App.ui.treasuryAmount = ''
        App.render()
      }
    }
    const treasuryWin = win('Treasury',
      h('label', { class: 'field' },
        h('span', {}, 'Amount'),
        h('input', {
          type: 'number',
          min: '1',
          step: '1',
          inputmode: 'numeric',
          'data-key': 'treasury-amount',
          value: App.ui.treasuryAmount ?? '',
          oninput: (e) => { App.ui.treasuryAmount = e.target.value }
        })),
      h('div', { class: 'actions' },
        btn('Donate', {
          kind: 'gold',
          key: 'treasury-donate',
          disabled: !s.online,
          note: !s.online ? "You're offline. Try again in a moment." : undefined,
          onclick: donate
        }),
        btn('Withdraw', {
          key: 'treasury-withdraw',
          disabled: !canWithdraw || !s.online,
          note: !canWithdraw ? 'Only officers and leaders can withdraw.' : !s.online ? "You're offline. Try again in a moment." : undefined,
          onclick: withdraw
        })))

    const landWin = win('Land', myHubs.length
      ? h('ul', { class: 'list' }, myHubs.map((hub) => {
          const layers = get.layerCount(hub.slug)
          const status = hub.siege ? (hub.siege.clan === myId ? 'Besieging' : 'Under siege') : null
          return h('li', { 'data-key': `land-row:${hub.slug}` },
            h('button', {
              type: 'button',
              class: 'line',
              'data-key': `land:${hub.slug}`,
              onclick: () => App.open('hub', hub.slug)
            },
              h('span', { class: 'grow' },
                h('b', {}, hub.name),
                h('span', { class: 'small muted', style: 'display:block' }, `Owner ${get.name(hub.owner) || 'Nobody'} · ${plural(layers, 'layer', 'layers')}`)),
              status && h('span', { class: `tag ${status === 'Besieging' ? 'mine' : 'bad'}` }, status)))
        }))
      : h('p', { class: 'muted' }, 'Your clan holds no hubs yet.'))

    const membersWin = win('Members', h('ul', { class: 'list' }, myClan.members.map((member) => {
      const held = Object.values(s.hubs).filter((hub) => hub.owner === member.player).length
      const manage = role === 'leader' && member.player !== 'you'
      return h('li', { 'data-key': `member-row:${member.player}` },
        h('div', { class: 'line' },
          h('span', { class: 'grow' },
            h('b', {}, get.name(member.player) || member.player),
            h('span', { class: 'small muted', style: 'display:block' }, `${plural(held, 'hub', 'hubs')} held`)),
          h('span', { class: 'tag' }, roleName(member.role)),
          manage && btn('Manage', {
            key: `manage:${member.player}`,
            onclick: () => App.open('member', member.player)
          })))
    })))

    const leader = role === 'leader'
    const leaveArmed = App.ui.clanLeaveArmed === true
    const leaveLine = leader
      ? `Disbanding deletes the clan, splits the treasury and starts a ${s.config.clanWaitHours}-hour wait.`
      : `Leaving removes you from the clan and starts a ${s.config.clanWaitHours}-hour wait.`
    const leave = () => {
      if (!App.ui.clanLeaveArmed) {
        App.ui.clanLeaveArmed = true
        App.render()
        return
      }
      App.ui.clanLeaveArmed = false
      const r = App.act(leader ? 'disband' : 'leaveClan')
      if (r.ok) App.render()
    }
    const leaveWin = win(null,
      btn(leaveArmed ? (leader ? 'Confirm: disband clan' : 'Confirm: leave clan') : (leader ? 'Disband' : 'Leave clan'), {
        kind: leaveArmed ? 'armed' : 'danger',
        wide: true,
        key: 'clan-leave',
        onclick: leave
      }),
      h('p', { class: 'small muted' }, leaveLine))

    return h('div', { class: 'stack' }, hero, siegeWin, treasuryWin, landWin, membersWin, leaveWin)
  }

  App.sheets.member = (playerId) => {
    const { get } = App.store
    const clan = get.myClan()
    const name = get.name(playerId) || 'Player'
    if (App.ui.memberFor !== playerId) {
      App.ui.memberFor = playerId
      App.ui.memberArmed = null
    }
    const target = clan && clan.members.find((m) => m.player === playerId)
    if (!clan || !target) {
      return { title: name, body: h('p', { class: 'muted' }, 'That player is not in your clan.') }
    }
    const leader = get.myRole() === 'leader'
    const run = (action, actName, ...args) => {
      if (App.ui.memberArmed !== `${playerId}:${action}`) {
        App.ui.memberArmed = `${playerId}:${action}`
        App.render()
        return
      }
      App.ui.memberArmed = null
      const r = App.act(actName, ...args)
      if (r.ok) App.close()
    }
    const action = (id, label, confirm, opts) => {
      const armed = App.ui.memberArmed === `${playerId}:${id}`
      return btn(armed ? confirm : label, {
        kind: armed ? 'armed' : opts.kind,
        wide: true,
        key: `member:${playerId}:${id}`,
        disabled: opts.disabled,
        note: opts.note,
        onclick: () => run(id, opts.actName, ...opts.args)
      })
    }

    return { title: name, body: h('div', { class: 'stack' },
      h('p', { class: 'muted' }, `${name} is ${rolePhrase(target.role)}.`),
      action('officer', 'Make officer', `Confirm: make ${name} an officer`, {
        actName: 'setRole',
        args: [playerId, 'officer'],
        disabled: !leader || target.role === 'officer',
        note: !leader ? 'Only the leader can change roles.' : target.role === 'officer' ? 'Already an officer.' : undefined
      }),
      action('member', 'Make member', `Confirm: make ${name} a member`, {
        actName: 'setRole',
        args: [playerId, 'member'],
        disabled: !leader || target.role === 'member',
        note: !leader ? 'Only the leader can change roles.' : target.role === 'member' ? 'Already a member.' : undefined
      }),
      action('leader', 'Hand over leadership', `Confirm: ${name} becomes leader and you become officer`, {
        actName: 'setRole',
        args: [playerId, 'leader'],
        disabled: !leader,
        note: !leader ? 'Only the leader can change roles.' : undefined
      }),
      action('remove', 'Remove', `Confirm: remove ${name} from the clan`, {
        kind: 'danger',
        actName: 'kick',
        args: [playerId],
        disabled: !leader,
        note: !leader ? 'Only the leader can remove players.' : undefined
      }))}
  }

  App.screens.ranks = () => {
    const { state: s, get } = App.store
    const tab = App.ui.ranksTab ?? 'players'
    const rows = []
    const switchBar = segments('Ranks', [['players', 'Players'], ['clans', 'Clans']], tab, (next) => {
      App.ui.ranksTab = next
      App.render()
    })

    if (tab === 'players') {
      const ranked = Object.values(s.players)
        .map((p) => {
          const counts = playerCounts(s, p.id)
          return { id: p.id, name: get.name(p.id) || p.id, holdings: get.holdings(p.id), ...counts }
        })
        .filter((row) => row.holdings > 0)
        .sort((a, b) => b.holdings - a.holdings || a.name.localeCompare(b.name))

      let last = null
      let lastRank = 0
      const withRank = ranked.map((row, index) => {
        const rank = last !== null && row.holdings === last ? lastRank : index + 1
        last = row.holdings
        lastRank = rank
        return { ...row, rank }
      })

      if (get.holdings('you') <= 0) {
        rows.push(h('p', { class: 'note' }, "You're not ranked yet. Buy a hub or a creature to get on the board."))
      }
      if (withRank.length) {
        rows.push(h('ul', { class: 'list' }, withRank.map((row) => {
          const clan = get.clanOf(row.id)
          const mine = row.id === s.me
          return h('li', { 'data-key': `rank-player:${row.id}` },
            h('div', { class: 'line' },
              rankPlate(row.rank),
              h('span', { class: 'grow' },
                h('span', { class: 'rank-name' }, h('b', {}, row.name), clan && h('span', { class: 'muted px' }, `[${clan.tag}]`), mine && h('span', { class: 'tag mine' }, 'You')),
                h('span', { class: 'small muted', style: 'display:block' }, `${plural(row.hubs, 'hub', 'hubs')}, ${plural(row.creatures, 'creature', 'creatures')}`)),
              tok(row.holdings)))
        })))
      }
    } else {
      const ranked = Object.values(s.clans)
        .map((clan) => {
          const hubs = clanHubs(s, clan).length
          const holdings = clan.members.reduce((sum, m) => sum + get.holdings(m.player), 0)
          return { clan, hubs, holdings }
        })
        .sort((a, b) => b.hubs - a.hubs || b.holdings - a.holdings || a.clan.name.localeCompare(b.clan.name))

      let last = null
      let lastRank = 0
      const withRank = ranked.map((row, index) => {
        const key = `${row.hubs}:${row.holdings}`
        const rank = last !== null && key === last ? lastRank : index + 1
        last = key
        lastRank = rank
        return { ...row, rank }
      })

      if (withRank.length) {
        rows.push(h('ul', { class: 'list' }, withRank.map((row) => h('li', { 'data-key': `rank-clan:${row.clan.id}` },
          h('div', { class: 'line' },
            rankPlate(row.rank),
            h('span', { class: 'grow' },
              h('span', { class: 'rank-name' }, h('b', {}, row.clan.name), h('span', { class: 'muted px' }, `[${row.clan.tag}]`)),
              h('span', { class: 'small muted', style: 'display:block' }, `${plural(row.hubs, 'hub', 'hubs')}, ${plural(row.clan.members.length, 'member', 'members')}`)),
            tok(row.holdings))))))
      } else {
        rows.push(h('p', { class: 'muted' }, 'No clans yet.'))
      }
    }

    return h('div', { class: 'stack' },
      h('h1', {}, 'Ranks'),
      switchBar,
      ...rows,
      h('p', { class: 'small muted' }, 'Holdings are the current prices of what someone owns. Wallets are private.'))
  }

  App.sheets.settings = () => {
    const { state: s } = App.store
    const motion = App.ui.motion ?? (document.body.classList.contains('still') ? 'off' : 'on')
    const text = App.ui.text ?? (document.body.classList.contains('plain') ? 'plain' : 'pixel')
    App.ui.motion = motion
    App.ui.text = text
    return { title: 'Settings', body: h('div', { class: 'stack' },
      win(null,
        h('div', { class: 'field' },
          h('span', {}, 'Motion'),
          segments('Motion', [['on', 'On'], ['off', 'Off']], motion, (next) => {
            App.ui.motion = next
            document.body.classList.toggle('still', next === 'off')
            App.render()
          })),
        h('div', { class: 'field' },
          h('span', {}, 'Text'),
          segments('Text', [['pixel', 'Pixel'], ['plain', 'Plain']], text, (next) => {
            App.ui.text = next
            document.body.classList.toggle('plain', next === 'plain')
            App.render()
          }))),
      win(null,
        btn('How to play', { wide: true, key: 'settings-help', onclick: () => App.open('help') }),
        s.isAdmin && btn('Admin', { wide: true, key: 'settings-admin', onclick: () => App.open('admin') }),
        btn('Sign out', { wide: true, key: 'settings-signout', onclick: () => App.go('title') })))}
  }

  App.sheets.help = () => {
    const rules = [
      ['buying', 'Anyone can buy anything you own at its price. The price goes up 25% after each sale and falls 5% a day.'],
      ['hubs', 'Hubs collect rent once a day, up to 24 hours saved. A Stronghold adds 10% to rent on its hubs.'],
      ['pools', 'A pool gathers 3% of every creature sale and splits once a day. An amount is never guaranteed.'],
      ['clans', 'A clan costs 100 Tokens to found and holds up to 20 members. Five connected hubs held by one clan make a Stronghold.'],
      ['sieges', 'A hub can hold up to five layers. A siege lasts 4 hours and can strike every 15 minutes to strip one layer.']
    ]
    return { title: 'How to play', body: h('div', { class: 'stack' },
      h('ol', { class: 'list rules' }, rules.map(([id, text]) => h('li', { 'data-key': `rule:${id}` }, text))),
      h('h3', {}, 'Stats and natures'),
      h('ul', { class: 'list' }, MANIFEST.stats.map((stat) => h('li', { 'data-key': `stat:${stat.key}`, class: 'line' },
        h('span', { class: 'grow' }, h('b', {}, stat.name), h('span', { class: 'muted small' }, ` ${stat.help}`))))),
      h('p', { class: 'small muted' }, "They don't change price, dividends or rent.")) }
  }

  App.sheets.admin = () => {
    const { state: s, get } = App.store
    const query = App.ui.adminSearch ?? ''
    const countEl = h('p', { class: 'small muted', 'aria-live': 'polite' })
    const listEl = h('ul', { class: 'list' })

    const hay = (c) => {
      const sp = MANIFEST.species[c.species]
      const owner = c.owner ? get.name(c.owner) || '' : 'Nobody'
      return [c.name, sp.name, sp.kind, MANIFEST.biomes[c.biome], c.biome, owner].join(' ').toLowerCase()
    }

    const row = (c) => {
      const armed = App.ui.adminArmed === c.id
      const meta = `${MANIFEST.species[c.species].name} · ${MANIFEST.biomes[c.biome]} · Owner ${c.owner ? get.name(c.owner) || 'Nobody' : 'Nobody'}`
      const retire = () => {
        App.ui.adminArmed = c.id
        App.render()
      }
      const cancel = () => {
        App.ui.adminArmed = null
        App.render()
      }
      const confirm = () => {
        const r = App.act('retire', c.id)
        if (r.ok) {
          App.ui.adminArmed = null
          App.render()
        }
      }
      return h('li', { 'data-key': `admin-row:${c.id}`, class: 'line admin-row' },
        h('div', { class: 'grow' },
          h('b', {}, c.name),
          h('div', { class: 'small muted' }, meta)),
        armed
          ? h('div', { class: 'row' },
              btn('Cancel', { key: `admin-cancel:${c.id}`, onclick: cancel }),
              btn(`Retire ${c.name} for good`, { kind: 'danger', key: `admin-confirm:${c.id}`, onclick: confirm }))
          : btn('Retire', { key: `admin-retire:${c.id}`, onclick: retire }))
    }

    const paint = (text) => {
      const needle = text.trim().toLowerCase()
      const matches = Object.values(s.creatures).filter((c) => !c.retired && (!needle || hay(c).includes(needle)))
      const shown = matches.slice(0, 20)
      countEl.textContent = matches.length === 0
        ? 'No matches.'
        : matches.length > 20
          ? `Showing 20 of ${matches.length}.`
          : `${matches.length} ${matches.length === 1 ? 'result' : 'results'}.`
      listEl.replaceChildren(...shown.map(row))
    }

    paint(query)

    return { title: 'Admin', body: h('div', { class: 'stack' },
      h('div', { class: 'note warn' }, 'Retiring removes it for good. The owner gets back what they last paid.'),
      h('label', { class: 'field' },
        h('span', {}, 'Search'),
        h('input', {
          type: 'search',
          'data-key': 'admin-search',
          value: query,
          placeholder: 'Name, species, habitat or owner',
          autocomplete: 'off',
          oninput: (e) => {
            App.ui.adminSearch = e.target.value
            paint(e.target.value)
          }
        })),
      countEl,
      listEl) }
  }
})()
