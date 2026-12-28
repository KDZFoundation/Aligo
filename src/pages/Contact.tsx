import React, { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '../components/ui/button';
import { AlertCircle, CheckCircle2, Send } from 'lucide-react';

export default function Contact() {
  const { user, profile, isDemoMode } = useAuth();
  const { t, language } = useLanguage();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile && !name) {
      const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
      if (fullName || profile.organizationName) {
        setName(fullName || profile.organizationName);
      }
    }
    if ((profile?.email || user?.email) && !email) {
      setEmail(profile?.email || user?.email || '');
    }
  }, [profile, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;

    const cleanName = name.trim().slice(0, 120);
    const cleanEmail = email.trim().slice(0, 150);
    const cleanSubject = subject.trim().slice(0, 200);
    const cleanMessage = message.trim().slice(0, 3000);

    if (!cleanName || cleanEmail.length < 3 || !cleanMessage) {
      setError(
        language === 'en'
          ? 'Please fill in your name, email, and message.'
          : 'Uzupełnij imię i nazwisko, adres e-mail oraz treść wiadomości.'
      );
      return;
    }

    setSending(true);
    setError(null);

    if (isDemoMode) {
      setTimeout(() => {
        setSending(false);
        setSent(true);
        setSubject('');
        setMessage('');
      }, 300);
      return;
    }

    try {
      const payload: Record<string, any> = {
        name: cleanName,
        email: cleanEmail,
        message: cleanMessage,
        status: 'new',
        createdAt: serverTimestamp(),
      };
      if (cleanSubject) {
        payload.subject = cleanSubject;
      }

      await addDoc(collection(db, 'contactInquiries'), payload);
      setSent(true);
      setSubject('');
      setMessage('');
    } catch (err) {
      console.error('Contact inquiry save error:', err);
      setError(
        language === 'en'
          ? 'Could not send message right now. Please try again or email us directly.'
          : 'Nie udało się wysłać wiadomości. Spróbuj ponownie lub napisz bezpośrednio na adres e-mail.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 flex flex-col md:flex-row gap-12">
      <div className="md:w-1/2">
        <h1 className="text-4xl font-bold text-slate-900 mb-4">{t('contact.title', 'Skontaktuj się z nami')}</h1>
        <p className="text-lg text-slate-600 mb-8">
          {t('contact.subtitle', 'Masz pytania dotyczące platformy Aligo? Nasi specjaliści są do Twojej dyspozycji.')}
        </p>
        <div className="space-y-4 text-slate-600 bg-slate-50 p-6 rounded-2xl border border-slate-200">
          <p className="font-bold text-slate-900 text-lg">Fundacja D-ARKA</p>
          <p>
            Ogrodniki 10E
            <br />
            82-316 Milejewo
          </p>
          <p>KRS: 0000874086</p>
          <p>
            Email:{' '}
            <a href="mailto:dariusz@d-arka.pl" className="text-blue-600 font-semibold underline">
              dariusz@d-arka.pl
            </a>
          </p>
        </div>
      </div>

      <div className="md:w-1/2 bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
        {sent ? (
          <div className="p-8 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-center space-y-4">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <p className="font-semibold">{t('contact.success_msg', 'Wiadomość została wysłana, dziękujemy!')}</p>
            <Button variant="outline" onClick={() => setSent(false)} className="border-emerald-300 text-emerald-800">
              {language === 'en' ? 'Send Another Message' : 'Wyślij kolejną wiadomość'}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                {t('contact.form_name', 'Imię i nazwisko')}
              </label>
              <input
                type="text"
                id="name"
                maxLength={120}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 block w-full rounded-xl border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-3 border outline-none"
              />
            </div>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                {t('contact.form_email', 'Adres e-mail')}
              </label>
              <input
                type="email"
                id="email"
                maxLength={150}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full rounded-xl border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-3 border outline-none"
              />
            </div>
            <div>
              <label htmlFor="subject" className="block text-sm font-medium text-slate-700">
                {language === 'en' ? 'Subject (optional)' : 'Temat (opcjonalnie)'}
              </label>
              <input
                type="text"
                id="subject"
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={language === 'en' ? 'Partnership inquiry, verification...' : 'Zapytanie o partnerstwo, weryfikacja...'}
                className="mt-1 block w-full rounded-xl border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-3 border outline-none"
              />
            </div>
            <div>
              <label htmlFor="message" className="block text-sm font-medium text-slate-700">
                {t('contact.form_message', 'Treść wiadomości')}
              </label>
              <textarea
                id="message"
                rows={4}
                maxLength={3000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 block w-full rounded-xl border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-3 border outline-none"
              />
            </div>
            <Button
              type="submit"
              disabled={sending}
              className="w-full h-12 text-base rounded-xl bg-blue-600 hover:bg-blue-700 gap-2"
            >
              <Send className="h-4 w-4" />
              {sending
                ? language === 'en'
                  ? 'Sending...'
                  : 'Wysyłanie...'
                : t('contact.form_send', 'Wyślij wiadomość')}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
