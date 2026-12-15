// A transparent effect asset: draw only the effect, never a background (render --alpha keeps
// what is drawn and leaves the rest see-through). t runs from 0 to film.duration.
// Check frames with: motion-use still <dir> --alpha --allow-code --at 0.2,0.5
// Export with:       motion-use render <dir> --alpha --allow-code --scale 0.5
window.drawFrame = function (c, t, film, view, M) {
  const { width: W, height: H } = view,
    u = M.unit,
    x = W / 2,
    y = H * 0.6;
  // Placeholder: a ring that bursts out and fades. Replace with your effect.
  const p = M.tween(t, 0.1, 0.8, "expoOut");
  if (p <= 0 || p >= 1) return;
  c.save();
  c.globalAlpha = 1 - p;
  c.strokeStyle = "#7fd0ff";
  c.shadowColor = "#2f8cff";
  c.shadowBlur = 30 * u;
  c.lineWidth = 16 * u * (1 - p);
  c.beginPath();
  c.arc(x, y, 40 * u + 320 * u * p, 0, Math.PI * 2);
  c.stroke();
  c.restore();
};
