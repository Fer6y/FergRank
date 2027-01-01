'use client';

import { useState } from 'react';
import Image from 'next/image';
import { initials } from '@/lib/fighterDisplay';

// Square headshot slab. Initials sit underneath, so a missing or dead photo URL
// degrades to them instead of a broken image.
export function Headshot({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="fr-head" aria-hidden>
      <span>{initials(name)}</span>
      {src && !failed && (
        <Image src={src} alt="" width={256} height={160} sizes="128px" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

// The fighter cut out large. Falls back from the UFC full-body to the headshot,
// then to nothing: the numeral behind it still fills the slab.
export function Cutout({
  body,
  head,
  name,
  px,
  preload = false,
}: {
  body?: string | null;
  head?: string | null;
  name: string;
  px: number;
  preload?: boolean;
}) {
  const sources = [body, head].filter((s): s is string => !!s);
  const [tried, setTried] = useState(0);
  const src = sources[tried];
  if (!src) return null;
  return (
    <Image
      key={src}
      src={src}
      alt={name}
      width={460}
      height={700}
      sizes={`${px}px`}
      preload={preload}
      loading={preload ? undefined : 'eager'}
      className={src === body ? 'fr-cut' : 'fr-cut bust'}
      onError={() => setTried((n) => n + 1)}
    />
  );
}
