// The administration screens in words: the name in the menu, and what the screen is for.
//
// Keyed by the router's own path. The page `admin-screens` prints them in the order of
// `ADMIN_SCREENS`, which is read from the router, so a new screen shows up there by itself;
// `adminScreens.test.ts` fails until it has a name and a sentence here.

export const SCREENS: Record<string, { name: string; text: string }> = {
  "/admin": {
    name: "Dashboard",
    text: "Numbers at a glance: organizations, projects, users, and what the AI has cost.",
  },
  "/admin/users": {
    name: "Users",
    text: "All accounts, with role, organization and AI cost of the month. Create, suspend or delete accounts, set new passwords, and choose the organizations a person belongs to. An account that owns projects cannot be deleted before they have another owner.",
  },
  "/admin/users/:userId": {
    name: "The page of one person",
    text: "Opens when you click a name under Users. Their organizations, their role on every project, exceptions for single pages and features, the AI models they may use, and their AI budget.",
  },
  "/admin/roles": {
    name: "Role Defaults",
    text: "What the account roles User, Modeler and Admin may do as long as nothing else decides. In a project, a role on that project decides instead, so a switch here changes nothing there for people who have one.",
  },
  "/admin/organizations": {
    name: "Organizations",
    text: "All organizations: how long each is valid, and how many users and projects it may have. Rename, suspend or delete one, or set what its members may do under Access defaults….",
  },
  "/admin/projects": {
    name: "Projects",
    text: "The projects of all organizations. Give roles under Members & access…, rename a project, edit its settings, or transfer it. Delete a project on its card in Project Manager instead: the delete button here leaves parts of it behind.",
  },
  "/admin/models": {
    name: "AI Models",
    text: "The list of AI models with their prices. Switching a model off counts only for people who have their own list of allowed models.",
  },
  "/admin/usage": {
    name: "AI Usage",
    text: "The latest 500 AI requests with person, model and cost. Below the list: how much computing time and storage the simulations of each organization have used.",
  },
  "/admin/docs": {
    name: "Documentation",
    text: "Who may read each section of this manual: Public for everybody, Internal for everybody with an account, Confidential for super admins and people you name. You also edit the questions and answers here.",
  },
  "/admin/settings": {
    name: "Site Settings",
    text: "The logo of the application and the line of text at the bottom of every page. Everybody sees the change when they load a page again.",
  },
  "/admin/audit": {
    name: "Audit Log",
    text: "Who signed in and who changed what, and whether the log itself is intact.",
  },
};
