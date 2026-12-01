# 모먼트샨티 (Moment Shanti)

> **나를 위한 순간, 평온을 만나다.**  
> 바쁜 현대인과 요가 초보자를 위한 AI 기반 개인 맞춤형 홈요가 · 실시간 자세 코칭 웹 애플리케이션

---

## 1. 주요 기능

- **Firebase Authentication 회원 인증**
  - 이메일/비밀번호 기반 회원가입, 로그인, 비밀번호 재설정 이메일 발송, 로그아웃 및 로그인 상태 유지
- **Firebase Firestore 개인별 데이터 동기화**
  - 회원 프로필(요가 경력, 유연성, 지병/통증 부위, 목표, 선호 강도, 접근성 설정) 저장
  - 한국 표준시(`Asia/Seoul`) 기준 일별 컨디션 체크 및 중복 없는 출석 달력(`D+N`) 관리
  - 수련 완료 기록, 요가 루틴, AI 자세 피드백 리포트 저장 및 다중 기기 동기화
- **Gemini AI 맞춤형 요가 루틴 추천 (`/api/routine/recommend`)**
  - 오늘의 기분, 근육통, 집중 부위, 가용 시간과 건강 안전 기준을 반영한 5단계(준비·본·호흡·휴식·마무리) 요가 루틴 생성
  - 어지러움, 급성 관절 통증, 감기 기운, 심한 근육통 등 위험 신호 감지 시 수련 중단 및 휴식 권고
- **실시간 카메라 & MediaPipe 관절점 추적 (`@mediapipe/tasks-vision`)**
  - 모바일(Android Chrome, iOS Safari) 및 PC 웹 브라우저 카메라 연동, 전·후면 전환, 카메라 없이 타이머/음성 가이드 모드 지원
  - 실제 감지된 관절 각도(무릎·고관절·팔꿈치·상체 기울기·움직임 안정성) 분석 및 한국어 음성 안내
- **Gemini AI 자세 일치 정확도 & 맞춤 피드백 (`/api/pose/analyze`)**
  - 촬영된 영상 스냅샷 + 실측 관절 데이터 + 검증된 요가 자세 기준을 결합한 초보자 맞춤 교정 피드백
  - 모든 AI API 엔드포인트는 **Firebase ID 토큰 검증**(`firebase-admin`)으로 인증된 사용자만 호출 가능

---

## 2. 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| 프런트엔드 | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons |
| 자세 인식 | `@mediapipe/tasks-vision` (`PoseLandmarker` WASM & Lite 모델 로컬 제공) |
| 인증 & DB | Firebase Authentication (이메일/비밀번호), Cloud Firestore |
| 백엔드 / API | Vercel Serverless Functions (`api/**/*.ts`) + Express (`server.ts`, 로컬 개발 및 Node 배포 겸용) |
| AI 엔진 | Google Gemini API (`@google/genai`, 서버 전용 `GEMINI_API_KEY` 보호) |
| 로컬 영상 임시 보관 | 브라우저 IndexedDB (`localVideoStore.ts`, 외부 서버 미업로드) |

---

## 3. 프로젝트 구조

```text
.
├── api/
│   ├── pose/analyze.ts          # Vercel 서버리스 API: AI 자세 분석 (Firebase ID 토큰 검증)
│   └── routine/recommend.ts     # Vercel 서버리스 API: AI 맞춤 루틴 추천 (Firebase ID 토큰 검증)
├── server/
│   ├── firebaseAuth.ts          # Firebase Admin ID 토큰 검증 유틸
│   ├── geminiService.ts         # Gemini API 연동 및 안전 필터 공용 로직
│   └── httpHelpers.ts           # Serverless/Node 요청 파싱 및 보안 헤더
├── public/
│   ├── mediapipe/               # MediaPipe WASM 및 pose_landmarker_lite.task 모델
│   └── videos/                  # 요가 동작 시범 영상 자산
├── src/
│   ├── assets/images/           # 요가 동작 참고 이미지
│   ├── components/              # 공통 UI 및 레이아웃 (AppShell, ErrorBoundary 등)
│   ├── data/                    # 검증된 요가 자세 DB 및 평가 기준
│   ├── screens/                 # 화면별 컴포넌트 (홈, 루틴, 카메라, 피드백, 기록, 프로필 등)
│   ├── services/                # Firebase 클라이언트, 카메라 가이드, 자세 분석, IndexedDB 영상 저장
│   └── utils/dateKst.ts         # 대한민국 표준시(Asia/Seoul) 날짜/달력 유틸
├── firebase-applet-config.json  # Firebase 웹 SDK 공개 설정 (프로젝트/DB ID)
├── firestore.rules              # 사용자 본인 데이터만 접근 가능한 Firestore 보안 규칙
├── server.ts                    # 로컬 개발(Vite 미들웨어) 및 Node 서버 실행 엔트리
├── vercel.json                  # Vercel SPA 라우팅, WASM MIME 헤더, API 타임아웃 설정
└── .env.example                 # 환경 변수 템플릿 (실제 키 미포함)
```

---

## 4. 로컬 개발 환경 실행 방법

### 4-1. 사전 준비
- Node.js **20 이상** (권장: Node 20 LTS 또는 22 LTS)
- Google Gemini API 키 ([Google AI Studio](https://aistudio.google.com/apikey)에서 발급)

### 4-2. 설치 및 환경 변수 설정
```bash
# 1. 패키지 설치
npm install

# 2. 환경 변수 파일 생성 (.env는 .gitignore에 포함되어 GitHub에 올라가지 않습니다)
cp .env.example .env
```

`.env` 파일을 열고 아래 값을 입력합니다:
```env
GEMINI_API_KEY="발급받은_실제_GEMINI_API_키"
FIREBASE_PROJECT_ID="sport-ai-makers-6a6ff"
APP_URL="http://localhost:3000"
```

### 4-3. 개발 서버 실행
```bash
npm run dev
```
실행 후 브라우저에서 `http://localhost:3000`으로 접속합니다.

---

## 5. GitHub 업로드 방법 (초보자용 단계별 안내)

> **보안 확인**: `.env`, `node_modules/`, `dist/`, `.vercel/`, 서비스 계정 키(`*serviceAccount*.json`)는 `.gitignore`에 등록되어 있으므로 절대 저장소에 올리지 마세요.

1. GitHub에서 새 저장소(Repository)를 생성합니다. (예: `moment-shanti`)
2. 프로젝트 루트 폴더에서 아래 명령어를 순서대로 실행합니다:
   ```bash
   git init
   git add .
   git status   # .env 파일이 포함되지 않았는지 반드시 확인하세요!
   git commit -m "chore: prepare Moment Shanti for production deployment"
   git branch -M main
   git remote add origin https://github.com/<본인_GitHub_아이디>/<저장소_이름>.git
   git push -u origin main
   ```

---

## 6. Vercel 배포 방법 (권장)

이 프로젝트는 `vercel.json`과 `api/**/*.ts` 서버리스 함수가 포함되어 있어 Vercel에 바로 배포할 수 있습니다.

1. [Vercel](https://vercel.com)에 로그인한 뒤 **Add New → Project**를 클릭합니다.
2. 방금 업로드한 GitHub 저장소를 선택해 **Import** 합니다.
3. **Framework Preset**이 `Vite`로 자동 감지되었는지 확인합니다.
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. **Environment Variables** 섹션을 열고 아래 환경 변수를 추가합니다:
   - `GEMINI_API_KEY`: Google Gemini API 실제 키 (필수)
   - `FIREBASE_PROJECT_ID`: `sport-ai-makers-6a6ff` (선택, 기본값 동일)
   - ⚠️ **`VITE_GEMINI_API_KEY`처럼 `VITE_` 접두사를 절대 붙이지 마세요.**
5. **Deploy** 버튼을 눌러 배포를 완료하고, 발급된 `https://<your-app>.vercel.app` 주소를 확인합니다.

---

## 7. Firebase Console 필수 설정 체크리스트

외부 배포 도메인(예: `https://moment-shanti.vercel.app`)에서 로그인과 DB 저장이 정상 작동하려면 [Firebase Console](https://console.firebase.google.com/)에서 프로젝트(`sport-ai-makers-6a6ff`)를 열고 아래 3가지를 반드시 확인하세요.

1. **Authentication → Sign-in method (로그인 방식 활성화)**
   - **이메일/비밀번호(Email/Password)** 공급자가 **사용 설정됨(Enabled)** 상태인지 확인합니다.
2. **Authentication → Settings → Authorized domains (승인된 도메인 추가)**
   - 로컬 테스트용 `localhost` 외에, Vercel에서 발급받은 실제 배포 도메인(예: `moment-shanti.vercel.app`, 커스텀 도메인 사용 시 해당 도메인 포함)을 **도메인 추가**에 등록합니다.
   - 승인된 도메인에 등록되지 않으면 배포 환경에서 인증 요청이 차단될 수 있습니다.
3. **Firestore Database → Rules (보안 규칙 배포 확인)**
   - 본 저장소의 `firestore.rules` 규칙이 프로젝트의 대상 데이터베이스(`ai-studio-momentshanti-526b8637-613c-4fa1-b5b2-b912ee7fee32`)에 배포되어 있는지 확인합니다.
   - `firestore.rules`는 로그인한 사용자(`request.auth.uid == userId`)만 자신의 프로필, 일별 컨디션/출석 로그, 수련 기록을 읽고 쓸 수 있도록 제한합니다.

---

## 8. 배포 전 확인 및 유의사항

- **HTTPS 환경 필수 (카메라 기능)**: 최신 Chrome·Safari·모바일 브라우저는 `https://` 또는 `localhost`에서만 카메라(`getUserMedia`) 접근을 허용합니다. Vercel 기본 도메인은 자동 HTTPS가 적용됩니다.
- **데모 계정과 AI 분석 API 인증**: 보안 정책상 `/api/routine/recommend` 및 `/api/pose/analyze`는 Firebase 로그인 토큰 검증을 거칩니다. AI 맞춤 추천과 자세 피드백을 사용하려면 **회원가입 또는 이메일 로그인**을 진행해 주세요.
- **촬영 영상 보관 안내**: 사용자가 촬영한 요가 영상 파일은 외부 클라우드 스토리지에 저장하지 않고 사용자 기기 브라우저(IndexedDB)에만 보관되며, Gemini AI 분석 시에는 대표 스냅샷 이미지와 관절 각도 데이터만 서버리스 함수를 통해 일회성 분석 후 폐기합니다.
- **비의료적 안내**: 본 앱의 자세 일치 정확도와 피드백은 참고용 수련 가이드이며, 의학적 진단이나 부상 예방을 보장하지 않습니다. 통증이나 어지러움이 느껴지면 즉시 동작을 중단하세요.

---

## 9. 검증 명령어

```bash
# TypeScript 타입 검사
npm run lint

# 프로덕션 번들 빌드 테스트 (dist/ 및 자산 복사 포함)
npm run build

# Firestore 보안 규칙 정적 검증
npm run lint:rules
```
