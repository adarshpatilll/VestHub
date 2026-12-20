import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

/**
 * Telegram-style animated particle spoiler mask.
 * Preserves the wrapped value's exact layout dimensions while hiding it.
 */
export default function SpoilerValue({ hidden, children, className = "" }) {
   const containerRef = useRef(null);
   const canvasRef = useRef(null);
   const reduceMotion = usePrefersReducedMotion();

   useEffect(() => {
      if (!hidden) return;
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let width = 0;
      let height = 0;
      let particles = [];
      let rafId = 0;
      let lastFrame = 0;

      const readParticleColor = () => {
         const styles = getComputedStyle(container);
         return styles.color || "#9caab7";
      };

      const seedParticles = (w, h) => {
         const area = w * h;
         const count = Math.max(24, Math.min(110, Math.round(area / 32)));
         particles = Array.from({ length: count }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 0.45,
            vy: (Math.random() - 0.5) * 0.45,
            r: Math.random() * 1.1 + 0.55,
            alpha: Math.random() * 0.75 + 0.2,
            da: (Math.random() - 0.5) * 0.04,
         }));
      };

      const resize = () => {
         const rect = container.getBoundingClientRect();
         width = Math.max(1, Math.floor(rect.width));
         height = Math.max(1, Math.floor(rect.height));
         const dpr = Math.min(window.devicePixelRatio || 1, 2);

         canvas.width = Math.floor(width * dpr);
         canvas.height = Math.floor(height * dpr);
         ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
         seedParticles(width, height);
      };

      const drawFrame = (now) => {
         if (reduceMotion) {
            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = readParticleColor();
            for (const p of particles) {
               ctx.globalAlpha = p.alpha * 0.75;
               ctx.beginPath();
               ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
               ctx.fill();
            }
            return;
         }

         if (now - lastFrame >= 32) {
            lastFrame = now;
            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = readParticleColor();

            for (const p of particles) {
               p.x += p.vx;
               p.y += p.vy;
               p.alpha += p.da;

               if (p.x < 0) p.x = width;
               if (p.x > width) p.x = 0;
               if (p.y < 0) p.y = height;
               if (p.y > height) p.y = 0;
               if (p.alpha <= 0.15 || p.alpha >= 0.95) p.da *= -1;

               ctx.globalAlpha = Math.max(0.15, Math.min(0.95, p.alpha));
               ctx.beginPath();
               ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
               ctx.fill();
            }
         }

         rafId = window.requestAnimationFrame(drawFrame);
      };

      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(container);
      rafId = window.requestAnimationFrame(drawFrame);

      return () => {
         observer.disconnect();
         if (rafId) window.cancelAnimationFrame(rafId);
      };
   }, [hidden, reduceMotion]);

   return (
      <span
         ref={containerRef}
         className={`relative inline-block align-baseline ${className}`}
      >
         <span className={hidden ? "opacity-0 select-none" : undefined}>
            {children}
         </span>
         {hidden && (
            <canvas
               ref={canvasRef}
               aria-hidden="true"
               style={{
                  WebkitMaskImage:
                     "radial-gradient(ellipse at center, #000 62%, transparent 100%)",
                  maskImage:
                     "radial-gradient(ellipse at center, #000 62%, transparent 100%)",
               }}
               className="pointer-events-none absolute rounded-md inset-0 h-full w-full"
            />
         )}
      </span>
   );
}
