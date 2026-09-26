import { assetManifest } from '../../src/game/assets.js';

export const ASSET_KEYS_FOR_TEST = assetManifest().map((a) => a.key);
