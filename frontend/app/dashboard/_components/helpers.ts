export function githubUrlToRepoPath(githubUrl: string): string {
  try {
    if (githubUrl.startsWith("local://")) {
      const name = githubUrl.replace("local://", "");
      return `/dashboard/repo/local/${encodeURIComponent(name)}`;
    }
    const clean = githubUrl.replace(/\.git$/, "").replace(/\/$/, "");
    const parts = clean.split("/");
    const repoName = parts[parts.length - 1];
    const owner = parts[parts.length - 2];
    if (owner && repoName) {
      return `/dashboard/repo/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;
    }
  } catch {
    // ignore
  }
  return "/dashboard";
}

export function repoDisplayName(githubUrl: string): string {
  if (githubUrl.startsWith("local://")) {
    return githubUrl.replace("local://", "");
  }
  const clean = githubUrl.replace(/\.git$/, "").replace(/\/$/, "");
  const parts = clean.split("/");
  if (parts.length >= 2) {
    return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
  }
  return clean;
}

export function repoShortName(githubUrl: string): string {
  if (githubUrl.startsWith("local://")) {
    return githubUrl.replace("local://", "");
  }
  return (
    githubUrl.replace(/\.git$/, "").replace(/\/$/, "").split("/").pop() ||
    "Repository"
  );
}

export function formatRelativeTime(isoString?: string): string {
  if (!isoString) return "";
  try {
    const diffSec = Math.round((new Date(isoString).getTime() - Date.now()) / 1000);
    const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    const abs = Math.abs(diffSec);
    if (abs < 60) return "just now";
    if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
    if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
    return rtf.format(Math.round(diffSec / 86400), "day");
  } catch {
    return "";
  }
}

export function getLangColor(lang: string): string {
  const map: Record<string, string> = {
    TypeScript: "#3178C6",
    JavaScript: "#CA8A04",
    Python: "#3572A5",
    Go: "#0099B8",
    Rust: "#B45309",
    Java: "#9A3412",
    "C++": "#BE123C",
    HTML: "#C2410C",
    CSS: "#0F7A4D",
  };
  return map[lang] || "#636C79";
}
