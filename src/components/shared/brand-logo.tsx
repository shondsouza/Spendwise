import Image from "next/image";
import { cn } from "@/lib/utils/cn";

interface BrandLogoProps {
  /** Rendered size in CSS pixels (the mark is square). */
  size?: number;
  className?: string;
  /** Pass a label when the logo is the only content of a link; leave empty when the "SpendWise" wordmark sits next to it. */
  alt?: string;
  priority?: boolean;
}

/**
 * The SpendWise wallet mark. One trimmed, square, high-resolution source
 * (`/brand/logo-mark.png`) is used everywhere so the logo looks identical in
 * every place; next/image serves a sharp 1x/2x/3x version for each size.
 * The artwork has its own rounded corners, so never clip it with a radius.
 */
export function BrandLogo({ size = 32, className, alt = "", priority }: BrandLogoProps) {
  return (
    <Image
      src="/brand/logo-mark.png"
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      draggable={false}
      className={cn("shrink-0 select-none object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}
