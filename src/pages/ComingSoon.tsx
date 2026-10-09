import { motion, useReducedMotion } from 'framer-motion';
import { SEO } from '../components/SEO';

export default function ComingSoon() {
  const reducedMotion = useReducedMotion();

  return (
    <>
      <SEO title="Coming Soon - TEDxAmman" description="TEDxAmman is coming soon." />
      <main className="flex min-h-[100dvh] items-center justify-center bg-[#020202] px-6 text-center text-white">
        <motion.section
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full max-w-4xl py-20"
        >
          <div aria-label="TEDxAmman" className="flex flex-wrap items-baseline justify-center text-[clamp(3.5rem,10vw,8rem)] tracking-tight">
            <span className="font-black text-ted-red">TED<span className="text-[0.65em]">x</span></span>
            <span className="font-light text-white">Amman</span>
          </div>
          <h1 className="mt-10 text-2xl font-bold sm:text-4xl">Coming soon</h1>
          <p className="mt-5 text-base text-zinc-400 sm:text-lg">Ideas are taking shape.</p>
        </motion.section>
      </main>
    </>
  );
}
