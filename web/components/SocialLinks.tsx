import Icon, { type IconName } from "@/components/Icon";
import { SOCIAL } from "@/lib/site";

const ICON: Record<string, IconName> = { Facebook: "facebook", Instagram: "instagram", TikTok: "tiktok" };

// Tutumu's social profiles as round icon links (footer, end of guides).
export default function SocialLinks({ className = "" }: { className?: string }) {
  return (
    <span className={`soc-links ${className}`}>
      {Object.entries(SOCIAL).map(([name, url]) => (
        <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={`Το Tutumu στο ${name}`} title={name}>
          <Icon n={ICON[name]} s={18} />
        </a>
      ))}
    </span>
  );
}
