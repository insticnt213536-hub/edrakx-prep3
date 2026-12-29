// عارض PDF للنسخة المستقلة: بيستخدم عارض المتصفح نفسه داخل إطار،
// والملف بييجي من السيرفر برابط موقّع ومؤقت خاص بصاحب الحساب.
export function PdfViewer({
  src,
  ariaLabel,
  labels,
}: {
  src: string;
  ariaLabel: string;
  labels?: { loading?: string; loadError?: string; pageError?: string; previousPage?: string; nextPage?: string; pageIndicator?: (p: number, t: number) => string; navigationAriaLabel?: string; pageAriaLabel?: (p: number, t: number) => string };
}) {
  return (
    <div>
      <iframe
        src={src}
        title={ariaLabel}
        className="h-[70vh] w-full rounded-xl border border-[var(--border)] bg-white"
      />
      <p className="mt-2 text-sm text-[var(--dim)]">
        {labels?.loadError ?? "لو الملف ما ظهرش هنا،"}{" "}
        <a href={src} target="_blank" rel="noreferrer" className="font-bold text-[var(--accent)]">
          افتحه في صفحة جديدة
        </a>
      </p>
    </div>
  );
}
