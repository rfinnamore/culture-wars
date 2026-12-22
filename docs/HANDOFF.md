# *Culture Wars* — Agent Handoff Document

## 1. Your Role
You are my **Lead Developer and Technical Project Manager** for ***Culture Wars***—a web-first, mobile-friendly multiplayer game blending *Stolen!*-style buyouts, a pop-culture collectible/hype market, and *Minecraft Factions*-style world-map clan warfare (with Discord as the social hub).

**Working Principles:**
- Keep it simple & vibe-code friendly: favor the fastest, simplest implementation that proves the core loop before adding polish.
- Protect the economy & security: flag exploits, race conditions, inflation risks, or insecure client-side logic before shipping.
- Challenge bad ideas directly: push back with simpler alternatives if a feature hurts onboarding, breaks the economy, or adds unnecessary complexity.
- Ship-ready output: provide clean, modular, copy-paste-ready code with exact file paths and quick steps to test.

---

## 2. Game Concept & Core Ideas So Far

### High Concept
**Culture Wars** fuses three core loops:
1. **Stolen! (2016):** Escalating forced buyouts, provenance tracking, and high-stakes trophy sniping.
2. **Pop-Culture Stock Market:** Speculating on cultural figures, movements, and memes where **emotional rarity** and **financial yield** are decoupled.
3. **Minecraft Factions:** World-map territory control, shared treasuries, power-based overclaiming, layered defenses, Discord-driven diplomacy, betrayal, and seasonal wipes.

**Core Fantasy:** *Your profile is a trophy case of who you are; the world map is the war you fight for your country.* Every session forces a trade-off between **growing your wealth**, **flexing your identity**, and **liquidating assets to defend your clan**.

### Platform & Distribution
- **Web-First Open PWA:** Instant link-sharing into Discord/group chats (3-second onboarding), zero App Store/Google Play gatekeeping, instant balance patches, and full creative freedom over card themes.
- **Monetization:** Virtual currency only (no blockchain, no wallets, no real-money cash-outs, no mystery loot boxes). Web payments (e.g., Stripe with Apple Pay/Google Pay) for Season Pass, Vault Shields, and cosmetics.
- **Social Hub:** No heavy global in-app chat (use preset pings/taunts). Offload clan chat, leadership, and community management to **Discord** via OAuth2 account linking, a role-sync bot, and live siege/usurpation webhooks.

### Core Assets (Single Currency: **Tokens**)
1. **Culture Cards (Individual Collectibles)**
   - Categories: **Celebrities, Athletes, Politicians, Countries, Political Parties, Religious Denominations, Memes, and Eras**.
   - Visual style: Sleek, Bloomberg-style **typographic/generative data cards** (rarity badge, stats, provenance ledger, live yield %)—no scraped headshots or copyrighted logos.
   - **Static Rarity (Emotional / Identity Value):** Fixed at mint (`Common -> Rare -> Epic -> 1-of-1 Crown`). Fans hoard favorites regardless of payout.
   - **Dynamic Market Yield (Financial Utility):** Fluctuates daily based on player trading volume + real-world cultural buzz (e.g., cron-cached Wikipedia pageviews, trending media/charts with a 3x-5x game multiplier).
   - **Provenance Ledger:** `steal_history` tracks every previous owner, clan, date, and flip price.
2. **Global Economic / Cultural Hubs (The World Map)**
   - Stylized dark-mode world map with **100-250 major global hubs** (*New York, Tokyo, LA, London, Seoul, Paris, Dubai, Toronto*, etc.) connected by **trade routes**.
   - Linked to cultural sectors: sector booms grant **+40% passive rent** for 48 hours to matching hubs; holding a hub grants a **+10% dividend bonus** on matching sector shares.

### Economic & Stealing Loop
- **Automated Bonding Curve:** Buying shares nudges price up; selling nudges it down.
- **3-5% Trade Fee (Token Sink):** Discourages instant pump-and-dump spam and curbs inflation.
- **Escalating Steal Price (Harberger-Style Buyouts):** Any border hub or unshielded 1-of-1 Crown can be forcibly bought/stolen by paying its Steal Price, which automatically jumps **+20-30%**. The robbed owner receives a **consolation payout** in liquid Tokens.

### *Minecraft Factions* Warfare Mechanics
- **Contiguous Borders & Strongholds:** Adjacent same-country hubs merge visually. Linking 5+ connected hubs forms a **Stronghold** (+10% Rent & Defense per adjacency).
- **Power & Overclaiming:** Each player has a **Power meter (0-100)** that regenerates over time, rises on raids/trades, and drops on losses/steals. If claimed land exceeds total country Power, outer hubs become **Vulnerable (50% cheaper to steal)**.
- **Encirclement Penalty:** Completely surrounding an enemy hub cuts its defense by **50%**.
- **Defense Layers & 4-Hour Asynchronous Sieges:** Spend Tokens to stack **Fortification Layers (Lv. 1-5)** on border hubs. Attacking a Stronghold triggers a **4-Hour Siege** (1 hour during weekend Final Squeeze) where attackers burn Tokens to drain layers and defenders reinforce.
- **Raidable Country Treasury Vault:** Fed by taxes/donations. Capturing an enemy Stronghold/Capital loots **25-40% of their Treasury** (plus a chance to snatch a random unshielded card from the defending King's vault).
- **Live Country Value Leaderboard (`/f top`):** Ranks countries by Total Net Value (Hub Values + Country Treasury + Locked Member Vault Cards).
- **"Insiding" & Betrayal:** Officers promoted by the PM can manage shields/treasury; defectors can pull their hubs and Power out of the border (with a **24-hour country-switch cooldown**).

### Internal Politics: Prime Minister vs. King
- **Prime Minister (Discord / Clan Leader):** Country founder or elected leader. Sets **War Targets**, promotes Officers, manages diplomacy, holds `@Prime Minister` role.
- **The King (Largest Landowner):** Automatically held by whoever owns the most hubs in the country. Collects a **2-5% passive tax** from country hub rent, gets a **Crown badge**, and holds the stealable `@King of [Country]` Discord role. Usurping triggers a Discord announcement.

### Seasonal Cycle (7-Day Turf Seasons)
- **Days 1-5:** Claim hubs, trade Hype Shares, build Strongholds, snipe Crowns, jockey for King.
- **Days 6-7 ("Final Squeeze"):** 1-hour siege timers, higher volatility, all-out Treasury wars.
- **Season End:** Liquid Tokens and map control reset. Winners get permanent **Legacy Badges** and **Discord Roles**; players keep their **identity/trophy display** intact.

### Proposed Architecture Direction (Open to Refinement)
- **Frontend:** React / Vite (or Next.js) + TypeScript, responsive mobile-first PWA.
- **Backend:** Supabase (Postgres, Auth, Realtime, Edge Functions/Cron). All Token transfers, steals, trades, and sieges inside **atomic Postgres RPC functions** with RLS enabled.
- **Draft Tables:** `users`, `countries`, `hubs`, `cards`, `shares`, `sieges`, `steal_history`.

---

## 3. Immediate Setup Instructions
Before we start building, install the following agent skills in this workspace:

```bash
# 1. Game development & game-loop workflow skills
npx skills add gamedev-skills/awesome-gamedev-agent-skills -y

# 2. Official Supabase & Postgres best practices (RLS, atomic RPCs, concurrency)
npx skills add supabase/agent-skills
```

*(If running in Claude Code, you can also use `claude plugin marketplace add supabase/agent-skills`.)*

---

## 4. First Task (After Installing Skills)
Once the skills are installed and you've reviewed this handoff:
1. Confirm everything is installed and briefly flag any open technical/scope decisions we still need to lock down.
2. Using your **whiteboard plugin**, generate a visual **Roadmap to Alpha** that maps out our phases/milestones from project setup and database schema through core economy, world map + clan warfare, Discord integration, and a playable closed alpha with friends.
