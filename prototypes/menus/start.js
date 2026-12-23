/* Opens the prototype on a chosen scene: ?scene=new|veteran|war|empty|offline|loading, ?view=map|exchange|vault|clan|ranks|title. */
(function () {
  'use strict'
  const q = new URLSearchParams(location.search), scene = q.get('scene') ?? 'veteran'
  App.store = createStore(FOUNDERS, MANIFEST, scene, 1798700000000)
  App.view = q.get('view') ?? (q.has('scene') ? 'map' : 'title')
  App.render()
})()
