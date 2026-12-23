"use client";
import { useState } from "react";
import NextImage from "next/image";
import { isGkImgUrl } from "gakumas-images";

// gk-img has no images for a card or P-idol until it's in the game, so a
// preview's icon is a 404. Hide a gk-img image that fails to load, leaving the
// tile around it, instead of the browser's broken-image icon.
export default function Image({ onError, style, ...props }) {
  const [failed, setFailed] = useState(null);
  const isGk = isGkImgUrl(props.src);
  const hidden = isGk && failed === props.src;
  return (
    <NextImage
      {...props}
      style={hidden ? { ...style, visibility: "hidden" } : style}
      onError={(e) => {
        if (isGk) setFailed(props.src);
        onError?.(e);
      }}
      unoptimized={props.unoptimized || isGk}
      crossOrigin={isGk ? "anonymous" : props.crossOrigin}
    />
  );
}
