import { FaGithub, FaLinkedinIn } from "react-icons/fa";
import { FaRegEnvelopeOpen } from "react-icons/fa6";
import { contactInfo } from "@/data/profile";

export function SocialLinks({ size = "md" }: { size?: "sm" | "md" }) {
  const sizeClass = size === "sm" ? "w-11 h-11" : "w-12 h-12";

  return (
    <div className="flex items-center gap-3.5">
      <a
        href={`mailto:${contactInfo.email}`}
        aria-label="Send email to Kevin Harlley"
        className={`${sizeClass} rounded-full flex items-center justify-center border border-primary text-primary-fg hover:bg-primary hover:text-surface transition-colors duration-200`}
      >
        <FaRegEnvelopeOpen aria-hidden="true" className="text-lg" />
      </a>
      <a
        href={contactInfo.linkedin}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Kevin Harlley on LinkedIn"
        className={`${sizeClass} rounded-full flex items-center justify-center border border-tertiary text-tertiary-fg hover:bg-tertiary hover:text-surface transition-colors duration-200`}
      >
        <FaLinkedinIn aria-hidden="true" className="text-lg" />
      </a>
      <a
        href={contactInfo.github}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Kevin Harlley on GitHub"
        className={`${sizeClass} rounded-full flex items-center justify-center border border-secondary text-secondary-fg hover:bg-secondary hover:text-surface transition-colors duration-200`}
      >
        <FaGithub aria-hidden="true" className="text-lg" />
      </a>
    </div>
  );
}
