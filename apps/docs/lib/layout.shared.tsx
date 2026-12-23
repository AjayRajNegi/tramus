import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { TramusMark } from "@/components/tramus-mark";
import { appName, gitConfig, SITE } from "./shared";

export function baseOptions(): BaseLayoutProps {
  return {
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
    links: [{ external: true, text: "Open Tramus", url: SITE.appUrl }],
    nav: {
      title: (
        <span className="flex items-center gap-2 font-mono text-sm uppercase tracking-[0.22em]">
          <TramusMark className="size-5" />
          {appName}
        </span>
      ),
      url: "/docs",
    },
  };
}
