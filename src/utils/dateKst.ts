const SEOUL_TZ = 'Asia/Seoul';

/**
 * 대한민국 표준시(Asia/Seoul) 기준 YYYY-MM-DD 날짜 문자열 반환
 */
export function getKstDateString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: SEOUL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

/**
 * 대한민국 표준시(Asia/Seoul) 기준 YYYY년 M월 D일 요일 포맷 반환
 */
export function getKstDisplayDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: SEOUL_TZ,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(date);
}

/**
 * 대한민국 표준시(Asia/Seoul) 기준 현재 연/월 반환
 */
export function getKstYearMonth(date: Date = new Date()): {
  year: number;
  month: number; // 1~12
} {
  const [y, m] = getKstDateString(date).split('-').map(Number);
  return { year: y, month: m };
}

/**
 * 대한민국 표준시(Asia/Seoul) 기준 시각 문자열 반환 (예: 오전 09:30)
 */
export function getKstTimeLabel(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: SEOUL_TZ,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * 특정 연/월의 달력 셀 정보 생성
 */
export function getMonthCalendarMeta(year: number, month: number): {
  firstDayOfWeek: number; // 0(일) ~ 6(토)
  daysInMonth: number;
} {
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { firstDayOfWeek, daysInMonth };
}
