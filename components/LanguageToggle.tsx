"use client";

import { useLang } from "@/lib/i18n";

export default function LanguageToggle() {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label="Language" className="flex rounded-full border border-green-200 bg-white p-0.5 text-sm font-bold">
      {(["en", "fil"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-full px-3 py-1 uppercase ${lang === l ? "bg-green-700 text-white" : "text-green-800 hover:bg-green-50"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
