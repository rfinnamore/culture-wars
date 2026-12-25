// Three more banners in the same cloth as the prototype's four, so six sides can be told apart by colour and by emblem.
const CLOTH = [
  ['kkkkkkkk......', 'kwaaaaaakkkkkk', ...Array(6).fill('kwaaaaaaaaaabk'), 'kwbbbbbbaaaabk', 'kwkkkkkkbbbbbk', 'kwk.....kkkkkk', ...Array(5).fill('kwk...........'), 'kkk...........'],
  ['kkkkk.....kkkk', 'kwaaakkkkkaabk', ...Array(6).fill('kwaaaaaaaaaabk'), 'kwbbbaaaaabbbk', 'kwkkkbbbbbkkkk', 'kwk..kkkkk....', ...Array(5).fill('kwk...........'), 'kkk...........'],
]
const wear = (emblem) => CLOTH.map((rows) => rows.map((r, y) => { const e = emblem[y - 2]; return e ? [...r].map((p, x) => (e[x - 4] === 'k' ? 'k' : p)).join('') : r }))
export const BANNERS = {
  sable: { name: 'Sable', colour: '#e9e4f6', dark: '#575070', banner: wear(['...k...', '..kkk..', '.kkkkk.', '..kkk..', '...k...']) },
  corrigan: { name: 'Corrigan', colour: '#ff9440', dark: '#7a2f08', banner: wear(['kkkkkk.', '.......', 'kkkkkk.', '.......', 'kkkkkk.']) },
  thessaly: { name: 'Thessaly', colour: '#5b9dff', dark: '#14358a', banner: wear(['..kk...', '..kk...', 'kkkkkk.', '..kk...', '..kk...', '..kk...']) },
}
