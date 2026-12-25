import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { drown } from './surfaces.js';

const ROOT = new URL('../../assets/', import.meta.url).href;
const MODELS = ['dutch_ship_large_02', 'modular_wooden_pier', 'namaqualand_boulder_04', 'namaqualand_boulders_01', 'rock_moss_set_01', 'rock_09', 'treasure_chest', 'wooden_barrels_01', 'wine_barrel_01', 'wooden_crate_01', 'wooden_crate_02', 'Lantern_01', 'mantel_clock_01', 'vintage_grandfather_clock_01', 'brass_vase_01', 'antique_ceramic_vase_01', 'WoodenTable_01', 'WoodenChair_01', 'GothicCabinet_01', 'modular_industrial_pipes_01', 'cannon_01', 'lambis_shell', 'metal_jug'];
/** Scanned surfaces and how many meters one copy covers. */
const SURFACES = { coast_sand_rocks_02: 5, damp_sand: 3, worn_mossy_plasterwall: 3.2, mossy_brick: 2, rusty_metal_02: 2, green_metal_rust: 2, weathered_planks: 2.2, hessian_230: 0.5, roof_slates_02: 3 };

/** Loads every photo scan. `onStep` gets the share done, from 0 to 1. */
export async function loadScans(onStep = () => {}) {
  const loader = new GLTFLoader(), images = new THREE.TextureLoader(), models = {}, surfaces = {}, total = MODELS.length + Object.keys(SURFACES).length;
  let done = 0;
  const step = () => onStep(++done / total);
  await Promise.all([
    document.fonts.load('40px "Saira Stencil One"').catch(() => {}), // for the name on the wreck
    ...MODELS.map(async name => {
      const { scene } = await loader.loadAsync(`${ROOT}models/${name}/${name}.gltf`), parts = models[name] = {};
      scene.updateMatrixWorld(true);
      scene.traverse(o => { if (!o.isMesh) return; drown(o.material, /ship|pier|rock|boulder/.test(name) ? 0.7 : 0.42); for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) o.material[k].anisotropy = 4; parts[o.name.replace(`${name}_`, '')] = { geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() }; });
      step();
    }),
    ...Object.entries(SURFACES).map(async ([name, metres]) => {
      const [map, normalMap, arm] = await Promise.all(['color', 'normal', 'arm'].map(k => images.loadAsync(`${ROOT}surfaces/${name}_${k}.webp`)));
      for (const t of [map, normalMap, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / metres); t.anisotropy = 8; }
      map.colorSpace = THREE.SRGBColorSpace;
      surfaces[name] = { map, normalMap, roughnessMap: arm, metalnessMap: arm, metalness: 1 };
      step();
    }),
  ]);
  return {
    models,
    /** A material made of a scanned surface. `extra` changes its settings. */
    surface: (name, extra = {}, age = 0.7) => drown(new THREE.MeshStandardMaterial({ ...surfaces[name], ...extra }), age),
    plain: options => drown(new THREE.MeshStandardMaterial(options)),
    /** A model as a group of meshes that share the scan's shape. `keep` picks its parts by name; coarse copies must be asked for. */
    model(name, keep = k => !/_(mid|far)$/.test(k)) {
      const g = new THREE.Group();
      for (const [k, p] of Object.entries(models[name])) { if (!keep(k)) continue; const m = new THREE.Mesh(p.geometry, p.material); m.name = k; m.applyMatrix4(p.matrix); m.castShadow = m.receiveShadow = true; g.add(m); }
      return g;
    },
  };
}
