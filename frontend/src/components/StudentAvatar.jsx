import React, { useState } from "react";

export default function StudentAvatar({
  name = "",
  photoUrl = "",
  size = "md",
  ringClass = "",
  bgClass = "bg-zinc-900 text-white",
}) {
  const [imgError, setImgError] = useState(false);

  const initials = (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const sizeMap = {
    xs: "w-7 h-7 text-[10px]",
    sm: "w-9 h-9 text-xs",
    md: "w-11 h-11 text-sm",
    lg: "w-14 h-14 text-base",
    xl: "w-16 h-16 text-lg",
  };
  const cls = sizeMap[size] || sizeMap.md;

  if (photoUrl && !imgError) {
    return (
      <img
        src={photoUrl}
        alt={name}
        onError={() => setImgError(true)}
        className={`${cls} rounded-full object-cover shrink-0 border border-white/20 ${ringClass}`}
      />
    );
  }

  return (
    <div
      className={`${cls} rounded-full flex items-center justify-center font-extrabold shrink-0 ${bgClass} ${ringClass}`}
    >
      {initials || "?"}
    </div>
  );
}
