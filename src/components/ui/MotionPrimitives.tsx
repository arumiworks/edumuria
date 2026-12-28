import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

const VERCEL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]

interface PageTransitionProps {
  children: ReactNode
  className?: string
}

export function PageTransition({ children, className }: PageTransitionProps) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: VERCEL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

interface StaggerGridProps {
  children: ReactNode
  className?: string
}

export function StaggerGrid({ children, className }: StaggerGridProps) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      initial={reduceMotion ? 'visible' : 'hidden'}
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.045,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

interface StaggerItemProps {
  children: ReactNode
  className?: string
}

export function StaggerItem({ children, className }: StaggerItemProps) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      variants={{
        hidden: reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.32, ease: VERCEL_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

interface NanoVisualStageProps {
  src: string
  alt: string
  className?: string
  imgClassName?: string
  overlay?: ReactNode
  intensity?: 'subtle' | 'hero'
}

/**
 * Animated monochrome architectural visual stage for Nano Banana artwork
 * with smooth Ken Burns breathing motion and Vercel-inspired light sheen.
 */
export function NanoVisualStage({
  src,
  alt,
  className,
  imgClassName,
  overlay,
  intensity = 'subtle',
}: NanoVisualStageProps) {
  const reduceMotion = useReducedMotion()

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-border bg-primary',
        className,
      )}
    >
      <motion.img
        src={src}
        alt={alt}
        loading="eager"
        initial={reduceMotion ? undefined : { scale: 1.03, opacity: 0.85 }}
        animate={
          reduceMotion
            ? { opacity: 1 }
            : {
                scale: intensity === 'hero' ? [1.02, 1.07, 1.02] : [1.01, 1.045, 1.01],
                opacity: 1,
              }
        }
        transition={{
          opacity: { duration: 0.6, ease: VERCEL_EASE },
          scale: {
            duration: intensity === 'hero' ? 18 : 22,
            repeat: Infinity,
            ease: 'easeInOut',
          },
        }}
        className={cn('h-full w-full object-cover select-none', imgClassName)}
      />

      {/* Subtle architectural shimmer sweep */}
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ x: '-110%', opacity: 0 }}
          animate={{ x: ['-110%', '130%'], opacity: [0, 0.16, 0] }}
          transition={{
            duration: 9,
            repeat: Infinity,
            repeatDelay: 5,
            ease: 'easeInOut',
          }}
          className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent"
        />
      )}

      {overlay}
    </div>
  )
}
