// Which effect plays for what, how long, where and in which colours. Data only: fx.js plays it and the tests read it.
// Rules: docs/state/VISUAL-STYLE.md. Colours are letters of INK in prototypes/world/art.py, so nothing leaves the 50.

const INK = {
  k: '#0d0a1a', W: '#fffdf0',
  0: '#141d4a', 1: '#1d3273', 2: '#2a55a3', 3: '#4490d0', 4: '#a2dcee', 8: '#c4f3dc',
  a: '#38304a', b: '#645a70', c: '#a0949b', d: '#ddd2c8',
  e: '#1a1742', E: '#4b4179', F: '#8173b4', G: '#b9a9df', H: '#eee6fc',
  m: '#28111d', n: '#512029', o: '#8a3630', p: '#c4603c', q: '#ff8a2b', r: '#ffd65a', l: '#ffe57d',
  s: '#0f2e25', t: '#1d5434', u: '#36863f', v: '#74bb4c', x: '#c0e070',
  A: '#87502a', B: '#c58038', C: '#eab656', D: '#fde09a', N: '#55311f', O: '#96602f', P: '#d8404a'
}
const ramp = (letters) => [...letters].map((c) => INK[c])

/** Dark to bright, one per type. They follow the type icons' colours, so the effect teaches the type. */
export const TYPES = {
  war: ramp('abcdHW'), storm: ramp('NBCrlW'), flame: ramp('mnoPqrlW'), deep: ramp('012348W'),
  root: ramp('stuvxW'), law: ramp('NABCDD'), dream: ramp('eEEFFG'), hunger: ramp('mnoPqDW')
}

/** The longest each volume may stay on screen, in milliseconds. A whisper is a loop and has no end of its own. */
export const VOLUMES = { speak: 700, shout: 2000 }

/*
  fx      file under pixelfx/fx/
  volume  speak or shout
  ms      how long it is on screen
  lead    milliseconds to wait first, so the blow lands when the attacker does. lead + ms stays inside the volume
  on      where the effect's origin goes on the target: feet, chest or middle
  dx      drawn pixels along the blow (from the source to the target); minus = short of the target
  from    seconds of the effect to skip, to get past a wind-up
  rate    playback speed
  travel  milliseconds to fly from the source to the target
  lift    true: the effect takes `height`, how far above the floor the hit is
  behind  true: drawn behind the creatures from the first frame
  front   otherwise, milliseconds in front of them before it moves behind (200). Short for anything that hides a whole creature
  top     use only this many of the ramp's brightest colours: smoke in the dark ones looks like a stain
  opts    handed to pixelfx; `colour` names are options that take the type's ramp
*/
export const PICKS = {
  'hit.war': { fx: 'melee/double-slash', volume: 'speak', ms: 560, lead: 80, on: 'feet', dx: -24, type: 'war', colour: ['palette', 'sparks'] },
  'hit.storm': { fx: 'lightning/zap-hit', volume: 'speak', ms: 600, lead: 80, on: 'chest', rate: 1.1, type: 'storm', colour: ['palette'] },
  'hit.flame': { fx: 'fire/fireball', volume: 'speak', ms: 520, lead: 80, on: 'chest', travel: 240, from: 0.4, type: 'flame', colour: ['palette'] },
  'hit.deep': { fx: 'water/splash', volume: 'speak', ms: 620, lead: 80, on: 'feet', from: 0.16, rate: 1.2, type: 'deep', colour: ['palette'], opts: { stone: false } },
  'hit.root': { fx: 'nature/thorns', volume: 'speak', ms: 600, lead: 80, on: 'source', dx: 16, from: 0.2, rate: 1.5, type: 'root', colour: ['glow'], opts: { palette: ramp('mNAOBCDW'), soil: ramp('kmnNAOCD') } },
  'hit.law': { fx: 'holy/smite', volume: 'speak', ms: 620, lead: 80, on: 'feet', front: 100, from: 0.5, type: 'law', colour: ['palette'], opts: { stone: INK.b } },
  'hit.dream': { fx: 'holy/feather-burst', volume: 'speak', ms: 620, lead: 80, on: 'chest', front: 100, type: 'dream', colour: ['palette'], opts: { glow: INK.F } },
  'hit.hunger': { fx: 'melee/claw-swipe', volume: 'speak', ms: 560, lead: 80, on: 'feet', dx: -24, from: 0.05, type: 'hunger', colour: ['palette', 'sparks'] },
  block: { fx: 'impacts/blunt-hit', volume: 'speak', ms: 600, lead: 80, on: 'feet', dx: -30, lift: true, opts: { palette: ramp('kabcdHW'), warm: INK.D, dust: INK.c, clod: INK.b } },
  trick: { fx: 'spawn/poof', volume: 'speak', ms: 620, lead: 80, on: 'feet', behind: true, rate: 1.6, type: 'dream', colour: ['palette'], top: 4, opts: { stars: ramp('rlW') } },
  won: { fx: 'pickups/collect-burst', volume: 'shout', ms: 1300, on: 'feet', opts: { palette: ramp('NABCrlDW') } },
  crown: { fx: 'shadow/eclipse', volume: 'shout', ms: 1500, on: 'middle', behind: true, opts: { palette: ramp('keEFGHHW'), pearl: ramp('EGHW') } }
}

/** Species from living worship (docs/DECISIONS.md): no curse, skull or mockery is ever played on them, so no death poof. */
export const SACRED = ['gaja', 'ananta', 'seraph', 'ophan']
