import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Creating a startup now happens in one place: the Create Startup form on the Discover page.
 * This route only forwards old links (and bookmarks) to it, so nothing breaks.
 */
export const Route = createFileRoute("/create")({
  beforeLoad: () => {
    throw redirect({ to: "/discover", search: { create: "1" } });
  },
});

/** Kept so any other file that imports this type keeps working. */
export type StoredStartup = {
  name: string;
  category: string;
  description: string;
  stage: string;
  teamSize: string;
  website: string;
  lookingFor: string[];
  skills: string[];
  createdAt: string;
};