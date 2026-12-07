import React, { useState, useEffect, useRef } from 'react';
import { animate } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
  formatFn?: (val: number) => string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 0.9,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
  formatFn,
}) => {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const fromVal = prevValueRef.current;
    prevValueRef.current = value;

    const controls = animate(fromVal, value, {
      duration,
      ease: [0.16, 1, 0.3, 1], // Smooth custom ease-out
      onUpdate: (latest) => {
        setDisplayValue(latest);
      },
    });

    return () => controls.stop();
  }, [value, duration]);

  const formatted = formatFn
    ? formatFn(Math.abs(displayValue - value) < 0.01 ? value : displayValue)
    : displayValue.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

  return (
    <span className={`tabular-nums font-semibold ${className}`}>
      {formatFn ? (
        formatted
      ) : (
        <>
          {prefix}
          {formatted}
          {suffix}
        </>
      )}
    </span>
  );
};

export default AnimatedNumber;
