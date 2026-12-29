export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocument {
  title: string;
  subtitle: string;
  effectiveDateLabel: string;
  effectiveDate: string;
  controllerNote: string;
  sections: LegalSection[];
}

export const PRIVACY_POLICY: Record<'pl' | 'en', LegalDocument> = {
  pl: {
    title: 'Polityka prywatności platformy Aligo',
    subtitle:
      'Informacja o przetwarzaniu danych osobowych zgodnie z RODO (rozporządzenie UE 2016/679), polską ustawą o ochronie danych osobowych oraz Prawem komunikacji elektronicznej.',
    effectiveDateLabel: 'Wersja obowiązująca od:',
    effectiveDate: '28 grudnia 2026 r.',
    controllerNote:
      'Administratorem danych osobowych jest Fundacja D-ARKA z siedzibą pod adresem Ogrodniki 10E, 82-316 Milejewo, wpisana do rejestru stowarzyszeń KRS pod numerem 0000874086.',
    sections: [
      {
        id: 'administrator',
        heading: '1. Administrator danych i kontakt',
        paragraphs: [
          'Administratorem Twoich danych osobowych zbieranych za pośrednictwem platformy Aligo jest Fundacja D-ARKA (Ogrodniki 10E, 82-316 Milejewo, KRS: 0000874086).',
          'W sprawach dotyczących ochrony danych osobowych oraz realizacji swoich praw możesz skontaktować się bezpośrednio drogą elektroniczną pod adresem dariusz@d-arka.pl lub pisemnie na adres siedziby Fundacji. Nie powołaliśmy Inspektora Ochrony Danych, dlatego wszelkie pytania obsługuje bezpośrednio zespół administratora.',
        ],
      },
      {
        id: 'zakres-danych',
        heading: '2. Jakie dane przetwarzamy i skąd je mamy',
        paragraphs: [
          'Dane otrzymujemy bezpośrednio od Ciebie podczas logowania przez konto Google, uzupełniania profilu organizacji, prowadzenia projektów oraz wysyłania wiadomości w formularzu kontaktowym. Ze względu na podział dostępu w bazie danych rozdzielamy dane kontaktowe osoby reprezentującej podmiot od danych widocznych dla partnerów.',
        ],
        bullets: [
          'Konto i prywatny profil użytkownika: identyfikator konta (UID), adres e-mail, numer telefonu, imię i nazwisko osoby kontaktowej, rola w systemie (NGO, Biznes lub Administrator) oraz zgoda na komunikację.',
          'Karta organizacji widoczna dla zalogowanych partnerów: nazwa podmiotu, numer NIP, adres siedziby (ulica, numer domu lub lokalu, kod pocztowy, miejscowość), imię i nazwisko reprezentanta, branże lub obszary działania, data założenia lub rozpoczęcia aktywności społecznej oraz status weryfikacji w Aligo. W tej karcie nie publikujemy prywatnego adresu e-mail ani numeru telefonu.',
          'Dane projektowe i współpraca: publikowane opisy projektów społecznych, szacowane budżety, terminy realizacji, składane oferty wsparcia (kwota, forma, notatka), wiadomości na czacie projektowym, zapisana historia wygenerowanych wzorów umów oraz powiadomienia systemowe.',
          'Formularz kontaktowy: imię i nazwisko lub nazwa podmiotu, adres e-mail, opcjonalny temat oraz treść zapytania.',
          'Tryb Demo: podczas korzystania z podglądu Demo dane testowe pozostają wyłącznie w pamięci przeglądarki i nie są zapisywane w produkcyjnej bazie danych.',
        ],
      },
      {
        id: 'cele-podstawy',
        heading: '3. Cele i podstawy prawne przetwarzania',
        paragraphs: [
          'Przetwarzamy dane osobowe tylko w zakresie potrzebnym do działania platformy i wywiązania się z obowiązków prawnych:',
        ],
        bullets: [
          'Rejestracja konta, udostępnienie panelu NGO i Biznesu, publikowanie projektów, obsługa czatu, ofert wsparcia oraz generowanie wzorów umów: art. 6 ust. 1 lit. b RODO (wykonanie umowy o świadczenie usług drogą elektroniczną zawartej poprzez akceptację Regulaminu).',
          'Weryfikacja wiarygodności organizacji (sprawdzenie sumy kontrolnej NIP i weryfikacja ręczna przez administratora), zapewnienie bezpieczeństwa technicznego platformy, zapobieganie nadużyciom oraz dochodzenie lub obrona przed roszczeniami: art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes Administratora).',
          'Obsługa pytań przesłanych przez formularz kontaktowy lub e-mail: art. 6 ust. 1 lit. f RODO (udzielenie odpowiedzi i prowadzenie korespondencji) lub art. 6 ust. 1 lit. b RODO, jeżeli zapytanie zmierza do zawarcia lub wykonania umowy.',
          'Rozpatrywanie zgłoszeń dotyczących treści bezprawnych na podstawie Aktu o usługach cyfrowych (DSA) oraz wypełnianie obowiązków rachunkowych lub archiwizacyjnych: art. 6 ust. 1 lit. c RODO (obowiązek prawny Administratora).',
          'Dobrowolne zgody komunikacyjne lub opcjonalne dane rozszerzone w profilu: art. 6 ust. 1 lit. a RODO (zgoda, którą możesz wycofać w dowolnej chwili).',
        ],
      },
      {
        id: 'odbiorcy-transfer',
        heading: '4. Odbiorcy danych i przekazywanie poza EOG',
        paragraphs: [
          'Dostęp do prywatnych profili i wiadomości z formularza kontaktowego mają wyłącznie upoważnieni przedstawiciele Fundacji D-ARKA. Inni zalogowani użytkownicy platformy widzą jedynie kartę organizacji (bez telefonu i adresu e-mail), publiczne opisy projektów oraz wiadomości i oferty w projektach, w których uczestniczą.',
          'Platforma korzysta z infrastruktury chmurowej Google Cloud i usług Firebase (uwierzytelnianie Google oraz baza Cloud Firestore), dostarczanych przez Google Ireland Limited oraz Google LLC. W związku z architekturą usług Google dane mogą być przetwarzane poza Europejskim Obszarem Gospodarczym. W takich przypadkach podstawą transferu są standardowe klauzule umowne zatwierdzone przez Komisję Europejską oraz uczestnictwo Google LLC w programie Data Privacy Framework (art. 45 i 46 RODO).',
          'Nie sprzedajemy danych osobowych i nie przekazujemy ich podmiotom trzecim w celach reklamowych.',
        ],
      },
      {
        id: 'okres-przechowywania',
        heading: '5. Jak długo przechowujemy dane',
        paragraphs: [
          'Dane konta i profilu przechowujemy przez czas korzystania z platformy. Po usunięciu konta możemy zachować niezbędne informacje o zawartych umowach o świadczenie usług, rozliczeniach lub postępowaniach reklamacyjnych do upływu ustawowych terminów przedawnienia roszczeń (co do zasady 3 lata w relacjach związanych z działalnością gospodarczą lub zawodową oraz 6 lat w pozostałych sprawach cywilnych, zgodnie z art. 118 Kodeksu cywilnego).',
          'Wiadomości z formularza kontaktowego przechowujemy przez okres potrzebny do załatwienia sprawy, a następnie nie dłużej niż przez 12 miesięcy od zakończenia korespondencji, chyba że dłuższe przechowywanie wynika z obrony przed roszczeniami.',
          'Wpisy na czacie projektowym oraz treść i dane zapisanych umów pozostają w historii projektu do czasu jego usunięcia przez właściciela lub administratora albo do zamknięcia konta.',
        ],
      },
      {
        id: 'prawa-uzytkownika',
        heading: '6. Twoje prawa wynikające z RODO',
        paragraphs: [
          'W związku z przetwarzaniem danych osobowych przysługuje Ci prawo do:',
        ],
        bullets: [
          'dostępu do swoich danych oraz otrzymania ich kopii (art. 15 RODO),',
          'sprostowania danych nieprawidłowych lub uzupełnienia niekompletnych (art. 16 RODO),',
          'usunięcia danych w przypadkach przewidzianych prawem (art. 17 RODO),',
          'ograniczenia przetwarzania (art. 18 RODO),',
          'przenoszenia danych dostarczonych na podstawie umowy lub zgody w formacie nadającym się do odczytu maszynowego (art. 20 RODO),',
          'wniesienia sprzeciwu wobec przetwarzania opartego na uzasadnionym interesie Administratora z przyczyn związanych z Twoją szczególną sytuacją (art. 21 RODO),',
          'cofnięcia wyrażonej zgody w dowolnym momencie bez wpływu na zgodność z prawem wcześniejszego przetwarzania (art. 7 ust. 3 RODO).',
        ],
      },
      {
        id: 'skarga-uodo',
        heading: '7. Skarga do organu nadzorczego i dobrowolność danych',
        paragraphs: [
          'Jeżeli uznasz, że przetwarzanie narusza przepisy RODO, możesz wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stanisława Moniuszki 1A, 00-014 Warszawa, uodo.gov.pl).',
          'Podanie danych podstawowych przy rejestracji i uzupełnianiu profilu jest dobrowolne, lecz konieczne do założenia konta, przejścia weryfikacji organizacji i korzystania ze współpracy projektowej. Brak podania danych w formularzu kontaktowym uniemożliwia wysłanie zapytania. Na platformie nie stosujemy zautomatyzowanego podejmowania decyzji wywołującego skutki prawne w rozumieniu art. 22 RODO.',
        ],
      },
      {
        id: 'cookies-pke',
        heading: '8. Pamięć przeglądarki i pliki cookies (art. 399–400 PKE)',
        paragraphs: [
          'Zgodnie z art. 399 i art. 400 ustawy z dnia 12 lipca 2024 r. Prawo komunikacji elektronicznej (PKE), przechowywanie informacji w urządzeniu końcowym użytkownika bez uprzedniej zgody jest dopuszczalne wyłącznie wtedy, gdy jest to konieczne do świadczenia usługi wyraźnie zamówionej przez użytkownika.',
          'Aligo nie wykorzystuje reklamowych plików cookies ani narzędzi śledzących do profilowania marketingowego. W pamięci lokalnej przeglądarki (localStorage / IndexedDB) zapisujemy wyłącznie dane techniczne niezbędne do działania serwisu:',
        ],
        bullets: [
          'aligo_language: zapamiętuje wybrany język interfejsu (polski lub angielski),',
          'aligo_demo_role: tymczasowo przechowuje wybraną rolę (NGO lub Biznes) w trybie podglądu Demo,',
          'dane sesji Firebase Authentication: utrzymują bezpieczne logowanie użytkownika w przeglądarce.',
        ],
      },
    ],
  },
  en: {
    title: 'Aligo Platform Privacy Policy',
    subtitle:
      'Personal data notice prepared under the EU General Data Protection Regulation (GDPR 2016/679), the Polish Data Protection Act, and the Polish Electronic Communications Law (PKE).',
    effectiveDateLabel: 'Effective from:',
    effectiveDate: 'December 28, 2026',
    controllerNote:
      'The data controller is Fundacja D-ARKA, registered at Ogrodniki 10E, 82-316 Milejewo, Poland (National Court Register KRS: 0000874086).',
    sections: [
      {
        id: 'administrator',
        heading: '1. Data Controller and Contact',
        paragraphs: [
          'The controller of personal data processed through the Aligo platform is Fundacja D-ARKA (Ogrodniki 10E, 82-316 Milejewo, Poland, KRS: 0000874086).',
          'For any questions about personal data or to exercise your GDPR rights, write to dariusz@d-arka.pl or send correspondence to the Foundation address above. Fundacja D-ARKA has not appointed a Data Protection Officer; privacy requests are handled directly by the controller team.',
        ],
      },
      {
        id: 'zakres-danych',
        heading: '2. Categories of Data We Process',
        paragraphs: [
          'We process data you provide when signing in with Google, completing an organization profile, managing social projects, or submitting the contact form. Private contact details are isolated in the user document and separated from partner-visible organization cards.',
        ],
        bullets: [
          'Account and private profile: user ID (UID), email address, phone number, contact person first and last name, platform role (NGO, Business, or Admin), and communication preference.',
          'Partner-visible organization card: organization name, Polish Tax ID (NIP), registered address (street, building number, postal code, city), representative name, industry tags, founding or CSR start date, and Aligo verification badge status. Private email addresses and phone numbers are never stored in this public card.',
          'Projects and collaboration records: project descriptions, budgets, deadlines, business support offers (amount, support type, notes), project chat messages, saved contract text and history metadata, and in-app activity notifications.',
          'Contact form inquiries: sender name, email address, optional subject, and message text.',
          'Demo Mode: interactive demo previews run locally in your browser without writing personal data to the production database.',
        ],
      },
      {
        id: 'cele-podstawy',
        heading: '3. Purposes and Legal Bases',
        paragraphs: [
          'We process personal data only where a specific legal basis under Article 6(1) GDPR applies:',
        ],
        bullets: [
          'Account creation, NGO and Business dashboards, project publishing, project chat, support offers, and contract template generation: Article 6(1)(b) GDPR (performance of the electronic services agreement under the Terms of Service).',
          'Organization verification (Polish NIP checksum checks and manual admin approval), platform security, abuse prevention, and establishing or defending legal claims: Article 6(1)(f) GDPR (legitimate interest of the controller).',
          'Handling messages sent through the contact form or email: Article 6(1)(f) GDPR (responding to inquiries) or Article 6(1)(b) GDPR when related to entering into cooperation.',
          'Handling Digital Services Act (DSA) notices on unlawful content and statutory accounting or archiving duties: Article 6(1)(c) GDPR (legal obligation).',
          'Optional communication consent or voluntary extended profile fields: Article 6(1)(a) GDPR (consent, which may be withdrawn at any time).',
        ],
      },
      {
        id: 'odbiorcy-transfer',
        heading: '4. Recipients and International Transfers',
        paragraphs: [
          'Private user records and contact inbox messages are accessible only to authorized administrators of Fundacja D-ARKA. Other signed-in users can view only partner organization cards (excluding email and phone), published projects, and chat or offer details for projects they participate in.',
          'Aligo runs on Google Cloud and Firebase services (Authentication and Cloud Firestore) provided by Google Ireland Limited and Google LLC. Because Google operates global cloud infrastructure, data may be processed outside the European Economic Area. Such transfers rely on European Commission Standard Contractual Clauses and Google LLC certification under the EU-US Data Privacy Framework (Articles 45 and 46 GDPR).',
          'We do not sell personal data or share it with third parties for advertising.',
        ],
      },
      {
        id: 'okres-przechowywania',
        heading: '5. Retention Periods',
        paragraphs: [
          'Account and profile records are retained for as long as the account remains active. Following account closure, records needed to document service delivery or handle potential disputes are kept until statutory limitation periods expire (typically 3 years for claims connected with business or professional activity and 6 years otherwise under Article 118 of the Polish Civil Code).',
          'Contact inquiries are kept until resolved and for up to 12 months after correspondence ends, unless required longer to defend legal claims.',
          'Project chat messages and contract history records stay with the project until the project is deleted or the account is closed.',
        ],
      },
      {
        id: 'prawa-uzytkownika',
        heading: '6. Your Rights Under GDPR',
        paragraphs: [
          'Subject to statutory conditions, you have the right to:',
        ],
        bullets: [
          'access your personal data and obtain a copy (Article 15 GDPR),',
          'rectify inaccurate data or complete missing entries (Article 16 GDPR),',
          'request erasure of data ("right to be forgotten", Article 17 GDPR),',
          'restrict processing (Article 18 GDPR),',
          'receive data provided under contract or consent in a machine-readable format (Article 20 GDPR),',
          'object to processing based on legitimate interest on grounds relating to your particular situation (Article 21 GDPR),',
          'withdraw consent at any time without affecting prior lawful processing (Article 7(3) GDPR).',
        ],
      },
      {
        id: 'skarga-uodo',
        heading: '7. Supervisory Authority and Automated Decisions',
        paragraphs: [
          'If you believe personal data processing violates GDPR, you may lodge a complaint with the President of the Personal Data Protection Office in Poland (Prezes Urzędu Ochrony Danych Osobowych, ul. Stanisława Moniuszki 1A, 00-014 Warszawa, uodo.gov.pl).',
          'Providing basic account details is voluntary, though necessary to register, pass organization verification, and use collaboration tools. Aligo does not perform automated decision-making or profiling producing legal effects within the meaning of Article 22 GDPR.',
        ],
      },
      {
        id: 'cookies-pke',
        heading: '8. Browser Storage and Cookies (Articles 399–400 Polish PKE)',
        paragraphs: [
          'Under Articles 399 and 400 of the Polish Electronic Communications Law of 12 July 2024 (PKE), storing information on a user device without prior consent is permitted only when strictly necessary to deliver a service explicitly requested by the user.',
          'Aligo does not use advertising cookies or cross-site marketing trackers. Local browser storage (localStorage / IndexedDB) stores strictly technical state:',
        ],
        bullets: [
          'aligo_language: remembers your selected interface language (Polish or English),',
          'aligo_demo_role: temporarily stores your active role when previewing Demo Mode,',
          'Firebase Authentication session entries: maintain signed-in authentication securely in your browser.',
        ],
      },
    ],
  },
};

export const TERMS_OF_SERVICE: Record<'pl' | 'en', LegalDocument> = {
  pl: {
    title: 'Regulamin świadczenia usług platformy Aligo',
    subtitle:
      'Zasady korzystania z platformy zgodnie z ustawą o świadczeniu usług drogą elektroniczną, Kodeksem cywilnym oraz Aktem o usługach cyfrowych (DSA).',
    effectiveDateLabel: 'Wersja obowiązująca od:',
    effectiveDate: '28 grudnia 2026 r.',
    controllerNote:
      'Usługodawcą i operatorem platformy Aligo jest Fundacja D-ARKA, Ogrodniki 10E, 82-316 Milejewo, KRS: 0000874086, kontakt: dariusz@d-arka.pl.',
    sections: [
      {
        id: 'postanowienia-ogolne',
        heading: '§ 1. Postanowienia ogólne i definicje',
        paragraphs: [
          'Niniejszy Regulamin określa zasady korzystania z platformy internetowej Aligo prowadzonej przez Fundację D-ARKA (Ogrodniki 10E, 82-316 Milejewo, KRS: 0000874086), działającej jako usługodawca w rozumieniu ustawy z dnia 18 lipca 2002 r. o świadczeniu usług drogą elektroniczną.',
          'Platforma jest przeznaczona dla podmiotów prawnych i jednostek organizacyjnych: organizacji pozarządowych (NGO), fundacji, stowarzyszeń oraz przedsiębiorców i firm realizujących działania z zakresu społecznej odpowiedzialności biznesu (CSR). Osoby działające w imieniu tych podmiotów oświadczają, że posiadają stosowne umocowanie do ich reprezentacji.',
          'Korzystanie z podstawowych funkcji platformy Aligo jest bezpłatne.',
        ],
      },
      {
        id: 'wymagania-techniczne',
        heading: '§ 2. Wymagania techniczne i rodzaje usług',
        paragraphs: [
          'Do prawidłowego korzystania z platformy potrzebne są urządzenie z dostępem do Internetu, aktualna przeglądarka internetowa z włączoną obsługą JavaScript oraz aktywne konto Google ze zweryfikowanym adresem e-mail (do logowania produkcyjnego).',
          'W ramach platformy Usługodawca świadczy drogą elektroniczną następujące usługi:',
        ],
        bullets: [
          'utworzenie i prowadzenie konta organizacji (NGO lub Biznes) wraz z profilem wiarygodności i odznakami aktywności,',
          'publikowanie projektów społecznych przez organizacje NGO wraz z budżetami, harmonogramem oraz celami,',
          'przeglądanie projektów, składanie ofert wsparcia (finansowego, rzeczowego, wolontariatu lub mieszanego) oraz wycofywanie zgłoszonego zainteresowania,',
          'komunikację pomiędzy uczestnikami projektu za pomocą czatu projektowego i powiadomień systemowych,',
          'generowanie edytowalnych wzorów umów partnerskich NGO–Biznes oraz zapisywanie treści i informacji o umowach w historii projektu,',
          'przygotowywanie podsumowań rocznych i szacunków CSR (ISO 26000) oraz podgląd platformy w trybie Demo.',
        ],
      },
      {
        id: 'rejestracja-weryfikacja',
        heading: '§ 3. Rejestracja konta i weryfikacja organizacji (NIP)',
        paragraphs: [
          'Zawarcie umowy o świadczenie usług drogą elektroniczną następuje z chwilą pierwszego zalogowania się użytkownika przez konto Google oraz akceptacji zasad Regulaminu. Użytkownik zobowiązuje się do podawania prawdziwych i aktualnych danych rejestrowych, w tym poprawnego 10-cyfrowego numeru NIP.',
          'Po uzupełnieniu profilu dane podmiotu mogą zostać poddane weryfikacji. System automatycznie sprawdza sumę kontrolną numeru NIP, a administrator Aligo może przyznać, zawiesić lub odrzucić status weryfikacji organizacji na podstawie zgodności danych rejestrowych.',
          'Administrator zastrzega sobie prawo do odmowy weryfikacji lub zablokowania konta w przypadku podania fałszywego numeru NIP, podszywania się pod inny podmiot lub naruszenia postanowień Regulaminu.',
        ],
      },
      {
        id: 'zasady-wspolpracy-umowy',
        heading: '§ 4. Projekty, oferty wsparcia i wzory umów',
        paragraphs: [
          'Organizacja NGO odpowiada za rzetelność publikowanych założeń projektu, planowanego budżetu, efektów społecznych oraz posiadanie praw do ewentualnie zamieszczanych adresów grafik.',
          'Złożenie oferty wsparcia lub potwierdzenie partnerstwa na platformie ma charakter deklaracji współpracy organizacyjnej. Wygenerowane w systemie Aligo dokumenty stanowią wyłącznie pomocnicze wzory umów między stronami.',
          'Fundacja D-ARKA nie jest stroną umów darowizny, sponsoringu, wolontariatu ani innych porozumień zawieranych między NGO a partnerem biznesowym i nie odpowiada za należyte wykonanie tych umów ani rozliczenia finansowe lub podatkowe pomiędzy użytkownikami.',
        ],
      },
      {
        id: 'tresci-bezprawne-dsa',
        heading: '§ 5. Zakaz treści bezprawnych i procedury DSA',
        paragraphs: [
          'Zgodnie z art. 8 ust. 3 pkt 2 lit. b ustawy o świadczeniu usług drogą elektroniczną oraz rozporządzeniem (UE) 2022/2065 (Akt o usługach cyfrowych, DSA), zabronione jest dostarczanie na platformę treści o charakterze bezprawnym, w tym treści naruszających prawa osób trzecich, dóbr osobistych, praw autorskich lub zawierających fałszywe dane identyfikacyjne.',
          'Każda osoba może zgłosić podejrzenie występowania treści bezprawnych lub naruszających Regulamin poprzez formularz kontaktowy (/contact) albo wiadomość e-mail na adres dariusz@d-arka.pl, wskazując konkretny projekt lub konto oraz uzasadnienie zgłoszenia.',
          'Usługodawca potwierdza otrzymanie zgłoszenia (jeśli zgłaszający podał adres zwrotny), rozpatruje je bez zbędnej zwłoki oraz informuje autora treści i zgłaszającego o podjętej decyzji wraz z uzasadnieniem. W przypadku usunięcia projektu, zawieszenia widoczności lub zablokowania konta, użytkownik ma prawo złożyć odwołanie na adres dariusz@d-arka.pl w terminie 14 dni od otrzymania decyzji.',
        ],
      },
      {
        id: 'odpowiedzialnosc-reklamacje',
        heading: '§ 6. Odpowiedzialność, przerwy techniczne i reklamacje',
        paragraphs: [
          'Fundacja D-ARKA dokłada starań, aby platforma działała w sposób ciągły i bezpieczny, zastrzega jednak możliwość czasowych przerw konserwacyjnych lub modernizacyjnych. W granicach dopuszczalnych przez prawo polskie Usługodawca nie ponosi odpowiedzialności za skutki działań lub zaniechań użytkowników oraz za szkody wynikłe z podania nieprawdziwych danych przez uczestników.',
          'Reklamacje dotyczące działania platformy można zgłaszać elektronicznie na adres dariusz@d-arka.pl lub przez formularz kontaktowy, podając dane konta i opis nieprawidłowości. Usługodawca rozpatruje reklamację w terminie 14 dni kalendarzowych od jej otrzymania i przekazuje odpowiedź na wskazany adres e-mail.',
        ],
      },
      {
        id: 'rozwiazanie-zmiany',
        heading: '§ 7. Rozwiązanie umowy, zmiany Regulaminu i prawo właściwe',
        paragraphs: [
          'Użytkownik może w każdej chwili zaprzestać korzystania z platformy i zażądać usunięcia swojego konta, wysyłając dyspozycję na adres dariusz@d-arka.pl. Usługodawca może rozwiązać umowę ze skutkiem natychmiastowym w razie rażącego lub powtarzającego się naruszenia Regulaminu po uprzednim wezwaniu do usunięcia naruszeń (chyba że charakter naruszenia wymaga niezwłocznej blokady).',
          'Usługodawca może zmienić Regulamin z ważnych przyczyn prawnych, organizacyjnych lub technologicznych (np. zmiany przepisów prawa lub wdrożenia nowych funkcji platformy), informując użytkowników z co najmniej 14-dniowym wyprzedzeniem w serwisie.',
          'Regulamin podlega prawu polskiemu. Spory wynikłe ze świadczenia usług między Usługodawcą a podmiotami niebędącymi konsumentami rozstrzyga sąd właściwy miejscowo dla siedziby Fundacji D-ARKA.',
        ],
      },
    ],
  },
  en: {
    title: 'Aligo Platform Terms of Service',
    subtitle:
      'Rules governing electronic services on Aligo under the Polish Act on Provision of Electronic Services, the Polish Civil Code, and the EU Digital Services Act (DSA).',
    effectiveDateLabel: 'Effective from:',
    effectiveDate: 'December 28, 2026',
    controllerNote:
      'Service provider and operator: Fundacja D-ARKA, Ogrodniki 10E, 82-316 Milejewo, Poland (KRS: 0000874086), contact: dariusz@d-arka.pl.',
    sections: [
      {
        id: 'postanowienia-ogolne',
        heading: '§ 1. General Provisions',
        paragraphs: [
          'These Terms of Service govern access to and use of the Aligo web platform operated by Fundacja D-ARKA (Ogrodniki 10E, 82-316 Milejewo, Poland, KRS: 0000874086), acting as an electronic service provider under the Polish Act of 18 July 2002 on Provision of Electronic Services.',
          'Aligo is intended for organizations and business entities: non-governmental organizations (NGOs), foundations, associations, and companies engaging in corporate social responsibility (CSR). Individuals creating or managing accounts confirm they are authorized to act on behalf of their organization.',
          'Core platform features are provided free of charge.',
        ],
      },
      {
        id: 'wymagania-techniczne',
        heading: '§ 2. Technical Requirements and Scope of Services',
        paragraphs: [
          'To use Aligo, you need an internet-connected device, an up-to-date web browser with JavaScript enabled, and a Google account with a verified email address for live registration and sign-in.',
          'Fundacja D-ARKA provides the following electronic services on the platform:',
        ],
        bullets: [
          'account registration and organization profile management for NGOs and Businesses, including trust markers and activity badges,',
          'publishing social initiatives by NGOs with stated budgets, expected outcomes, and timelines,',
          'browsing initiatives, submitting support offers (financial, in-kind, volunteering, or mixed), and withdrawing interest,',
          'project-level messaging via integrated chat and activity notifications,',
          'generating bilingual NGO-Business partnership contract templates and saving contract text and metadata in project history,',
          'annual impact and CSR (ISO 26000) summary tools, plus an interactive browser-only Demo Mode.',
        ],
      },
      {
        id: 'rejestracja-weryfikacja',
        heading: '§ 3. Registration and Organization Verification (Tax ID / NIP)',
        paragraphs: [
          'An electronic services agreement is concluded when a user signs in via Google and accepts these Terms. Users agree to enter truthful, up-to-date organization details, including a valid 10-digit Polish Tax ID (NIP) where applicable.',
          'Submitted organization records may undergo verification. Aligo validates the NIP checksum automatically, and a platform administrator may grant, hold, or decline verified status based on registry consistency.',
          'The operator reserves the right to decline verification or suspend accounts providing fabricated NIP numbers, impersonating another entity, or breaching these Terms.',
        ],
      },
      {
        id: 'zasady-wspolpracy-umowy',
        heading: '§ 4. Projects, Offers, and Contract Templates',
        paragraphs: [
          'Each NGO is solely responsible for the accuracy of published project assumptions, budgets, expected impact, and rights to any linked project media.',
          'Submitting a support offer or confirming a business partner on Aligo records mutual intent within the platform. Any partnership agreement generated through Aligo serves solely as an editable template between the participating entities.',
          'Fundacja D-ARKA is not a party to donation, sponsorship, volunteering, or commercial agreements concluded between NGOs and businesses, and accepts no liability for contract execution, payments, or tax settlements between users.',
        ],
      },
      {
        id: 'tresci-bezprawne-dsa',
        heading: '§ 5. Prohibited Unlawful Content and DSA Notice Procedure',
        paragraphs: [
          'Pursuant to Polish electronic services law and EU Regulation 2022/2065 (Digital Services Act), users must not publish unlawful content, infringe third-party intellectual property or personal rights, or submit falsified identification details.',
          'Anyone may report suspected unlawful content or Terms violations via the contact form (/contact) or by emailing dariusz@d-arka.pl, specifying the affected project or account and reasons for the report.',
          'Where return contact details are provided, Fundacja D-ARKA acknowledges receipt, reviews reports promptly, and informs both the reporter and content owner of the reasoned decision. If content is removed or an account restricted, the affected user may appeal by emailing dariusz@d-arka.pl within 14 days of notice.',
        ],
      },
      {
        id: 'odpowiedzialnosc-reklamacje',
        heading: '§ 6. Liability, Maintenance, and Complaints',
        paragraphs: [
          'Fundacja D-ARKA strives to maintain continuous and secure operation but may schedule temporary maintenance windows. To the extent permitted by Polish law, the operator is not liable for user-supplied information or obligations between partnering entities.',
          'Service complaints may be sent to dariusz@d-arka.pl or submitted via the contact page, identifying the account and describing the issue. Complaints are reviewed within 14 calendar days, with a response sent to the provided email address.',
        ],
      },
      {
        id: 'rozwiazanie-zmiany',
        heading: '§ 7. Termination, Amendments, and Governing Law',
        paragraphs: [
          'Users may stop using Aligo and request account deletion at any time by writing to dariusz@d-arka.pl. The operator may terminate access with immediate effect in cases of serious or repeated breach following a notice to remedy, unless immediate suspension is required to prevent harm or comply with law.',
          'Fundacja D-ARKA may amend these Terms for valid legal, operational, or technical reasons (such as statutory updates or new platform features), giving users at least 14 days advance notice on the platform.',
          'These Terms are governed by Polish law. Disputes between Fundacja D-ARKA and non-consumer entities shall be submitted to the court having jurisdiction over the registered seat of Fundacja D-ARKA.',
        ],
      },
    ],
  },
};

