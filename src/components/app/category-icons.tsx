import {
  Bell, BookOpen, CalendarDays, Car, CreditCard, Droplet, Flame, Gift, HandCoins, Hand, Heart, HeartPulse, House,
  Laptop, ListChecks, PawPrint, PiggyBank, Plane, Receipt, ShieldCheck, ShoppingBasket, Siren, Smartphone,
  Tv, Users, Wifi, Zap, type LucideIcon,
} from "lucide-react";
import type { CategoryKey } from "@/lib/category-icon";

export const CATEGORY_ICONS: Record<CategoryKey, LucideIcon> = {
  listrik: Zap, air: Droplet, internet: Wifi, pulsa: Smartphone, gas: Flame, langganan: Tv,
  pendidikan: BookOpen, kesehatan: HeartPulse, asuransi: ShieldCheck, kendaraan: Car, pajak: Receipt,
  rumah: House, cicilan: CreditCard, ibadah: HandCoins, liburan: Plane, darurat: Siren, gadget: Laptop,
  pernikahan: Heart, hadiah: Gift, belanja: ShoppingBasket, arisan: Users, hewan: PawPrint,
  tabungan: PiggyBank, tugas: ListChecks, acara: CalendarDays, pengajuan: Hand, lainnya: Bell,
};
