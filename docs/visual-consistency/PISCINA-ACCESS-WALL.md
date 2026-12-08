# Piscina north access wall finish

The existing north changing-room partition receives a pale ceramic lower wall and
warm, quiet plaster above it. The transition follows the height already used by the
hall's blue band. The blue portal frames, route signs and all other walls keep their
existing finishes. The c424 coping, blue lip and adjoining deck stay on their own path.

This is a material treatment in `poolAccessWallFinish` in
[map_piscina.js](../../public/js/map_piscina.js). World-space position restricts it to
the broad faces of the existing north partition, including its opening headers.
The original wall texture remains allocated, preserving the existing geometry/UV
factory, batching and random stream. The ceramic pattern uses derivative filtering;
the plaster has only broad, low-amplitude tonal variation. Palette, ceramic module
and transition are authored choices, not photographic dimensions or acceptance limits.

## References and decision

The retained [Sesc indoor practice pool photograph](https://www.sescsp.org.br/wp-content/uploads/2023/04/piscina-praticas.png)
shows a restrained light wall behind a much stronger ceiling and circulation fittings.
The [Sesc Santo André photograph](https://www.sescsp.org.br/wp-content/uploads/2021/12/18-Piscina-Descoberta.jpg)
shows legible, distinct pale architectural surfaces beside blue pool ceramic.
These support a quiet pale access surface within the existing club palette. Neither
photograph establishes the exact ceramic/plaster split proposed here. No photograph,
artwork, signage or branding is copied into the game.

The retained c424 contact sheet and original access-wall, coping and deck-junction
views were inspected before authoring. In the close access-wall image, the cool grout
grid covers the whole visible upper wall. The proposed treatment reduces that repeated
grid above the ceramic zone and gives this existing access partition a distinct finish.
It does not establish a new room or change the circulation plan.

## Pending visual gate

`?piscinaAccessWall=0` restores the existing wall appearance for same-head comparison.
The candidate has no new GPU capture or independent visual acceptance. Compare it
against c424 at the same camera, lighting, quality and batching settings after the
reserved GPU work completes. Inspect the north partition from the pool and vestiário,
its portal headers and reveals, and moving diagonals for grout shimmer or a hard
transition. Retain the coping/deck close view as a preservation control. Check actual
GLSL compilation on the native renderer and both MED/LOW profiles.

CPU parity and injected shader-source checks cannot establish color, readability,
material fidelity, temporal stability or acceptance of the whole map.
