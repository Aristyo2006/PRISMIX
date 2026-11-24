import React from "react";

interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "raised" | "panel" | "inset";
  padding?: "none" | "sm" | "md" | "lg";
}

const PAD_MAP = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-6",
};

export function NeumorphicSurface({
  variant = "panel",
  padding = "md",
  className = "",
  children,
  ...rest
}: SurfaceProps) {
  const variantClass =
    variant === "raised"
      ? "neu-raised"
      : variant === "inset"
        ? "neu-inset"
        : "neu-panel";

  return (
    <div
      className={`rounded-lg ${variantClass} ${PAD_MAP[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function RaisedPanel(props: Omit<SurfaceProps, "variant">) {
  return <NeumorphicSurface variant="raised" {...props} />;
}

export function InsetPanel(props: Omit<SurfaceProps, "variant">) {
  return <NeumorphicSurface variant="inset" {...props} />;
}
