// Draw one frame of the film at time t (seconds). Called for every frame; draw everything each time.
// c: the 2D canvas. view: {width, height, vertical}. M: the drawing kit (references/kit.md).
// Replace this placeholder with your own picture.
window.drawFrame = function (c, t, film, view, M) {
  const { width: W, height: H } = view,
    u = M.unit;
  c.fillStyle = "#151515";
  c.fillRect(0, 0, W, H);
  const p = M.tween(t, 0.5, 1.2, "expoOut");
  c.fillStyle = "#f2efe8";
  c.beginPath();
  c.arc(M.lerp(W * 0.25, W * 0.75, p), H / 2, 60 * u, 0, Math.PI * 2);
  c.fill();
};
