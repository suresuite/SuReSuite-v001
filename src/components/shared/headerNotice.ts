import { createContext } from "react";

/**
 * Where the lean account notice (password expiry) goes. A page with a
 * `<PageHeader>` shows it directly under the header; `PageLayout` shows it at
 * the top only for a page that has no such header. The header tells the layout
 * it is there through this.
 */
export const HeaderNoticeContext = createContext<((present: boolean) => void) | null>(null);
