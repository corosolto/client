import { pathToFileURL } from 'node:url';

export function gameRepo() {
  const padrao = process.env.GITHUB_REPOSITORY === 'corosolto/game' ? 'corosolto/game' : 'corosolto/client';
  const repo = process.env.GAME_REPO ?? padrao;
  if (repo !== 'corosolto/client' && repo !== 'corosolto/game') throw Error('GAME_REPO inválido');
  return repo;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(gameRepo());
