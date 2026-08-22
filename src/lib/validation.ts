import { z } from "zod";

const password = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a digit");

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(160),
  phone: z
    .string()
    .regex(/^\+?[0-9]{7,15}$/, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
  password,
});

export const loginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(200),
});

export const searchSchema = z.object({
  origin: z.string().trim().max(80).optional(),
  destination: z.string().trim().max(80).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const createBookingSchema = z.object({
  tripId: z.string().min(1),
  seats: z
    .array(
      z.object({
        seatNumber: z.string().regex(/^[0-9]{1,2}[A-F]$/),
        passengerName: z.string().trim().min(2).max(80),
      }),
    )
    .min(1)
    .max(6),
});

export const paySchema = z.object({
  method: z.enum(["CARD", "MOBILE_MONEY", "CASH_AT_COUNTER"]),
  // Never send raw card data to this stub; the reference stands in for a PSP token.
  providerToken: z.string().min(4).max(120),
});

export const pingSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  speedKph: z.number().min(0).max(200).default(0),
  heading: z.number().min(0).max(360).default(0),
  tripId: z.string().optional(),
  recordedAt: z.string().datetime().optional(),
});

export const validateTicketSchema = z.object({
  serial: z.string().min(8).max(120),
});

export const createBusSchema = z.object({
  plateNumber: z.string().trim().min(4).max(16),
  model: z.string().trim().min(2).max(60),
  seatRows: z.number().int().min(4).max(20),
  seatColumns: z.number().int().min(2).max(6),
  amenities: z.string().max(200).default(""),
});

export const createTripSchema = z.object({
  routeId: z.string().min(1),
  busId: z.string().min(1),
  departAt: z.string().datetime(),
  fare: z.number().positive().max(100000),
});
