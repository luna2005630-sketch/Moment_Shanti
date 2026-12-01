import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, MailCheck } from 'lucide-react';
import { BRAND_NAME, SLOGAN } from '../data/demoData';
import type { RegisteredAccount } from '../types/yoga';
import { BotanicalLogoMark } from '../components/common/BotanicalAccent';

interface LoginScreenProps {
  accounts: RegisteredAccount[];
  onBack: () => void;
  onLoginSuccess: (account: RegisteredAccount, keepLoggedIn: boolean) => void;
  onFirebaseEmailLogin: (
    email: string,
    password: string,
    keepLoggedIn: boolean
  ) => Promise<void>;
  onSendFirebaseResetEmail?: (email: string) => Promise<void>;
  onResetPassword: (loginId: string, newPassword: string) => void;
  onGoSignup: () => void;
}

export function LoginScreen({
  accounts,
  onBack,
  onLoginSuccess,
  onFirebaseEmailLogin,
  onSendFirebaseResetEmail,
  onResetPassword,
  onGoSignup,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'find'>('login');

  // 로그인 상태
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepLoggedIn, setKeepLoggedIn] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [firebaseResetMsg, setFirebaseResetMsg] = useState('');

  // 계정 찾기 상태 (아이디 찾기 / 비밀번호 재설정)
  const [findType, setFindType] = useState<'id' | 'password'>('id');
  const [findName, setFindName] = useState('');
  const [findEmail, setFindEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [generatedCode, setGeneratedCode] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [verifiedAccount, setVerifiedAccount] =
    useState<RegisteredAccount | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [findError, setFindError] = useState('');

  const resetFindFlow = (nextFindType?: 'id' | 'password') => {
    if (nextFindType) setFindType(nextFindType);
    setCodeSent(false);
    setGeneratedCode('');
    setVerificationCode('');
    setVerifiedAccount(null);
    setNewPassword('');
    setNewPasswordConfirm('');
    setResetDone(false);
    setFindError('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setLoginError('');

    const trimmedInput = loginId.trim();
    if (!trimmedInput || !password) {
      setLoginError('이메일(또는 아이디)과 비밀번호를 모두 입력해 주세요.');
      return;
    }

    const matchedLocal = accounts.find(
      (acc) =>
        acc.loginId.toLowerCase() === trimmedInput.toLowerCase() ||
        acc.profile.email.toLowerCase() === trimmedInput.toLowerCase()
    );

    if (
      matchedLocal &&
      matchedLocal.profile.dataSource === 'demo' &&
      matchedLocal.password === password
    ) {
      onLoginSuccess(matchedLocal, keepLoggedIn);
      return;
    }

    const emailCandidate = trimmedInput.includes('@')
      ? trimmedInput
      : matchedLocal?.profile.email;

    if (emailCandidate && emailCandidate.includes('@')) {
      setIsLoggingIn(true);
      try {
        await onFirebaseEmailLogin(emailCandidate, password, keepLoggedIn);
        return;
      } catch (err) {
        setLoginError(
          err instanceof Error
            ? err.message
            : '이메일 또는 비밀번호가 올바르지 않습니다. 다시 확인해 주세요.'
        );
        return;
      } finally {
        setIsLoggingIn(false);
      }
    }

    if (matchedLocal && matchedLocal.password === password) {
      onLoginSuccess(matchedLocal, keepLoggedIn);
      return;
    }

    setLoginError('이메일(아이디) 또는 비밀번호가 올바르지 않습니다. 다시 확인해 주세요.');
  };

  const handleSendVerificationEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setFindError('');

    if (!findName.trim() || !findEmail.trim()) {
      setFindError('이름과 이메일을 모두 입력해 주세요.');
      return;
    }

    const matched = accounts.find(
      (acc) =>
        acc.profile.name.trim() === findName.trim() &&
        acc.profile.email.trim().toLowerCase() === findEmail.trim().toLowerCase()
    );

    if (!matched) {
      setFindError(
        '입력하신 이름과 이메일로 등록된 회원 정보를 찾을 수 없습니다.'
      );
      return;
    }

    setGeneratedCode('482910');
    setCodeSent(true);
  };

  const handleVerifyCode = () => {
    setFindError('');
    if (verificationCode.trim() !== generatedCode) {
      setFindError('인증번호가 일치하지 않습니다. 6자리 숫자를 확인해 주세요.');
      return;
    }

    const matched = accounts.find(
      (acc) =>
        acc.profile.name.trim() === findName.trim() &&
        acc.profile.email.trim().toLowerCase() === findEmail.trim().toLowerCase()
    );

    if (!matched) {
      setFindError('회원 정보를 다시 확인해 주세요.');
      return;
    }

    setVerifiedAccount(matched);
  };

  const handleConfirmResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setFindError('');

    if (!verifiedAccount) return;
    if (newPassword.length < 8) {
      setFindError('새 비밀번호는 8자 이상으로 입력해 주세요.');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setFindError('새 비밀번호와 비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    onResetPassword(verifiedAccount.loginId, newPassword);
    setResetDone(true);
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#51483F] flex flex-col">
      <header className="w-full max-w-md mx-auto px-5 pt-5 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-2 rounded-xl text-sm font-medium hover:bg-[#F0E7DB]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>처음으로</span>
        </button>
        <span className="text-xs text-[#6E6256]">회원 로그인</span>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-5 py-6 flex flex-col justify-center">
        <div className="space-y-6">
          <div className="text-center space-y-2">
            <BotanicalLogoMark className="w-12 h-12 mx-auto" />
            <h1 className="text-2xl font-bold text-[#51483F]">{BRAND_NAME}</h1>
            <p className="text-sm text-[#6E6256]">{SLOGAN}</p>
          </div>

          {/* Mode Switch Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F0E7DB]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setLoginError('');
              }}
              className={`min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-[#FAF7F2] text-[#51483F] font-semibold'
                  : 'text-[#6E6256]'
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('find');
                resetFindFlow();
              }}
              className={`min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                mode === 'find'
                  ? 'bg-[#FAF7F2] text-[#51483F] font-semibold'
                  : 'text-[#6E6256]'
              }`}
            >
              아이디·비밀번호 찾기
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-id" className="block text-sm font-medium text-[#51483F]">
                  이메일 또는 아이디
                </label>
                <input
                  id="login-id"
                  type="text"
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F]"
                  placeholder="가입한 이메일 또는 아이디를 입력해 주세요"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-sm font-medium text-[#51483F]">
                  비밀번호
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F]"
                    placeholder="비밀번호를 입력해 주세요"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6E6256] hover:text-[#51483F]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="min-h-[44px] inline-flex items-center gap-2.5 cursor-pointer select-none text-sm text-[#51483F]">
                  <input
                    type="checkbox"
                    checked={keepLoggedIn}
                    onChange={(e) => setKeepLoggedIn(e.target.checked)}
                    className="w-4 h-4 accent-[#829675] rounded"
                  />
                  <span>로그인 상태 유지</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setMode('find');
                    resetFindFlow('password');
                  }}
                  className="min-h-[44px] px-2 text-xs font-medium text-[#6E6256] hover:text-[#51483F] underline underline-offset-4"
                >
                  아이디·비밀번호를 잊으셨나요?
                </button>
              </div>

              {loginError && (
                <p
                  role="alert"
                  className="text-sm text-[#9c4c53] bg-[#EBCDD2]/45 px-4 py-3 rounded-2xl"
                >
                  {loginError}
                </p>
              )}

              <div className="pt-1 space-y-3">
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full min-h-[52px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] disabled:opacity-60 text-[#51483F] font-semibold text-base transition-colors"
                >
                  {isLoggingIn ? 'Firebase 로그인 중...' : '로그인하기'}
                </button>

                <p className="text-xs text-center text-[#7C7065] leading-relaxed">
                  회원가입으로 Firebase 계정을 등록한 뒤 이메일로 로그인하거나, 테스트용 기본 계정(shanti_user / shanti1234!)으로 체험할 수 있어요.
                </p>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Find Sub-tabs: 아이디 찾기 / 비밀번호 재설정 */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => resetFindFlow('id')}
                  className={`min-h-[44px] rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                    findType === 'id'
                      ? 'bg-[#C3D3B5]/60 border-[#829675] text-[#51483F] font-semibold'
                      : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                  }`}
                >
                  아이디 찾기
                </button>
                <button
                  type="button"
                  onClick={() => resetFindFlow('password')}
                  className={`min-h-[44px] rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                    findType === 'password'
                      ? 'bg-[#C3D3B5]/60 border-[#829675] text-[#51483F] font-semibold'
                      : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                  }`}
                >
                  비밀번호 재설정
                </button>
              </div>

              {/* 완료 상태 */}
              {resetDone ? (
                <div className="rounded-3xl bg-[#F0E7DB]/70 p-6 text-center space-y-3">
                  <CheckCircle2 className="w-9 h-9 text-[#829675] mx-auto" />
                  <h2 className="text-base font-bold text-[#51483F]">
                    비밀번호가 안전하게 변경되었어요
                  </h2>
                  <p className="text-sm text-[#6E6256]">
                    새로 설정한 비밀번호로 다시 로그인해 주세요.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (verifiedAccount) {
                        setLoginId(verifiedAccount.loginId);
                      }
                      setPassword('');
                      setMode('login');
                    }}
                    className="w-full min-h-[48px] rounded-2xl bg-[#C3D3B5] text-[#51483F] text-sm font-semibold"
                  >
                    로그인 화면으로 이동
                  </button>
                </div>
              ) : verifiedAccount ? (
                findType === 'id' ? (
                  <div className="rounded-3xl bg-[#F0E7DB]/70 p-6 text-center space-y-3">
                    <MailCheck className="w-9 h-9 text-[#829675] mx-auto" />
                    <p className="text-xs text-[#6E6256]">
                      이메일 인증이 완료되었습니다.
                    </p>
                    <h2 className="text-base font-bold text-[#51483F]">
                      {verifiedAccount.profile.name}님의 아이디는{' '}
                      <span className="text-[#5B6D4F] underline underline-offset-4">
                        {verifiedAccount.loginId}
                      </span>{' '}
                      입니다.
                    </h2>
                    <div className="flex flex-col gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLoginId(verifiedAccount.loginId);
                          setMode('login');
                        }}
                        className="w-full min-h-[48px] rounded-2xl bg-[#C3D3B5] text-[#51483F] text-sm font-semibold"
                      >
                        이 아이디로 로그인하기
                      </button>
                      <button
                        type="button"
                        onClick={() => setFindType('password')}
                        className="w-full min-h-[44px] rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] text-[#51483F] text-xs font-medium"
                      >
                        비밀번호도 재설정할래요
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmResetPassword} className="space-y-4">
                    <div className="rounded-2xl bg-[#F0E7DB]/70 p-3.5 text-xs text-[#51483F] flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#829675] shrink-0" />
                      <span>
                        <strong>{verifiedAccount.loginId}</strong> 계정의 새 비밀번호를 설정합니다.
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[#51483F]">
                        새 비밀번호 (8자 이상)
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="새 비밀번호 입력"
                          className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                          className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6E6256]"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[#51483F]">
                        새 비밀번호 확인
                      </label>
                      <input
                        type="password"
                        value={newPasswordConfirm}
                        onChange={(e) => setNewPasswordConfirm(e.target.value)}
                        placeholder="새 비밀번호 한 번 더 입력"
                        className="w-full min-h-[48px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F]"
                      />
                    </div>

                    {findError && (
                      <p className="text-sm text-[#9c4c53] bg-[#EBCDD2]/45 px-4 py-3 rounded-2xl">
                        {findError}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full min-h-[50px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-[#51483F] font-semibold text-sm"
                    >
                      새 비밀번호 저장하기
                    </button>
                  </form>
                )
              ) : (
                <form onSubmit={handleSendVerificationEmail} className="space-y-4">
                  <p className="text-xs sm:text-sm text-[#6E6256] leading-relaxed">
                    가입 시 등록한 이름과 이메일을 입력하시면 이메일 인증 후{' '}
                    {findType === 'id' ? '아이디 확인' : '비밀번호 재설정'}을 진행할 수 있어요.
                  </p>

                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-[#51483F]">
                      이름
                    </label>
                    <input
                      type="text"
                      value={findName}
                      onChange={(e) => setFindName(e.target.value)}
                      disabled={codeSent}
                      placeholder="예: 서연"
                      className="w-full min-h-[48px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] disabled:opacity-65"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-[#51483F]">
                      가입 이메일 주소
                    </label>
                    <input
                      type="email"
                      value={findEmail}
                      onChange={(e) => setFindEmail(e.target.value)}
                      disabled={codeSent}
                      placeholder="example@email.com"
                      className="w-full min-h-[48px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] disabled:opacity-65"
                    />
                  </div>

                  {!codeSent ? (
                    <div className="space-y-2">
                      <button
                        type="submit"
                        className="w-full min-h-[50px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-[#51483F] font-semibold text-sm transition-colors"
                      >
                        이메일 인증번호 받기
                      </button>
                      {onSendFirebaseResetEmail && findType === 'password' && (
                        <button
                          type="button"
                          onClick={() => {
                            setFindError('');
                            setFirebaseResetMsg('');
                            if (!findEmail.trim()) {
                              setFindError('가입하신 이메일 주소를 입력해 주세요.');
                              return;
                            }
                            void onSendFirebaseResetEmail(findEmail.trim())
                              .then(() => {
                                setFirebaseResetMsg(
                                  `${findEmail.trim()} 주소로 Firebase 비밀번호 재설정 메일을 발송했어요.`
                                );
                              })
                              .catch((err) => {
                                setFindError(
                                  err instanceof Error
                                    ? err.message
                                    : '비밀번호 재설정 메일 발송에 실패했습니다.'
                                );
                              });
                          }}
                          className="w-full min-h-[46px] rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-xs font-semibold text-[#51483F]"
                        >
                          Firebase 비밀번호 재설정 메일 보내기
                        </button>
                      )}
                      {firebaseResetMsg && (
                        <p className="text-xs text-[#5B6D4F] bg-[#C3D3B5]/35 px-3.5 py-2.5 rounded-2xl">
                          {firebaseResetMsg}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-3xl bg-[#F0E7DB]/70 border border-[#E4DACD] p-4 space-y-3">
                      <div className="text-xs text-[#51483F] leading-relaxed">
                        <strong>{findEmail}</strong> 주소로 6자리 인증번호를 보냈어요.
                        <span className="block text-[#5B6D4F] mt-1 tabular-nums">
                          데모 체험 인증번호: {generatedCode}
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={verificationCode}
                          onChange={(e) => setVerificationCode(e.target.value)}
                          placeholder="인증번호 6자리 입력"
                          className="flex-1 min-h-[46px] px-3.5 rounded-2xl bg-white/90 border border-[#E4DACD] text-sm text-[#51483F] tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyCode}
                          className="min-h-[46px] px-4 rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-sm font-semibold text-[#51483F] whitespace-nowrap"
                        >
                          인증 확인
                        </button>
                      </div>
                    </div>
                  )}

                  {findError && (
                    <p
                      role="alert"
                      className="text-sm text-[#9c4c53] bg-[#EBCDD2]/45 px-4 py-3 rounded-2xl"
                    >
                      {findError}
                    </p>
                  )}
                </form>
              )}
            </div>
          )}

          <p className="text-center text-xs text-[#6E6256] pt-2">
            모먼트샨티가 처음이신가요?{' '}
            <button
              type="button"
              onClick={onGoSignup}
              className="font-semibold text-[#51483F] underline underline-offset-4"
            >
              3단계 회원가입
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
