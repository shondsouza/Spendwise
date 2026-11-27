/* eslint-disable @next/next/no-img-element -- pre-rendered pixel-exact PNGs; next/image would re-compress them */
import { cn } from "@/lib/utils/cn";

/**
 * Sizes (CSS px) with pixel-exact 1x/2x/3x PNGs in /public/brand/logo.
 * To add one, add it here and in scripts/generate-brand-icons.sh, then run the script.
 */
export const BRAND_LOGO_SIZES = [28, 30, 32, 36, 44] as const;
export type BrandLogoSize = (typeof BRAND_LOGO_SIZES)[number];

interface BrandLogoProps {
  /** Rendered size in CSS pixels (the mark is square). */
  size?: BrandLogoSize;
  className?: string;
  /** Pass a label when the logo is the only content of a link; leave empty when the "SpendWise" wordmark sits next to it. */
  alt?: string;
  priority?: boolean;
}

const src = (px: number) => `/brand/logo/logo-${px}.png`;

/**
 * The SpendWise wallet mark. Each size is rendered ahead of time from the
 * hi-res source at exactly 1x, 2x and 3x, so the browser never has to scale
 * it and it stays sharp on every screen. The artwork has its own rounded
 * corners, so never clip it with a radius.
 */
export function BrandLogo({ size = 32, className, alt = "", priority }: BrandLogoProps) {
  return (
    <img
      src={src(size)}
      srcSet={`${src(size)} 1x, ${src(size * 2)} 2x, ${src(size * 3)} 3x`}
      alt={alt}
      width={size}
      height={size}
      decoding="async"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      draggable={false}
      className={cn("shrink-0 select-none", className)}
      style={{ width: size, height: size }}
    />
  );
}
