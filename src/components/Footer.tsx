import React from "react";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { FOOTER_BAR_CLASS, FooterCredit } from "@/components/FooterCredit";
import { useSiteSettings } from "@/lib/site/siteSettings";

/** Retained for callers that still import it; the bar no longer renders below
 *  `md`, so the mobile reservation it used to describe is zero. */
export const MOBILE_FOOTER_H = 0;

interface FooterProps {
  isCollapsed?: boolean;
  hasNavBar?: boolean;
}

const Footer: React.FC<FooterProps> = ({ isCollapsed = false, hasNavBar = true }) => {
  const isMobile = useIsMobile();
  // Edited by a super admin at /admin/settings (PLAN.md §4 D323).
  const settings = useSiteSettings();

  // The credit bar does not come to mobile (mobile skin spec §4: the chrome
  // budget is status bar, page header, segmented row, action bar, tab bar —
  // and nothing else). It wrapped to three lines at 320-390px and spent a
  // fifth of the screen on every page saying the same sentence.
  //
  // The credit itself is not lost, which is the condition on removing it:
  // About & help carries it in full — the people section names the developer
  // and the supervisor, and the funding strip carries HWR, ACCURATE and the
  // EU acknowledgement with its grant number. Desktop is unchanged.
  //
  // The dismiss control went with it. It was `md:hidden` — a mobile-only
  // affordance for a bar that no longer appears on mobile — so the stored
  // `ss.footerCredit` preference has nothing left to gate and is not read.
  if (isMobile) return null;

  return (
    // `md:bottom-0`, not `bottom-0`: the bar only exists from `md` up, and
    // writing the pin at the breakpoint that owns it says so in the class
    // rather than in a comment. It is also what keeps the adaptive-UI audit's
    // §2.6 rule pointed at real mobile chrome.
    <footer className="fixed left-0 right-0 z-30 md:bottom-0">
      <div
        className={`${FOOTER_BAR_CLASS} ${hasNavBar ? (isCollapsed ? "ml-14" : "ml-48") : ""}`}
        style={{
          WebkitBackdropFilter: "blur(8px)",
          backdropFilter: "blur(8px)",
          textShadow: "0 1px 2px rgba(0,0,0,0.55)",
        }}
      >
        {/* Blank until the first read answers, so an old sentence never flashes. */}
        {settings ? <FooterCredit text={settings.footer_credit} /> : "\u00a0"}
      </div>
    </footer>
  );
};

export default Footer;
