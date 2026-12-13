/**
 * A short burst of tea leaves and sakura petals from a point on the screen (the middle by default).
 * Plain DOM and the Web Animations API, so it needs no React state and cleans up after itself.
 */
const COLORS = ['#6a9236', '#8fb04f', '#b7d686', '#35521c', '#f2a7b8', '#e7b43f'];
const LEAF = '<svg viewBox="0 0 24 24"><path d="M12 2Q21 12 12 22Q3 12 12 2Z" fill="currentColor"/><path d="M12 5v15" stroke="rgba(255,255,255,.5)" stroke-width="1.2"/></svg>';

export function celebrate(from?: { x: number; y: number }, count = 28) {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const x0 = from?.x ?? window.innerWidth / 2;
  const y0 = from?.y ?? window.innerHeight * 0.45;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  // Above open dialogs too.
  layer.popover = 'manual';
  document.body.append(layer);
  layer.showPopover?.();
  let left = count;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('i');
    el.innerHTML = LEAF;
    const size = 12 + Math.random() * 10;
    el.style.cssText = `left:${x0}px;top:${y0}px;width:${size}px;height:${size}px;color:${COLORS[i % COLORS.length]}`;
    layer.append(el);
    const angle = Math.random() * Math.PI * 2;
    const power = 110 + Math.random() * 230;
    const dx = Math.cos(angle) * power;
    const dy = Math.sin(angle) * power - 160;
    const spin = (Math.random() - 0.5) * 900;
    const a = el.animate(
      [
        { transform: 'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${dx * 1.25}px), calc(-50% + ${dy + 420}px)) scale(.9) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.2,.7,.3,1)', delay: Math.random() * 120, fill: 'forwards' },
    );
    a.onfinish = () => {
      if (--left === 0) layer.remove();
    };
  }
}
