const indicators = [
  { label: 'Python', x: 0.37, offset: -28 },
  { label: 'SQL', x: 0.59, offset: 4 },
  { label: 'Logic', x: 0.81, offset: -20 },
];

function smoothStep(start: number, end: number, value: number) {
  const fraction = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return fraction * fraction * (3 - 2 * fraction);
}

export function drawHeroSignal(section: HTMLElement, canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  let width = 0;
  let height = 0;
  let frame = 0;
  let start: number | undefined;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function paint(now: number) {
    start ??= now;
    const time = (now - start) / 1000;
    const bounds = section.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -bounds.top / Math.max(1, bounds.height - height)));
    const split = smoothStep(0.09, 0.64, progress);
    const resolve = smoothStep(0.58, 0.98, progress);
    const baseline = height - 68;
    ctx.clearRect(0, 0, width, height);

    const stroke = ctx.createLinearGradient(0, 0, width, 0);
    stroke.addColorStop(0, '#72e8f700');
    stroke.addColorStop(0.23, '#72e8f7aa');
    stroke.addColorStop(0.78, '#72e8f7dd');
    stroke.addColorStop(1, '#72e8f700');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.globalAlpha = 1 - resolve * 0.9;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 4) {
      const fraction = x / width;
      const envelope = Math.sin(Math.PI * fraction) ** 2;
      const y = baseline + envelope * (9 + split * 9)
        * (Math.sin(fraction * 39 - time * 1.75) + 0.45 * Math.sin(fraction * 72 + time));
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.font = '600 12px ui-monospace, Consolas, monospace';
    ctx.textBaseline = 'middle';
    for (const { label, x, offset } of indicators) {
      const origin = width * 0.18;
      const end = origin + (width * x - origin) * split;
      const y = baseline + offset * split;
      ctx.globalAlpha = split * (1 - resolve * 0.45);
      ctx.beginPath();
      ctx.moveTo(origin, baseline);
      ctx.bezierCurveTo(origin + (end - origin) * 0.4, baseline, end - (end - origin) * 0.25, y, end, y);
      ctx.stroke();

      ctx.globalAlpha = split;
      ctx.beginPath();
      ctx.arc(end, y, 2.5 + 1.5 * resolve, 0, 2 * Math.PI);
      ctx.fillStyle = '#72e8f7';
      ctx.fill();

      ctx.globalAlpha = resolve;
      const labelWidth = ctx.measureText(label).width + 20;
      ctx.fillStyle = '#112838';
      ctx.fillRect(end + 10, y - 12, labelWidth, 24);
      ctx.strokeStyle = '#457281';
      ctx.strokeRect(end + 10, y - 12, labelWidth, 24);
      ctx.fillStyle = '#baf6ff';
      ctx.fillText(label, end + 20, y);
      ctx.strokeStyle = stroke;
    }

    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(paint);
  }

  function startPainting() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function stopPainting() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) startPainting();
    else stopPainting();
  });
  visibilityObserver.observe(canvas);
  startPainting();

  return () => {
    stopPainting();
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
  };
}
