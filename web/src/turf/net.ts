// Asking the server, stubbornly. Every move carries an id made here, so asking again after a lost reply can't do it twice.

export interface Answer { ok: boolean; why?: string; [k: string]: any }
export interface Net { read(fn: string, args?: object): Promise<Answer>; move(fn: string, args: object): Promise<Answer> }
/** Asks once. Rejects only when it is unclear whether the server heard it. */
export type Ask = (fn: string, args: object) => Promise<Answer>

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
export function createNet(ask: Ask, pause = 700): Net {
  async function stubborn(fn: string, args: object): Promise<Answer> {
    for (let n = 1; ; n++) {
      try { return await ask(fn, args) } catch { if (n === 3) return { ok: false, why: 'offline' } }
      await wait(pause * n)
    }
  }
  return { read: (fn, args = {}) => stubborn(fn, args), move: (fn, args) => stubborn(fn, { request: crypto.randomUUID(), ...args }) }
}
