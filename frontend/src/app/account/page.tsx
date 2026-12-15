'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  User as UserIcon,
  Ticket,
  ShieldCheck,
  LogOut,
  Save,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { BookingRecord } from '@/types';
import { TicketPassCard } from '@/components/tickets/TicketPassCard';
import { AuthModal } from '@/components/auth/AuthModal';

export default function AccountPage() {
  const { user, loading, logout, refreshUser } = useAuth();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [nicOrPassport, setNicOrPassport] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone || '');
      setNicOrPassport(user.nicOrPassport || '');
      fetchBookings();
    } else if (!loading) {
      setLoadingBookings(false);
    }
  }, [user, loading]);

  const fetchBookings = async () => {
    setLoadingBookings(true);
    try {
      const data = await apiRequest<{ bookings: BookingRecord[] }>('/bookings/my');
      const serverList = data.bookings || [];
      let localList: BookingRecord[] = [];
      if (user?.uuid && typeof window !== 'undefined') {
        try {
          localList = JSON.parse(window.localStorage.getItem(`premadasa_tickets_${user.uuid}`) || '[]');
        } catch {
          localList = [];
        }
      }
      const seen = new Set(serverList.map((b) => b.bookingRef));
      const merged = [...serverList, ...localList.filter((b) => !seen.has(b.bookingRef))];
      setBookings(merged);
    } catch {
      setBookings([]);
    } finally {
      setLoadingBookings(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone, nicOrPassport }),
      });
      await refreshUser();
      setSaveMessage('Profile updated in SQL database.');
    } catch (err: unknown) {
      setSaveMessage(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060911]/85 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-5 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-[#eaff3b] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to 3D Sky Stadium
          </Link>

          <div className="flex items-center gap-3">
            <span className="text-xs font-display font-bold tracking-wider text-white">
              R. PREMADASA <span className="text-[#eaff3b]">ACCOUNT</span>
            </span>
            {user && (
              <button
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-rose-500/20 border border-white/10 text-xs text-slate-300 hover:text-rose-300 transition"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 pt-8">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#eaff3b]" />
            Loading account...
          </div>
        ) : !user ? (
          <div className="max-w-md mx-auto text-center py-20 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#eaff3b]/15 border border-[#eaff3b]/40 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-7 h-7 text-[#eaff3b]" />
            </div>
            <h1 className="font-display text-2xl font-bold text-white">
              Sign in to view your E-Tickets
            </h1>
            <p className="text-sm text-slate-400">
              Access your cryptographically signed QR passes, seat reservations, and Colombo stadium profile.
            </p>
            <button
              onClick={() => setAuthOpen(true)}
              className="px-6 py-3 rounded-xl bg-[#eaff3b] hover:bg-[#d8ee26] text-slate-950 font-display font-bold text-sm transition"
            >
              Sign In / Create Account
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-8">
            {/* Left Column: Account Profile */}
            <aside className="space-y-4">
              <div className="rounded-2xl hud-glass p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1d4ed8] to-[#eaff3b] flex items-center justify-center font-display font-bold text-lg text-slate-950">
                    {user.fullName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-white">{user.fullName}</h2>
                    <p className="text-xs text-slate-400">{user.email}</p>
                    <span className="inline-flex items-center gap-1 mt-1 text-[10px] text-emerald-400 font-semibold">
                      <ShieldCheck className="w-3 h-3" /> JWT Verified Session
                    </span>
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-3 pt-3 border-t border-white/10">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900/90 border border-white/15 text-xs text-white focus:outline-none focus:border-[#eaff3b]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900/90 border border-white/15 text-xs text-white focus:outline-none focus:border-[#eaff3b]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">NIC / Passport</label>
                    <input
                      type="text"
                      value={nicOrPassport}
                      onChange={(e) => setNicOrPassport(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900/90 border border-white/15 text-xs text-white focus:outline-none focus:border-[#eaff3b]"
                    />
                  </div>

                  {saveMessage && (
                    <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {saveMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Update Account Profile'}
                  </button>
                </form>
              </div>
            </aside>

            {/* Right Column: Booked E-Tickets */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-[#eaff3b]" />
                  <h1 className="font-display text-2xl font-bold text-white">
                    My Match E-Tickets
                  </h1>
                </div>
                <span className="text-xs text-slate-400">
                  {bookings.length} {bookings.length === 1 ? 'order' : 'orders'}
                </span>
              </div>

              {loadingBookings ? (
                <div className="py-12 text-center text-slate-400 text-sm">Loading tickets...</div>
              ) : bookings.length === 0 ? (
                <div className="rounded-2xl hud-glass p-10 text-center space-y-3">
                  <UserIcon className="w-10 h-10 text-slate-500 mx-auto" />
                  <p className="text-white font-semibold">No tickets booked yet</p>
                  <p className="text-xs text-slate-400">
                    Explore R. Premadasa Stadium from the sky and pick your exact seat!
                  </p>
                  <Link
                    href="/"
                    className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-[#eaff3b] text-slate-950 font-display font-bold text-xs"
                  >
                    Book Match Tickets
                  </Link>
                </div>
              ) : (
                <div className="space-y-6">
                  {bookings.map((b) => (
                    <TicketPassCard key={b.bookingRef} booking={b} holderName={user.fullName} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={fetchBookings}
      />
    </div>
  );
}
