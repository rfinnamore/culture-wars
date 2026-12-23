"""The 16 drawing functions, in roster order. Each takes render.opts() and returns a Sprite."""
import canopy
import dunes
import geo
import neon

DRAW = {
    'omen': neon.omen, 'ophan': neon.ophan, 'filament': neon.filament, 'talaria': neon.talaria,
    'lerna': canopy.lerna, 'hart': canopy.hart, 'mandrake': canopy.mandrake, 'gaja': canopy.gaja,
    'seraph': geo.seraph, 'fafnir': geo.fafnir, 'kraken': geo.kraken, 'ananta': geo.ananta,
    'sphinx': dunes.sphinx, 'ammit': dunes.ammit, 'sirocco': dunes.sirocco, 'ares': dunes.ares,
}
