"use client";

import { useState } from "react";

interface Props {
  src: string;
  alt: string;
}

export function StreetViewImage({ src, alt }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-ink-100">
      {!loaded && !errored && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink-300 border-t-brand-600" />
        </div>
      )}
      {errored ? (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-ink-500">
          <div>
            <p className="font-semibold">Street View unavailable</p>
            <p className="text-sm">No imagery for this location. Make your best guess anyway.</p>
          </div>
        </div>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={src}
          src={src}
          alt={alt}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={`h-full w-full object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}
