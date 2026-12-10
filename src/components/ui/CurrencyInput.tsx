'use client';

import React from 'react';

interface CurrencyInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'onChange'
  > {
  value: number | string;
  onValueChange: (numericValue: number) => void;
  allowEmpty?: boolean;
}

export function formatRibuanID(value: number | string): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

export function parseRibuanID(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function CurrencyInput({
  value,
  onValueChange,
  allowEmpty = false,
  className = '',
  ...props
}: CurrencyInputProps) {
  const numericVal =
    typeof value === 'number' ? value : parseRibuanID(String(value ?? ''));

  const displayValue =
    allowEmpty && numericVal === 0 ? '' : formatRibuanID(numericVal);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseRibuanID(e.target.value);
    onValueChange(parsed);
  };

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      value={displayValue}
      onChange={handleChange}
      className={className}
    />
  );
}