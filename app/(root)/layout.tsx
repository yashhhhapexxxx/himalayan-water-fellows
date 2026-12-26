import type { Metadata } from "next";
import { fontClass } from "@/app/fonts";
import "@/app/globals.css";
import { SceneDefs } from "@/components/scene/SceneDefs";
import { STORAGE_KEY } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Himalayan Water Fellows",
  description: "Choose your language. अपनी भाषा चुनिए।",
};

// A returning learner goes straight to their language. "Delete everything" brings this page back.
const goToSavedLanguage = `try{var l=JSON.parse(localStorage.getItem("${STORAGE_KEY}")).settings.lang;if(l==="en"||l==="hi")location.replace("/"+l+"/")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-astryx-theme="hwf" data-theme="light" className={fontClass("en")}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: goToSavedLanguage }} />
      </head>
      <body>
        <SceneDefs />
        {children}
      </body>
    </html>
  );
}
