import { parseBold } from '@/lib/site/siteSettings';

/** The credit bar's look, shared by the footer and its preview at /admin/settings. */
export const FOOTER_BAR_CLASS =
  'relative px-3 py-2 text-center text-xs text-white transition-all duration-500 ' +
  'bg-[linear-gradient(to_right,rgba(0,0,0,0.45)_0%,rgba(0,0,0,0.50)_10%,rgba(0,0,0,0.56)_22%,rgba(0,0,0,0.61)_34%,rgba(0,0,0,0.66)_44%,rgba(0,0,0,0.68)_50%,rgba(0,0,0,0.66)_56%,rgba(0,0,0,0.61)_66%,rgba(0,0,0,0.56)_78%,rgba(0,0,0,0.50)_90%,rgba(0,0,0,0.45)_100%)]';

export function FooterCredit({ text }: { text: string }) {
  return (
    <>
      {parseBold(text).map((p, i) =>
        p.bold ? <span key={i} className="font-semibold">{p.text}</span> : <span key={i}>{p.text}</span>,
      )}
    </>
  );
}
