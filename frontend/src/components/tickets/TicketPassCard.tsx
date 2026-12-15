'use client';

import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Calendar, Clock, MapPin, ShieldCheck, Printer } from 'lucide-react';
import { BookingRecord } from '@/types';
import { formatLkr } from '@/lib/api';

interface TicketPassCardProps {
  booking: BookingRecord;
  holderName: string;
}

export function TicketPassCard({ booking, holderName }: TicketPassCardProps) {
  const qrPayload = JSON.stringify({
    ref: booking.bookingRef,
    match: booking.match.code,
    seats: booking.tickets.map((t) => t.seatCode),
    sig: booking.qrSignature.slice(0, 24),
  });

  return (
    <div className="rounded-2xl overflow-hidden border border-white/15 bg-gradient-to-br from-slate-900 via-[#0d162c] to-slate-950 shadow-2xl">
      {/* Top Sri Lanka Cricket Header Band */}
      <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#1d4ed8] via-[#1e3a8a] to-[#0f172a] flex flex-wrap items-center justify-between gap-2 border-b border-[#facc15]/40">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] sm:tracking-[0.2em] text-[#facc15] font-semibold">
            R. Premadasa Stadium · Colombo
          </p>
          <h3 className="font-display text-base sm:text-lg font-bold text-white mt-0.5 truncate">
            {booking.match.title}
          </h3>
          <p className="text-xs text-blue-200 truncate">{booking.match.subtitle}</p>
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/40 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            {booking.status}
          </span>
          <p className="text-[11px] font-mono text-slate-300 mt-1">{booking.bookingRef}</p>
        </div>
      </div>

      {/* Main Pass Body */}
      <div className="p-5 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-5 items-center">
        <div className="space-y-4">
          {/* Match Metadata */}
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                <Calendar className="w-3 h-3 text-[#eaff3b]" /> Match Date
              </div>
              <p className="font-semibold text-white mt-1">{booking.match.matchDate}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                <Clock className="w-3 h-3 text-[#eaff3b]" /> First Ball
              </div>
              <p className="font-semibold text-white mt-1">{booking.match.startTime}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                <MapPin className="w-3 h-3 text-[#eaff3b]" /> Gates Open
              </div>
              <p className="font-semibold text-white mt-1">{booking.match.gatesOpen}</p>
            </div>
          </div>

          {/* Seat Badges */}
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-2">
              Allocated Seats ({booking.tickets.length}) · Holder: <span className="text-white">{holderName}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {booking.tickets.map((t) => (
                <div
                  key={t.ticketCode}
                  className="px-3 py-2 rounded-xl bg-slate-900/90 border border-[#eaff3b]/25 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-sm text-[#eaff3b]">
                        {t.displayNumber}
                      </span>
                      <span className="text-xs font-semibold text-white">
                        Row {t.rowLabel} · Seat {t.seatNumber}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{t.sectionName}</p>
                    <p className="text-[10px] text-emerald-400">{t.gateEntry}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-white">{formatLkr(t.pricePaidLkr)}</p>
                    <p className="text-[9px] font-mono text-slate-500">{t.ticketCode.slice(-8)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Payment Summary Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs text-slate-400">
            <div>
              Paid via{' '}
              <span className="text-slate-200 font-medium">
                {booking.payment.cardBrand || 'CARD'} •••• {booking.payment.cardLast4 || '0000'}
              </span>{' '}
              · 3DS Verified
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display font-bold text-sm text-white">
                Total: {formatLkr(booking.totalLkr)}
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] transition print:hidden"
              >
                <Printer className="w-3.5 h-3.5" /> Print Pass
              </button>
            </div>
          </div>
        </div>

        {/* Cryptographically Signed QR Code */}
        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white text-slate-950 shadow-inner">
          <QRCodeSVG value={qrPayload} size={136} level="M" />
          <p className="text-[10px] font-mono font-bold tracking-wider mt-2 text-slate-800">
            {booking.bookingRef}
          </p>
          <p className="text-[9px] text-slate-500">HMAC-SHA256 Verified Gate Pass</p>
        </div>
      </div>
    </div>
  );
}
