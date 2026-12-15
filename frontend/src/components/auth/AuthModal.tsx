'use client';

import React, { useState } from 'react';
import { X, ShieldCheck, Lock, Mail, User as UserIcon, Phone, CreditCard, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  reason?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  reason,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nicOrPassport, setNicOrPassport] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ fullName, email, phone, nicOrPassport, password });
      }
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    setMode('login');
    setEmail('demo@premadasa.lk');
    setPassword('Cricket@2026');
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl hud-glass-bright p-5 sm:p-6 shadow-2xl border border-white/15 my-auto">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-9 h-9 rounded-xl bg-[#eaff3b]/15 border border-[#eaff3b]/40 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#eaff3b]" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {mode === 'login' ? 'Sign In to Premadasa Pass' : 'Create Stadium Account'}
            </h2>
            <p className="text-xs text-slate-400">
              JWT-secured account · Instant QR E-Tickets
            </p>
          </div>
        </div>

        {reason && (
          <div className="mt-3 mb-4 px-3 py-2 rounded-lg bg-[#eaff3b]/10 border border-[#eaff3b]/30 text-xs text-[#eaff3b]">
            {reason}
          </div>
        )}

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 my-4">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'login'
                ? 'bg-white text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition ${
              mode === 'register'
                ? 'bg-white text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Kasun Jayasinghe"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+94 77 123 4567"
                      className="w-full pl-8 pr-2.5 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    NIC / Passport
                  </label>
                  <div className="relative">
                    <CreditCard className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={nicOrPassport}
                      onChange={(e) => setNicOrPassport(e.target.value)}
                      placeholder="199812345678"
                      className="w-full pl-8 pr-2.5 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Min 8 chars, letters & numbers' : '••••••••'}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#eaff3b]"
              />
            </div>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#eaff3b] hover:bg-[#d8ee26] text-slate-950 font-display font-bold text-sm tracking-wide transition disabled:opacity-50"
          >
            {submitting
              ? 'Authenticating...'
              : mode === 'login'
              ? 'Sign In Securely'
              : 'Create Account & Continue'}
          </button>
        </form>

        {mode === 'login' && (
          <button
            type="button"
            onClick={fillDemoAccount}
            className="mt-3 w-full py-2 px-3 rounded-xl border border-white/10 hover:border-[#eaff3b]/50 bg-white/5 text-xs text-slate-300 hover:text-white flex items-center justify-center gap-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#eaff3b]" />
            Use Demo Account (demo@premadasa.lk / Cricket@2026)
          </button>
        )}
      </div>
    </div>
  );
}
