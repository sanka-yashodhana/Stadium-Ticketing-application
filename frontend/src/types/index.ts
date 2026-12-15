export interface User {
  id: number;
  uuid: string;
  fullName: string;
  email: string;
  phone: string;
  nicOrPassport: string;
  role: 'USER' | 'ADMIN';
  createdAt?: string;
}

export interface MatchInfo {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  homeTeam: string;
  homeCode: string;
  awayTeam: string;
  awayCode: string;
  format: 'ODI' | 'T20I' | 'TEST' | 'LPL';
  matchDate: string;
  startTime: string;
  gatesOpen: string;
  lightingMode: 'sunset' | 'night';
  status: 'ON_SALE' | 'SELLING_FAST' | 'SOLD_OUT' | 'COMPLETED';
  priceMultiplier: number;
  totalSeats: number;
  bookedSeats?: number;
  availableSeats: number;
}

export interface SectionGeometry {
  angleStart: number;
  angleEnd: number;
  radiusInner: number;
  radiusOuter: number;
  elevationBase: number;
  elevationTop: number;
  rowsCount: number;
  seatsPerRow: number;
}

export interface StadiumSection {
  id: number;
  code: string;
  displayNumber: string;
  name: string;
  standGroup: string;
  tier: 'LOWER' | 'UPPER' | 'PAVILION' | 'VIP';
  isAc?: boolean;
  baysCount?: number;
  roofCovered: boolean;
  priceLkr: number;
  colorHex: string;
  accentHex: string;
  sightlineNote: string;
  gateEntry: string;
  geometry: SectionGeometry;
  totalSeats: number;
  bookedSeats: number;
  heldSeats: number;
  availableSeats: number;
}

export interface SeatInfo {
  id: number;
  sectionCode: string;
  sectionName: string;
  displayNumber: string;
  bayNumber?: number;
  bayLabel?: string;
  rowLabel: string;
  rowIndex: number;
  seatNumber: number;
  seatCode: string;
  isAisle: boolean;
  priceLkr: number;
  status: 'AVAILABLE' | 'SOLD' | 'HELD' | 'HELD_BY_ME';
}

export interface SeatHoldResponse {
  holdToken: string;
  expiresAt: string;
  matchId: number;
  seats: Array<{
    id: number;
    seatCode: string;
    bayLabel?: string;
    sectionCode: string;
    displayNumber: string;
    sectionName: string;
    rowLabel: string;
    seatNumber: number;
    gateEntry: string;
    priceLkr: number;
  }>;
  subtotalLkr: number;
  serviceFeeLkr: number;
  totalLkr: number;
}

export interface BookingTicket {
  ticketCode: string;
  pricePaidLkr: number;
  seatCode: string;
  bayLabel?: string;
  rowLabel: string;
  seatNumber: number;
  sectionCode: string;
  displayNumber: string;
  sectionName: string;
  standGroup: string;
  gateEntry: string;
}

export interface BookingRecord {
  id?: number;
  bookingRef: string;
  status: string;
  subtotalLkr: number;
  serviceFeeLkr: number;
  totalLkr: number;
  qrSignature: string;
  createdAt?: string;
  match: {
    id: number;
    code: string;
    title: string;
    subtitle: string;
    homeCode: string;
    awayCode: string;
    matchDate: string;
    startTime: string;
    gatesOpen: string;
  };
  payment: {
    paymentIntentId?: string;
    method?: string;
    cardBrand?: string;
    cardLast4?: string;
    gateway?: string;
  };
  tickets: BookingTicket[];
}

export type CameraViewMode = 'aerial' | 'section' | 'seat';
export type LightingTheme = 'night' | 'sunset';
export type AerialSurfaceMode = '3d' | 'official-map';
