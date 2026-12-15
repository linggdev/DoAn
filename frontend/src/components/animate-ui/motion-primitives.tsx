import { motion, useReducedMotion, useSpring } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export const MotionSection: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const StaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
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
  );
};

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AnimatedNumber: React.FC<{
  value: number;
  className?: string;
  format?: (n: number) => string;
}> = ({ value, className, format }) => {
  const prefersReduced = useReducedMotion();
  const spring = useSpring(value, { stiffness: 120, damping: 20, mass: 0.8 });
  const [display, setDisplay] = useState<string>(() =>
    format ? format(value) : String(Math.round(value)),
  );

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(format ? format(value) : String(Math.round(value)));
      return;
    }
    spring.set(value);
  }, [value, spring, prefersReduced, format]);

  useEffect(() => {
    if (prefersReduced) return;
    const unsubscribe = spring.on('change', (latest) => {
      setDisplay(format ? format(latest) : String(Math.round(latest)));
    });
    return () => unsubscribe();
  }, [spring, prefersReduced, format]);

  return <span className={cn('tabular-nums', className)}>{display}</span>;
};

export const RoleHeroBanner: React.FC<{
  gradientClassName: string;
  className?: string;
  children: React.ReactNode;
}> = ({ gradientClassName, className, children }) => {
  const prefersReduced = useReducedMotion();

  const shell = (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border border-white/25 p-6 text-white shadow-lg',
        gradientClassName,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="bg-architectural-grid pointer-events-none absolute inset-0 opacity-[0.16]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );

  if (prefersReduced) {
    return shell;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      {shell}
    </motion.div>
  );
};
