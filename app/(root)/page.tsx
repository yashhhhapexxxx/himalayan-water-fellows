import { MountainScene } from "@/components/scene/MountainScene";
import { Icon, Logo } from "@/components/ui/icons";

const choices = [
  { lang: "en", name: "English", action: "Start learning" },
  { lang: "hi", name: "हिन्दी", action: "सीखें" },
];

export default function ChooseLanguage() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center overflow-hidden px-4 pt-[9vh] pb-10 text-center">
      <MountainScene />
      <div className="relative flex flex-col items-center">
        <Logo size={64} />
        <h1 className="mt-5 text-[clamp(2.4rem,6vw,4.5rem)]">Himalayan Water Fellows</h1>
        <p className="mt-4 text-xl font-medium">
          Choose your language <span className="mx-2 text-stone">/</span> <span lang="hi">भाषा चुनिए</span>
        </p>
      </div>
      <ul className="relative mt-9 grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        {choices.map(({ lang, name, action }) => (
          <li key={lang}>
            <a
              href={`/${lang}/`}
              lang={lang}
              className="group flex min-h-28 items-center justify-between gap-4 rounded-2xl bg-white px-7 py-5 text-left shadow-[0_6px_0_0_#1f3b2d] transition duration-300 hover:-translate-y-1 hover:shadow-[0_10px_0_0_#1f3b2d] active:translate-y-1 active:shadow-none"
            >
              <span>
                <span className="block text-4xl font-bold">{name}</span>
                <span className="mt-1 block text-stone">{action}</span>
              </span>
              <span className="grid size-12 place-items-center rounded-xl bg-burans text-white transition-transform duration-300 group-hover:translate-x-1">
                <Icon name="arrow" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
