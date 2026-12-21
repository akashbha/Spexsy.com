import { PointerEvent, ReactNode, useRef } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { useMotionQuality } from '../hooks/useMotionQuality';

interface MagneticButtonProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  type?: 'button' | 'submit';
  ariaLabel?: string;
  'aria-label'?: string;
}

export function MagneticButton({
  children,
  onClick,
  className = '',
  type = 'button',
  ariaLabel,
  'aria-label': label,
}: MagneticButtonProps) {
  const { isFull, isReduced } = useMotionQuality();
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 20 });
  const sy = useSpring(y, { stiffness: 260, damping: 20 });

  const handleMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!isFull || e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.16;
    x.set(dx);
    y.set(dy);
  };

  const handleLeave = () => {
    if (!isFull) return;
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      aria-label={label??ariaLabel}
      onClick={onClick}
      onPointerMove={isFull ? handleMove : undefined}
      onPointerLeave={isFull ? handleLeave : undefined}
      style={isFull ? { x: sx, y: sy } : undefined}
      whileTap={isReduced ? undefined : { scale: 0.97 }}
      className={className}
    >
      {children}
    </motion.button>
  );
}
