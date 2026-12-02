import type { ReactNode } from "react";

type PageProps = {
  title: string;
  description?: ReactNode;
  eyebrow?: string;
  /** Buttons or links shown on the right of the header. */
  actions?: ReactNode;
  /** Use for forms and settings pages that read better in a narrow column. */
  narrow?: boolean;
  children: ReactNode;
};

/**
 * Shared page frame: consistent width, padding and header for every screen.
 * Use it instead of hand-rolling a container and title on each page.
 */
export default function Page({ title, description, eyebrow, actions, narrow, children }: PageProps) {
  return (
    <div className="ui-page">
      <div className={`ui-container ${narrow ? "ui-container-narrow" : ""}`}>
        <header className="ui-page-header">
          <div>
            {eyebrow && <p className="ui-eyebrow">{eyebrow}</p>}
            <h1 className="ui-title">{title}</h1>
            {description && <p className="ui-subtitle">{description}</p>}
          </div>
          {actions && <div className="ui-actions">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}
