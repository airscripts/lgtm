import { useState } from 'react';
import { Link, Check } from 'lucide-react';
import { COPY_FEEDBACK_MS } from '@/lib/config';

export type CopyShareButtonProps = {
  url: string;
  label?: string;
};

function copyWithSelection(text: string): boolean {
  const input = document.createElement('input');
  input.value = text;
  document.body.appendChild(input);
  input.select();

  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(input);
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithSelection(text);
  }
}

export function CopyShareButton({ url, label = 'Copy share link' }: CopyShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const isCopied = await copyToClipboard(url);
    if (!isCopied) return;

    setCopied(true);
    setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
  };

  return (
    <button title={url} onClick={handleCopy} className="btn btn-ghost" style={{ fontFamily: 'inherit' }}>
      {copied ? (
        <>
          <Check size={14} aria-hidden="true" />
          Copied!
        </>
      ) : (
        <>
          <Link size={14} aria-hidden="true" />
          {label}
        </>
      )}
    </button>
  );
}
