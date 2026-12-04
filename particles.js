(() => {
  const canvas = document.querySelector(".particle-background");
  const context = canvas.getContext("2d");
  if (!context) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hoverCapable = window.matchMedia("(any-hover: hover)");
  const interactionRadius = 126;
  let particles = [];
  let pointer = null;
  let width = 0;
  let height = 0;
  let frame = null;
  let lastPaint = 0;

  function paint(time = 0) {
    context.clearRect(0, 0, width, height);
    const moving = !reducedMotion.matches;
    const seconds = time / 1000;

    for (const particle of particles) {
      const driftX = moving ? 8 * Math.sin(particle.phase + seconds * 0.27) : 0;
      const driftY = moving ? 6 * Math.cos(particle.phase + seconds * 0.23) : 0;
      const x = particle.x + driftX;
      const y = particle.y + driftY;
      let targetX = 0;
      let targetY = 0;
      let proximity = 0;

      if (moving && pointer) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.hypot(dx, dy);
        proximity = Math.max(0, 1 - distance / interactionRadius);
        const push = 38 * proximity / Math.max(1, distance);
        targetX = dx * push;
        targetY = dy * push;
      }

      const ease = moving ? 0.19 : 1;
      particle.offsetX += (targetX - particle.offsetX) * ease;
      particle.offsetY += (targetY - particle.offsetY) * ease;
      const dotX = x + particle.offsetX;
      const dotY = y + particle.offsetY;

      const trail = Math.hypot(particle.offsetX, particle.offsetY) / 38;
      if (trail > 0.07) {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(dotX, dotY);
        context.strokeStyle = `rgba(255, 255, 255, ${trail * 0.34})`;
        context.stroke();
      }

      context.beginPath();
      context.arc(dotX, dotY, particle.size + proximity * 0.65, 0, Math.PI * 2);
      context.fillStyle = `rgba(255, 255, 255, ${particle.opacity + proximity * 0.38})`;
      context.fill();
    }
  }

  function resize() {
    const viewport = document.documentElement;
    const nextWidth = viewport.clientWidth;
    const nextHeight = viewport.clientHeight;
    if (!nextWidth || !nextHeight) return;

    const density = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(nextWidth * density);
    const pixelHeight = Math.round(nextHeight * density);
    if (width === nextWidth && height === nextHeight &&
        canvas.width === pixelWidth && canvas.height === pixelHeight) return;

    width = nextWidth;
    height = nextHeight;
    // Keep the displayed canvas independent of its default or restored bitmap size.
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    context.lineWidth = 0.8;

    const spacing = Math.max(88, Math.sqrt(width * height / 110));
    const columns = Math.max(1, Math.ceil(width / spacing));
    const rows = Math.max(1, Math.ceil(height / spacing));
    particles = Array.from({ length: columns * rows }, (_, index) => ({
      x: (index % columns + 0.13 + Math.random() * 0.74) * width / columns,
      y: (Math.floor(index / columns) + 0.13 + Math.random() * 0.74) * height / rows,
      phase: Math.random() * Math.PI * 2,
      size: 0.55 + Math.random() * 0.6,
      opacity: 0.14 + Math.random() * 0.2,
      offsetX: 0,
      offsetY: 0
    }));

    paint(lastPaint);
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - lastPaint < 29) return;

    lastPaint = now;
    paint(now);
  }

  function stopMotion() {
    cancelAnimationFrame(frame);
    frame = null;
    pointer = null;
  }

  function syncMotion() {
    if (document.hidden || reducedMotion.matches) {
      stopMotion();
      if (!document.hidden) paint();
    } else if (frame === null) {
      frame = requestAnimationFrame(animate);
    }
  }

  window.addEventListener("mousemove", (event) => {
    if (!hoverCapable.matches || reducedMotion.matches) return;
    pointer = { x: event.clientX, y: event.clientY };
  }, { passive: true });

  document.documentElement.addEventListener("mouseleave", () => {
    pointer = null;
  });
  window.addEventListener("blur", () => {
    pointer = null;
  });
  window.addEventListener("resize", resize);
  window.addEventListener("pagehide", stopMotion);
  window.addEventListener("pageshow", () => {
    resize();
    syncMotion();
  });
  document.addEventListener("visibilitychange", syncMotion);
  reducedMotion.addEventListener("change", syncMotion);

  resize();
  syncMotion();
})();
