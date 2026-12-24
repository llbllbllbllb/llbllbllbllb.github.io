// The nose is local -X (right foot forward), the toes are +Z. Downhill is
// world -Z. Positive rotation around the length of the board lowers the toes.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function makeCarve(center, pitch) {
  const width = 6.15, response = 13;
  const tangent = d => (center(d + 0.1) - center(d - 0.1)) * 5;
  let lateral, acceleration, direction, takeoff, roll, lead, compression;
  function reset() {
    lateral = acceleration = roll = lead = compression = 0;
    direction = Math.atan(tangent(0) * Math.cos(pitch));
    takeoff = 13 * tangent(0);
  }
  reset();

  function advance(dt, input, d, next, lane, flying) {
    const speed = (next - d) / dt;
    const across = (center(next) - center(d)) / dt;
    if (flying) {
      // Carry the takeoff velocity through the air, including across bends.
      lateral = takeoff - across;
      acceleration = 0;
      lead = 0;
      roll *= Math.exp(-dt * 8);
    } else {
      // Steering requests a traverse speed. A damped response builds and
      // releases pressure, so reversing first flattens the board, then arcs
      // through the fall line on the opposite edge.
      const target = clamp(input * 9, (-width - lane) * 5, (width - lane) * 5);
      acceleration += (response ** 2 * (target - lateral) - 2 * response * acceleration) * dt;
      lateral += acceleration * dt;
      takeoff = across + lateral;
      const slopeSpeed = speed / Math.cos(pitch);
      const heading = Math.atan2(takeoff, slopeSpeed);
      const curve = (heading - direction) / dt;
      direction = heading;
      const bank = -Math.atan(curve * slopeSpeed / 18) * 0.69;
      roll += (bank - roll) * (1 - Math.exp(-dt * 28));
      lead = clamp((lateral - target) / 9, -1, 1);
    }
    compression *= Math.exp(-dt * 9);
    return clamp(lane + lateral * dt, -width, width);
  }

  return {
    reset, advance,
    land() { compression = 1; },
    get heading() { return direction; },
    get roll() { return roll; },
    get lead() { return lead; },
    get compression() { return compression; },
  };
}
