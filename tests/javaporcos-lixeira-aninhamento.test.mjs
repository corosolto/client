import assert from 'node:assert/strict';
import test from 'node:test';
import { THREE } from '../tools/eval/harness.mjs';
import { diferenciarAlvoSul } from '../public/js/map_javaporcos_acabamento_sul.js';

function criarAlvo(estados) {
  const raiz = new THREE.Group();
  raiz.name = 'food-lixo-av-s';
  const mapa = new THREE.Texture();
  const normalMap = new THREE.Texture();
  const recipiente = new THREE.MeshStandardMaterial({ map: mapa, normalMap });
  const caixas = new Map();

  for (const estado of estados) {
    const grupo = new THREE.Group();
    grupo.name = estado;
    const suporte = new THREE.Group();
    const pivo = new THREE.Group();
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), recipiente);
    raiz.add(grupo);
    grupo.add(suporte);
    suporte.add(pivo);
    pivo.add(caixa);
    caixas.set(estado, caixa);
  }

  return { raiz, caixas, recipiente, mapa, normalMap };
}

test('a chapa chega às duas caixas sob dois níveis de nós', () => {
  const estados = ['inteiro', 'revirado'];
  const { raiz, caixas, recipiente, mapa, normalMap } = criarAlvo(estados);
  const chapas = diferenciarAlvoSul(raiz, true, recipiente);

  assert.equal(chapas.length, 2);
  for (const [indice, estado] of estados.entries()) {
    const { material } = caixas.get(estado);
    assert.notEqual(material, recipiente, `material original ficou na caixa ${estado}`);
    assert.equal(material.map, chapas[indice], `chapa ausente na caixa ${estado}`);
    assert.equal(material.normalMap, null, estado);
  }

  assert.notDeepEqual(caixas.get('inteiro').geometry.attributes.uv.array,
    caixas.get('revirado').geometry.attributes.uv.array);
  assert.equal(recipiente.map, mapa);
  assert.equal(recipiente.normalMap, normalMap);
});

test('um grupo ausente gera aviso e o grupo presente recebe a chapa', ({ mock }) => {
  const { raiz, caixas, recipiente } = criarAlvo(['inteiro']);
  const avisos = mock.method(console, 'warn', () => {});
  const chapas = diferenciarAlvoSul(raiz, true, recipiente);

  assert.equal(chapas.length, 1);
  assert.equal(caixas.get('inteiro').material.map, chapas[0]);
  assert.equal(avisos.mock.callCount(), 1);
  assert.match(avisos.mock.calls[0].arguments[0], /food-lixo-av-s.*revirado/);
});
