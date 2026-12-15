'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Lock,
  ShieldCheck,
  CreditCard,
  QrCode,
  Clock,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ArrowRight,
} from 'lucide-react';
import { BookingRecord, MatchInfo, SeatHoldResponse } from '@/types';
import { apiRequest, formatLkr } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { TicketPassCard } from '@/components/tickets/TicketPassCard';

interface CheckoutModalProps {
  open: boolean;
  match: MatchInfo | null;
  hold: SeatHoldResponse | null;
  onClose: () => void;
  onBookingConfirmed: (booking: BookingRecord) => void;
}

type CheckoutStep = 'payment' | '3ds' | 'confirmed';

export function CheckoutModal({
  open,
  match,
  hold,
  onClose,
  onBookingConfirmed,
}: CheckoutModalProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<CheckoutStep>('payment');
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'LANKA_QR'>('CARD');
  const [cardholderName, setCardholderName] = useState(user?.fullName || '');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');

  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [cardMeta, setCardMeta] = useState<{ brand: string; last4: string } | null>(null);

  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync user name & reset step whenever a new hold opens
  useEffect(() => {
    if (open && hold) {
      setStep('payment');
      setError(null);
      setOtpInput('');
      setPaymentIntentId(null);
      setSandboxOtp(null);
      setConfirmedBooking(null);
      if (user?.fullName && !cardholderName) {
        setCardholderName(user.fullName);
      }
    }
  }, [open, hold, user?.fullName]);

  // Live 10-minute seat lock countdown timer
  useEffect(() => {
    if (!open || !hold || step === 'confirmed') return;
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [open, hold, step]);

  if (!open || !hold || !match) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const formatCardInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiryInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  const fillTestVisa = () => {
    setPaymentMethod('CARD');
    setCardholderName(user?.fullName || 'Sanka Perera');
    setCardNumber('4242 4242 4242 4242');
    setExpiry('12/29');
    setCvv('424');
    setError(null);
  };

  const handleInitializePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const idempotencyKey = `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const res = await apiRequest<{
        paymentIntentId: string;
        cardBrand: string;
        cardLast4: string;
        sandboxOtpCode?: string;
      }>('/payments/create-intent', {
        method: 'POST',
        body: JSON.stringify({
          holdToken: hold.holdToken,
          idempotencyKey,
          paymentMethod,
          cardholderName: paymentMethod === 'CARD' ? cardholderName : undefined,
          cardNumber: paymentMethod === 'CARD' ? cardNumber.replace(/\s/g, '') : undefined,
          expiry: paymentMethod === 'CARD' ? expiry : undefined,
          cvv: paymentMethod === 'CARD' ? cvv : undefined,
        }),
      });

      setPaymentIntentId(res.paymentIntentId);
      setCardMeta({ brand: res.cardBrand, last4: res.cardLast4 });
      setSandboxOtp(res.sandboxOtpCode || null);
      setStep('3ds');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Payment initialization failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm3DS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentIntentId) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ booking: BookingRecord }>('/payments/confirm', {
        method: 'POST',
        body: JSON.stringify({
          paymentIntentId,
          otpCode: otpInput.trim(),
        }),
      });

      setConfirmedBooking(res.booking);
      if (user?.uuid && typeof window !== 'undefined') {
        try {
          const storageKey = `premadasa_tickets_${user.uuid}`;
          const prev = JSON.parse(window.localStorage.getItem(storageKey) || '[]') as BookingRecord[];
          const merged = [res.booking, ...prev.filter((b) => b.bookingRef !== res.booking.bookingRef)];
          window.localStorage.setItem(storageKey, JSON.stringify(merged));
        } catch {
          // ignore storage errors
        }
      }
      setStep('confirmed');
      onBookingConfirmed(res.booking);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '3D-Secure verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl hud-glass-bright p-4 sm:p-6 shadow-2xl border border-white/15 my-auto">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
          aria-label="Close checkout"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pr-8 pb-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
              <Lock className="w-3.5 h-3.5" />
              PremadasaPay · 256-bit TLS & 3D-Secure Gateway
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-0.5">
              {step === 'payment' && 'Complete Secure Ticket Checkout'}
              {step === '3ds' && '3D-Secure Bank Verification'}
              {step === 'confirmed' && 'Booking Confirmed · E-Tickets Issued'}
            </h2>
          </div>

          {step !== 'confirmed' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-mono font-semibold">
              <Clock className="w-3.5 h-3.5" />
              Seats held: {mins}:{secs}
            </div>
          )}
        </div>

        {/* ===================== STEP 1: ORDER SUMMARY + PAYMENT DETAILS ===================== */}
        {step === 'payment' && (
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1.15fr] gap-5 mt-5">
            {/* Left: Locked Seats Order Summary */}
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 flex flex-col justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold">
                  Match & Reserved Seats
                </p>
                <h3 className="font-display font-bold text-white text-sm mt-1">{match.title}</h3>
                <p className="text-xs text-slate-400">
                  {match.matchDate} · {match.startTime}
                </p>

                <div className="mt-3 space-y-2 max-h-44 overflow-y-auto pr-1">
                  {hold.seats.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between text-xs bg-white/5 px-2.5 py-2 rounded-lg border border-white/5"
                    >
                      <div>
                        <span className="font-bold text-[#eaff3b] mr-1.5">{s.displayNumber}</span>
                        <span className="text-white font-medium">
                          Row {s.rowLabel} · Seat {s.seatNumber}
                        </span>
                        <p className="text-[10px] text-slate-400">{s.sectionName}</p>
                      </div>
                      <span className="font-semibold text-slate-200">
                        {formatLkr(s.priceLkr)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/10 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Tickets Subtotal</span>
                  <span>{formatLkr(hold.subtotalLkr)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Stadium & Gateway Fee (5%)</span>
                  <span>{formatLkr(hold.serviceFeeLkr)}</span>
                </div>
                <div className="flex justify-between text-base font-display font-bold text-white pt-1.5 border-t border-white/10">
                  <span>Total Due</span>
                  <span className="text-[#eaff3b]">{formatLkr(hold.totalLkr)}</span>
                </div>
              </div>
            </div>

            {/* Right: Payment Form */}
            <form onSubmit={handleInitializePayment} className="space-y-3.5">
              {/* Payment Method Tabs */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('CARD')}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition ${
                    paymentMethod === 'CARD'
                      ? 'bg-[#eaff3b]/15 border-[#eaff3b] text-[#eaff3b]'
                      : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <CreditCard className="w-4 h-4" /> Visa / Mastercard
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('LANKA_QR')}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition ${
                    paymentMethod === 'LANKA_QR'
                      ? 'bg-[#eaff3b]/15 border-[#eaff3b] text-[#eaff3b]'
                      : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <QrCode className="w-4 h-4" /> LankaQR Pay
                </button>
              </div>

              {paymentMethod === 'CARD' ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-slate-300">
                        Cardholder Name
                      </label>
                      <button
                        type="button"
                        onClick={fillTestVisa}
                        className="text-[11px] text-[#eaff3b] hover:underline"
                      >
                        Fill Test Visa Card
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={cardholderName}
                      onChange={(e) => setCardholderName(e.target.value)}
                      placeholder="Sanka Perera"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-900/90 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Card Number (Luhn Validated)
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                      placeholder="4242 4242 4242 4242"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-900/90 border border-white/15 text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Expiry (MM/YY)
                      </label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        value={expiry}
                        onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                        placeholder="12/29"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-900/90 border border-white/15 text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        CVV / CVC
                      </label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        inputMode="numeric"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="•••"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-900/90 border border-white/15 text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10 text-center space-y-2">
                  <QrCode className="w-12 h-12 mx-auto text-[#eaff3b]" />
                  <p className="text-sm font-semibold text-white">LankaQR Instant Bank Payment</p>
                  <p className="text-xs text-slate-400">
                    Supported by Commercial Bank, Sampath Vishwa, HNB, FriMi & Genie. Click below to generate your 3DS bank confirmation OTP.
                  </p>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || secondsLeft === 0}
                className="w-full py-3 rounded-xl bg-[#eaff3b] hover:bg-[#d8ee26] text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                {submitting ? 'Encrypting & Authorizing...' : `Pay ${formatLkr(hold.totalLkr)}`}
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[10px] text-slate-500 text-center flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                PCI-DSS Tokenized · Raw card numbers are never stored in SQL
              </p>
            </form>
          </div>
        )}

        {/* ===================== STEP 2: 3D-SECURE OTP VERIFICATION ===================== */}
        {step === '3ds' && (
          <form onSubmit={handleConfirm3DS} className="mt-5 max-w-md mx-auto space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/30 space-y-2 text-center">
              <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center mx-auto">
                <KeyRound className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="font-display font-bold text-white text-base">
                3D-Secure Verification Required
              </h3>
              <p className="text-xs text-slate-300">
                Authorizing <span className="font-bold text-[#eaff3b]">{formatLkr(hold.totalLkr)}</span> on{' '}
                <span className="font-semibold text-white">
                  {cardMeta?.brand} •••• {cardMeta?.last4}
                </span>
              </p>
              <p className="text-[11px] font-mono text-slate-500">
                Intent Ref: {paymentIntentId ? `${paymentIntentId.slice(0, 24)}…` : ''}
              </p>
            </div>

            {sandboxOtp && (
              <div className="p-3 rounded-xl bg-[#eaff3b]/10 border border-[#eaff3b]/40 flex items-center justify-between text-xs">
                <span className="text-slate-200">
                  Sandbox Bank SMS OTP:{' '}
                  <strong className="font-mono text-sm text-[#eaff3b] tracking-widest">
                    {sandboxOtp}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setOtpInput(sandboxOtp)}
                  className="px-2.5 py-1 rounded-lg bg-[#eaff3b] text-slate-950 font-bold text-[11px]"
                >
                  Auto-Fill
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 text-center">
                Enter 6-Digit One-Time Verification Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                inputMode="numeric"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full py-3 rounded-xl bg-slate-900 border border-white/20 text-center font-mono text-2xl tracking-[0.45em] text-white focus:outline-none focus:border-[#eaff3b]"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || otpInput.length !== 6}
              className="w-full py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-sm transition disabled:opacity-50"
            >
              {submitting ? 'Verifying & Issuing QR Tickets...' : 'Confirm Payment & Issue Tickets'}
            </button>
          </form>
        )}

        {/* ===================== STEP 3: CONFIRMED QR E-TICKET ===================== */}
        {step === 'confirmed' && confirmedBooking && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                Your seats are permanently locked in SQL and your signed QR match passes have been added to your account!
              </span>
            </div>

            <TicketPassCard
              booking={confirmedBooking}
              holderName={user?.fullName || 'Ticket Holder'}
            />

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-[#eaff3b] hover:bg-[#d8ee26] text-slate-950 font-display font-bold text-sm transition"
              >
                Back to 3D Stadium
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
