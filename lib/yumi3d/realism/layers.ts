/* Everything is on layer 0, which every camera sees. Two more say what only one of them does. */

/** What only her own camera is to see: a little one's shade on her floor (floorShade.ts). The floor's mirror looks from below. */
export const ON_FLOOR = 5;

/**
 * Nothing is on this one but a camera: the one her floor's mirror is drawn
 * with (ground.ts), which is small and dim and soft. What is too fine to be
 * seen there is left out (hairs.ts), and a pet's own light is not worked out
 * (light.ts).
 */
export const IN_MIRROR = 6;
