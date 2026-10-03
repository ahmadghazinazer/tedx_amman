import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
  opacity: number;
  twinklePhase: number;
  twinkleSpeed: number;
}

const ParticleBackground = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId = 0;
    let isVisible = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateAnimation = () => {
      cancelAnimationFrame(animationId);
      if (isVisible && !document.hidden && !reducedMotion.matches) animationId = requestAnimationFrame(animate);
    };

    const setCanvasSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    setCanvasSize();
    window.addEventListener('resize', setCanvasSize);

    // Pause when scrolled out of view to save CPU/battery
    const observer = new IntersectionObserver(
      ([entry]) => { isVisible = entry.isIntersecting; updateAnimation(); },
      { threshold: 0 }
    );
    observer.observe(canvas);

    const particleCount = window.innerWidth < 640 ? 24 : 48;
    const particles: Particle[] = [];

    for (let i = 0; i < particleCount; i++) {
      const isRed = Math.random() > 0.82;
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        dx: (Math.random()-0.5) * 0.3,
        dy: (Math.random()-0.5) * 0.3,
        size: isRed ? 1.5 + Math.random() * 2.5 : 1 + Math.random() * 3,
        color: isRed ? '230, 43, 30' : '200, 200, 210',
        opacity: isRed ? 0.5 + Math.random() * 0.4 : 0.15 + Math.random() * 0.45,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.008 + Math.random() * 0.015,
      });
    }

    const animate = () => {
      if (!isVisible || document.hidden || reducedMotion.matches) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Dark charcoal base
      ctx.fillStyle = '#0B0B0C';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Soft vignette - darker corners, slightly lighter center
      const vignette = ctx.createRadialGradient(
        canvas.width / 2, canvas.height * 0.45, 0,
        canvas.width / 2, canvas.height * 0.45, Math.max(canvas.width, canvas.height) * 0.75
      );
      vignette.addColorStop(0, 'rgba(17, 17, 19, 0)');
      vignette.addColorStop(0.6, 'rgba(8, 8, 9, 0.3)');
      vignette.addColorStop(1, 'rgba(3, 3, 4, 0.85)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle red ambient glow behind center
      const redGlow = ctx.createRadialGradient(
        canvas.width / 2, canvas.height * 0.42, 0,
        canvas.width / 2, canvas.height * 0.42, 420
      );
      redGlow.addColorStop(0, 'rgba(230, 43, 30, 0.12)');
      redGlow.addColorStop(0.5, 'rgba(230, 43, 30, 0.04)');
      redGlow.addColorStop(1, 'rgba(230, 43, 30, 0)');
      ctx.fillStyle = redGlow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        // Update position - gentle drift
        p.x += p.dx;
        p.y += p.dy;

        // Wrap edges smoothly
        if (p.x <-10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x =-10;
        if (p.y <-10) p.y = canvas.height + 10;
        if (p.y > canvas.height + 10) p.y =-10;

        // Twinkling
        p.twinklePhase += p.twinkleSpeed;
        const twinkle = 0.5 + 0.5 * Math.sin(p.twinklePhase);
        const currentOpacity = p.opacity * (0.4 + 0.6 * twinkle);

        // Soft glow halo behind larger particles
        if (p.size > 2) {
          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 4);
          glow.addColorStop(0, `rgba(${p.color}, ${currentOpacity * 0.3})`);
          glow.addColorStop(1, `rgba(${p.color}, 0)`);
          ctx.fillStyle = glow;
          ctx.fillRect(p.x-p.size * 4, p.y-p.size * 4, p.size * 8, p.size * 8);
        }

        // Draw the particle dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${currentOpacity})`;
        ctx.fill();
      });

      animationId = requestAnimationFrame(animate);
    };

    document.addEventListener('visibilitychange', updateAnimation);
    reducedMotion.addEventListener('change', updateAnimation);

    return () => {
      window.removeEventListener('resize', setCanvasSize);
      document.removeEventListener('visibilitychange', updateAnimation);
      reducedMotion.removeEventListener('change', updateAnimation);
      cancelAnimationFrame(animationId);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none z-0">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
      />
    </div>
  );
};

export default ParticleBackground;
