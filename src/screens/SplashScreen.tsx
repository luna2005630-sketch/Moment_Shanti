import { ArrowRight } from 'lucide-react';
import { APP_IMAGES, BRAND_NAME, BRAND_SUB, SLOGAN } from '../data/demoData';
import { BotanicalLogoMark } from '../components/common/BotanicalAccent';
import { SafeImage } from '../components/common/SafeImage';

interface SplashScreenProps {
  onStartSignup: () => void;
  onGoLogin: () => void;
}

export function SplashScreen({
  onStartSignup,
  onGoLogin,
}: SplashScreenProps) {
  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#51483F] flex flex-col justify-between">
      {/* Minimal Top Brand Mark Only (no duplicate login link) */}
      <header className="w-full max-w-5xl mx-auto px-6 pt-7 pb-2 flex items-center justify-center sm:justify-start">
        <div className="flex items-center gap-2.5">
          <BotanicalLogoMark className="w-9 h-9" />
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-semibold tracking-tight text-[#51483F] whitespace-nowrap">
              {BRAND_NAME}
            </span>
            <span className="text-xs text-[#7C7065] whitespace-nowrap">
              {BRAND_SUB}
            </span>
          </div>
        </div>
      </header>

      {/* Serene Minimal Welcome Sanctuary */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-6 sm:py-10 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Botanical Welcome Illustration */}
          <div className="lg:col-span-7">
            <div className="rounded-[2rem] overflow-hidden bg-[#F0E7DB] border border-[#E4DACD] p-3 sm:p-4">
              <div className="rounded-[1.4rem] overflow-hidden">
                <SafeImage
                  src={APP_IMAGES.splash}
                  alt="따뜻한 햇살 아래 집에서 편안히 명상 요가를 하는 일러스트"
                  className="w-full aspect-[4/3] object-cover"
                  fallbackTitle="모먼트샨티"
                />
              </div>
            </div>
          </div>

          {/* Slogan + Two Clean Action Buttons Only */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left space-y-8">
            <div className="space-y-3">
              <div className="w-10 h-0.5 bg-[#C3D3B5] mx-auto lg:mx-0" aria-hidden="true" />
              <h1 className="font-serif-healing text-3xl sm:text-4xl font-bold leading-[1.35] text-[#51483F] text-balance">
                {SLOGAN}
              </h1>
            </div>

            <div className="w-full max-w-sm space-y-3">
              <button
                type="button"
                onClick={onStartSignup}
                className="w-full min-h-[54px] px-6 rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] active:scale-[0.99] text-[#51483F] font-semibold text-base flex items-center justify-center gap-2 transition-all"
              >
                <span>회원가입 시작하기</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onGoLogin}
                className="w-full min-h-[54px] px-6 rounded-2xl bg-[#F0E7DB] hover:bg-[#e5d9c9] active:scale-[0.99] text-[#51483F] font-semibold text-base flex items-center justify-center transition-all"
              >
                로그인
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Bottom Space */}
      <footer className="w-full max-w-5xl mx-auto px-6 py-5 text-center sm:text-left text-xs text-[#7C7065]">
        <span>{BRAND_NAME} · {BRAND_SUB}</span>
      </footer>
    </div>
  );
}
