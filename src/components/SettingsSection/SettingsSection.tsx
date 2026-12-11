import type { ReactNode } from "react";

type SettingsSectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

function SettingsSection({
  title,
  description,
  children,
}: SettingsSectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="border-b border-accent/80 pb-1 font-display text-base font-normal text-accent">
          {title}
        </h2>
        {description && (
          <p className="max-w-prose text-xs leading-relaxed text-fg-muted">
            {description}
          </p>
        )}
      </div>
      <div className="panel p-4 md:p-5">{children}</div>
    </section>
  );
}

export default SettingsSection;
