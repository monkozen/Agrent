import Link from "next/link";
import { ArrowRight, CalendarCheck, HandCoins, Search, Sprout, Tractor, Wheat } from "lucide-react";
import Navbar from "@/components/Navbar";
import { T } from "@/lib/i18n";

const steps = [
  { icon: Search, title: "Browse and choose", text: "Pick the equipment you need and the dates you want it." },
  { icon: CalendarCheck, title: "Owner reviews", text: "The owner approves or rejects your request and signs the rental agreement." },
  { icon: HandCoins, title: "Meet and inspect", text: "Meet in person, inspect the equipment, pay cash and sign the printed receipt." },
  { icon: Sprout, title: "Use and return", text: "Use the equipment, then return it on the agreed date and sign the return receipt." },
];

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main>
        <section className="bg-gradient-to-b from-green-50 to-white">
          <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:py-20">
            <span className="inline-flex items-center gap-2 rounded-full bg-green-100 px-4 py-1.5 text-sm font-bold text-green-800">
              <Tractor size={16} /> <T k="About AgRent" />
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight text-green-950 sm:text-5xl">
              <T k="Helping Filipino farmers get the machines they need." />
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-700">
              <T k="AgRent is an online marketplace where farmers can rent tractors, harvesters and other farm machines from equipment owners nearby, without having to buy expensive equipment." />
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-10">
          <div className="rounded-3xl bg-green-800 p-8 text-white shadow-xl sm:p-10">
            <h2 className="text-2xl font-extrabold"><T k="Our mission" /></h2>
            <p className="mt-3 max-w-3xl text-lg text-green-50">
              <T k="Make farm machinery affordable and easy to reach for every farmer, and give equipment owners a fair way to earn from machines that would otherwise sit idle." />
            </p>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-5 px-4 py-6 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100 text-green-800"><Wheat size={24} /></span>
            <h3 className="mt-4 text-xl font-bold text-gray-900"><T k="For farmers" /></h3>
            <p className="mt-2 text-gray-600"><T k="Browse listings, compare prices and send a rental request in minutes. Pay cash directly to the owner." /></p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100 text-green-800"><Tractor size={24} /></span>
            <h3 className="mt-4 text-xl font-bold text-gray-900"><T k="For equipment owners" /></h3>
            <p className="mt-2 text-gray-600"><T k="List your machines, review requests and track your earnings from one simple dashboard." /></p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-center text-3xl font-extrabold text-green-950"><T k="How renting works" /></h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <div key={s.title} className="rounded-2xl border border-gray-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-700 text-white"><s.icon size={24} /></span>
                  <span className="text-3xl font-extrabold text-green-200">{i + 1}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-gray-900"><T k={s.title} /></h3>
                <p className="mt-2 text-gray-600"><T k={s.text} /></p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-12">
          <div className="rounded-3xl border border-green-100 bg-green-50 px-6 py-10 text-center">
            <h2 className="text-2xl font-extrabold text-green-950"><T k="Ready to get started?" /></h2>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="inline-flex items-center gap-2 rounded-full bg-green-700 px-6 py-3 font-bold text-white hover:bg-green-800">
                <T k="Create Free Account" /> <ArrowRight size={18} />
              </Link>
              <Link href="/equipment" className="rounded-full border border-green-300 bg-white px-6 py-3 font-bold text-green-900 hover:bg-green-50">
                <T k="Browse Equipment" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-green-100 bg-white/80 py-6 text-center text-sm text-gray-600">
        © 2026 Agrent. <T k="Agricultural equipment rental marketplace" />
      </footer>
    </>
  );
}
