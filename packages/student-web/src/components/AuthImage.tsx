import { useEffect, useState } from 'react';

interface AuthImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Renders an <img> whose source is fetched with the JWT bearer token and
 * exposed via a blob URL. Used for the authenticated /api/adaptations/.../
 * generated-images/... endpoint, which a plain <img src=...> can't reach.
 */
export function AuthImage({ src, alt, className, style }: AuthImageProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let revokedUrl: string | null = null;
    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem('accessToken');
        const res = await fetch(src, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) throw new Error(`Image fetch failed: ${res.status}`);
        const blob = await res.blob();
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        revokedUrl = url;
        setBlobUrl(url);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [src]);

  if (error) {
    return (
      <div
        className={className}
        style={{ ...style, background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b7280', fontSize: 12 }}
      >
        (image unavailable)
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div
        className={`${className ?? ''} animate-pulse`}
        style={{ ...style, background: '#f3f4f6' }}
        aria-label={alt}
      />
    );
  }

  return <img src={blobUrl} alt={alt} className={className} style={style} loading="lazy" />;
}
