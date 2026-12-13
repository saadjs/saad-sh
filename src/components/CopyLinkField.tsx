export function CopyLinkField({ label, url }: { label: string; url: string }) {
  return (
    <input
      readOnly
      value={url}
      aria-label={label}
      onFocus={(event) => event.currentTarget.select()}
      onClick={(event) => {
        // WebKit can collapse the selection after dispatching a tap.
        const field = event.currentTarget;
        requestAnimationFrame(() => {
          if (document.activeElement === field) field.select();
        });
      }}
    />
  );
}
