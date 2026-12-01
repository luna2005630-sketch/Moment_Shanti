import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Heart } from 'lucide-react';

interface AttendanceCelebrationProps {
  visible: boolean;
  cumulativeDays: number;
  targetRect: DOMRect | null;
  onAnimationEnd: () => void;
}

export function AttendanceCelebration({
  visible,
  cumulativeDays,
  targetRect,
  onAnimationEnd,
}: AttendanceCelebrationProps) {
  const [phase, setPhase] = useState<'center' | 'fly'>('center');

  useEffect(() => {
    if (!visible) {
      setPhase('center');
      return;
    }

    setPhase('center');
    const flyTimer = window.setTimeout(() => {
      setPhase('fly');
    }, 850);

    const endTimer = window.setTimeout(() => {
      onAnimationEnd();
    }, 1750);

    return () => {
      window.clearTimeout(flyTimer);
      window.clearTimeout(endTimer);
    };
  }, [visible, onAnimationEnd]);

  if (!visible) return null;

  // 화면 중앙 기준 목표 아이콘(왼쪽 하단 출석 달력 아이콘)까지 이동 거리 계산
  const centerX = typeof window !== 'undefined' ? window.innerWidth / 2 : 200;
  const centerY = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;

  const targetX = targetRect
    ? targetRect.left + targetRect.width / 2 - centerX
    : -centerX + 48;
  const targetY = targetRect
    ? targetRect.top + targetRect.height / 2 - centerY
    : centerY - 48;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center"
      aria-live="polite"
    >
      <motion.div
        initial={{ scale: 0.5, opacity: 0, x: 0, y: 0 }}
        animate={
          phase === 'center'
            ? { scale: 1.05, opacity: 1, x: 0, y: 0 }
            : { scale: 0.32, opacity: 0.15, x: targetX, y: targetY }
        }
        transition={
          phase === 'center'
            ? { duration: 0.4, ease: [0.16, 1, 0.3, 1] }
            : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
        }
        className="flex flex-col items-center justify-center gap-2 px-7 py-6 rounded-3xl bg-[#FAF7F2]/95 border border-[#E4DACD] shadow-lg"
      >
        <div className="w-16 h-16 rounded-full bg-[#EBCDD2]/75 flex items-center justify-center">
          <Heart
            className="w-9 h-9 text-[#c97282] fill-[#EBCDD2]"
            strokeWidth={1.8}
          />
        </div>
        <div className="text-2xl font-bold text-[#51483F] tabular-nums tracking-tight">
          D+{cumulativeDays}
        </div>
        <div className="text-xs font-medium text-[#6E6256]">
          오늘의 출석이 기록되었어요
        </div>
      </motion.div>
    </div>
  );
}
