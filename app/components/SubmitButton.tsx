'use client';

import { useFormStatus } from 'react-dom';
import type { ComponentPropsWithoutRef } from 'react';

export default function SubmitButton({
  children,
  waiting = '提交中…',
  ...props
}: ComponentPropsWithoutRef<'button'> & { waiting?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" {...props} disabled={pending || props.disabled} aria-busy={pending}>
      {pending ? waiting : children}
    </button>
  );
}
