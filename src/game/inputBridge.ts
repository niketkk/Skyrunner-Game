/**
 * Tiny bridge so DOM UI (touch buttons) can drive the engine without
 * prop-drilling through the Canvas. The active game rebinds these on mount.
 */
export const inputBridge = {
  moveLeft: () => {},
  moveRight: () => {},
  jump: () => {},
};
