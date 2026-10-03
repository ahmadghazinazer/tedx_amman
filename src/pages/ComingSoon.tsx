import { motion, useReducedMotion } from 'framer-motion';
import { SEO } from '../components/SEO';

const orbitDots = Array.from({ length: 16 }, (_, index) => index);
const comingSoonLetters = 'COMING SOON'.split('');
const particles = [
  { left: '8%', top: '22%', size: 3, delay: 0.2, duration: 5.8 },
  { left: '16%', top: '74%', size: 2, delay: 1.4, duration: 7.2 },
  { left: '28%', top: '12%', size: 2, delay: 0.8, duration: 6.4 },
  { left: '38%', top: '84%', size: 3, delay: 2.1, duration: 7.8 },
  { left: '63%', top: '15%', size: 2, delay: 1.7, duration: 6.9 },
  { left: '72%', top: '79%', size: 3, delay: 0.5, duration: 7.5 },
  { left: '86%', top: '28%', size: 2, delay: 2.4, duration: 6.1 },
  { left: '92%', top: '67%', size: 2, delay: 1.1, duration: 8.2 },
];

export default function ComingSoon() {
  const reducedMotion = useReducedMotion();

  return (
    <>
      <SEO title="Coming Soon - TEDxAmman" description="TEDxAmman is coming soon." />
      <main className="relative isolate flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#020202] px-5 text-center text-white sm:px-8">
        <motion.div
          aria-hidden="true"
          animate={reducedMotion ? undefined : { opacity: [0.5, 0.92, 0.5], scale: [0.9, 1.08, 0.9] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-1/2 top-[46%] h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ted-red/[0.16] blur-[120px] sm:h-[48rem] sm:w-[48rem]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.2] [mask-image:radial-gradient(circle_at_center,black,transparent_72%)]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.055) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />

        <motion.div
          aria-hidden="true"
          animate={reducedMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
          className="absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/[0.075] sm:h-[45rem] sm:w-[45rem] lg:h-[58rem] lg:w-[58rem]"
        >
          {orbitDots.map((dot) => {
            const angle = (dot / orbitDots.length) * Math.PI * 2;
            return (
              <span
                key={dot}
                className="absolute h-1 w-1 rounded-full bg-ted-red shadow-[0_0_14px_rgba(230,43,30,0.95)]"
                style={{
                  left: `${50 + Math.cos(angle) * 50}%`,
                  top: `${50 + Math.sin(angle) * 50}%`,
                }}
              />
            );
          })}
        </motion.div>

        <motion.div
          aria-hidden="true"
          animate={reducedMotion ? undefined : { rotate: -360 }}
          transition={{ duration: 64, repeat: Infinity, ease: 'linear' }}
          className="absolute left-1/2 top-1/2 h-[22rem] w-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.045] sm:h-[34rem] sm:w-[34rem]"
        >
          <span className="absolute -top-1 left-1/2 h-2 w-2 rounded-full bg-white shadow-[0_0_24px_rgba(255,255,255,0.85)]" />
          <span className="absolute -bottom-1 left-[28%] h-1.5 w-1.5 rounded-full bg-ted-red shadow-[0_0_18px_rgba(230,43,30,0.95)]" />
        </motion.div>

        {particles.map((particle, index) => (
          <motion.span
            key={`${particle.left}-${particle.top}`}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={reducedMotion ? { opacity: 0.35 } : { opacity: [0.08, 0.7, 0.08], y: [10, -18, 10], scale: [0.7, 1.5, 0.7] }}
            transition={{ duration: particle.duration, delay: particle.delay, repeat: reducedMotion ? 0 : Infinity, ease: 'easeInOut' }}
            className={`absolute rounded-full ${index % 3 === 0 ? 'bg-white' : 'bg-ted-red'} shadow-[0_0_16px_currentColor]`}
            style={{ left: particle.left, top: particle.top, width: particle.size, height: particle.size }}
          />
        ))}

        <motion.div
          aria-hidden="true"
          animate={reducedMotion ? undefined : { x: ['-120vw', '120vw'] }}
          transition={{ duration: 9, repeat: Infinity, repeatDelay: 2.5, ease: 'easeInOut' }}
          className="absolute top-0 h-full w-28 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.025] to-transparent blur-xl"
        />

        <motion.section
          initial={reducedMotion ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex w-full max-w-6xl flex-col items-center"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.82, filter: 'blur(16px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 1.2, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex items-start justify-center whitespace-nowrap font-sans leading-none"
            aria-label="TEDxAmman"
          >
            <motion.span
              initial={reducedMotion ? false : { x: 42, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="relative inline-flex items-start text-[clamp(3.5rem,10.5vw,8.75rem)] font-black tracking-[-0.085em] text-ted-red drop-shadow-[0_0_35px_rgba(230,43,30,0.22)]"
            >
              TED<span className="relative ml-[0.04em] top-[0.04em] text-[0.54em] tracking-[-0.04em]">x</span>
            </motion.span>
            <motion.span
              initial={reducedMotion ? false : { x: -38, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.46, ease: [0.16, 1, 0.3, 1] }}
              className="ml-[0.16em] mt-[0.03em] text-[clamp(3.15rem,9.4vw,7.8rem)] font-light tracking-[-0.065em] text-white"
            >
              Amman
            </motion.span>

            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1, delay: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="absolute -bottom-6 left-0 h-px w-full origin-left bg-gradient-to-r from-ted-red via-white/60 to-transparent"
            />
            <motion.span
              aria-hidden="true"
              animate={reducedMotion ? undefined : { left: ['0%', '100%'], opacity: [0, 1, 0] }}
              transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 2, ease: 'easeInOut' }}
              className="absolute -bottom-[1.55rem] h-[3px] w-16 -translate-x-1/2 bg-white shadow-[0_0_20px_rgba(255,255,255,0.95)]"
            />
          </motion.div>

          <div className="mt-16 flex items-center gap-4 sm:mt-20 sm:gap-7" aria-hidden="true">
            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, delay: 1 }} className="h-px w-12 origin-right bg-gradient-to-l from-ted-red to-transparent sm:w-24" />
            <motion.span
              animate={reducedMotion ? undefined : { scale: [0.75, 1.25, 0.75], opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="h-2 w-2 rounded-full bg-ted-red shadow-[0_0_18px_rgba(230,43,30,1)]"
            />
            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, delay: 1 }} className="h-px w-12 origin-left bg-gradient-to-r from-ted-red to-transparent sm:w-24" />
          </div>

          <h1 className="mt-8 flex translate-x-[0.12em] justify-center text-[clamp(1.15rem,3.2vw,2.65rem)] font-black uppercase tracking-[0.24em] text-white sm:tracking-[0.34em]">
            {comingSoonLetters.map((letter, index) => (
              <motion.span
                key={`${letter}-${index}`}
                initial={reducedMotion ? false : { opacity: 0, y: 24, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.55, delay: 1.05 + index * 0.055, ease: [0.16, 1, 0.3, 1] }}
                className={letter === ' ' ? 'w-[0.7em]' : undefined}
              >
                {letter === ' ' ? '\u00a0' : letter}
              </motion.span>
            ))}
          </h1>

          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.8, duration: 0.8 }}
            className="mt-8 flex items-center gap-3 text-[9px] font-bold uppercase tracking-[0.36em] text-zinc-600 sm:text-[10px]"
          >
            <span className="h-px w-6 bg-zinc-800" />
            Ideas are taking shape
            <span className="h-px w-6 bg-zinc-800" />
          </motion.div>
        </motion.section>

        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-ted-red/50 to-transparent" />
      </main>
    </>
  );
}
