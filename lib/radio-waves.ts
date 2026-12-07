const radians = Math.PI / 180;
export const waveSpeed = 120;

export function beamAngle(phase: number) {
  return Math.asin(Math.max(-1, Math.min(1, phase / 180))) / radians;
}

export function beamStrength(count: number, phase: number, angle: number) {
  const difference = Math.PI * Math.sin(angle * radians) - phase * radians;
  let real = 0;
  let imaginary = 0;
  for (let i = 0; i < count; i++) {
    real += Math.cos(i * difference);
    imaginary += Math.sin(i * difference);
  }
  return (real * real + imaginary * imaginary) / (count * count);
}

export function echoTimes(distance: number) {
  const hit = distance / waveSpeed;
  return {hit, returnAt:2 * hit};
}
