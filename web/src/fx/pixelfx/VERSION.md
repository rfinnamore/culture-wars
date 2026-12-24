# pixelfx, copied in

From https://github.com/patch-gg/pixelfx 0.3.1 at commit `5294518ce7c72e48b6100a744596e0acf57f2826`, MIT (`LICENSE`, `NOTICE.md`).

`core/` is all of `src/core`. `fx/` holds only the effects `../picks.js` uses, plus their `_lib.js`. Files are unchanged.
To add one, copy it from that commit. `prototypes/turf/ui/test_fx.mjs` fails if a pick has no file or a file has no pick.
`gallery/fonts` is never copied: that font is not under the MIT licence.
