// ============================================================
// UrbanGlide — TypeScript Type Definitions
// ============================================================

// Auth
export interface User {
  id: number;
  username: string;
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  role: string;
}

export interface AuthLoginResponse {
  message: string;
  token: string;
}

export interface LoginOtpChallengeResponse {
  message: string;
  challengeId: string;
  expiresInSeconds: number;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phone: string;
  username: string;
  password: string;
  role: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

// Ride
export interface Ride {
  id: number;
  username: string;
  pickupLocation: string;
  dropLocation: string;
  status: string;
  otp: string;
  driverId: number | null;
  cancellationReason?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  dropLatitude?: number | null;
  dropLongitude?: number | null;
  localDemo?: boolean;
  originalFare: number;
  discountAmount: number;
  finalFare: number;
  subscriptionId: number | null;
  passCode?: string | null;
  distanceKm?: number;
  vehicleType?: string;
}

export interface BookRideRequest {
  username: string;
  pickupLocation: string;
  dropLocation: string;
  distanceKm: number;
  vehicleType: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropLatitude?: number;
  dropLongitude?: number;
  passCode?: string;
  status?: string;
  otp?: string;
}

// Driver
export interface Driver {
  id: number;
  name: string;
  phone: string;
  vehicleNumber: string;
  vehicleType: string;
  available: boolean;
}

// Payment
export interface Payment {
  id: number;
  rideId: number;
  username: string;
  amount: number;
  paymentMethod: string;
  status: string;
}

export interface ProcessPaymentRequest {
  rideId: number;
  username: string;
  amount: number;
  paymentMethod: string;
  status: string;
}

// Subscription Plan
export interface SubscriptionPlan {
  id: number;
  planName: string;
  subscriptionFee: number;
  discountPercentage: number;
  maxRides: number;
  validityDays: number;
  active: boolean;
}

// User Subscription
export type SubscriptionStatus = 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'EXHAUSTED';
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export interface UserSubscription {
  id: number;
  username: string;
  plan: SubscriptionPlan;
  purchaseDate: string | null;
  activationDate: string | null;
  expiryDate: string | null;
  remainingRides: number;
  discountPercentage: number;
  paymentMethod?: string | null;
  passCode?: string | null;
  paymentStatus: PaymentStatus;
  subscriptionStatus: SubscriptionStatus;
  createdAt: string;
}

export interface PassQuote {
  subscriptionId: number;
  passCode: string;
  planName: string;
  discountPercentage: number;
  remainingRides: number;
  originalFare: number;
  discountAmount: number;
  finalFare: number;
}

// Auth Context
export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

// API Error
export interface ApiError {
  message: string;
  status?: number;
}
