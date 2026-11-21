import { jsonLdText } from '@gallery/routes';

/** JSON-LD as a data block (never executed, so the CSP does not apply to it). */
export function JsonLd({ data }: { data: Record<string, unknown> | null }) {
  return data ? (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />
  ) : null;
}
