import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import {
  ArrowLeft,
  CalendarHeart,
  Heart,
  Home,
  Menu,
  NotebookPen,
  Play,
  SlidersHorizontal,
  UserRound,
  X,
} from 'lucide-react';
import { BRAND_NAME, SLOGAN } from '../../data/demoData';
import type { ScreenId } from '../../types/yoga';
import { BotanicalLogoMark } from '../common/BotanicalAccent';

interface AppShellProps {
  activeScreen: ScreenId;
  pageTitle: string;
  canGoBack?: boolean;
  onBack?: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenConditionModal: () => void;
  userName: string;
  cumulativeAttendanceDays: number;
  mobileCalendarIconRef: RefObject<HTMLButtonElement | null>;
  desktopCalendarIconRef: RefObject<HTMLButtonElement | null>;
  calendarPulse: boolean;
  topRightAction?: ReactNode;
  syncErrorMessage?: string | null;
  onDismissSyncError?: () => void;
  children: ReactNode;
}

const SIDE_MENU_ITEMS: Array<{
  id: ScreenId;
  label: string;
  matchScreens: ScreenId[];
  icon: typeof Home;
}> = [
  { id: 'home', label: '홈', matchScreens: ['home'], icon: Home },
  {
    id: 'routine',
    label: '모먼트 샨티 (요가 시작)',
    matchScreens: ['routine', 'poseDetail', 'feedback'],
    icon: Play,
  },
  {
    id: 'records',
    label: '나의 기록들',
    matchScreens: ['records'],
    icon: NotebookPen,
  },
  {
    id: 'calendar',
    label: '출석 달력',
    matchScreens: ['calendar'],
    icon: CalendarHeart,
  },
  {
    id: 'profile',
    label: '프로필 설정',
    matchScreens: ['profile'],
    icon: UserRound,
  },
];

export function AppShell({
  activeScreen,
  pageTitle,
  canGoBack = false,
  onBack,
  onNavigate,
  onOpenConditionModal,
  userName,
  cumulativeAttendanceDays,
  mobileCalendarIconRef,
  desktopCalendarIconRef,
  calendarPulse,
  topRightAction,
  syncErrorMessage,
  onDismissSyncError,
  children,
}: AppShellProps) {
  const [pulseActive, setPulseActive] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  useEffect(() => {
    if (!calendarPulse) return;
    setPulseActive(true);
    const t = window.setTimeout(() => setPulseActive(false), 700);
    return () => window.clearTimeout(t);
  }, [calendarPulse]);

  const handleDrawerNavigate = (screen: ScreenId) => {
    setIsMobileDrawerOpen(false);
    onNavigate(screen);
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#51483F] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar (목록칸) */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[#E4DACD] bg-[#FAF7F2] px-5 py-7 sticky top-0 h-dvh">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 text-left w-full rounded-2xl p-2 hover:bg-[#F0E7DB]/60 transition-colors"
          >
            <BotanicalLogoMark className="w-10 h-10 shrink-0" />
            <div className="min-w-0">
              <span className="block text-lg font-bold tracking-tight text-[#51483F] whitespace-nowrap">
                {BRAND_NAME}
              </span>
              <span className="block text-[11px] text-[#6E6256] truncate">
                {SLOGAN}
              </span>
            </div>
          </button>

          <nav className="mt-8 space-y-1.5" aria-label="옆 목록 메뉴">
            {SIDE_MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.matchScreens.includes(activeScreen);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full min-h-[46px] flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#F0E7DB] text-[#51483F] font-semibold'
                      : 'text-[#6E6256] hover:bg-[#F0E7DB]/50 hover:text-[#51483F]'
                  }`}
                >
                  <Icon
                    className={`w-4.5 h-4.5 shrink-0 ${
                      isActive ? 'text-[#829675]' : 'text-[#8C7E70]'
                    }`}
                    strokeWidth={isActive ? 2.2 : 1.75}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-6 pt-5 border-t border-[#E4DACD]">
            <button
              type="button"
              onClick={onOpenConditionModal}
              className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-[#51483F] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>오늘의 컨디션</span>
            </button>
          </div>
        </div>

        {/* 왼쪽 하단 출석 달력 아이콘 (Desktop) */}
        <div className="space-y-2">
          <button
            ref={desktopCalendarIconRef}
            type="button"
            onClick={() => onNavigate('calendar')}
            className={`w-full min-h-[58px] rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-transform ${
              activeScreen === 'calendar'
                ? 'bg-[#EBCDD2]/55 border-[#c99ca4]'
                : 'bg-[#F0E7DB]/75 border-[#E4DACD] hover:bg-[#EBCDD2]/30'
            } ${pulseActive ? 'scale-[1.05]' : 'scale-100'}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#EBCDD2]/70 flex items-center justify-center shrink-0">
                <CalendarHeart className="w-5 h-5 text-[#51483F]" strokeWidth={1.9} />
              </span>
              <div className="text-left min-w-0">
                <span className="block text-sm font-bold text-[#51483F] truncate">
                  출석 달력
                </span>
                <span className="block text-xs text-[#6E6256] tabular-nums">
                  누적 D+{cumulativeAttendanceDays}
                </span>
              </div>
            </div>
            <Heart className="w-4 h-4 text-[#c97282] fill-[#EBCDD2] shrink-0" />
          </button>

          <div className="px-1 text-xs text-[#7C7065]">{userName}님</div>
        </div>
      </aside>

      {/* Mobile Slide-in Left Menu Drawer (옆 목록칸) */}
      {isMobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="메뉴 목록"
        >
          <div
            className="fixed inset-0 bg-[#51483F]/35 backdrop-blur-xs"
            onClick={() => setIsMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] h-full bg-[#FAF7F2] border-r border-[#E4DACD] p-5 flex flex-col justify-between z-10">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E4DACD]">
                <div className="flex items-center gap-2.5">
                  <BotanicalLogoMark className="w-8 h-8" />
                  <span className="text-base font-bold text-[#51483F]">
                    {BRAND_NAME}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  aria-label="메뉴 닫기"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F0E7DB]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="mt-5 space-y-1.5">
                {SIDE_MENU_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.matchScreens.includes(activeScreen);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleDrawerNavigate(item.id)}
                      className={`w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#F0E7DB] text-[#51483F] font-semibold'
                          : 'text-[#6E6256] hover:bg-[#F0E7DB]/50'
                      }`}
                    >
                      <Icon className="w-5 h-5 text-[#829675]" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="mt-5 pt-4 border-t border-[#E4DACD]">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileDrawerOpen(false);
                    onOpenConditionModal();
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-[#C3D3B5] text-sm font-semibold text-[#51483F] inline-flex items-center justify-center gap-2"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>오늘의 컨디션</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F0E7DB]/70 p-4 text-xs text-[#6E6256] space-y-1">
              <div className="font-semibold text-[#51483F]">{userName}님</div>
              <div>누적 출석 D+{cumulativeAttendanceDays}</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Clean Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 h-[56px] bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E4DACD]/80 px-3 flex items-center justify-between">
          <div className="w-14 flex items-center justify-start">
            {canGoBack && onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="이전 화면으로 이동"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#51483F] hover:bg-[#F0E7DB]/70"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(true)}
                aria-label="목록 메뉴 열기"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#51483F] hover:bg-[#F0E7DB]/70"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="min-h-[44px] inline-flex items-center gap-2 px-2 rounded-xl"
          >
            <BotanicalLogoMark className="w-7 h-7 shrink-0" />
            <span className="text-base font-bold text-[#51483F] whitespace-nowrap">
              {canGoBack ? pageTitle : BRAND_NAME}
            </span>
          </button>

          <div className="w-14 flex items-center justify-end">
            {topRightAction}
          </div>
        </header>

        {/* Desktop Sub-Header for detail pages */}
        {canGoBack && onBack && (
          <div className="hidden lg:flex items-center gap-3 px-10 pt-7 pb-1 max-w-5xl w-full mx-auto">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0E7DB]/70 hover:bg-[#F0E7DB] text-sm font-medium text-[#51483F] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>이전</span>
            </button>
            <span className="text-sm font-medium text-[#6E6256]">{pageTitle}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-24 lg:pb-12">
          {syncErrorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-2xl bg-[#EBCDD2]/55 border border-[#c99ca4] px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm text-[#51483F]"
            >
              <span>{syncErrorMessage}</span>
              {onDismissSyncError && (
                <button
                  type="button"
                  onClick={onDismissSyncError}
                  aria-label="동기화 안내 닫기"
                  className="shrink-0 p-1 rounded-lg hover:bg-[#FAF7F2]/60"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile 왼쪽 하단 출석 달력 아이콘 (D+N 하트 비행 애니메이션 도착 지점) */}
      <button
        ref={mobileCalendarIconRef}
        type="button"
        onClick={() => onNavigate('calendar')}
        aria-label={`출석 달력 열기 (누적 D+${cumulativeAttendanceDays})`}
        className={`lg:hidden fixed bottom-5 left-4 z-40 min-h-[48px] px-3.5 rounded-2xl border shadow-sm backdrop-blur-md flex items-center gap-2 transition-transform ${
          activeScreen === 'calendar'
            ? 'bg-[#EBCDD2]/90 border-[#c99ca4]'
            : 'bg-[#FAF7F2]/95 border-[#E4DACD]'
        } ${pulseActive ? 'scale-110' : 'scale-100'}`}
      >
        <CalendarHeart className="w-5 h-5 text-[#c97282]" strokeWidth={1.9} />
        <span className="text-xs font-bold text-[#51483F] tabular-nums">
          D+{cumulativeAttendanceDays}
        </span>
      </button>
    </div>
  );
}
