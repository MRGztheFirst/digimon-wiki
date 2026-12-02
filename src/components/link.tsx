"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { useI18n, useLocaleRouter } from "@/i18n/client";
import { localizePath } from "@/i18n/config";

export default function Link({ href, prefetch = false, onMouseEnter, onTouchStart, ...props }: ComponentProps<typeof NextLink>) {
  const router = useLocaleRouter();
  const { locale } = useI18n();
  const target =
    typeof href === "string"
      ? localizePath(href, locale)
      : href.pathname
        ? { ...href, pathname: localizePath(href.pathname, locale) }
        : href;
  const warm = () => {
    if (prefetch === false && typeof target === "string") router.prefetch(target);
  };
  return (
    <NextLink
      {...props}
      href={target}
      prefetch={prefetch}
      onMouseEnter={(e) => {
        onMouseEnter?.(e);
        warm();
      }}
      onTouchStart={(e) => {
        onTouchStart?.(e);
        warm();
      }}
    />
  );
}
