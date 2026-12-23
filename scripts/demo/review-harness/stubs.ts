// The harness reaches no database and no account: the two modules a panel
// imports for them are replaced by these (vite.config.mjs).
export const supabase = {
  from: () => ({ select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }),
  rpc: () => Promise.resolve({ data: null, error: null }),
};
export const useAuth = () => ({ user: { id: "review-harness" } });
