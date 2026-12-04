"use client";

import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from "react";

export type Lang = "en" | "fil";

/* English text is the key, so only the Filipino side has to be written.
   Translate presentation only: database values (pending, approved...) stay in English. */
const fil: Record<string, string> = {
  // Navigation, roles, account menu
  "Dashboard": "Dashboard", "Browse Equipment": "Maghanap ng Kagamitan", "AI Recommendation": "Rekomendasyon ng AI",
  "Compare Equipment": "Paghambingin ang Kagamitan", "My Rentals": "Aking mga Renta", "Favorites": "Mga Paborito",
  "My Equipment": "Aking Kagamitan", "Add Equipment": "Magdagdag ng Kagamitan", "Rental Requests": "Mga Kahilingan sa Renta",
  "Earnings": "Kita", "Profile": "Profile", "Users": "Mga User", "Equipment Listings": "Mga Listahan ng Kagamitan",
  "Rental Monitoring": "Pagsubaybay sa Renta", "Reports": "Mga Ulat", "Settings": "Mga Setting", "Log Out": "Mag-log Out",
  "Menu": "Menu", "Farmer": "Magsasaka", "Equipment Owner": "May-ari ng Kagamitan", "Administrator": "Tagapangasiwa",
  "Home": "Home", "Equipment": "Kagamitan", "Login": "Mag-log In", "Sign Up": "Mag-sign Up",
  // Statuses
  "Pending": "Naghihintay", "Approved": "Aprubado", "Ongoing": "Ginagamit na", "Completed": "Tapos na",
  "Rejected": "Hindi Inaprubahan", "Cancelled": "Kinansela", "Available": "Magagamit", "Rented": "Naka-renta",
  "Reserved": "Nakareserba", "Maintenance": "Kinukumpuni", "Unavailable": "Hindi Magagamit", "Archived": "Naka-archive",
  // Rental timeline
  "Request sent": "Naipadala ang kahilingan", "Owner review": "Sinusuri ng may-ari", "In use": "Ginagamit",
  "The owner has your request and will answer soon. You can still cancel it.": "Natanggap na ng may-ari ang iyong kahilingan at sasagot siya sa lalong madaling panahon. Maaari mo pa itong kanselahin.",
  "Next: the owner approves or rejects it.": "Susunod: aaprubahan o tatanggihan ito ng may-ari.",
  "The owner said yes. Get ready for your start date.": "Pumayag ang may-ari. Maghanda para sa petsa ng simula.",
  "Next: use the equipment on your start date.": "Susunod: gamitin ang kagamitan sa petsa ng simula.",
  "You are renting this equipment now.": "Ginagamit mo na ang kagamitang ito.",
  "Next: return it on the end date.": "Susunod: ibalik ito sa petsa ng pagtatapos.",
  "This rental is finished. Thank you!": "Tapos na ang renta na ito. Salamat!",
  "The owner could not accept this request. You can look for other equipment.": "Hindi natanggap ng may-ari ang kahilingang ito. Maaari kang maghanap ng ibang kagamitan.",
  "You cancelled this request.": "Kinansela mo ang kahilingang ito.",
  // My Rentals
  "Track the equipment you requested and rented.": "Subaybayan ang mga kagamitang hiniling at inarkila mo.",
  "Waiting for owner": "Naghihintay sa may-ari", "All": "Lahat", "Estimated total": "Tinatayang kabuuan", "days": "araw",
  "View": "Tingnan", "Cancel": "Kanselahin", "Cancelling...": "Kinakansela...", "Nothing here yet.": "Wala pa rito.",
  "Cancellation failed. The reservation may no longer be pending.": "Hindi nakansela. Maaaring hindi na naghihintay ang reserbasyon.",
  // My Equipment
  "Manage the equipment you listed for rent.": "Pamahalaan ang mga kagamitang inilista mo para arkilahin.",
  "Search by name, brand or model": "Maghanap ayon sa pangalan, brand o modelo", "All status": "Lahat ng katayuan",
  "All categories": "Lahat ng kategorya", "Newest": "Pinakabago", "Price: low to high": "Presyo: mababa hanggang mataas",
  "Price: high to low": "Presyo: mataas hanggang mababa", "Clear": "I-clear", "results": "resulta", "Rented out": "Naka-renta",
  "Under maintenance": "Kinukumpuni", "No equipment matches your search.": "Walang kagamitang tumutugma sa iyong hinahanap.",
  "No equipment listings yet": "Wala pang listahan ng kagamitan", "Add your first equipment listing to get started.": "Idagdag ang una mong listahan ng kagamitan para magsimula.",
  "Unable to load your equipment. Please refresh the page.": "Hindi na-load ang iyong kagamitan. Paki-refresh ang pahina.",
  // Owner public profile
  "Active listings": "Mga aktibong listahan", "Equipment by": "Kagamitan ni", "No active listings right now.": "Walang aktibong listahan ngayon.",
  "Contact details are shared only after a rental is approved.": "Ibinabahagi lamang ang contact details kapag naaprubahan na ang renta.",
  "Equipment Owner profile": "Profile ng May-ari", "Back to equipment": "Bumalik sa kagamitan", "Posted by": "Inilista ni",
  // Notifications
  "Request sent successfully": "Matagumpay na naipadala ang kahilingan",
  "The owner will review your request. You can track it in My Rentals.": "Susuriin ng may-ari ang iyong kahilingan. Masusubaybayan mo ito sa Aking mga Renta.",
  "View My Rentals": "Tingnan ang Aking mga Renta", "Close": "Isara",
  // Admin rental reports
  "Rental Reports": "Mga Ulat sa Renta", "All rentals on the platform.": "Lahat ng renta sa platform.",
  "Total rentals": "Kabuuang renta", "Active rentals": "Mga aktibong renta", "Completed value": "Halaga ng natapos na renta",
  "Search equipment, farmer or owner": "Maghanap ng kagamitan, magsasaka o may-ari", "No rentals found.": "Walang nahanap na renta.",
  "Show more": "Magpakita pa", "Owner": "May-ari", "Dates": "Petsa", "Total": "Kabuuan", "Status": "Katayuan",
  // Admin rental monitoring
  "Keep an eye on rentals that are still in progress.": "Subaybayan ang mga rentang kasalukuyang isinasagawa.",
  "Needs attention": "Kailangan ng aksyon", "Active now": "Aktibo ngayon", "Starting soon": "Magsisimula na",
  "Live rentals": "Mga kasalukuyang renta", "All live": "Lahat ng kasalukuyan", "Note": "Tala",
  "Nothing needs attention right now.": "Walang kailangang aksyunan ngayon.",
  "No rentals are in progress right now.": "Walang rentang isinasagawa ngayon.",
  "No rentals are starting soon.": "Walang rentang malapit nang magsimula.",
  "No live rentals.": "Walang kasalukuyang renta.",
  "Overdue": "Lampas na sa takdang oras", "Waiting": "Naghihintay", "Start date passed": "Lampas na ang petsa ng simula",
  "Ends today": "Magtatapos ngayon", "Ends in": "Magtatapos sa", "Starts today": "Magsisimula ngayon", "Starts in": "Magsisimula sa",
  "Awaiting owner": "Naghihintay sa may-ari", "day": "araw",
  // Landing page
  "Agricultural equipment rental": "Pagrenta ng Kagamitang Pansakahan",
  "Rent the farm equipment you need, when you need it.": "Umarkila ng kagamitang pansakahan na kailangan mo, kapag kailangan mo.",
  "Agrent connects farmers with equipment owners, so you can find, compare and book machines without buying them.": "Pinag-uugnay ng Agrent ang mga magsasaka at may-ari ng kagamitan, para makahanap, makapaghambing at makapag-book ka ng makina nang hindi bumibili.",
  "Create Free Account": "Gumawa ng Libreng Account",
  "Tractors": "Mga Traktora", "Harvesters": "Mga Harvester", "Sprayers": "Mga Sprayer",
  "How it works": "Paano ito gumagana",
  "Three simple steps from search to harvest.": "Tatlong simpleng hakbang mula paghahanap hanggang anihan.",
  "Find equipment": "Maghanap ng kagamitan",
  "Browse tractors, harvesters, planters and more from owners near you.": "Tingnan ang mga traktora, harvester, planter at iba pa mula sa mga may-ari malapit sa iyo.",
  "Send a request": "Magpadala ng kahilingan",
  "Pick your dates and send a rental request to the owner.": "Piliin ang iyong mga petsa at magpadala ng kahilingan sa renta sa may-ari.",
  "Get to work": "Magsimula nang magtrabaho",
  "Once approved, use the equipment and focus on your harvest.": "Kapag naaprubahan, gamitin ang kagamitan at tumutok sa iyong ani.",
  "Why choose Agrent": "Bakit piliin ang Agrent",
  "AI recommendations": "Mga rekomendasyon ng AI",
  "Tell us your crop, activity and budget, and we suggest the best equipment for you.": "Sabihin ang iyong pananim, gawain at badyet, at magmumungkahi kami ng pinakamainam na kagamitan para sa iyo.",
  "Compare equipment": "Paghambingin ang kagamitan",
  "Put equipment side by side to see price, power and condition clearly.": "Ihambing nang magkatabi ang kagamitan para makita nang malinaw ang presyo, lakas at kondisyon.",
  "Verified listings": "Beripikadong mga listahan",
  "Every listing is reviewed by an administrator before farmers can see it.": "Sinusuri ng tagapangasiwa ang bawat listahan bago ito makita ng mga magsasaka.",
  "Earn from idle machines": "Kumita mula sa mga makinang hindi ginagamit",
  "Equipment owners list their machines and earn while they are not in use.": "Inililista ng mga may-ari ang kanilang makina at kumikita habang hindi ito ginagamit.",
  "Ready to get started?": "Handa ka na bang magsimula?",
  "Join farmers and equipment owners already using Agrent.": "Sumama sa mga magsasaka at may-ari ng kagamitang gumagamit na ng Agrent.",
  "List Your Equipment": "Ilista ang Iyong Kagamitan",
  "Agricultural equipment rental marketplace": "Pamilihan ng pagrenta ng kagamitang pansakahan",
  // Loading
  "Loading...": "Naglo-load...", "Loading equipment...": "Naglo-load ng kagamitan...",
};

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (s: string) => string };
const LangContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (s) => s });

/* The chosen language is kept in localStorage and read with useSyncExternalStore,
   so the server render and the first client render both start in English (no hydration mismatch). */
const KEY = "agrent-lang";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const getSnapshot = (): Lang => {
  try { return localStorage.getItem(KEY) === "fil" ? "fil" : "en"; } catch { return "en"; }
};
const getServerSnapshot = (): Lang => "en";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = (l: Lang) => {
    try { localStorage.setItem(KEY, l); } catch {}
    listeners.forEach((cb) => cb());
  };
  const t = (s: string) => (lang === "fil" ? fil[s] ?? s : s);

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/* Use inside server components: <T k="My Rentals" /> */
export function T({ k }: { k: string }) {
  const { t } = useLang();
  return <>{t(k)}</>;
}
