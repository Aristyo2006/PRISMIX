"use client";

import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function NeumorphicInput({
  label,
  id,
  className = "",
  ...rest
}: InputProps) {
  const inputEl = (
    <input
      id={id}
      className={`neu-inset h-9 w-full rounded-md px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color,box-shadow] duration-200 focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60 ${className}`}
      {...rest}
    />
  );

  if (!label) return inputEl;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-[var(--text-primary)]">
        {label}
      </label>
      {inputEl}
    </div>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export function NeumorphicSelect({
  label,
  id,
  className = "",
  children,
  ...rest
}: SelectProps) {
  const selectEl = (
    <select
      id={id}
      className={`neu-inset h-9 rounded-md px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60 ${className}`}
      {...rest}
    >
      {children}
    </select>
  );

  if (!label) return selectEl;

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-[var(--text-secondary)]">
        {label}
      </label>
      {selectEl}
    </div>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function NeumorphicTextarea({
  label,
  id,
  className = "",
  ...rest
}: TextareaProps) {
  const el = (
    <textarea
      id={id}
      className={`neu-inset w-full rounded-md p-3 font-mono text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none ${className}`}
      {...rest}
    />
  );

  if (!label) return el;

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-[var(--text-secondary)]">
        {label}
      </label>
      {el}
    </div>
  );
}
