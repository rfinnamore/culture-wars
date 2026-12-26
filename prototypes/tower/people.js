/* Who can live where in the shared world. Part of the rules: a change here ends the running season. Classic script; exports People. */
(function () {
  'use strict'
  /** Six homes in seat order, the same as in the engine. ':b' is the second home of a region. Each comes with a companion of its own. */
  const SEATS = ['neon-grid', 'neon-grid:b', 'geothermal', 'canopy', 'canopy:b', 'solar-dunes']
  const pal = (species, name, nature, parts = '0000') => ({ species, name, nature, parts })
  const PALS = { 'neon-grid': pal('omen', 'Porchlight', 'nosy'), 'neon-grid:b': pal('omen', 'Doorbell', 'nosy', '1010'), geothermal: pal('seraph', 'Ember', 'brash'), canopy: pal('hart', 'Moss', 'loyal'), 'canopy:b': pal('hart', 'Fern', 'loyal', '1010'), 'solar-dunes': pal('sphinx', 'Riddle', 'smug') }
  /** Five people, one robe each, in slot order. */
  const ROBES = ['blue', 'red', 'green', 'gold', 'grey']
  globalThis.People = { SEATS, PALS, ROBES }
})()
