import React from "react";

export default function LabelValueRow({
  label,
  value,
  className = "",
  labelClassName = "",
  valueClassName = "",
  as = "div",
  style = {},
  labelStyle = {},
  valueStyle = {},
}) {
  const Component = as;

  return (
    <Component
      className={`label-value-row ${className}`.trim()}
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 150px) minmax(0, 1fr)",
        gap: "0.35rem 0.75rem",
        alignItems: "baseline",
        ...style,
      }}
    >
      <span
        className={`label-value-label ${labelClassName}`.trim()}
        style={{
          display: "block",
          fontWeight: 700,
          color: "var(--text-muted)",
          ...labelStyle,
        }}
      >
        {label}
      </span>
      <span
        className={`label-value-value ${valueClassName}`.trim()}
        style={{
          display: "block",
          color: "var(--text-primary)",
          ...valueStyle,
        }}
      >
        {value}
      </span>
    </Component>
  );
}
