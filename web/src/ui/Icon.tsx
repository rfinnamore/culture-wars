import { useEffect, useRef } from 'react'

const INK: Record<string, string> = {
  k: '#0b0714', w: '#f6efdf', g: '#ffc94f', o: '#b86a1e', m: '#63f3e2', t: '#238d96',
  r: '#ff6b76', d: '#8f2b45', p: '#8f7bd6', v: '#4a3a86', n: '#8be36a', f: '#3f8f45',
  b: '#4fb8e8', s: '#b9add6',
}

const ART: Record<string, string> = {
  coin: '....gggg....|..ggwwggoo..|.ggwggggggo.|.gwggkkggoo.|ggwgkggggggo|ggggkggggggo|ggggkggggggo|ggggkggggggo|.ggggkkggoo.|.gggggggggo.|..oggggooo..|....oooo....',
  map: 'ww..ssss..ww|wnnwssssbbbw|wnnnssssbbbw|wnnfsnnsbbbw|wnffsnnsbrbw|wbbbsnfsrrrw|wbbbsffsbrbw|wbnbssssbbnw|wnnnssssbnnw|wnnfssssnnfw|wffwssssffww|ww..ssss..ww',
  exchange: '....pppp....|..ppwwppvv..|..pwppppvv..|.kkkkkkkkkk.|.wrwrwrwrwr.|.wrwrwrwrwr.|..kkkkkkkk..|..gokkkkgo..|..gokkkkgo..|.gggggggggo.|.gwwggggggo.|.oooooooooo.',
  vault: '.oooooooooo.|ogggggggggoo|ogwggggggggo|oggggggggggo|kkkkkkkkkkkk|ogggwkkwgggo|oggggkkggggo|oggggkkggggo|oggggwwggggo|oggggggggggo|ogggggggggoo|.oooooooooo.',
  clan: '.ss.........|.srrrrrrrr..|.srwwrrrrrr.|.srrrrrrrdd.|.srrwwwwrd..|.srrwrrwrdd.|.srrwwwwrrd.|.srrrrrrrrdd|.sddrrddddd.|.ss..dd.....|.ss.........|.ss.........',
  ranks: 'gggggggggggg|gogggwgggogg|g.ogwwggo..g|g.oggwggo..g|.gogggggo.g.|..gogggo.g..|....oggo....|.....oo.....|.....gg.....|....gggg....|...gwgggo...|...oooooo...',
  bell: '.....gg.....|....gggo....|...gwgggo...|..gwggggoo..|..gwggggoo..|..gwggggoo..|..ggggggoo..|.gggggggggo.|gggggggggggo|oooooooooooo|.....ww.....|.....ss.....',
  gear: '....ssss....|.ss.ssss.ss.|.ssssssssss.|..ssskkkss..|ssss....ssss|sssk....ksss|sssk....ksss|ssss....ssss|..sskkkkss..|.ssssssssss.|.ss.ssss.ss.|....ssss....',
  shield: 'bbbbbbbbbbbb|bwwwbbbbbbbb|bwwbbbbbbbbb|bwbbbbbbbbbb|bwbbbbbbbbbb|bbbbbbbbbbbb|.bbbbbbbbbb.|.bbbbbbbbbb.|..bbbbbbbb..|...bbbbbb...|....bbbb....|.....bb.....',
  swords: 'w..........w|ww........ww|.ww......ww.|..ww....ww..|...ww..ww...|....wwww....|.....ww.....|....wwww....|.g.ww..ww.g.|..gw....wg..|..ogg..ggo..|.oo.g..g.oo.',
  'neon-grid': '............|.....bb.....|.....bb..mm.|.bb.bb..mm.|.bb.bbb.mmm.|.bbbbgb.mgm.|bbgbbbbmmmm.|bbbbgbbmgmmm|bgbbbbgmmmmm|bbbbbbbmmgmm|bgbbgbbmmmmm|bbbbbbbmmmmm',
  canopy: '....nnnn....|..nnnnnnff..|.nnwnnnnnff.|.nwnnnnnnff.|nnnnnnnnnfff|nnnnnnnnffff|.nnnnnnffff.|..ffffffff..|.....oo.....|.....oo.....|....oooo....|...oooooo...',
  geothermal: '......s.....|.....s......|......s.....|.....rr.....|....rgrr....|....rggr....|...vrggrv...|...vvrrvv...|..vvvrvvvv..|..vvvrrvvv..|.vvvvvrvvvv.|vvvvvvvvvvvv',
  'solar-dunes': '........gg..|.......gwgg.|.......gggg.|........gg..|...o........|..ogg.......|.ogggg...o..|ogggggg.ogg.|ggggggggoggg|gggggggggggg|oogggggggggg|oooooooooooo',
}

export interface IconProps {
  name: string
  size?: number
  label?: string
}

export function Icon({ name, size = 24, label }: IconProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, 12, 12)
    const rows = (ART[name] ?? '').split('|')
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        const ink = INK[row[x]]
        if (ink) {
          ctx.fillStyle = ink
          ctx.fillRect(x, y, 1, 1)
        }
      }
    })
  }, [name])

  return (
    <canvas
      ref={ref}
      width={12}
      height={12}
      style={{ width: size, height: size, flex: 'none' }}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    />
  )
}
