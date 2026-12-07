import { LandingNav, SiteFooter } from "@/components/landing/Landing";

/** Public reading pages (guides, blog, FAQ, privacy): the home page's header and footer around a column of text. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LandingNav />
      <main className="mx-auto w-full max-w-[820px] flex-1 px-5 pb-24 pt-32">{children}</main>
      <SiteFooter />
    </>
  );
}
