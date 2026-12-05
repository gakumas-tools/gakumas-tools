import { memo } from "react";
import { Link } from "@/i18n/routing";
import c from "@/utils/classNames";
import { localePath } from "@/utils/localeUrls";
import styles from "./Button.module.scss";

function Button({
  className,
  children,
  onClick,
  href,
  target,
  style = "default",
  size = "md",
  disabled,
  ariaLabel,
  title,
  fill,
  pill,
  locale,
  reload,
}) {
  const fullClassName = c(
    styles.button,
    styles[disabled ? "disabled" : style],
    styles[size],
    fill && styles.fill,
    pill && styles.pill,
    className
  );

  // reload: a full page load, for pages that read their state from the URL
  // only when the site first loads (the simulator's loadout).
  if (href && reload) {
    return (
      <a
        className={fullClassName}
        href={localePath(locale, href)}
        target={target}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </a>
    );
  }

  return href ? (
    <Link
      className={fullClassName}
      href={href}
      target={target}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      locale={locale}
    >
      {children}
    </Link>
  ) : (
    <button
      className={fullClassName}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      title={title}
    >
      {children}
    </button>
  );
}

export default memo(Button);
