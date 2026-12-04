import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CalendarCheck,
  GitCompare,
  Search,
  Banknote,
  Tractor,
  Wallet,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { T } from "@/lib/i18n";

const steps = [
  { icon: Search, title: "Find equipment", text: "Browse tractors, harvesters, planters and more from owners near you." },
  { icon: CalendarCheck, title: "Send a request", text: "Pick your dates and send a rental request to the owner." },
  { icon: Sprout, title: "Get to work", text: "Once approved, use the equipment and focus on your harvest." },
];

const features = [
  { icon: Banknote, title: "Cash payment", text: "Pay the owner directly. No online fees." },
  { icon: GitCompare, title: "Compare equipment", text: "Put equipment side by side to see price, power and condition clearly." },
  { icon: ShieldCheck, title: "Verified listings", text: "Every listing is reviewed by an administrator before farmers can see it." },
  { icon: Wallet, title: "Earn from idle machines", text: "Equipment owners list their machines and earn while they are not in use." },
];

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        {/* Hero */}
        <div className="bg-gradient-to-b from-green-50 via-white to-white">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 md:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-green-100 px-4 py-1.5 text-sm font-bold text-green-800">
              <Tractor size={16} /> <T k="Agricultural equipment rental" />
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight text-green-950 sm:text-5xl">
              <T k="Rent the farm equipment you need, when you need it." />
            </h1>
            <p className="mt-5 max-w-xl text-lg text-gray-700">
              <T k="Agrent connects farmers with equipment owners, so you can find, compare and book machines without buying them." />
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-full bg-green-700 px-6 py-3 text-base font-bold text-white shadow-md transition hover:bg-green-800"
              >
                <T k="Create Free Account" /> <ArrowRight size={18} />
              </Link>
              <Link
                href="/equipment"
                className="inline-flex items-center rounded-full border border-green-300 bg-white px-6 py-3 text-base font-bold text-green-900 transition hover:bg-green-50"
              >
                <T k="Browse Equipment" />
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-green-900">
              {["Verified listings", "Cash payment", "Compare equipment"].map((x) => (
                <li key={x} className="flex items-center gap-2"><ShieldCheck size={16} className="text-green-700" /> <T k={x} /></li>
              ))}
            </ul>
          </div>

          <div className="relative">
            <div className="rounded-3xl border border-green-100 bg-white p-6 shadow-xl">
              <div className="relative h-56 overflow-hidden rounded-2xl sm:h-72">
                <Image
                  src="/hero.png"
                  alt="Tractor spraying a green farm field at sunset"
                  fill
                  priority
                  sizes="(min-width: 1024px) 480px, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                {["Tractors", "Harvesters", "Sprayers"].map((c) => (
                  <span key={c} className="rounded-xl bg-green-50 px-2 py-3 text-sm font-bold text-green-900">
                    <T k={c} />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
        </div>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-center text-3xl font-extrabold text-green-950"><T k="How it works" /></h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-gray-600"><T k="Three simple steps from search to harvest." /></p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="rounded-2xl border border-gray-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-700 text-white"><s.icon size={24} /></span>
                  <span className="text-3xl font-extrabold text-green-200">{i + 1}</span>
                </div>
                <h3 className="mt-4 text-xl font-bold text-gray-900"><T k={s.title} /></h3>
                <p className="mt-2 text-gray-600"><T k={s.text} /></p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-center text-3xl font-extrabold text-green-950"><T k="Why choose Agrent" /></h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {features.map((f) => (
              <div key={f.title} className="flex gap-4 rounded-2xl border border-gray-200 bg-white p-6 transition hover:border-green-400 hover:shadow-md">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-800"><f.icon size={24} /></span>
                <div>
                  <h3 className="text-lg font-bold text-gray-900"><T k={f.title} /></h3>
                  <p className="mt-1 text-gray-600"><T k={f.text} /></p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-4 py-12">
          <div className="rounded-3xl bg-green-800 px-6 py-12 text-center text-white shadow-xl">
            <h2 className="text-3xl font-extrabold"><T k="Ready to get started?" /></h2>
            <p className="mx-auto mt-3 max-w-xl text-green-100">
              <T k="Join farmers and equipment owners already using Agrent." />
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-bold text-green-900 hover:bg-green-50">
                <T k="Create Free Account" /> <ArrowRight size={18} />
              </Link>
              <Link href="/register" className="rounded-full border border-green-300 px-6 py-3 font-bold text-white hover:bg-green-700">
                <T k="List Your Equipment" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-8 border-t border-green-100 bg-white/80 py-6 text-center text-sm text-gray-600">
        <T k="© 2026 Agrent." /> <T k="Agricultural equipment rental marketplace" />
      </footer>
    </>
  );
}