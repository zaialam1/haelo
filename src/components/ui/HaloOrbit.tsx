/** Small orbiting lights. Decorative, so pair it with real status text. */
export function HaloOrbit({ size = 22 }: { size?: number }) {
  return (
    <span
      className="halo-orbit"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="halo-orbit-core" />
      <span className="halo-orbit-path">
        <span className="halo-orbit-light" />
      </span>
      <span className="halo-orbit-path halo-orbit-path--back">
        <span className="halo-orbit-light halo-orbit-light--rose" />
      </span>
    </span>
  );
}
