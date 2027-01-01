import { useExtensionImageUrl } from "./hooks/useExtensionImageUrl";

export function OhippoLogo({ className }: { className?: string }) {
  const logoUrl = useExtensionImageUrl("ohippo-logo.png");

  if (!logoUrl) {
    return null;
  }

  return <img src={logoUrl} alt="OHippo" className={className} aria-label="OHippo" />;
}
