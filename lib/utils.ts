import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { CURRENCY, KG_PER_MEAL, UNIT_META } from "./constants";
import type { Donation, GeoPoint, QuantityUnit } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const numberFormat = new Intl.NumberFormat("en-US");
const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function formatNumber(value: number) {
  return numberFormat.format(Math.round(value));
}

export function formatCompact(value: number) {
  return compactFormat.format(value);
}

export function formatPercent(value: number, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatQuantity(quantity: number, unit: QuantityUnit) {
  const meta = UNIT_META[unit];
  if (unit === "kg") return `${formatNumber(quantity)} kg`;
  const word = quantity === 1 ? meta.singular : meta.label.toLowerCase();
  return `${formatNumber(quantity)} ${word}`;
}

/** Estimated meal-equivalents for a quantity (planning estimate, demo). */
export function toMeals(quantity: number, unit: QuantityUnit) {
  return Math.round(quantity * UNIT_META[unit].mealsPerUnit);
}

export function donationMeals(donation: Pick<Donation, "quantity" | "unit">) {
  return toMeals(donation.quantity, donation.unit);
}

export function mealsToKg(meals: number) {
  return Math.round(meals * KG_PER_MEAL);
}

export function formatTime(iso: string, use24h = false) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: !use24h,
  }).format(new Date(iso));
}

export function formatDateTime(iso: string, use24h = false) {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const time = formatTime(iso, use24h);
  if (sameDay) return `Today, ${time}`;
  if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return `${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date)}, ${time}`;
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));
}

/** "in 2h 15m", "45m ago", etc. */
export function formatRelative(iso: string, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 6e4);
  let text: string;
  if (minutes < 1) text = "moments";
  else if (minutes < 60) text = `${minutes}m`;
  else if (minutes < 60 * 24) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    text = m && h < 10 ? `${h}h ${m}m` : `${h}h`;
  } else text = `${Math.round(minutes / 1440)}d`;
  if (text === "moments") return diff >= 0 ? "in a moment" : "just now";
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

/** "11:40 PM · 1h 50m left" — for pickup windows that are open right now. */
export function timeLeftLabel(iso: string, now = Date.now()) {
  const rel = formatRelative(iso, now);
  return rel.startsWith("in ") ? `${formatTime(iso)} · ${rel.slice(3)} left` : `closed ${rel}`;
}

export function expiryLabel(iso: string, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return `Expired ${formatRelative(iso, now)}`;
  return `Expires ${formatRelative(iso, now)}`;
}

/** Straight-line distance in km between two demo coordinates. */
export function distanceKm(a: GeoPoint, b: GeoPoint) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function createId(prefix: string) {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}${random}`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Demo currency formatting, e.g. "PKR 1,250". */
export function formatMoney(value: number) {
  return `${CURRENCY} ${numberFormat.format(Math.round(value))}`;
}
