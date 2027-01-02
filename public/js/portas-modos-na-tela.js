import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as passada from './javaporcos_passada.js';
import { preloadJavaporcos as preload, criarPreviewJavaporco as preview } from './mode_javaporcos.js';

export const portasModosNaTela = {
  estrito: true,
  documento: typeof document === 'undefined' ? null : document,
  janela: typeof window === 'undefined' ? null : window,
  carregarModelo: () => new GLTFLoader(),
  passada,
  carregarBoarding: () => import('./flavio-boarding.js'),
};

export const preloadJavaporcos = () => preload(portasModosNaTela);
export const criarPreviewJavaporco = () => preview(portasModosNaTela);
