/* eslint-disable @next/next/no-html-link-for-pages -- this page has its own document, so its links load a fresh one */
import type { Metadata } from "next";
import { SceneDefs } from "@/components/scene/SceneDefs";
import { MountainScene } from "@/components/scene/MountainScene";
import { fontClass } from "./fonts";
import "./globals.css";

export const metadata: Metadata = { title: "Page not found | Himalayan Water Fellows" };

export default function NotFound() {
  return (
    <html lang="en" data-astryx-theme="hwf" data-theme="light" className={fontClass("hi")}>
      <body>
        <SceneDefs />
        <main className="relative flex min-h-dvh flex-col items-center overflow-hidden px-4 pt-[12vh] text-center">
          <MountainScene />
          <div className="relative max-w-2xl">
            <h1 className="text-[clamp(2.2rem,5vw,4rem)]">This path doesn’t lead anywhere</h1>
            <p lang="hi" className="mt-3 text-2xl font-semibold">यह रास्ता कहीं नहीं जाता</p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <a href="/en/" className="btn btn-main">Go to the home page</a>
              <a href="/hi/" lang="hi" className="btn btn-quiet">होम पेज पर जाएँ</a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
