# Aligo – Specyfikacja Technologiczna i Środowiskowa

Niniejszy dokument przedstawia kompleksowy opis architektury, stosu technologicznego, bazy danych, usług chmurowych oraz środowiska uruchomieniowego aplikacji **Aligo – Connect for Good** (platformy współpracy NGO i Biznesu w obszarach CSR i ESG).

---

## 1. Przegląd Projektu

- **Nazwa aplikacji**: Aligo – Connect for Good
- **Opis**: Nowoczesna platforma cyfrowa ułatwiająca nawiązywanie partnerstw strategicznych, realizację projektów CSR/ESG, rozliczanie umów współpracy (CRM, sponsoring, wolontariat pracowniczy, darowizny, payroll) oraz generowanie certyfikatów i raportów rocznych.
- **Model działania**: Single Page Application (SPA) z reaktywną architekturą danych w czasie rzeczywistym (Cloud Firestore) oraz wsparciem sztucznej inteligencji (Google Gemini API).

---

## 2. Stos Technologiczny (Frontend & UI)

### 2.1. Rdzeń Aplikacji
- **Biblioteka UI**: **React 19** (`react` ^19.0.0, `react-dom` ^19.0.0)
  - Deklaratywny, komponentowy model tworzenia interfejsów oparty o nowoczesne React Hooks (`useState`, `useEffect`, `useContext`, `useMemo`, `useCallback`).
- **Język**: **TypeScript** (`~5.8.2`)
  - Ścisłe statyczne typowanie (`strict: true`), rozbudowane interfejsy domenowe (`UserProfile`, `Project`, `Application`, `Agreement`, `Badge`, `Review`) zdefiniowane w `src/types.ts`.
- **Narzędzie budowania (Bundler)**: **Vite 6** (`vite` ^6.2.0)
  - Szybki dev server wykorzystujący natywne moduły ES (ESM) i esbuild.
  - Zoptymalizowany proces minifikacji i bundle'owania pod kątem środowiska produkcyjnego (`vite build`).

### 2.2. Stylizacja i System Designu
- **Tailwind CSS v4** (`tailwindcss` ^4.1.14, `@tailwindcss/vite` ^4.1.14)
  - Nowa architektura Tailwind v4 z natywnym silnikiem kompilacji Vite (brak konieczności zewnętrznego pliku `postcss.config.js`).
  - Responsywne utility classes, spójna paleta barw dostosowana do sektorów NGO (błękity, zielenie) i biznesu (indygo, szarości, szmaragdy).
- **Zarządzanie klasami**:
  - `clsx` (^2.1.1) + `tailwind-merge` (^3.5.0) dla bezpiecznego łączenia i dynamicznego nadpisywania stylów.
  - `class-variance-authority` (CVA ^0.7.1) do wariantów komponentów UI.
- **Ikony**: **Lucide React** (`lucide-react` ^0.546.0)
  - Zestaw wektorowych, spójnych ikon SVG wspierających interfejs użytkownika.
- **Animacje**: **Motion** (`motion` ^12.23.24)
  - Płynne przejścia stanów, animowane wejścia modalne i mikromoduły gamifikacji.

### 2.3. Wizualizacja Danych & Wykresy
- **Recharts** (`recharts` ^3.8.1)
  - Interaktywne wykresy słupkowe i kołowe do prezentacji wpływu CSR (środowisko, społeczeństwo, relacje pracownicze) oraz statystyk zrealizowanych projektów.

### 2.4. Internacjonalizacja (i18n)
- **Autorski moduł dwujęzyczności**: `LanguageContext` (`src/contexts/LanguageContext.tsx`)
  - Obsługa języka polskiego (`pl`) oraz angielskiego (`en`).
  - Natywne przełączanie języka w locie w nagłówku aplikacji bez przeładowywania strony.
  - Funkcja translacyjna `t(key, plFallback, enFallback)`.

---

## 3. Backend, Baza Danych i Chmura (BaaS & API)

### 3.1. Firebase & Google Cloud Platform
- **Firebase SDK**: `firebase` (^12.11.0)
- **Baza danych**: **Cloud Firestore**
  - Baza dokumentowo-kolekcyjna (NoSQL) w Google Cloud z subskrypcją zmian w czasie rzeczywistym (`onSnapshot`).
  - ID instancji bazy: `ai-studio-5c89ce99-d7c4-46d1-a5c0-df18ce1d808f`
  - Projekt GCP: `aligo-495418`
- **Kolekcje Firestore**:
  - `users` – profile organizacji (NGO, Biznes) z metadanymi, wskaźnikami aktywności, odznakami i danymi kontaktowymi.
  - `projects` – inicjatywy społeczne publikowane przez NGO (tytuł, opis, kategoria, budżet, cele, terminy, wersje dwujęzyczne).
  - `offers` – oferty wsparcia składane przez firmy (budżet, wolontariat, sponsoring).
  - `applications` – zgłoszenia i aplikacje do projektów.
  - `agreements` – zawarte porozumienia i umowy o współpracy (CRM, sponsoring, itp.).
  - `messages` – wewnętrzny komunikator / czat między partnerami.
  - `reviews` – referencje, oceny i opinie po zakończeniu wspólnych działań.
  - `system_notifications` – powiadomienia systemowe.
- **Uwierzytelnianie**: **Firebase Authentication**
  - Obsługa sesji użytkownika, logowanie za pomocą Google Sign-In oraz mechanizm bezpiecznego przełączania ról demo/testowych.
- **Reguły bezpieczeństwa**: `firestore.rules`
  - Kontrola dostępu oparta na tożsamości użytkownika (`request.auth != null`) oraz weryfikacji właściciela zasobów (`resource.data.ownerId == request.auth.uid`).

### 3.2. Sztuczna Inteligencja (AI)
- **SDK**: `@google/genai` (^1.29.0)
  - Oficjalna biblioteka klienta Google Gemini.
  - Użycie modeli Gemini (np. `gemini-2.5-flash`) do automatycznego generowania opisów projektów CSR, streszczeń raportów rocznych, dopasowywania partnerów (smart matching) oraz analizy zgodności celów statutowych NGO z profilem ESG firmy.

---

## 4. Środowisko Uruchomieniowe & Deweloperskie

- **System operacyjny**: Linux x86_64 (środowisko kontenerowe Google Cloud Run)
- **Node.js**: Wersja LTS (v20+)
- **Port deweloperski**: `3000` (zbindowany pod `0.0.0.0:3000`)
- **Serwer deweloperski**: `npm run dev` (`vite --port=3000 --host=0.0.0.0`)
- **Skrypty NPM (`package.json`)**:
  - `npm run dev` – Uruchomienie lokalnego serwera deweloperskiego.
  - `npm run build` – Kompilacja i budowanie wersji produkcyjnej do katalogu `dist/`.
  - `npm run preview` – Podgląd skompilowanej wersji produkcyjnej.
  - `npm run lint` – Weryfikacja statyczna typów za pomocą `tsc --noEmit`.
  - `npm run clean` – Usunięcie artefaktów budowania (`rm -rf dist`).

---

## 5. Zmienne Środowiskowe i Konfiguracja

Plik konfiguracyjny `.env.example` oraz pliki konfiguracyjne projektu:

| Nazwa / Plik | Przeznaczenie |
| :--- | :--- |
| `firebase-applet-config.json` | Konfiguracja klienta Firebase (`projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`, `oAuthClientId`) |
| `GEMINI_API_KEY` | Klucz dostępowy do Google Gemini API wstrzykiwany bezpiecznie przez środowisko |
| `DISABLE_HMR` | Kontrola przeładowań kodu (Hot Module Replacement) w kontenerze AI Studio |
| `vite.config.ts` | Konfiguracja wtyczek Vite (`@tailwindcss/vite`, `@vitejs/plugin-react`), aliasów ścieżek (`@/`) oraz zmiennych process.env |
| `tsconfig.json` | Konfiguracja kompilatora TypeScript (ESNext, React-JSX, Bundler module resolution) |

---

## 6. Struktura Katalogów Projektu

```text
/
├── index.html                  # Główny plik wejściowy HTML aplikacji
├── metadata.json               # Metadane aplikacji AI Studio (nazwa, uprawnienia)
├── package.json                # Zależności i skrypty projektu
├── tsconfig.json               # Konfiguracja kompilatora TypeScript
├── vite.config.ts              # Konfiguracja środowiska Vite i Tailwind CSS
├── firestore.rules             # Reguły bezpieczeństwa bazy danych Cloud Firestore
├── firebase-applet-config.json # Parametry połączeniowe Firebase
├── TECHNOLOGIA_I_SRODOWISKO.md # Niniejsza dokumentacja technologiczna
└── src/
    ├── main.tsx                # Główny punkt startowy aplikacji React
    ├── App.tsx                 # Główny komponent z routingiem i logiką nawigacji
    ├── types.ts                # Definicje typów danych TypeScript (Data Models)
    ├── index.css               # Globalne style i dyrektywa @import "tailwindcss"
    ├── contexts/
    │   ├── AuthContext.tsx     # Kontekst uwierzytelniania i sesji użytkownika
    │   └── LanguageContext.tsx # Kontekst dwujęzyczności (PL / EN)
    ├── lib/
    │   ├── firebase.ts         # Inicjalizacja Firebase Auth i Cloud Firestore
    │   └── gemini.ts           # Integracja z Google GenAI SDK (Gemini)
    └── components/
        ├── Navigation.tsx      # Pasek nawigacyjny z przełącznikiem ról i języka
        ├── ProjectCard.tsx     # Karta projektu ze wskaźnikami i kategoriami
        ├── ProjectModal.tsx    # Modal szczegółów projektu i składania ofert
        ├── AnnualReport.tsx    # Generator rocznych raportów CSR / ESG z eksportem
        ├── CSRImpactChart.tsx  # Wykresy słupkowe wymiarów CSR (środowisko, społeczeństwo, ludzie)
        ├── Gamification.tsx    # System odznak, poziomów i wskaźników zaangażowania
        ├── BadgeDetailCard.tsx # Szczegółowe karty odznak partnerskich
        └── ui/                 # Reużywalne komponenty interfejsu (przyciski, badge)
```

---

## 7. Podsumowanie Architektoniczne

Architektura **Aligo** została zaprojektowana w standardzie **Cloud-Native / Serverless First**:
1. **Zero-Latency State Updates**: Dzięki bezpośredniemu połączeniu z Cloud Firestore za pośrednictwem Firebase Web SDK, zmiany statusów projektów, nowe oferty i wiadomości synchronizują się natychmiastowo.
2. **Bezpieczeństwo**: Bezpieczeństwo danych na poziomie bazy jest egzekwowane przez natywne reguły Firestore (`firestore.rules`), a autentykacja wspiera standard OAuth2 / Google Identity.
3. **Wydajność**: Vite 6 oraz Tailwind CSS v4 gwarantują minimalny rozmiar wynikowego pakietu JS/CSS, natychmiastowe ładowanie i pełną responsywność (Mobile / Tablet / Desktop).
4. **Wielojęzyczność**: Pełne wsparcie dla rynku polskiego i międzynarodowego (PL/EN).
