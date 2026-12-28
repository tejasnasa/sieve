export function MeshBackdrop() {
  return (
    <div className="mesh-backdrop" aria-hidden="true">
      <div className="mesh-backdrop__glow mesh-backdrop__glow--magenta" />
      <div className="mesh-backdrop__glow mesh-backdrop__glow--cyan" />
      <div className="mesh-backdrop__grid" />
    </div>
  );
}
