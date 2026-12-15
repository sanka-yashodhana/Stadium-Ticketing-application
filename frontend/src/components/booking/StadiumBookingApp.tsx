"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Eye,
  Layers,
  Moon,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Ticket,
  User as UserIcon,
  X,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Box,
  Map as MapIcon,
  Snowflake,
} from "lucide-react";
import {
  AerialSurfaceMode,
  BookingRecord,
  CameraViewMode,
  LightingTheme,
  MatchInfo,
  SeatHoldResponse,
  SeatInfo,
  StadiumSection,
} from "@/types";
import { apiRequest, formatLkr } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/auth/AuthModal";
import { CheckoutModal } from "@/components/checkout/CheckoutModal";
import { RealPhotoOverlay } from "@/components/stadium/RealPhotoOverlay";

const StadiumCanvas = dynamic(
  () =>
    import("@/components/stadium/StadiumCanvas").then((m) => m.StadiumCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 bg-[#060911] flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-8 h-8 animate-spin text-[#eaff3b]" />
        <p className="font-display text-sm tracking-widest uppercase">
          Loading R. Premadasa 35,000-Seat 3D Engine...
        </p>
      </div>
    ),
  },
);

export function StadiumBookingApp() {
  const { user } = useAuth();

  const [matches, setMatches] = useState<MatchInfo[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  const [sections, setSections] = useState<StadiumSection[]>([]);
  const [sectionSeats, setSectionSeats] = useState<SeatInfo[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Default directly to the full 35,000-seat interactive 3D Sky Ground (with 1-click Official Gate Map tab)
  const [aerialMode, setAerialMode] = useState<AerialSurfaceMode>("3d");

  const [lighting, setLighting] = useState<LightingTheme>("sunset");
  const [viewMode, setViewMode] = useState<CameraViewMode>("aerial");
  const [hoveredSectionCode, setHoveredSectionCode] = useState<string | null>(
    null,
  );
  const [activeSection, setActiveSection] = useState<StadiumSection | null>(
    null,
  );
  const [focusedBay, setFocusedBay] = useState<number | null>(null);
  const [hoveredSeat, setHoveredSeat] = useState<SeatInfo | null>(null);
  const [previewSeat, setPreviewSeat] = useState<SeatInfo | null>(null);
  const [resetCounter, setResetCounter] = useState(0);

  const [cartSeats, setCartSeats] = useState<SeatInfo[]>([]);

  const [matchDropdownOpen, setMatchDropdownOpen] = useState(false);
  const [standsDrawerOpen, setStandsDrawerOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] =
    useState(false);

  const [activeHold, setActiveHold] = useState<SeatHoldResponse | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [holdingSeats, setHoldingSeats] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const currentMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) || matches[0] || null,
    [matches, selectedMatchId],
  );

  // Total 35,000 stadium capacity stats
  const stadiumStats = useMemo(() => {
    const total = sections.reduce((sum, s) => sum + s.totalSeats, 0) || 35000;
    const available = sections.reduce((sum, s) => sum + s.availableSeats, 0);
    return { total, available };
  }, [sections]);

  const loadMatches = useCallback(async () => {
    try {
      setApiError(null);
      const data = await apiRequest<{ matches: MatchInfo[] }>("/matches");
      setMatches(data.matches);
      if (data.matches.length > 0 && selectedMatchId === null) {
        setSelectedMatchId(data.matches[0].id);
      }
    } catch (err: unknown) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Unable to connect to Express SQL API (port 5000).",
      );
    } finally {
      setLoadingData(false);
    }
  }, [selectedMatchId]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const loadSections = useCallback(async (matchId: number) => {
    try {
      const data = await apiRequest<{ sections: StadiumSection[] }>(
        `/matches/${matchId}/sections`,
      );
      setSections(data.sections);
    } catch (err: unknown) {
      setApiError(
        err instanceof Error ? err.message : "Failed to load stadium sections.",
      );
    }
  }, []);

  useEffect(() => {
    if (selectedMatchId) {
      loadSections(selectedMatchId);
      setCartSeats([]);
      setActiveSection(null);
      setFocusedBay(null);
      setSectionSeats([]);
      setPreviewSeat(null);
      setViewMode("aerial");
    }
  }, [selectedMatchId, loadSections]);

  const loadSectionSeats = useCallback(
    async (matchId: number, sectionCode: string) => {
      setLoadingSeats(true);
      try {
        const data = await apiRequest<{ seats: SeatInfo[] }>(
          `/matches/${matchId}/sections/${sectionCode}/seats`,
        );
        setSectionSeats(data.seats);
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : "Could not load seats.");
      } finally {
        setLoadingSeats(false);
      }
    },
    [showToast],
  );

  const handleSelectSection = useCallback(
    (section: StadiumSection) => {
      if (!selectedMatchId) return;
      setActiveSection(section);
      // Auto-focus Box A1 for Corporate Suites or Block 1 for large tiers? Let's show full stand overview first, with 1-click Block/Box zoom pills!
      setFocusedBay(null);
      setHoveredSectionCode(null);
      setHoveredSeat(null);
      setPreviewSeat(null);
      setViewMode("section");
      setStandsDrawerOpen(false);
      loadSectionSeats(selectedMatchId, section.code);
    },
    [selectedMatchId, loadSectionSeats],
  );

  const handleReturnToAerial = useCallback(() => {
    setViewMode("aerial");
    setActiveSection(null);
    setFocusedBay(null);
    setHoveredSeat(null);
    setPreviewSeat(null);
    setResetCounter((c) => c + 1);
  }, []);

  const handleReturnToSection = useCallback(() => {
    setViewMode("section");
    setResetCounter((c) => c + 1);
  }, []);

  const handleClickSeat = useCallback(
    (seat: SeatInfo) => {
      if (seat.status === "SOLD" || seat.status === "HELD") return;
      setPreviewSeat(seat);
      setCartSeats((prev) => {
        const exists = prev.some((s) => s.id === seat.id);
        if (exists) {
          return prev.filter((s) => s.id !== seat.id);
        }
        if (prev.length >= 8) {
          showToast("Maximum 8 seats allowed per booking.");
          return prev;
        }
        return [...prev, seat];
      });
    },
    [showToast],
  );

  const handleEnterSeatView = useCallback(
    (seat?: SeatInfo | null) => {
      const target =
        seat ||
        previewSeat ||
        cartSeats[cartSeats.length - 1] ||
        sectionSeats.find((s) => s.status === "AVAILABLE");
      if (!target) return;
      setPreviewSeat(target);
      setViewMode("seat");
    },
    [previewSeat, cartSeats, sectionSeats],
  );

  const handleDoubleClickSeat = useCallback((seat: SeatInfo) => {
    if (seat.status === "SOLD" || seat.status === "HELD") return;
    setPreviewSeat(seat);
    setCartSeats((prev) =>
      prev.some((s) => s.id === seat.id) ? prev : [...prev, seat].slice(0, 8),
    );
    setViewMode("seat");
  }, []);

  const selectedSeatIds = useMemo(
    () => cartSeats.map((s) => s.id),
    [cartSeats],
  );
  const cartSubtotal = useMemo(
    () => cartSeats.reduce((sum, s) => sum + s.priceLkr, 0),
    [cartSeats],
  );

  const proceedToCheckout = useCallback(async () => {
    if (!selectedMatchId || cartSeats.length === 0) return;

    if (!user) {
      setAuthReason(
        "Sign in or create an account to lock your seats and complete secure checkout.",
      );
      setPendingCheckoutAfterAuth(true);
      setAuthModalOpen(true);
      return;
    }

    setHoldingSeats(true);
    try {
      const holdRes = await apiRequest<SeatHoldResponse>("/bookings/hold", {
        method: "POST",
        body: JSON.stringify({
          matchId: selectedMatchId,
          seatIds: cartSeats.map((s) => s.id),
        }),
      });
      setActiveHold(holdRes);
      setCheckoutOpen(true);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Unable to reserve seats.",
      );
      if (activeSection) {
        loadSectionSeats(selectedMatchId, activeSection.code);
      }
    } finally {
      setHoldingSeats(false);
    }
  }, [
    selectedMatchId,
    cartSeats,
    user,
    showToast,
    activeSection,
    loadSectionSeats,
  ]);

  useEffect(() => {
    if (user && pendingCheckoutAfterAuth) {
      setPendingCheckoutAfterAuth(false);
      proceedToCheckout();
    }
  }, [user, pendingCheckoutAfterAuth, proceedToCheckout]);

  const handleBookingConfirmed = useCallback(
    (booking: BookingRecord) => {
      setCartSeats([]);
      showToast(
        `Confirmed! Booking Ref ${booking.bookingRef} added to My Tickets.`,
      );
      if (selectedMatchId) {
        loadSections(selectedMatchId);
        if (activeSection) {
          loadSectionSeats(selectedMatchId, activeSection.code);
        }
      }
    },
    [selectedMatchId, activeSection, loadSections, loadSectionSeats, showToast],
  );

  const handleCloseCheckout = useCallback(async () => {
    if (activeHold && cartSeats.length > 0) {
      try {
        await apiRequest(`/bookings/hold/${activeHold.holdToken}`, {
          method: "DELETE",
        });
      } catch {
        // ignore
      }
    }
    setCheckoutOpen(false);
    setActiveHold(null);
  }, [activeHold, cartSeats.length]);

  const hudSection = useMemo(() => {
    if (activeSection) return activeSection;
    if (hoveredSectionCode) {
      return sections.find((s) => s.code === hoveredSectionCode) || null;
    }
    return sections[1] || sections[0] || null;
  }, [activeSection, hoveredSectionCode, sections]);

  const hudSeat =
    hoveredSeat || previewSeat || cartSeats[cartSeats.length - 1] || null;
  const show2DAerialOverlay = viewMode === "aerial" && aerialMode !== "3d";

  // Build Block 1..N or Corporate Box A1..A23 quick-zoom list for active section
  const bayOptions = useMemo(() => {
    if (!activeSection) return [];
    const count = activeSection.baysCount || 6;
    const isCorp = activeSection.code === "CORP-BOX";
    return Array.from({ length: count }, (_, i) => ({
      num: i + 1,
      label: isCorp ? `Box A${i + 1}` : `Block ${i + 1}`,
    }));
  }, [activeSection]);

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none">
      {/* ===================== 35,000-SEAT PHOTOREALISTIC 3D R. PREMADASA CANVAS ===================== */}
      <StadiumCanvas
        match={currentMatch}
        sections={sections}
        lighting={lighting}
        viewMode={viewMode}
        hoveredSectionCode={hoveredSectionCode}
        activeSection={activeSection}
        focusedBay={focusedBay}
        sectionSeats={sectionSeats}
        selectedSeatIds={selectedSeatIds}
        previewSeat={previewSeat}
        hoveredSeat={hoveredSeat}
        resetCounter={resetCounter}
        onHoverSection={setHoveredSectionCode}
        onSelectSection={handleSelectSection}
        onHoverSeat={setHoveredSeat}
        onClickSeat={handleClickSeat}
        onDoubleClickSeat={handleDoubleClickSeat}
      />

      {/* ===================== OFFICIAL SLC GATE & CORPORATE BOX MAP OVERLAY ===================== */}
      {show2DAerialOverlay && (
        <RealPhotoOverlay
          sections={sections}
          hoveredSectionCode={hoveredSectionCode}
          onHoverSection={setHoveredSectionCode}
          onSelectSection={handleSelectSection}
        />
      )}

      {/* Subtle Vignettes */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-32 bg-gradient-to-b from-[#060911]/85 via-[#060911]/35 to-transparent z-10" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#060911]/92 via-[#060911]/45 to-transparent z-10" />

      {/* ===================== TOP NAVIGATION & STADIUM CAPACITY HUD ===================== */}
      <header className="fixed top-0 inset-x-0 z-20 px-4 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2.5 pointer-events-auto">
          <button
            onClick={handleReturnToAerial}
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-full hud-glass hover:border-[#eaff3b]/50 transition"
          >
            <span className="w-2 h-2 rounded-full bg-[#eaff3b] shadow-[0_0_10px_#eaff3b]" />
            <div className="text-left">
              <span className="font-display font-bold text-xs sm:text-sm tracking-wider text-white uppercase block leading-tight">
                R. Premadasa Stadium
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold block leading-tight">
                {stadiumStats.available.toLocaleString()} /{" "}
                {stadiumStats.total.toLocaleString()} seats open
              </span>
            </div>
          </button>

          {/* 2-Mode Aerial Switcher: 3D Sky Ground (35k) | Official Gate Map */}
          {viewMode === "aerial" && (
            <div className="flex items-center p-1 rounded-full hud-glass border border-white/15">
              <button
                onClick={() => setAerialMode("3d")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition ${
                  aerialMode === "3d"
                    ? "bg-[#eaff3b] text-slate-950 shadow"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D Sky (35k)
              </button>
              <button
                onClick={() => setAerialMode("official-map")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition ${
                  aerialMode === "official-map"
                    ? "bg-[#eaff3b] text-slate-950 shadow"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Gate &amp; Box Map
              </button>
            </div>
          )}

          {/* Camera Breadcrumb in Section / Seat View */}
          {viewMode !== "aerial" && (
            <nav className="hidden md:flex items-center gap-1.5 text-xs text-slate-300 px-3 py-1.5 rounded-full hud-glass">
              <button
                onClick={handleReturnToAerial}
                className="text-slate-400 hover:text-white transition"
              >
                Sky Aerial (35k)
              </button>
              {activeSection && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <button
                    onClick={() => {
                      setFocusedBay(null);
                      handleReturnToSection();
                    }}
                    className={`hover:text-white transition ${
                      viewMode === "section" && !focusedBay
                        ? "text-[#eaff3b] font-semibold"
                        : "text-slate-300"
                    }`}
                  >
                    {activeSection.name} (
                    {activeSection.totalSeats.toLocaleString()})
                  </button>
                </>
              )}
              {focusedBay && activeSection && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-[#eaff3b] font-semibold">
                    {activeSection.code === "CORP-BOX"
                      ? `Box A${focusedBay}`
                      : `Block ${focusedBay}`}
                  </span>
                </>
              )}
              {viewMode === "seat" && previewSeat && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-[#eaff3b] font-semibold">
                    Row {previewSeat.rowLabel} · Seat {previewSeat.seatNumber}
                  </span>
                </>
              )}
            </nav>
          )}
        </div>

        {/* Top-Right: Match Selector, Day/Night Lighting Toggle, Account & Tickets */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {currentMatch && (
            <div className="relative">
              <button
                onClick={() => setMatchDropdownOpen((o) => !o)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-full hud-glass hover:border-white/30 transition text-left"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display font-bold text-xs text-white">
                      {currentMatch.title}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#1d4ed8]/60 text-[9px] font-bold text-[#facc15]">
                      {currentMatch.format}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {currentMatch.matchDate} · {currentMatch.startTime}
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {matchDropdownOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl hud-glass-bright p-2 shadow-2xl border border-white/15 z-40">
                  <p className="px-2.5 py-1.5 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Upcoming Matches · 35,000 Capacity
                  </p>
                  <div className="space-y-1">
                    {matches.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setSelectedMatchId(m.id);
                          setLighting(m.lightingMode);
                          setMatchDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl transition ${
                          m.id === currentMatch.id
                            ? "bg-[#eaff3b]/15 border border-[#eaff3b]/40"
                            : "hover:bg-white/5 border border-transparent"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-xs text-white">
                            {m.title}
                          </span>
                          <span className="text-[10px] font-semibold text-emerald-400">
                            {m.availableSeats.toLocaleString()} / 35,000 open
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {m.subtitle} · {m.matchDate}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!show2DAerialOverlay && (
            <button
              onClick={() =>
                setLighting((l) => (l === "night" ? "sunset" : "night"))
              }
              title="Toggle Colombo Golden Sunset / Night Floodlights"
              className="flex items-center gap-1.5 px-3 py-2 rounded-full hud-glass hover:border-[#eaff3b]/50 text-xs text-slate-200 transition"
            >
              {lighting === "night" ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Day / Sunset</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-blue-300" />
                  <span className="hidden sm:inline">Night Match</span>
                </>
              )}
            </button>
          )}

          {user ? (
            <Link
              href="/account"
              className="flex items-center gap-2 px-3.5 py-2 rounded-full hud-glass hover:border-[#eaff3b]/60 transition"
            >
              <div className="w-5 h-5 rounded-full bg-[#eaff3b] text-slate-950 flex items-center justify-center text-[11px] font-bold">
                {user.fullName.charAt(0).toUpperCase()}
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-white">
                {user.fullName.split(" ")[0]}
              </span>
              <Ticket className="w-3.5 h-3.5 text-[#eaff3b]" />
            </Link>
          ) : (
            <button
              onClick={() => {
                setAuthReason(undefined);
                setPendingCheckoutAfterAuth(false);
                setAuthModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full hud-glass hover:border-[#eaff3b]/60 text-xs font-semibold text-white transition"
            >
              <UserIcon className="w-3.5 h-3.5 text-[#eaff3b]" />
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* ===================== SECTION VIEW: BLOCK / CORPORATE BOX A1–A23 QUICK-ZOOM BAR ===================== */}
      {viewMode === "section" && activeSection && bayOptions.length > 1 && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 max-w-[92vw] overflow-x-auto px-2.5 py-1.5 rounded-full hud-glass-bright border border-white/15 flex items-center gap-1.5 shadow-xl">
          <button
            onClick={() => setFocusedBay(null)}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition ${
              focusedBay === null
                ? "bg-[#eaff3b] text-slate-950"
                : "text-slate-300 hover:text-white hover:bg-white/10"
            }`}
          >
            Full Stand ({activeSection.totalSeats.toLocaleString()})
          </button>
          {bayOptions.map((b) => (
            <button
              key={b.num}
              onClick={() => setFocusedBay(b.num)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition ${
                focusedBay === b.num
                  ? "bg-[#eaff3b] text-slate-950"
                  : "text-slate-300 hover:text-white hover:bg-white/10"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}

      {/* ===================== ALL 15 OFFICIAL ENCLOSURES DIRECTORY DRAWER ===================== */}
      {standsDrawerOpen && (
        <aside className="fixed left-4 top-20 bottom-36 z-30 w-84 max-w-[calc(100vw-2rem)] rounded-2xl hud-glass-bright p-4 flex flex-col shadow-2xl border border-white/15">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <h3 className="font-display font-bold text-sm text-white">
                Official Enclosures · 35,000 Seats
              </h3>
              <p className="text-[11px] text-slate-400">
                Gates 1–8 · Grand Stand · Corporate Boxes A1–A23
              </p>
            </div>
            <button
              onClick={() => setStandsDrawerOpen(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto mt-3 space-y-1.5 pr-1">
            {sections.map((sec) => {
              const isSelectedSec = activeSection?.code === sec.code;
              return (
                <button
                  key={sec.code}
                  onMouseEnter={() =>
                    viewMode === "aerial" && setHoveredSectionCode(sec.code)
                  }
                  onMouseLeave={() =>
                    viewMode === "aerial" && setHoveredSectionCode(null)
                  }
                  onClick={() => handleSelectSection(sec)}
                  className={`w-full text-left p-2.5 rounded-xl border transition ${
                    isSelectedSec
                      ? "bg-[#eaff3b]/15 border-[#eaff3b]/60"
                      : "bg-white/[0.03] border-white/10 hover:border-[#eaff3b]/40 hover:bg-white/[0.07]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: sec.colorHex }}
                      />
                      <span className="font-display font-bold text-xs text-[#eaff3b] shrink-0">
                        {sec.displayNumber}
                      </span>
                      <span className="text-xs font-semibold text-white truncate">
                        {sec.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-white shrink-0">
                      {formatLkr(sec.priceLkr)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400">
                    <span>
                      {sec.gateEntry.split("·")[0].trim()} ·{" "}
                      {sec.isAc ? "A/C" : "Non A/C"}
                    </span>
                    <span className="text-emerald-400 font-medium">
                      {sec.availableSeats.toLocaleString()} /{" "}
                      {sec.totalSeats.toLocaleString()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* ===================== FIRST-PERSON SEAT VIEW TOP HINT PILL ===================== */}
      {viewMode === "seat" && previewSeat && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full hud-glass-bright border border-[#eaff3b]/40 flex items-center gap-2.5 text-xs shadow-xl">
          <Eye className="w-4 h-4 text-[#eaff3b]" />
          <span className="text-white font-semibold">
            View From Seat ·{" "}
            {previewSeat.bayLabel ? `${previewSeat.bayLabel} · ` : ""}Row{" "}
            {previewSeat.rowLabel} Seat {previewSeat.seatNumber}
          </span>
          <span className="hidden sm:inline text-slate-400">
            · Drag 360° across the pitch, Grand Stand &amp; space-frame roof
          </span>
        </div>
      )}

      {/* ===================== ERROR / TOAST BANNERS ===================== */}
      {apiError && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-xl bg-rose-950/90 border border-rose-500/50 text-xs text-rose-200 flex items-center gap-2 shadow-xl">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{apiError}</span>
          <button
            onClick={loadMatches}
            className="ml-2 px-2 py-0.5 rounded bg-rose-500/30 hover:bg-rose-500/50 text-white font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {toastMessage && (
        <div className="fixed top-20 right-6 z-40 px-4 py-2.5 rounded-xl hud-glass-bright border border-[#eaff3b]/50 text-xs text-white flex items-center gap-2 shadow-2xl">
          <Sparkles className="w-4 h-4 text-[#eaff3b]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ===================== BOTTOM CINEMATIC HUD ===================== */}
      <footer className="fixed bottom-0 inset-x-0 z-20 px-4 sm:px-8 pb-5 pt-3 flex flex-col md:flex-row items-start md:items-end justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto max-w-xl">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {viewMode !== "aerial" && (
              <button
                onClick={
                  viewMode === "seat"
                    ? handleReturnToSection
                    : handleReturnToAerial
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hud-glass hover:border-[#eaff3b]/60 text-xs font-semibold text-white transition"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#eaff3b]" />
                {viewMode === "seat" ? "Back to Seats" : "Aerial Sky View"}
              </button>
            )}

            <button
              onClick={() => setStandsDrawerOpen((o) => !o)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full hud-glass text-xs font-semibold transition ${
                standsDrawerOpen
                  ? "border-[#eaff3b] text-[#eaff3b]"
                  : "text-slate-200 hover:border-white/30"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              All 15 Enclosures (35k)
            </button>

            {!show2DAerialOverlay && (
              <button
                onClick={() => {
                  setFocusedBay(null);
                  setResetCounter((c) => c + 1);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hud-glass hover:border-white/30 text-xs text-slate-300 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Camera
              </button>
            )}

            {viewMode === "section" && (
              <div className="flex items-center gap-3 px-3 py-1.5 rounded-full hud-glass text-[11px] text-slate-300">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#2dd4bf]" />{" "}
                  Available
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#eaff3b]" />{" "}
                  Selected
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-800 border border-slate-600" />{" "}
                  Sold
                </span>
              </div>
            )}
          </div>

          {hudSection && (
            <div className="flex items-end gap-4">
              <div className="font-display font-bold text-4xl sm:text-5xl leading-none tracking-tight text-white drop-shadow">
                {hudSection.displayNumber}
              </div>
              <div className="pb-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold text-sm sm:text-base tracking-wide uppercase text-white drop-shadow">
                    {viewMode !== "aerial" && hudSeat
                      ? `${hudSeat.bayLabel ? `${hudSeat.bayLabel} · ` : ""}ROW ${hudSeat.rowLabel} · SEAT ${hudSeat.seatNumber}`
                      : hudSection.name}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-black/50 border border-white/15 text-[10px] font-semibold text-[#eaff3b]">
                    {hudSection.gateEntry.split("·")[0].trim()}
                  </span>
                  {hudSection.isAc && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-semibold text-cyan-300">
                      <Snowflake className="w-2.5 h-2.5" /> A/C
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-200 mt-0.5 drop-shadow">
                  {viewMode === "aerial" ? (
                    <>
                      <span className="text-emerald-400 font-semibold">
                        {hudSection.availableSeats.toLocaleString()} /{" "}
                        {hudSection.totalSeats.toLocaleString()} seats
                      </span>{" "}
                      from{" "}
                      <span className="text-white font-semibold">
                        {formatLkr(hudSection.priceLkr)}
                      </span>{" "}
                      · {hudSection.sightlineNote}
                    </>
                  ) : loadingSeats ? (
                    `Loading all ${hudSection.totalSeats.toLocaleString()} live SQL seats...`
                  ) : hudSeat ? (
                    <>
                      {hudSection.name} ·{" "}
                      <span className="text-[#eaff3b] font-semibold">
                        {formatLkr(hudSeat.priceLkr)}
                      </span>{" "}
                      · {hudSection.gateEntry}
                    </>
                  ) : (
                    `${hudSection.availableSeats.toLocaleString()} of ${hudSection.totalSeats.toLocaleString()} seats open · Pick a Block/Box pill above to zoom closer or click any seat`
                  )}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Right: Cart Chips, View From Seat & Checkout */}
        <div className="pointer-events-auto flex flex-col items-end gap-2.5 w-full md:w-auto">
          {cartSeats.length > 0 && (
            <div className="flex flex-wrap justify-end gap-1.5 max-w-md">
              {cartSeats.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full hud-glass-bright border border-[#eaff3b]/40 text-[11px]"
                >
                  <span className="font-bold text-[#eaff3b]">
                    {s.displayNumber}
                  </span>
                  <span className="text-white font-medium">
                    {s.bayLabel?.startsWith("Box") ? `${s.bayLabel} · ` : ""}
                    {s.rowLabel}
                    {s.seatNumber}
                  </span>
                  <button
                    onClick={() =>
                      setCartSeats((prev) =>
                        prev.filter((item) => item.id !== s.id),
                      )
                    }
                    className="p-0.5 rounded-full hover:bg-white/15 text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full md:w-auto">
            {viewMode === "section" && activeSection && (
              <button
                onClick={() =>
                  handleEnterSeatView(
                    previewSeat || cartSeats[cartSeats.length - 1],
                  )
                }
                className="flex items-center gap-2 px-4 py-3 rounded-full hud-glass-bright hover:border-[#eaff3b]/70 text-xs font-semibold text-white transition"
              >
                <Eye className="w-4 h-4 text-[#eaff3b]" />
                View From Seat
              </button>
            )}

            {viewMode === "seat" && (
              <button
                onClick={handleReturnToSection}
                className="flex items-center gap-2 px-4 py-3 rounded-full hud-glass-bright hover:border-white/40 text-xs font-semibold text-white transition"
              >
                <Compass className="w-4 h-4 text-[#eaff3b]" />
                Choose Another Seat
              </button>
            )}

            {cartSeats.length > 0 ? (
              <button
                onClick={proceedToCheckout}
                disabled={holdingSeats}
                className="flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#eaff3b] hover:bg-[#d8ee26] text-slate-950 font-display font-bold text-xs sm:text-sm shadow-[0_0_30px_rgba(234,255,59,0.35)] transition disabled:opacity-60"
              >
                <ShoppingBag className="w-4 h-4" />
                {holdingSeats
                  ? "Locking Seats..."
                  : `Checkout (${cartSeats.length}) · ${formatLkr(cartSubtotal)}`}
              </button>
            ) : viewMode === "aerial" ? (
              <button
                onClick={() => hudSection && handleSelectSection(hudSection)}
                disabled={!hudSection || loadingData}
                className="flex items-center gap-2 px-6 py-3 rounded-full bg-[#eaff3b] hover:bg-[#d8ee26] text-slate-950 font-display font-bold text-xs sm:text-sm shadow-[0_0_25px_rgba(234,255,59,0.28)] transition disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                {hoveredSectionCode && hudSection
                  ? `Enter ${hudSection.displayNumber} (${hudSection.availableSeats.toLocaleString()} seats)`
                  : "Choose a Stand"}
              </button>
            ) : (
              <div className="px-5 py-3 rounded-full hud-glass-bright border border-white/15 text-xs font-semibold text-slate-300">
                Click any teal seat to add to cart
              </div>
            )}
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        reason={authReason}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingCheckoutAfterAuth(false);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        match={currentMatch}
        hold={activeHold}
        onClose={handleCloseCheckout}
        onBookingConfirmed={handleBookingConfirmed}
      />
    </div>
  );
}
