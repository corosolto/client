# Piscina: coping and adjoining deck finish

This material slice keeps the existing indoor white-and-blue pool hall. The coping
has a warm off-white ceramic top, a narrow blue inner lip and blue fascia. A quieter
warm ceramic strip joins it to the existing deck. Regular grout follows world space
through the corners; the slight darkening stays in the deck joint beside the coping.
The dimensions and palette are authored choices in `poolRimFinish` in
[`map_piscina.js`](../../public/js/map_piscina.js), not measured visual acceptance limits.

## References inspected

- [Sesc Santo André: services](https://www.sescsp.org.br/servicos-sesc-santo-andre/),
  [pool photograph](https://www.sescsp.org.br/wp-content/uploads/2021/12/18-Piscina-Descoberta.jpg):
  pale coping, blue ceramic below the edge, a light deck and readable ceramic modules.
  Adopt the separation of these finishes, not the outdoor layout or wall artwork.
- [Sesc: azulejos in São Paulo](https://www.sescsp.org.br/almanaque-passeie-por-cinco-espacos-em-sp-adornados-por-azulejos/),
  [Pompeia pool photograph](https://www.sescsp.org.br/wp-content/uploads/2022/10/Design-sem-nome-47.png):
  blue ceramic meets a restrained pale deck at a clearly finished pool edge.
  Adopt the edge/deck color relationship. Do not reproduce Rubens Gerchman's artwork.
- [Sesc: using its pools](https://www.sescsp.org.br/piscinas-do-sesc-onde-tem-quem-pode-ir-como-usar/),
  [indoor pool photograph](https://www.sescsp.org.br/wp-content/uploads/2023/04/piscina-praticas.png):
  a bright, uncluttered indoor aquatic hall with a clear blue-water/light-deck division.
  Keep that broad reading rather than adding scattered dirt or props.

Photographs are research references only. No photographic pixels or artwork are
shipped. The finish is procedural albedo inside the map's existing Lambert materials;
it adds no texture, mesh or material allocation. Instancing uses the same world-space
projection as ordinary meshes. Existing basin geometry, water and wall finishes stay
on their existing paths.

## Review still required

`?piscinaSurface=0` disables this finish for a same-head comparison. Capture the real
application with the finish enabled and disabled, then compare against its parent
with matching camera, quality and batching settings. Inspect the coping from above
and inside the basin, the deck junction and all corners, including moving diagonals
for aliasing. Check the shader compilation logs and resource counts on the renderer.

An independent reviewer must inspect those images alongside the references before
accepting the appearance. CPU geometry/material checks cannot establish fidelity,
Brazilian identity, shader compilation, temporal stability or whole-map acceptance.
