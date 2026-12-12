#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const temporary = mkdtempSync(path.join(tmpdir(), 'art-002-strafe-'));
const states = ['strafe_left', 'strafe_right'];
try {
  for (const name of states) {
    const doc = await io.read('public/models/anims/extras.glb');
    const animations = doc.getRoot().listAnimations();
    if (animations.filter((a) => a.getName() === name).length !== 1) throw Error(`Missing or ambiguous animation: ${name}`);
    for (const animation of animations) if (animation.getName() !== name) animation.dispose();
    await io.write(path.join(temporary, `${name}.glb`), doc);
  }
  execFileSync(process.execPath, ['tools/retarget-glb.mjs', temporary,
    'public/models/characters/esquerdomacho.glb', 'public/models/anims/esquerdomacho', ...states], { stdio: 'inherit' });
  execFileSync(process.execPath, ['tools/ground-art-002-strafe.mjs'], { stdio: 'inherit' });
} finally { rmSync(temporary, { recursive: true, force: true }); }
