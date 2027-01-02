export function lajesOcclusionQuery(occluders) {
  const priority = occluders.filter(mesh => mesh.name === 'lajes-alvenaria'), indexed = new Set(priority), hits = [];
  return raycaster => {
    for (const mesh of priority) {
      hits.length = 0; raycaster.intersectObject(mesh, false, hits);
      if (hits.length) return true;
    }
    for (const mesh of occluders) {
      if (indexed.has(mesh)) continue;
      hits.length = 0; raycaster.intersectObject(mesh, false, hits);
      if (hits.length) return true;
    }
    return false;
  };
}
